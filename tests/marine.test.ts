import test from 'node:test'
import assert from 'node:assert/strict'
import { GET, POST } from '../src/app/api/forecast/route'
import {
  FRESH_MS,
  HOUR,
  getConditions,
  getForecast,
  isExpired,
  isValidDate,
  kuwaitTime,
  locations,
  type Forecast,
  type TideEvent,
} from '../src/marine'
import { buildForecast, decodeSeries } from '../src/marine/provider'
import { astronomicalTides } from '../src/marine/tides'
import { UpstreamBudget } from '../src/marine/quota'

const bay = locations[0]
const date = '2026-12-21'

// Synthetic channel values in tests only. Reverse the wind series to exercise
// the time join and keep zero, negative level and missing cases distinct.
function model(url: URL) {
  assert.equal(url.searchParams.get('timezone'), 'Asia/Kuwait')
  assert.equal(url.searchParams.get('cell_selection'), 'sea')
  const day = url.searchParams.get('start_date')
  const n = day === url.searchParams.get('end_date') ? 24 : 168
  const wind = url.hostname !== 'marine-api.open-meteo.com'
  const start = Date.parse(day + 'T00:00:00+03:00')
  const time = Array.from({ length: n }, (_, i) => kuwaitTime(new Date(start + i * HOUR)))
  const raw = {
    latitude: Number(url.searchParams.get('latitude')),
    longitude: Number(url.searchParams.get('longitude')),
    utc_offset_seconds: 10800,
  }
  if (wind) {
    assert.equal(url.searchParams.get('wind_speed_unit'), 'kmh')
    return Response.json({
      ...raw,
      hourly_units: { wind_speed_10m: 'km/h', wind_direction_10m: '°', wind_gusts_10m: 'km/h' },
      hourly: {
        time: [...time].reverse(),
        wind_speed_10m: time.map((_, i) => i % 24).reverse(),
        wind_direction_10m: time.map(() => 315),
        wind_gusts_10m: time.map(() => 30),
      },
    })
  }
  const older = url.searchParams.get('models') === 'era5_ocean'
  const suffix = older ? '' : '_' + url.searchParams.get('models')!.split(',')[0]
  return Response.json({
    ...raw,
    hourly_units: {
      ['wave_height' + suffix]: 'm',
      ['wave_direction' + suffix]: '°',
      sea_surface_temperature_meteofrance_currents: '°C',
      sea_level_height_msl_meteofrance_currents: 'm',
    },
    hourly: {
      time,
      ['wave_height' + suffix]: time.map(() => 0.45),
      ['wave_direction' + suffix]: time.map(() => 0),
      sea_surface_temperature_meteofrance_currents: time.map(() => 24.2),
      sea_level_height_msl_meteofrance_currents: time.map(() => -0.1),
    },
  })
}

test('Kuwait dates do not depend on system timezone and impossible dates are rejected', () => {
  assert.equal(kuwaitTime(new Date('2026-12-31T21:00:00Z')), '2027-01-01T00:00')
  assert.equal(kuwaitTime(new Date('2026-06-30T20:59:50Z')), '2026-06-30T23:59')
  assert.equal(isValidDate('2026-02-29'), false)
  assert.equal(isValidDate('2024-02-29'), true)
  assert.equal(isValidDate('2026-99-99'), false)
})

test('10 locations have distinct offshore points, transitions and 168 harmonic samples', () => {
  assert.equal(locations.length, 10)
  assert.equal(new Set(locations.map((p) => [p.lat, p.lon].join())).size, 10)
  assert.equal(new Set(locations.map((p) => p.id)).size, 10)
  assert.equal(astronomicalTides.predict('not-a-station', date, 7), null)
  for (const area of locations) {
    assert.ok(area.lat > 28.6 && area.lat < 29.6 && area.lon > 47.7 && area.lon < 48.9)
    assert.ok(area.en && area.ar)
    const tide = astronomicalTides.predict(area.id, date, 7)
    assert.ok(tide)
    assert.equal(tide.hours.size, 168)
    assert.ok(tide.events.length > 20)
    const hours = Array.from(tide.hours)
    for (const [i, [time, hour]] of hours.entries()) {
      assert.ok(Number.isFinite(hour.tide))
      const next: TideEvent | undefined = tide.events.find((e) => e.time > time)
      if (next && !tide.events.some((e) => e.time === time)) {
        assert.equal(hour.tideDirection, next.type === 'high' ? 'rising' : 'falling')
      }
      if (i === 0) assert.equal(time, date + 'T00:00')
    }
  }
})

test('EOT20 regressions against independent UTide synthesis and nearby Kuwait Met turn times', () => {
  const tide = astronomicalTides.predict(bay.id, date, 7)!
  // Same coefficients, independently synthesized by UTide for 2026-12-20 21:00 UTC.
  assert.ok(Math.abs(tide.hours.get(date + 'T00:00')!.tide! - -0.034697) < 0.02)
  // Published Shuwaikh time reference 21 Dec 2026. Separate offshore point and datum.
  // https://www.met.gov.kw/forecasts/marine.php#M_TIDAL
  for (const [i, portTime] of ['03:14', '10:11', '14:06', '21:20'].entries()) {
    const event = tide.events[i]
    assert.equal(event.type, i % 2 ? 'high' : 'low')
    const diff = Date.parse(event.time + '+03:00') - Date.parse(date + 'T' + portTime + '+03:00')
    assert.ok(Math.abs(diff) < HOUR)
  }
  assert.ok(tide.events[0].height! < 0)
})

