import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { deviceStore, StaleEntry } from '../src/journal/storage'
import {
  type Catch,
  type Trip,
  conditionsBy,
  countBy,
  monthCounts,
  summarize,
  validEntry,
  formattedTime,
} from '../src/journal/domain'

const fields = {
  id: 'c1',
  happened_at: '2026-02-17T12:00',
  location: 'doha',
  notes: '',
  spot: '',
  revision: 0,
}
const firstCatch: Catch = {
  ...fields,
  species: 'hamour',
  trip_id: null,
  bait: 'Shrimp',
  method: '',
  weight_kg: 0.8,
  length_cm: null,
  photo: null,
  conditions: null,
}
const trip: Trip = { ...fields, id: 'trip1', name: 'Day out' }

test('Validate journal input and Kuwait timestamps', () => {
  const valid = (entry: Trip | Catch) => validEntry(entry, '2026-05-31T00:00', ['doha'])
  assert(valid(firstCatch))
  assert(valid(trip))
  assert(!valid({ ...trip, name: ' ' }))
  assert(!valid({ ...firstCatch, species: ' ' }))
  assert(!valid({ ...firstCatch, location: 'invalid' }))
  for (const weight_kg of [Infinity, NaN, 0, -1, 0.0011, 10001]) {
    assert(!valid({ ...firstCatch, weight_kg }))
  }
  for (const happened_at of ['2026-02-29T00:00', '2026-02-29', '2026-05-31T00:01', 'bad']) {
    assert(!valid({ ...firstCatch, happened_at }))
  }
  assert(valid({ ...firstCatch, weight_kg: 0.001, length_cm: 33.3 }))
  assert.match(formattedTime('2026-12-15T23:15', 'en'), /11:15/)
})

test('Stats and thresholds exclude missing values, honor ties and year boundaries', () => {
  const more = { ...firstCatch, id: 'c2', length_cm: 60, weight_kg: null, bait: ' shrimp ' }
  const last = {
    ...more,
    id: 'c3',
    bait: 'SHRIMP',
    weight_kg: 3,
    length_cm: 37,
    happened_at: '2025-02-12T02:00',
  }
  const list = [firstCatch, more, last]
  const result = summarize({ catches: list, trips: [trip] })
  assert.equal(result.longest, more)
  assert.equal(result.heaviest, last)
  assert.deepEqual(result.bait, [{ name: 'Shrimp', count: 3 }])
  assert.equal(result.location[0].count, 3)
  assert.equal(result.frequency, 1)
  assert.deepEqual(summarize({ catches: [firstCatch], trips: [] }).species, [])
  assert.equal(summarize({ catches: [more], trips: [] }).heaviest, null)
  assert.deepEqual(countBy(['  ', ' Ink ', ' squid', 'ink', 'SQUID']), [
    { name: 'Ink', count: 2 },
    { name: 'squid', count: 2 },
  ])
  assert.deepEqual(monthCounts(list, '2026'), [0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  assert.equal(monthCounts(list, '2025')[1], 1)
})

test('Environmental groupings require five samples in at least two bands', () => {
  const samples = [0, 9, 8, 0, 12, null].map((wind) => ({
    ...firstCatch,
    conditions: { wind } as Catch['conditions'],
  }))
  assert.deepEqual(conditionsBy(samples.slice(0, 4), 'wind').groups, [])
  assert.deepEqual(conditionsBy(samples, 'tideDirection').groups, [])
  assert.deepEqual(conditionsBy(samples, 'wind').groups, [
    { name: '0', count: 4 },
    { name: '10', count: 1 },
  ])
})

test('IndexedDB persists trips and photos, preserves unlinked catches and rejects concurrent edits', async () => {
  const store = deviceStore
  assert.deepEqual(await store.load(), { trips: [], catches: [] })
  const entry = { ...firstCatch, trip_id: trip.id, photo: 'image1' }
  const blob = new Blob(['image'], { type: 'image/jpeg' })
  await assert.rejects(store.change(entry, 'save', blob), StaleEntry)
  await assert.rejects(store.photo('image1'))
  await store.change(trip, 'save')
  const [one] = (await store.load()).trips
  await store.change({ ...one, name: 'Harbor' }, 'save')
  await assert.rejects(store.change(one, 'delete'), StaleEntry)
  await store.change(entry, 'save', blob)
  const { trips, catches } = await store.load()
  assert.equal(trips[0].name, 'Harbor')
  assert.equal(catches[0].trip_id, trip.id)
  assert.equal(await (await store.photo('image1')).text(), 'image')
  await store.change({ ...catches[0], photo: 'image2' }, 'save', blob)
  await assert.rejects(store.photo('image1'))
  await assert.rejects(store.change(catches[0], 'save'), StaleEntry)
  await store.change(trips[0], 'delete')
  const [standalone] = (await store.load()).catches
  assert.equal(standalone.trip_id, null)
  await store.change(standalone, 'delete')
  await assert.rejects(store.photo('image2'))
  assert.deepEqual(await store.load(), { trips: [], catches: [] })
})

test('Catch snapshots never substitute another hour or move with edited locations', async () => {
  const { snapshotFor } = await import('../src/journal/snapshot')
  const full = {
    time: '2026-02-17T12:00',
    wave: 0,
    waveDir: 120,
    wind: 12,
    windDir: 0,
    gust: 14,
    sst: 19,
    seaLevel: null,
    tide: 0,
    tideDirection: 'rising' as const,
    stale: false,
    historical: true,
    source: 'test',
  }
  const withSnapshot = { ...firstCatch, conditions: full }
  assert.equal(await snapshotFor(firstCatch, undefined, async () => full), full)
  assert.equal(
    await snapshotFor(firstCatch, undefined, async () => ({ ...full, time: '2026-02-17T13:00' })),
    null,
  )
  assert.equal(await snapshotFor({ ...firstCatch, location: 'other' }, withSnapshot, async () => null), null)
  assert.equal(await snapshotFor(firstCatch, withSnapshot, async () => null), full)
  const partial = { ...full, sst: null }
  const old = { ...firstCatch, conditions: partial }
  assert.equal(await snapshotFor(firstCatch, old, async () => full), full)
  assert.equal(
    await snapshotFor(firstCatch, old, async () => {
      throw new Error('offline')
    }),
    partial,
  )
})
