import { FRESH_MS, HOUR, isValidDate, kuwaitTime, locations, type Forecast } from '@/marine/model'
import { buildForecast } from '@/marine/provider'

// Bound per-instance memory while coalescing parallel requests. Public edge
// caching is an extra optimization, never required to preserve correctness.
const cache = new Map<string, { expires: number; forecast: Forecast }>()
const pending = new Map<string, Promise<Forecast>>()
let windowStart = 0
let requests = 0

function error(status: number) {
  return Response.json(
    { error: status === 400 ? 'Invalid location or date' : 'Forecast unavailable' },
    { status, headers: { 'Cache-Control': 'no-store' } },
  )
}

async function forecast(location: unknown, date?: string) {
  const area = locations.find((a) => a.id === location)
  if (!area) return error(400)
  const now = Date.now()
  const today = kuwaitTime(new Date(now)).slice(0, 10)
  const history = date !== undefined
  if (history && (!isValidDate(date) || date < '1940-01-01' || date >= today)) return error(400)
  const start = date ?? today
  const key = area.id + ':' + start + (history ? ':history' : '')
  const saved = cache.get(key)
  let data = saved?.forecast
  if (!saved || saved.expires <= now) {
    let task = pending.get(key)
    if (!task) {
      if (now - windowStart >= 60_000) {
        windowStart = now
        requests = 0
      }
      if (requests >= 100 || pending.size >= 30) return error(429)
      requests++
      task = buildForecast(area, start, history)
        .then((f) => {
          // On source outages keep an intact response with its original timestamp.
          // Never blend fresh and stale samples under a single "updated at" time.
          if (
            !history &&
            f.partial &&
            saved &&
            !saved.forecast.partial &&
            f.days.every((d) => d.hours.every((h) => h.wind == null) || d.hours.every((h) => h.wave == null))
          ) {
            f = { ...saved.forecast, stale: true }
          }
          const ttl = f.partial || f.stale ? 120_000 : history ? 24 * HOUR : FRESH_MS
          if (cache.size >= 128) cache.delete(cache.keys().next().value!)
          cache.set(key, { forecast: f, expires: Date.now() + ttl })
          return f
        })
        .finally(() => pending.delete(key))
      pending.set(key, task)
    }
    data = await task
  }
  if (!data) return error(503)
  const midnight = Date.parse(today + 'T00:00:00+03:00') + 24 * HOUR
  const seconds = Math.floor(
    Math.min(midnight - Date.now(), FRESH_MS - Date.now() + Date.parse(data.updatedAt)) / 1000,
  )
  const headers =
    history || data.stale || data.partial || seconds <= 0
      ? { 'Cache-Control': 'private, no-store' }
      : { 'Cache-Control': 'public, max-age=0, s-maxage=' + seconds }
  return Response.json(data, { headers })
}

export function GET(request: Request) {
  return forecast(new URL(request.url).searchParams.get('location'))
}

export async function POST(request: Request) {
  if (
    !request.body ||
    Number(request.headers.get('content-length')) > 256 ||
    request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json'
  )
    return error(400)
  // A short JSON lookup. Bound streamed bodies even without Content-Length.
  const reader = request.body.getReader()
  const bytes = new Uint8Array(256)
  let length = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.byteLength > bytes.length) {
        await reader.cancel()
        return error(400)
      }
      bytes.set(value, length)
      length += value.byteLength
    }
    const body = JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)))
    if (typeof body?.date !== 'string') return error(400)
    return forecast(body.location, body.date)
  } catch {
    return error(400)
  }
}
