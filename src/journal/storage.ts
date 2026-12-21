import { openDB, type DBSchema } from 'idb'
import type { Catch, LogData, RecordItem, Trip } from './domain'

export interface JournalStore {
  load(): Promise<LogData>
  photo(id: string): Promise<Blob>
  /** Resolves false only if the row was saved but a removed cloud object needs cleanup. */
  change(entry: RecordItem, action: 'save' | 'delete', upload?: Blob): Promise<boolean>
}

export class StaleEntry extends Error {}

interface JournalDB extends DBSchema {
  catches: { key: string; value: Catch; indexes: { byTrip: string } }
  trips: { key: string; value: Trip }
  photos: { key: string; value: ArrayBuffer | Blob }
}

const open = () =>
  openDB<JournalDB>('hadaq-journal', 1, {
    upgrade(db) {
      db.createObjectStore('trips', { keyPath: 'id' })
      db.createObjectStore('catches', { keyPath: 'id' }).createIndex('byTrip', 'trip_id')
      db.createObjectStore('photos')
    },
  })

let connection: ReturnType<typeof open> | undefined
function database() {
  return (connection ??= open().catch((e) => {
    connection = undefined
    throw e
  }))
}

export const deviceStore: JournalStore = {
  async load() {
    const db = await database()
    const tx = db.transaction(['trips', 'catches'])
    const [trips, catches] = await Promise.all([
      tx.objectStore('trips').getAll(),
      tx.objectStore('catches').getAll(),
      tx.done,
    ])
    return { trips, catches }
  },
  async photo(id) {
    const blob = await (await database()).get('photos', id)
    if (!blob) throw new Error('Missing journal photo')
    return blob instanceof Blob ? blob : new Blob([blob], { type: 'image/jpeg' })
  },
  async change(entry, action, upload) {
    const db = await database()
    // Private WebKit contexts reject IDB Blob writes. Prepare bytes before
    // opening the transaction so no external promise can let it auto-commit.
    const bytes = await upload?.arrayBuffer()
    // Include all three stores to prevent orphaned photos and links, even across tabs.
    const tx = db.transaction(['trips', 'catches', 'photos'], 'readwrite')
    const trips = tx.objectStore('trips')
    const catches = tx.objectStore('catches')
    const photos = tx.objectStore('photos')
    const revision = entry.revision + 1
    try {
      if ('species' in entry) {
        const old = await catches.get(entry.id)
        if ((old?.revision ?? 0) !== entry.revision) throw new StaleEntry()
        if (action === 'delete') await catches.delete(entry.id)
        else {
          if (entry.trip_id && !(await trips.getKey(entry.trip_id))) throw new StaleEntry()
          if (entry.photo && bytes) await photos.add(bytes, entry.photo)
          else if (entry.photo && old?.photo !== entry.photo) throw new StaleEntry()
          await catches.put({ ...entry, revision })
        }
        if (old?.photo && (action === 'delete' || old.photo !== entry.photo)) {
          await photos.delete(old.photo)
        }
      } else {
        const old = await trips.get(entry.id)
        if ((old?.revision ?? 0) !== entry.revision) throw new StaleEntry()
        if (action === 'delete') {
          for (const c of await catches.index('byTrip').getAll(entry.id)) {
            await catches.put({ ...c, revision: c.revision + 1, trip_id: null })
          }
          await trips.delete(entry.id)
        } else await trips.put({ ...entry, revision })
      }
      await tx.done
      return true
    } catch (error) {
      try {
        tx.abort()
      } catch {
        /* The browser may have already aborted the transaction. */
      }
      await tx.done.catch(() => undefined)
      throw error
    }
  },
}
