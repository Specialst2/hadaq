-- The journal records wall-clock time in Asia/Kuwait, independent of device locale.
create table public.hadaq_trips (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  revision integer not null default 1 check (revision > 0),
  name text not null check (length(btrim(name)) between 1 and 100),
  happened_at timestamp(0) not null check (isfinite(happened_at)),
  location text not null check (length(btrim(location)) between 1 and 80),
  spot text not null default '' check (length(spot) <= 120),
  notes text not null default '' check (length(notes) <= 3000),
  primary key (user_id, id)
);

create table public.hadaq_catches (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  revision integer not null default 1 check (revision > 0),
  trip_id uuid,
  species text not null check (length(btrim(species)) between 1 and 100),
  happened_at timestamp(0) not null check (isfinite(happened_at)),
  location text not null check (length(btrim(location)) between 1 and 80),
  spot text not null default '' check (length(spot) <= 120),
  weight_kg numeric(8,3) check (weight_kg > 0 and weight_kg <= 10000),
  length_cm numeric(6,1) check (length_cm > 0 and length_cm <= 5000),
  bait text not null default '' check (length(bait) <= 100),
  method text not null default '' check (length(method) <= 100),
  notes text not null default '' check (length(notes) <= 3000),
  photo uuid,
  conditions jsonb check (jsonb_typeof(conditions) = 'object' and octet_length(conditions::text) <= 4096),
  primary key (user_id, id),
  unique (user_id, photo),
  -- A trip can only be referenced by its owner. Removing it preserves catches.
  foreign key (user_id, trip_id) references public.hadaq_trips (user_id, id)
    on delete set null (trip_id)
);
create index hadaq_catches_trip on public.hadaq_catches (user_id, trip_id);

alter table public.hadaq_trips enable row level security;
alter table public.hadaq_catches enable row level security;
revoke all on public.hadaq_trips, public.hadaq_catches from public, anon, authenticated;
grant select, insert, update, delete on public.hadaq_trips, public.hadaq_catches to authenticated;

create policy "Owner manages trips" on public.hadaq_trips for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Owner manages catches" on public.hadaq_catches for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- New unique object names instead of overwrites. No public URLs or upserts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hadaq-photos', 'hadaq-photos', false, 3145728, array['image/jpeg']);

-- Keep unrelated broad permissive policies from granting access to this bucket.
create policy "Protect journal photos" on storage.objects as restrictive for all to public
  using (bucket_id <> 'hadaq-photos' or (
    (select auth.uid()) is not null and
    name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}[.]jpg$')
  ))
  with check (bucket_id <> 'hadaq-photos' or (
    (select auth.uid()) is not null and
    name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}[.]jpg$')
  ));
create policy "Read journal photos" on storage.objects for select to authenticated
  using (bucket_id = 'hadaq-photos' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "Add journal photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'hadaq-photos' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "Remove journal photos" on storage.objects for delete to authenticated
  using (bucket_id = 'hadaq-photos' and split_part(name, '/', 1) = (select auth.uid())::text);
