/** Representative offshore WGS84 forecast points, never suggested fishing spots. */
export interface FishingArea {
  id: string
  en: string
  ar: string
  lat: number
  lon: number
}

export const locations: FishingArea[] = [
  { id: 'kuwait-bay', en: 'Kuwait Bay', ar: 'جون الكويت', lat: 29.44, lon: 47.95 },
  { id: 'doha', en: 'Doha', ar: 'الدوحة', lat: 29.415, lon: 47.82 },
  { id: 'salmiya', en: 'Salmiya', ar: 'السالمية', lat: 29.36, lon: 48.15 },
  { id: 'failaka', en: 'Failaka Island', ar: 'جزيرة فيلكا', lat: 29.385, lon: 48.35 },
  { id: 'fahaheel', en: 'Fahaheel', ar: 'الفحيحيل', lat: 29.09, lon: 48.2 },
  { id: 'khiran', en: 'Khiran', ar: 'الخيران', lat: 28.644, lon: 48.44 },
  { id: 'bnaider', en: 'Bnaider', ar: 'بنيدر', lat: 28.81, lon: 48.37 },
  { id: 'kubbar', en: 'Kubbar Island', ar: 'جزيرة كبر', lat: 29.07, lon: 48.53 },
  { id: 'qaruh', en: 'Qaruh Island', ar: 'جزيرة قاروه', lat: 28.82, lon: 48.74 },
  { id: 'umm-al-maradim', en: 'Umm Al-Maradim Island', ar: 'جزيرة أم المرادم', lat: 28.715, lon: 48.65 },
]

/** All time fields except updatedAt use Kuwait wall time, YYYY-MM-DDTHH:mm. */
export interface Hour {
  time: string
  wave: number | null
  waveDir: number | null
  wind: number | null
  windDir: number | null
  gust: number | null
  sst: number | null
  /** Modeled total sea level including meteorological effects, m vs global MSL. */
  seaLevel: number | null
  /** Astronomical component only, m relative to mean level. */
  tide: number | null
  tideDirection: 'rising' | 'falling' | null
}

export interface TideEvent {
  time: string
  type: 'high' | 'low'
  height: number | null
}

export interface ForecastDay {
  date: string
  sunrise: string | null
  sunset: string | null
  /** Nearest eighth of the lunar cycle, starting with new moon. */
  moon: number
  hours: Hour[]
  tides: TideEvent[]
  /** Signed astronomical heights, at five-minute intervals from Kuwait midnight. */
  tide5m?: number[]
}

export interface Forecast {
  location: string
  updatedAt: string
  days: ForecastDay[]
  stale: boolean
  partial: boolean
  tideSource: string | null
  grid?: { lat: number; lon: number }
}

export interface Conditions extends Hour {
  tideTime?: string
  stale: boolean
  historical: boolean
  source: string
}

/** Wind and waves stay hourly. Tides can turn between the hour and the catch. */
export function sampleTide(day: ForecastDay, time: string) {
  const hour = Number(time.slice(11, 13))
  const minute = Number(time.slice(14, 16))
  const row = day.hours[hour]
  if (!time.startsWith(day.date) || row?.tide == null) return null
  const index = hour * 12 + Math.floor(minute / 5)
  const level = day.tide5m?.[index]
  if (level == null || !Number.isFinite(level)) return null
  const next = day.tides.find((turn) => turn.time > time)
  const previous = day.tides.at(-1)
  const rising = next ? next.type === 'high' : previous ? previous.type === 'low' : null
  const tideDirection: Hour['tideDirection'] =
    rising == null ? row.tideDirection : rising ? 'rising' : 'falling'
  return {
    tide: level,
    tideTime: time.slice(0, 14) + String(minute - (minute % 5)).padStart(2, '0'),
    tideDirection,
  }
}

export const HOUR = 3_600_000
export const FRESH_MS = HOUR / 2

// Kuwait observes UTC+03:00 throughout the year. Avoid interpreting timezone-less
// timestamps in the device zone when travelling or using a UTC server.
export function kuwaitTime(date = new Date()): string {
  return new Date(date.getTime() + 3 * HOUR).toISOString().slice(0, 16)
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const parsed = new Date(date + 'T00:00Z')
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
}
