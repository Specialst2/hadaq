import type { Conditions } from '../marine/model'
import type { Catch } from './domain'

const measurements = ['wind', 'wave', 'sst', 'tide'] as const
const coverage = (value: Conditions) => measurements.filter((key) => value[key] != null).length
export const incomplete = (value: Conditions) => value.stale || coverage(value) < measurements.length

export async function snapshotFor(
  entry: Catch,
  original: Catch | undefined,
  lookup: (id: string, time: string) => Promise<Conditions | null>,
): Promise<Conditions | null> {
  const same = original?.location === entry.location && original.happened_at === entry.happened_at
  const prior = same ? original.conditions : null
  if (prior && !incomplete(prior)) return prior

  // A weak connection shouldn't prevent recording a catch. Keep one coherent
  // source snapshot, and never carry conditions to a different time or area.
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    const next = await Promise.race([
      lookup(entry.location, entry.happened_at),
      new Promise<null>((resolve) => {
        timeout = setTimeout(() => resolve(null), 8500)
      }),
    ])
    if (!next || next.time !== entry.happened_at.slice(0, 13) + ':00') return prior
    if (
      !prior ||
      coverage(next) > coverage(prior) ||
      (prior.stale && !next.stale && coverage(next) === coverage(prior))
    ) {
      return next
    }
    return prior
  } catch {
    return prior
  } finally {
    clearTimeout(timeout)
  }
}