test('model validation discards malformed units, out-of-range values, wrong timezone and distant cells', () => {
  const raw = {
    latitude: bay.lat,
    longitude: bay.lon,
    utc_offset_seconds: 10800,
    hourly_units: { height: 'm', direction: '°', gust: 'mph' },
    hourly: { time: ['a', 'b', 'c'], height: [null, 0, -1], direction: [0, 361, '5'], gust: [12, 11, 10] },
  }
  const decoded = decodeSeries(raw, bay, {
    wave: ['height', 'm'],
    waveDir: ['direction', '°'],
    gust: ['gust', 'km/h'],
  })
  assert.deepEqual(decoded?.rows.get('a'), { waveDir: 0 })
  assert.deepEqual(decoded?.rows.get('b'), { wave: 0 })
  assert.deepEqual(decoded?.rows.get('c'), {})
  assert.equal(decodeSeries({ ...raw, utc_offset_seconds: 0 }, bay, {}), null)
  assert.equal(decodeSeries({ ...raw, longitude: 51 }, bay, {}), null)
  assert.equal(decodeSeries(null, bay, {}), null)
})

test('seven-day provider joins by timestamp and calculates solar/lunar times at the local day', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: URL) => model(url))
  const data = await buildForecast(bay, date)
  assert.equal(data.partial, false)
  assert.equal(data.days.length, 7)
  assert.equal(data.days[6].hours[23].time, '2026-12-27T23:00')
  assert.equal(data.days[0].sunrise, date + 'T06:39')
  assert.equal(data.days[0].sunset, date + 'T16:55')
  assert.equal(data.days[0].moon, 3)
  for (const day of data.days) {
    assert.equal(day.hours.length, 24)
    for (const [i, hour] of day.hours.entries()) {
      assert.equal(hour.wind, i)
      assert.equal(hour.wave, 0.45)
      assert.equal(hour.seaLevel, -0.1)
      assert.equal(hour.sst, 24.2)
    }
  }
})

test('missing tide provider never turns modeled sea level into a tide', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: URL) => model(url))
  const data = await buildForecast(bay, date, false, { name: 'none', predict: () => null })
  assert.equal(data.partial, true)
  assert.equal(data.tideSource, null)
  assert.deepEqual(data.days[0].tides, [])
  const first = data.days[0].hours[0]
  assert.equal(first.seaLevel, -0.1)
  assert.equal(first.tide, null)
  assert.equal(first.tideDirection, null)
})

test('transient weather errors retry once, marine failures leave partial data', async (t) => {
  let weather = 0,
    marine = 0
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    if (url.hostname.startsWith('marine-')) {
      marine++
      throw new Error('offline')
    }
    if (!weather++) return new Response(null, { status: 502 })
    return model(url)
  })
  const data = await buildForecast(bay, date)
  assert.equal(marine, 2)
  assert.equal(weather, 2)
  assert.equal(data.partial, true)
  assert.equal(data.days[0].hours[4].wind, 4)
  assert.equal(data.days[0].hours[4].wave, null)
  assert.ok(data.days[0].tides.length)
})

test('upstream budget has rolling limits and honors Retry-After', () => {
  const quota = new UpstreamBudget()
  for (let i = 0; i < 250; i++) assert.ok(quota.take(0))
  assert.equal(quota.take(59_999), false)
  assert.equal(quota.take(60_000), true)
  quota.pause('45', 60_000)
  assert.equal(quota.take(75_000), false)
  assert.equal(quota.take(105_000), true)
})

test('API validates area and date, coalesces requests, and sends dated responses privately', async (t) => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    calls++
    return model(url)
  })
  const request = (location: string) =>
    GET(new Request('https://localhost/api/forecast?location=' + location))
  const post = (date: string) =>
    POST(
      new Request('https://localhost/api/forecast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, location: bay.id }),
      }),
    )
  assert.equal((await request('invalid')).status, 400)
  assert.equal((await post('2023-02-29')).status, 400)
  assert.equal((await post('2100-01-01')).status, 400)
  assert.equal((await post('x'.repeat(500))).status, 400)
  assert.equal(calls, 0)
  const [r1, r2] = await Promise.all([request(bay.id), request(bay.id)])
  assert.equal(r1.status, 200)
  assert.deepEqual(await r1.json(), await r2.json())
  await request(bay.id)
  assert.equal(calls, 2)
  const history = await post('2024-01-11')
  assert.equal(calls, 4)
  assert.equal(history.headers.get('Cache-Control'), 'private, no-store')
  const body = await history.json()
  assert.equal(body.days.length, 1)
  assert.equal(body.days[0].date, '2024-01-11')
})

