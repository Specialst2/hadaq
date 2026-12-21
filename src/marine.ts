import {
  FRESH_MS,
  isValidDate,
  kuwaitTime,
  locations,
  sampleTide,
  type Conditions,
  type Forecast,
} from './marine/model'

export * from './marine/model'

const pending = new Map<string, Promise<Forecast>>()
const key = (id: string) => 'hadaq.marine.v1.' + id

// The only data persisted here is public seven-day guidance. Never persist
// journal queries, trip dates or the user's precise fishing spots in this cache.
function validForecast(f: Forecast, id: string, count: number) {
  return (
    f?.location === id &&
    Number.isFinite(Date.parse(f.updatedAt)) &&
    f.days?.length === count &&
    f.days.every(
      (day) =>
        isValidDate(day.date) &&
        day.hours.length === 24 &&
        day.hours.every((hour, i) => hour.time === day.date + 'T' + String(i).padStart(2, '0') + ':00') &&
        Array.isArray(day.tides),
    )
  )
}

function readSaved(id: string): Forecast | null {
  try {
    const forecast: Forecast = JSON.parse(localStorage.getItem(key(id)) || 'null')
    return validForecast(forecast, id, 7) ? forecast : null
  } catch {
    return null
  }
}

function hasWeather(f: Forecast) {
  return f.days.some((day) => day.hours.some((h) => h.wind != null || h.wave != null || h.sst != null))
}

// Pages has no server routes. Only send a predefined offshore point and whole
// day(s) to the providers. Tide calculations run locally with the same model.
async function requestForecast(id: string, date: string, history: boolean): Promise<Forecast> {
  if (process.env.NEXT_PUBLIC_PAGES_PATH) {
    const area = locations.find((a) => a.id === id)
    if (!area) throw new Error('Unknown area')
    const { buildForecast } = await import('./marine/provider')
    return buildForecast(area, date, history)
  }
  const res = await fetch(history ? '/api/forecast' : '/api/forecast?location=' + encodeURIComponent(id), {
    ...(history && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location: id, date }),
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(history ? 8_000 : 9_000),
  })
  if (!res.ok) throw new Error('Forecast unavailable')
  return res.json()
}

export function isExpired(f: Forecast, now = new Date()) {
  const age = +now - Date.parse(f.updatedAt)
  return f.stale || age < -60_000 || age >= (f.partial ? 120_000 : FRESH_MS)
}

async function load(id: string, force: boolean): Promise<Forecast> {
  const today = kuwaitTime().slice(0, 10)
  const saved = readSaved(id)
  const offset = saved?.days.findIndex((d) => d.date === today) ?? -1
  if (!force && saved && offset === 0 && !isExpired(saved)) return saved
  const fallback = saved && offset >= 0 ? { ...saved, stale: true, days: saved.days.slice(offset) } : null
  try {
    const f = await requestForecast(id, today, false)
    if (!validForecast(f, id, 7) || f.days[0].date !== today) throw new Error('Invalid forecast')
    if (fallback && hasWeather(fallback) && !hasWeather(f)) return fallback
    try {
      localStorage.setItem(key(id), JSON.stringify(f))
    } catch {
      /* Storage disabled or full */
    }
    return { ...f, stale: isExpired(f) }
  } catch (error) {
    if (fallback) return fallback
    throw error
  }
}

export async function getForecast(id: string, force = false): Promise<Forecast> {
  if (!locations.some((l) => l.id === id)) throw new Error('Unknown area')
  const current = pending.get(id)
  if (current) return current
  const request = load(id, force).finally(() => pending.delete(id))
  pending.set(id, request)
  return request
}

/** Select the hourly forecast for the actual catch time. Do not substitute the current hour. */
export async function getConditions(id: string, time: string): Promise<Conditions | null> {
  const date = time.slice(0, 10)
  const now = kuwaitTime()
  if (
    !locations.some((l) => l.id === id) ||
    !isValidDate(date) ||
    !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    time > now ||
    date < '1940-01-01'
  )
    return null
  const target = time.slice(0, 13) + ':00'
  const historical = target < now.slice(0, 13) + ':00'
  try {
    let f: Forecast
    if (date === now.slice(0, 10)) {
      f = await getForecast(id)
    } else {
      f = await requestForecast(id, date, true)
      if (!validForecast(f, id, 1)) return null
    }
    const day = f.days.find((day) => day.date === date)
    const hour = day?.hours.find((hour) => hour.time === target)
    if (!day || !hour) return null
    const sources: string[] = []
    if (
      hour.wind != null ||
      hour.wave != null ||
      hour.gust != null ||
      hour.sst != null ||
      hour.seaLevel != null
    ) {
      sources.push(
        date < '2021-11-01'
          ? 'Open-Meteo · ERA5 Ocean (~50 km) / ECMWF'
          : 'Open-Meteo · ECMWF / Copernicus Marine',
      )
    }
    if (f.tideSource && hour.tide != null) sources.push(f.tideSource)
    return sources.length
      ? { ...hour, ...sampleTide(day, time), historical, stale: f.stale, source: sources.join(' · ') }
      : null
  } catch {
    return null
  }
}
