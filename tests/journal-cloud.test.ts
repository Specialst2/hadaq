import test from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { cloudStore } from '../src/journal/cloud'
import type { Catch } from '../src/journal/domain'
import { StaleEntry } from '../src/journal/storage'

const uid = crypto.randomUUID()
const row: Catch = {
  id: crypto.randomUUID(),
  revision: 0,
  species: 'hamour',
  location: 'doha',
  happened_at: '2026-05-01T14:50',
  weight_kg: 0.5,
  length_cm: null,
  trip_id: null,
  spot: 'private',
  bait: 'squid',
  method: '',
  notes: '',
  photo: crypto.randomUUID(),
  conditions: null,
}

function setup() {
  // Exercise the real JS SDK with a local HTTP fixture, without any cloud credentials.
  const calls: Request[] = []
  let accepted = true
  const client = createClient('https://journal.invalid', 'fixture', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (input, init) => {
        const req = new Request(input, init)
        calls.push(req)
        const { pathname, searchParams } = new URL(req.url)
        if (pathname.includes('/storage/')) {
          return req.method === 'GET'
            ? new Response(new Blob(['photo'], { type: 'image/jpeg' }))
            : Response.json({ Key: 'fixture' })
        }
        if (req.method !== 'GET') return Response.json(accepted ? [{ id: row.id }] : [])
        if (searchParams.get('select') === 'photo') return Response.json([{ photo: row.photo }])
        if (pathname.endsWith('trips') || searchParams.has('id')) return Response.json([])
        return Response.json([{ ...row, happened_at: row.happened_at + ':00' }], {
          headers: { 'Content-Range': '0-0/1' },
        })
      },
    },
  })
  return {
    store: cloudStore(client, uid),
    calls,
    reject: () => {
      accepted = false
    },
  }
}

test('Cloud SDK adapter requests only account rows and handles Postgres timestamps', async () => {
  const { store, calls } = setup()
  const data = await store.load()
  assert.deepEqual(data.catches, [row])
  assert.equal(calls.length, 2)
  for (const req of calls) assert.equal(new URL(req.url).searchParams.get('user_id'), 'eq.' + uid)
  await store.change(row, 'save', new Blob(['test'], { type: 'image/jpeg' }))
  assert(calls[2].url.includes('/hadaq-photos/' + uid + '/' + row.photo + '.jpg'))
  assert.equal(calls[2].method, 'POST')
  assert.deepEqual(await calls[3].json(), { ...row, user_id: uid, revision: 1 })
  const blob = await store.photo(row.photo!)
  assert.equal(await blob.text(), 'photo')
  assert(!calls[4].url.includes('/public/'))
})

test('Cloud SDK adapter uses optimistic revisions and deletes old photos after commit', async () => {
  const { store, calls, reject } = setup()
  await store.change({ ...row, revision: 1, photo: null }, 'save')
  assert.deepEqual(
    calls.map((r) => r.method),
    ['GET', 'PATCH', 'DELETE'],
  )
  assert.equal(new URL(calls[1].url).searchParams.get('revision'), 'eq.1')
  assert.deepEqual((await calls[2].json()).prefixes, [uid + '/' + row.photo + '.jpg'])
  reject()
  await assert.rejects(store.change({ ...row, revision: 1 }, 'delete'), StaleEntry)
  assert.equal(calls.length, 5)
})
