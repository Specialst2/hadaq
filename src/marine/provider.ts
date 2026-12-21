import SunCalc from 'suncalc'
import { HOUR, kuwaitTime, type FishingArea, type Forecast, type ForecastDay, type Hour } from './model'
import { astronomicalTides, type TideProvider } from './tides'
import { UpstreamBudget } from './quota'

type WeatherMetric = Exclude<keyof Hour, 'time' | 'tide' | 'tideDirection'>
type Parameters = Partial<Record<WeatherMetric, [field: string, units: string]>>

interface Series {
  grid: { lat: number; lon: number }
  rows: Map<string, Partial<Hour>>
}

/** A partial response remains usable. Never coerce a missing or wrong-unit sample to zero. */
export function decodeSeries(raw: unknown, area: FishingArea, fields: Parameters, maxKm = 20): Series | null {
  const data = raw as {
    latitude: number
    longitude: number
    utc_offset_seconds: number
    hourly: Record<string, unknown[]>
    hourly_units: Record<string, string>
  }
  if (
    data?.utc_offset_seconds !== 10800 ||
    !Array.isArray(data.hourly?.time) ||
    !Number.isFinite(data.latitude) ||
    !Number.isFinite(data.longitude)
  )
    return null
  const grid = { lat: data.latitude, lon: data.longitude }
  const distance =
    111.2 * Math.hypot(grid.lat - area.lat, (grid.lon - area.lon) * Math.cos((area.lat * Math.PI) / 180))
  if (distance > maxKm) return null
  const rows: Series['rows'] = new Map()
  const keys = Object.keys(fields) as WeatherMetric[]
  for (const [index, time] of data.hourly.time.entries()) {
    if (typeof time !== 'string') continue
    const row: Partial<Hour> = {}
    for (const metric of keys) {
      const [field, units] = fields[metric]!
      if (data.hourly_units?.[field] !== units || !Array.isArray(data.hourly[field])) continue
      const value = data.hourly[field][index]
      if (typeof value !== 'number' || !Number.isFinite(value)) continue
      if (metric.endsWith('Dir') && (value < 0 || value > 360)) continue
      if (['wave', 'wind', 'gust'].includes(metric) && value < 0) continue
      row[metric] = value
    }
    rows.set(time, row)
  }
  return { grid, rows }
}

const budget = new UpstreamBudget()

async function fetchSeries(url: URL, area: FishingArea, fields: Parameters, maxKm?: number) {
  const deadline = AbortSignal.timeout(5_500)
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 300))
    if (deadline.aborted || !budget.take()) return null
    try {
      const response = await fetch(url, { cache: 'no-store', signal: deadline })
      if (response.ok) return decodeSeries(await response.json(), area, fields, maxKm)
      if (response.status === 429) budget.pause(response.headers.get('Retry-After'))
      if (response.status < 500) return null
    } catch {
      // Retry a transient failure once, within the same deadline.
      if (deadline.aborted) return null
    }
  }
  return null
}

function weather(area: FishingArea, params: URLSearchParams, archive: boolean) {
  const url = new URL(
    archive ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast',
  )
  url.search = params.toString()
  if (!archive) url.searchParams.set('models', 'ecmwf_ifs')
  url.searchParams.set('hourly', 'wind_speed_10m,wind_direction_10m,wind_gusts_10m')
  url.searchParams.set('wind_speed_unit', 'kmh')
  return fetchSeries(
    url,
    area,
    {
      wind: ['wind_speed_10m', 'km/h'],
      windDir: ['wind_direction_10m', '°'],
      gust: ['wind_gusts_10m', 'km/h'],
    },
    archive ? 42 : 15,
  )
}

function marine(area: FishingArea, params: URLSearchParams, date: string) {
  const url = new URL('https://marine-api.open-meteo.com/v1/marine')
  url.search = params.toString()
  // ECMWF WAM distinguishes all ten offshore points and returns a much closer
  // cell than default MFWAM around Doha and Khiran. Archives predate this model.
  const older = date < '2021-11-01'
  const wave = date < '2025-12-01' ? 'meteofrance_wave' : 'ecmwf_wam'
  const suffix = older ? '' : '_' + wave
  url.searchParams.set('models', older ? 'era5_ocean' : wave + ',meteofrance_currents')
  url.searchParams.set(
    'hourly',
    older
      ? 'wave_height,wave_direction,sea_surface_temperature'
      : 'wave_height,wave_direction,sea_surface_temperature,sea_level_height_msl',
  )
  return fetchSeries(
    url,
    area,
    {
      wave: ['wave_height' + suffix, 'm'],
      waveDir: ['wave_direction' + suffix, '°'],
      sst: [older ? 'sea_surface_temperature' : 'sea_surface_temperature_meteofrance_currents', '°C'],
      seaLevel: ['sea_level_height_msl_meteofrance_currents', 'm'],
    },
    older ? 55 : 20,
  )
}

/** Construct by timestamp, never by assuming the providers' arrays stay in sync. */
export async function buildForecast(
  area: FishingArea,
  date: string,
  history = false,
  tideProvider: TideProvider = astronomicalTides,
): Promise<Forecast> {
  const count = history ? 1 : 7
  const start = new Date(date + 'T00:00:00+03:00')
  const params = new URLSearchParams({
    latitude: String(area.lat),
    longitude: String(area.lon),
    timezone: 'Asia/Kuwait',
    cell_selection: 'sea',
    start_date: date,
    end_date: kuwaitTime(new Date(+start + (count - 1) * 24 * HOUR)).slice(0, 10),
  })
  const [air, sea] = await Promise.all([
    weather(area, params, history && Date.now() - +start > 7 * 24 * HOUR),
    marine(area, params, date),
  ])
  const astronomy = tideProvider.predict(area.id, date, count)
  let partial = false
  const days: ForecastDay[] = []
  for (let d = 0; d < count; d++) {
    const t = +start + d * 24 * HOUR
    const today = kuwaitTime(new Date(t)).slice(0, 10)
    const noon = new Date(t + 12 * HOUR)
    const { sunrise, sunset } = SunCalc.getTimes(noon, area.lat, area.lon)
    const hours: Hour[] = []
    for (let i = 0; i < 24; i++) {
      const time = kuwaitTime(new Date(t + i * HOUR))
      const wind = air?.rows.get(time)
      const water = sea?.rows.get(time)
      const lunar = astronomy?.hours.get(time)
      const row: Hour = {
        time,
        wind: wind?.wind ?? null,
        windDir: wind?.windDir ?? null,
        gust: wind?.gust ?? null,
        wave: water?.wave ?? null,
        waveDir: water?.waveDir ?? null,
        sst: water?.sst ?? null,
        seaLevel: water?.seaLevel ?? null,
        tide: lunar?.tide ?? null,
        tideDirection: lunar?.tideDirection ?? null,
      }
      if (Object.values(row).some((value) => value == null)) partial = true
      hours.push(row)
    }
    days.push({
      date: today,
      sunrise: Number.isFinite(+sunrise) ? kuwaitTime(sunrise) : null,
      sunset: Number.isFinite(+sunset) ? kuwaitTime(sunset) : null,
      moon: Math.round(SunCalc.getMoonIllumination(noon).phase * 8) % 8,
      hours,
      tide5m: astronomy?.levels.slice(d * 288, (d + 1) * 288),
      tides: astronomy?.events.filter((e) => e.time.startsWith(today)) ?? [],
    })
  }
  return {
    location: area.id,
    updatedAt: new Date().toISOString(),
    days,
    stale: false,
    partial,
    grid: sea?.grid,
    tideSource: astronomy ? tideProvider.name : null,
  }
}
