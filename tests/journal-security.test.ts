import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('Journal policies isolate users, catches, trips and private photo paths', async (t) => {
  // PostgreSQL fixture for the Supabase roles, auth.uid() and storage catalog.
  // Does not exercise hosted authentication or the object storage service.
  const db = new PGlite()
  t.after(() => db.close())
  const [a, b, trip, photo] = Array.from({ length: 4 }, () => crypto.randomUUID())
  await db.exec(`
    create role authenticated;
    create role anon;
    create schema auth;
    create schema storage;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${a}'), ('${b}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text references storage.buckets, name text, primary key (bucket_id, name));
    alter table storage.objects enable row level security;
    grant usage on schema auth, storage to authenticated, anon;
    grant select, insert, update, delete on storage.objects to authenticated, anon;
  `)
  await db.exec(await readFile('supabase/migrations/20261221113319_private_journal.sql', 'utf8'))
  const rows = async (sql: string) => (await db.query(sql)).rows
  assert.deepEqual(await rows("select public from storage.buckets where id='hadaq-photos'"), [
    { public: false },
  ])
  const assume = (id: string) => db.exec(`set role authenticated; set request.jwt.claim.sub = '${id}'`)
  const addCatch = `insert into public.hadaq_catches (trip_id,species,location,happened_at) values ('${trip}','hamour','doha',now())`
  const addPhoto = `insert into storage.objects values ('hadaq-photos','${a}/${photo}.jpg')`
  await assume(a)
  await db.exec(
    `insert into public.hadaq_trips (id,name,location,happened_at) values ('${trip}','day','doha',now()); ${addCatch}; ${addPhoto}`,
  )
  assert.equal((await rows('select * from storage.objects')).length, 1)
  await assert.rejects(db.exec(`update public.hadaq_trips set user_id='${b}'`), /row-level security/)
  await assert.rejects(
    db.exec(`update public.hadaq_catches set user_id='${b}', trip_id=null`),
    /row-level security/,
  )
  await assert.rejects(db.exec('update public.hadaq_catches set weight_kg=-1'), /check constraint/)
  await assume(b)
  await assert.rejects(db.exec(addCatch), /foreign key/)
  await assert.rejects(
    db.exec(
      `insert into public.hadaq_trips(user_id,name,location,happened_at) values ('${a}','bad','doha',now())`,
    ),
    /row-level security/,
  )
  await assert.rejects(db.exec(addPhoto), /row-level security/)
  for (const table of ['public.hadaq_trips', 'public.hadaq_catches', 'storage.objects']) {
    assert.equal((await rows(`select * from ${table}`)).length, 0)
    assert.equal((await rows(`delete from ${table} returning *`)).length, 0)
  }
  assert.equal((await rows("update public.hadaq_catches set location='other' returning *")).length, 0)
  await db.exec(
    "reset role; create policy broad on storage.objects for all using (true) with check (true); set role anon; set request.jwt.claim.sub=''",
  )
  assert.equal((await rows('select * from storage.objects')).length, 0)
  await assert.rejects(db.exec('select * from public.hadaq_catches'), /permission denied/)
  await assert.rejects(db.exec('select * from public.hadaq_trips'), /permission denied/)
  await assume(b)
  assert.equal((await rows('select * from storage.objects')).length, 0)
  await assume(a)
  await db.exec('update public.hadaq_catches set weight_kg=1; delete from public.hadaq_trips')
  assert.deepEqual(await rows('select trip_id, weight_kg::int from public.hadaq_catches'), [
    { trip_id: null, weight_kg: 1 },
  ])
  assert.equal((await rows('delete from storage.objects returning *')).length, 1)
  assert.equal((await rows('delete from public.hadaq_catches returning *')).length, 1)
})
