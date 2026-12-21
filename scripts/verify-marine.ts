// Explicit opt-in to live external services. No production log or user data.
import assert from 'node:assert/strict'
import { HOUR, kuwaitTime, locations } from '../src/marine/model'
import { buildForecast } from '../src/marine/provider'
import { astronomicalTides } from '../src/marine/tides'

const today = kuwaitTime().slice(0, 10)
const start = Date.parse(today + 'T00:00:00+03:00')
const grids = new Set<string>()

for (const area of locations) {
  const f = await buildForecast(area, today)
  assert.equal(f.location, area.id)
  assert.equal(f.days.length, 7)
  const hours = f.days.flatMap((day) => day.hours)
  assert.equal(hours.length, 168)
  assert.ok(f.grid)
  const distance =
    111.2 * Math.hypot(area.lat - f.grid.lat, (area.lon - f.grid.lon) * Math.cos((area.lat * Math.PI) / 180))
  assert.ok(distance < 10, area.id + ' offshore cell is unexpectedly far away')
  const key = f.grid.lat.toFixed(4) + ', ' + f.grid.lon.toFixed(4)
  grids.add(key)
  for (const [i, hour] of hours.entries()) {
    assert.equal(hour.time, kuwaitTime(new Date(start + i * HOUR)))
    for (const [name, value] of Object.entries(hour)) {
      if (name !== 'time' && name !== 'tideDirection') {
        assert.ok(Number.isFinite(value), `${area.id} missing ${name} at ${hour.time}`)
      }
    }
  }
  const turns = f.days.flatMap((day) => day.tides)
  for (const day of f.days) {
    assert.ok(day.sunrise && day.sunset && day.sunrise < day.sunset)
    assert.equal(day.hours.length, 24)
    assert.ok(day.tides.length >= 1)
  }
  assert.equal(f.partial, false)
  console.log(area.id, key, distance.toFixed(1) + ' km', hours.length + ' full rows', turns.length + ' turns')
}
assert.equal(grids.size, locations.length, 'Duplicate wave model cells')

for (const date of [kuwaitTime(new Date(start - 24 * HOUR)).slice(0, 10), '2024-06-03', '2019-06-03']) {
  const f = await buildForecast(locations[0], date, true)
  assert.equal(f.days.length, 1)
  const hours = f.days[0].hours
  assert.equal(hours.length, 24)
  for (const hour of hours) {
    assert.ok(hour.time.startsWith(date))
    assert.ok(hour.wind != null && hour.wave != null && hour.tide != null)
  }
  console.log(
    date,
    'wind, wave, SST, astronomical tide (Kuwait Bay noon)',
    hours[12].wind,
    hours[12].wave,
    hours[12].sst,
    hours[12].tide,
  )
}

if (process.argv.includes('--ports')) {
  // Optional independent check. No dependency on this page or its format in the app.
  // Only compare times. Station height datums differ from the EOT20 zero level.
  const response = await fetch('https://www.met.gov.kw/forecasts/marine.php', {
    signal: AbortSignal.timeout(15_000),
  })
  assert.ok(response.ok)
  const text = await response.text()
  for (const [station, id] of [
    [1, 'kuwait-bay'],
    [2, 'fahaheel'],
  ] as const) {
    const table =
      text
        .split('const stn' + station + 'DataArr = ')[1]
        ?.split(';\r')[0]
        ?.split('\n')[0] ?? ''
    const refs = [
      ...table.matchAll(/new Date\("(\d{4}-\d\d-\d\d) (\d\d:\d\d)"\),value: -?[\d.]+,type: "&([ud])arr;"/g),
    ]
    assert.ok(refs.length, 'Port comparison unavailable')
    const prediction = astronomicalTides.predict(id, refs[0][1], 6)
    assert.ok(prediction)
    const differences = refs.map(([, day, time, dir]) => {
      const t = Date.parse(day + 'T' + time + '+03:00')
      const matches = prediction.events.filter((e) => e.type === (dir === 'u' ? 'high' : 'low'))
      return Math.min(...matches.map((e) => Math.abs(Date.parse(e.time + '+03:00') - t))) / 60_000
    })
    const mean = differences.reduce((a, b) => a + b, 0) / differences.length
    console.log(
      id,
      station === 1 ? 'vs Shuwaikh' : 'vs Shuaiba',
      refs.length,
      'events. Absolute differences (min), mean',
      mean.toFixed(1),
      'max',
      Math.max(...differences),
    )
  }
}