test('server preserves last complete retrieval time on outage and checks again after two minutes', async (t) => {
  const start = Date.parse('2026-12-30T05:00:00Z')
  t.mock.timers.enable({ apis: ['Date'], now: start })
  let failures = 0
  t.mock.method(globalThis, 'fetch', async (url: URL) => {
    if (Date.now() === start || !url.hostname.startsWith('marine-')) return model(url)
    failures++
    return new Response(null, { status: 400 })
  })
  const get = () => GET(new Request('https://localhost/api/forecast?location=salmiya'))
  const initial = await (await get()).json()
  assert.equal(initial.stale, false)
  t.mock.timers.tick(FRESH_MS + 1)
  const cached = await (await get()).json()
  assert.equal(cached.stale, true)
  assert.equal(cached.updatedAt, initial.updatedAt)
  assert.equal(cached.days[0].hours[0].wave, 0.45)
  await get()
  assert.equal(failures, 1)
  t.mock.timers.tick(120_001)
  await get()
  assert.equal(failures, 2)
})

test('client reuses a fresh public forecast, keeps stale rows on failure and never leaks across locations', async (t) => {
  const today = kuwaitTime().slice(0, 10)
  const mapped = new Map<string, string>()
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => mapped.get(key),
      setItem: (key: string, value: string) => mapped.set(key, value),
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url: URL | string) => {
    if (url instanceof URL) return model(url)
    if (calls++) throw new Error('offline')
    return Response.json(await buildForecast(bay, today))
  })
  const [a, b] = await Promise.all([getForecast(bay.id), getForecast(bay.id)])
  assert.deepEqual(a, b)
  assert.equal(isExpired(a, new Date(Date.parse(a.updatedAt) + FRESH_MS)), true)
  assert.equal((await getForecast(bay.id)).stale, false)
  assert.equal(calls, 1)
  assert.equal((await getForecast(bay.id, true)).stale, true)
  assert.equal(calls, 2)
  const key = Array.from(mapped.keys())[0]
  const cached: Forecast = JSON.parse(mapped.get(key)!)
  cached.updatedAt = new Date(Date.now() - HOUR).toISOString()
  mapped.set(key, JSON.stringify(cached))
  assert.equal((await getForecast(bay.id)).stale, true)
  assert.equal(calls, 3)
  await assert.rejects(getForecast('doha'))
  await assert.rejects(getForecast('unknown'))
  assert.equal(calls, 4)
  mapped.set(key, 'malformed')
  await assert.rejects(getForecast(bay.id))
})

test('journal receives the correct dated hour and null on invalid dates, unavailable history or mismatched area', async (t) => {
  let requests = 0
  t.mock.method(globalThis, 'fetch', async (url: URL | string, init: RequestInit) => {
    if (url instanceof URL) return model(url)
    assert.equal(url, '/api/forecast')
    assert.equal(init.method, 'POST')
    assert.deepEqual(JSON.parse(String(init.body)), { location: bay.id, date: '2024-04-05' })
    requests++
    if (requests === 2) return Response.json(await buildForecast(locations[1], '2024-04-05', true))
    if (requests === 3) throw new Error('offline')
    return Response.json(await buildForecast(bay, '2024-04-05', true))
  })
  for (const value of ['1939-01-01T00:00', '2024-04-05T25:00', '2100-01-01T02:00', 'not-a-date']) {
    assert.equal(await getConditions(bay.id, value), null)
  }
  assert.equal(requests, 0)
  const time = '2024-04-05T21:58'
  const c = await getConditions(bay.id, time)
  assert.ok(c)
  assert.equal(c.time, '2024-04-05T21:00')
  assert.equal(c.wind, 21)
  assert.equal(c.wave, 0.45)
  assert.equal(c.historical, true)
  assert.equal(c.stale, false)
  assert.ok(c.tide != null && c.tideDirection)
  assert.match(c.source, /EOT20/)
  assert.equal(await getConditions(bay.id, time), null)
  assert.equal(await getConditions(bay.id, time), null)
})

test('a tide turning inside the hour updates the current trend without changing the hourly series', async (t) => {
  const { sampleTide } = await import('../src/marine/model')
  t.mock.method(globalThis, 'fetch', async (url: URL) => model(url))
  const f = await buildForecast(bay, '2026-12-21')
  for (const day of f.days) {
    assert.equal(day.tide5m?.length, 288)
    for (const [i, h] of day.hours.entries()) assert.equal(h.tide, day.tide5m![12 * i])
  }
  const day = f.days[0]
  const low = day.tides.find((e) => e.type === 'low' && e.time.slice(11, 13) === '14')!
  assert.ok(low)
  const before = sampleTide(day, day.date + 'T14:01')
  const after = sampleTide(day, day.date + 'T14:59')
  assert.equal(before?.tideDirection, 'falling')
  assert.equal(after?.tideDirection, 'rising')
  assert.equal(after?.tideTime, '2026-12-21T14:55')
  assert.equal(after?.tide, day.tide5m![14 * 12 + 11])
  assert.equal(sampleTide(day, '2026-12-22T14:59'), null)
  assert.equal(day.hours[14].tideDirection, 'falling')
})
