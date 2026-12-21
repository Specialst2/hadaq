import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { StaleEntry, type JournalStore } from './storage'
import type { Catch, RecordItem, Trip } from './domain'

let client: SupabaseClient | undefined
export function connect(url: string, key: string) {
  return (client ??= createClient(url, key, {
    auth: { flowType: 'pkce', detectSessionInUrl: true },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  }))
}

// Do not carry the account ID into exported journal files.
const shared = 'id,revision,happened_at,location,spot,notes'
const catchFields = shared + ',species,bait,method,photo,trip_id,weight_kg,length_cm,conditions'

export function cloudStore(db: SupabaseClient, uid: string): JournalStore {
  const bucket = db.storage.from('hadaq-photos')
  const path = (photo: string) => uid + '/' + photo + '.jpg'

  async function list<T extends RecordItem>(table: string, fields: string): Promise<T[]> {
    // Keyset pagination keeps the whole history even with a low Data API row cap.
    const rows: T[] = []
    for (;;) {
      let query = db.from(table).select(fields, { count: 'exact' }).eq('user_id', uid).order('id').limit(500)
      if (rows.length) query = query.gt('id', rows[rows.length - 1].id)
      const { data, error, count } = await query.overrideTypes<T[], { merge: false }>()
      if (error) throw error
      if (!data.length) return rows
      for (const item of data) {
        // Postgres returns seconds. Our form and model times are minute precision.
        item.happened_at = item.happened_at.slice(0, 16)
        rows.push(item)
      }
      if (count !== null && data.length >= count) return rows
    }
  }

  async function remove(photo: string) {
    try {
      const { error } = await bucket.remove([path(photo)])
      return !error
    } catch {
      return false
    }
  }

  return {
    async load() {
      const [trips, catches] = await Promise.all([
        list<Trip>('hadaq_trips', shared + ',name'),
        list<Catch>('hadaq_catches', catchFields),
      ])
      return { trips, catches }
    },
    async photo(id) {
      const { data, error } = await bucket.download(path(id))
      if (error) throw error
      return data
    },
    async change(entry, action, upload) {
      const table = db.from('species' in entry ? 'hadaq_catches' : 'hadaq_trips')
      const where = { user_id: uid, id: entry.id, revision: entry.revision }
      const photo = 'photo' in entry ? entry.photo : null
      let previous: string | null = null
      if (entry.revision && 'photo' in entry) {
        const { data, error } = await table.select('photo').match(where).maybeSingle()
        if (error) throw error
        if (!data) throw new StaleEntry()
        previous = data.photo
      }

      if (upload && photo) {
        const { error } = await bucket.upload(path(photo), upload, {
          contentType: 'image/jpeg',
          cacheControl: '0',
          upsert: false,
        })
        if (error) throw error
      }

      const row = { ...entry, user_id: uid, revision: entry.revision + 1 }
      const mutation =
        action === 'delete'
          ? table.delete().match(where)
          : entry.revision
            ? table.update(row).match(where)
            : table.insert<typeof row>(row)
      const { data, error, status } = await mutation.select('id').maybeSingle()
      if (error || !data) {
        // Only undo a new upload on a conclusive rejection. A network timeout
        // after commit is ambiguous, and removing the object could lose a photo.
        if (photo && upload && status > 0 && status < 500) await remove(photo)
        throw error ?? new StaleEntry()
      }
      if (previous && (action === 'delete' || previous !== photo)) return remove(previous)
      return true
    },
  }
}
