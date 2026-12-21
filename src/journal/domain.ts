import type { Conditions } from '../marine/model'
import { calendar, clock, type Language } from '../format'

interface Entry {
  id: string
  revision: number
  /** Kuwait local date and time as YYYY-MM-DDTHH:mm */
  happened_at: string
  location: string
  spot: string
  notes: string
}

export interface Trip extends Entry {
  name: string
}

export interface Catch extends Entry {
  species: string
  weight_kg: number | null
  length_cm: number | null
  bait: string
  method: string
  trip_id: string | null
  photo: string | null
  conditions: Conditions | null
}

export type RecordItem = Trip | Catch
export type LogData = { trips: Trip[]; catches: Catch[] }
export type Lang = Language

export function formattedTime(time: string, lang: Lang) {
  return calendar(time, lang, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + clock(time, lang)
}

export function validEntry(entry: RecordItem, now: string, locations: readonly string[]) {
  const date = new Date(entry.happened_at + 'Z')
  const validNumber = (v: number | null, min: number, max: number, step: number) =>
    v === null ||
    (Number.isFinite(v) && v >= min && v <= max && Math.abs(v / step - Math.round(v / step)) < 0.000001)

  if (
    !Number.isFinite(date.valueOf()) ||
    date.toISOString().slice(0, 16) !== entry.happened_at ||
    entry.happened_at < '1900-01-01T00:00' ||
    entry.happened_at > now ||
    !locations.includes(entry.location) ||
    entry.notes.length > 3000 ||
    entry.spot.length > 120
  )
    return false
  if ('name' in entry) return !!entry.name.trim() && entry.name.length <= 100

  return (
    !!entry.species.trim() &&
    entry.species.length <= 100 &&
    validNumber(entry.weight_kg, 0.001, 10000, 0.001) &&
    validNumber(entry.length_cm, 0.1, 5000, 0.1) &&
    entry.bait.length <= 100 &&
    entry.method.length <= 100
  )
}

export function byNewest(a: RecordItem, b: RecordItem) {
  return b.happened_at.localeCompare(a.happened_at)
}

export function countBy(values: string[]) {
  const groups = new Map<string, { name: string; count: number }>()
  for (const text of values) {
    const name = text.trim().replace(/\s+/g, ' ')
    if (!name) continue
    const key = name.toLowerCase()
    const item = groups.get(key)
    if (item) item.count += 1
    else groups.set(key, { name, count: 1 })
  }
  return Array.from(groups.values()).sort((a, b) => b.count - a.count)
}

function leaders(values: string[]) {
  if (values.filter((s) => s.trim()).length < 3) return []
  const sorted = countBy(values)
  return sorted.filter((row) => row.count > 1 && row.count === sorted[0].count)
}

function record(catches: Catch[], field: 'weight_kg' | 'length_cm') {
  let best: Catch | null = null
  for (const item of catches) {
    if ((item[field] ?? 0) > (best?.[field] ?? 0)) best = item
  }
  return best
}

export function summarize({ catches, trips }: LogData) {
  return {
    heaviest: record(catches, 'weight_kg'),
    longest: record(catches, 'length_cm'),
    species: leaders(catches.map((c) => c.species)),
    bait: leaders(catches.map((c) => c.bait)),
    location: leaders(catches.map((c) => c.location)),
    frequency: countBy(catches.map((c) => c.species)).length,
    trips: trips.length,
    catches: catches.length,
  }
}

export function monthCounts(catches: Catch[], year: string) {
  const months = Array<number>(12).fill(0)
  for (const c of catches) {
    if (c.happened_at.slice(0, 4) === year) months[Number(c.happened_at.slice(5, 7)) - 1]++
  }
  return months
}

export function conditionsBy(catches: Catch[], metric: 'wave' | 'wind' | 'sst' | 'tideDirection') {
  const size = { wave: 0.5, wind: 10, sst: 5, tideDirection: 1 }[metric]
  const groups = countBy(
    catches.map((c) => {
      const value = c.conditions?.[metric]
      if (value == null) return ''
      if (value === 'rising' || value === 'falling') return value
      if (typeof value !== 'number' || !Number.isFinite(value)) return ''
      return String(Math.floor(value / size) * size)
    }),
  )
  const total = groups.reduce((sum, row) => sum + row.count, 0)
  return { size, total, groups: total >= 5 && groups.length >= 2 ? groups : [] }
}
