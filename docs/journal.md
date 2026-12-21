# Journal storage

## Local log and backups

If either Supabase setting is missing, My log uses IndexedDB. The browser stores catches, trips and JPEGs by site and profile. Anyone using that profile can read the log. Hadaq requests persistent storage after a save, but the browser may still remove local data.

Use Export before clearing site data, changing devices or enabling accounts. Keep the downloaded UTF-8 JSON file private. It contains all entries and marine estimates in Kuwait time. The `photos` map links each catch's `photo` ID to a JPEG data URL. Enabling accounts opens a separate log. Hadaq leaves existing entries on the device.

## Set up accounts

1. Create a Supabase project with PostgreSQL 15 or later and the standard Auth and Storage schemas. Enable the Data API for `public`. Run [the migration](../supabase/migrations/20261221113319_private_journal.sql) once in the SQL editor. Its policies restrict trips, catches and files in the private `hadaq-photos` bucket to their owners.
2. Enable [email and password authentication](https://supabase.com/docs/guides/auth/passwords), confirmation emails and a production mail service. Set the Site URL and [allowed redirects](https://supabase.com/docs/guides/auth/redirect-urls). Add `/?journal=confirmed` and `/?journal=recovery` to each exact site address, including the development address you use, such as `http://127.0.0.1:3000` or `http://localhost:3000`. Open [email links](https://supabase.com/docs/guides/auth/sessions/pkce-flow) in the browser that requested them.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` before building. Use only the publishable key. Rebuild and serve over HTTPS or a local loopback address.

## What Hadaq stores

Account mode needs a connection. The service worker must never cache Supabase responses. Hadaq resizes photos to at most 1,800 pixels on the long side and encodes them as JPEGs without the original metadata. Downloads require authentication.

Hadaq gives each replacement photo a new name. Database writes and file uploads happen separately. If a connection drops, check for active writes before removing unreferenced files through the Storage API. Deleting a trip keeps its catches.

Forecast requests use the predefined area and day. Hadaq omits account IDs, private spots, notes, photos and exact catch times. Saving again retries missing or stale estimates and keeps the more complete set. Changing the time or area triggers a new lookup.

## Verify access

`npm test` checks journal rules and IndexedDB. It also runs the migration in PGlite with test schemas for Supabase roles, user IDs, buckets and file metadata.

Before release, test two accounts on the hosted project. Check registration, email confirmation, sign-in, recovery and sign-out. Upload, view, replace and delete a photo. Confirm that requests for another user's rows return no data. Check that [private downloads](https://supabase.com/docs/guides/storage/security/access-control) fail for guests and other users. Run the Supabase security advisors.
