# MONTE WO — Supabase (PostgreSQL) layer

**Status: the bounded backup schema is applied to the selected Supabase project; the app is not configured or deployed to use it yet.** Standalone migration `0002_rebuild_local_sync.sql` is recorded in that project's migration history. Its table, RLS policy, RPCs, and empty row count were verified. Broader migration `0001_monte_wo.sql` remains unapplied. No user records were imported or uploaded. Supabase Auth sign-ups are disabled. This does not yet prove authenticated client sync works.

## What is in this branch

| Artifact | Purpose | Remote status |
| --- | --- | --- |
| `migrations/supabase/0001_monte_wo.sql` | Broader draft schema for profiles, workouts, governed strength records, goals, RLS and audit | Not applied; not required for backup; separate architecture review only |
| `migrations/supabase/0002_rebuild_local_sync.sql` | Standalone additive rebuild-app backup for completed workouts and nutrition entries only | Applied to the selected project; table is empty and no records were synced |
| `apps/mobile/src/supabase.js` | Public-key-only Auth/PostgREST boundary, session helpers and bounded owner-scoped sync calls | Local code only |
| `apps/mobile/src/rebuild/state.tsx` | Local-first state, SecureStore on native, tab-scoped sessionStorage on web, manual merge/sync and cloud-copy deletion | Local code only |
| `server/supabase-config.js` | Same-origin Pages config response containing only the public URL/key and signup-availability flag | Not configured in production |
| `tests/supabase-client.test.js`, `tests/supabase-sync-model.test.js`, `tests/supabase-config.test.js`, `tests/supabase-rebuild-schema.test.js` | Client, merge behavior, public-config and static migration safety contracts | Local tests; not evidence of a live database |

## Project selection and authority boundary

Access to the user-selected Supabase project is now restored. The project is active, the standalone `0002_rebuild_local_sync` migration is recorded, and the live table/RLS/RPC structure was checked. No `0001` objects were created. This setup does not change Slumy.

The existing Cloudflare D1 system remains authoritative for verified strength results and audit history. The `mw_app_sync_records` table is only an optional account backup for the rebuild app's completed workouts and nutrition entries; it does not award ranks or replace D1. The broader `0001_monte_wo.sql` schema is not required by this feature and must not be applied without a separate architecture review and explicit authorization.

## Local-first account and backup behavior

- Workout, nutrition, routine, plan, water and display-name state remains on the device by default.
- Creating an account or signing in does **not** upload local records. An athlete must explicitly choose **Sync workouts and food entries**.
- Sync reads only the signed-in user's rows, validates the returned shapes, restores records with missing IDs locally, then uploads missing local IDs in batches. Existing IDs are never overwritten. Different contents under the same ID are reported as conflicts and left untouched.
- Only completed rebuild-app workouts and nutrition entries are included. Routines, plans, water logs and display name stay local. Food-source provenance is retained with nutrition entries where present.
- Local deletion does not delete the cloud copy. Signing out preserves the cloud copy. **Delete cloud backup** is separately confirmed, deletes only the signed-in user's backup, and leaves device records in place. It is not a sign-in-account deletion request.
- Native auth sessions use Expo SecureStore. Web auth sessions are kept in tab-scoped `sessionStorage`; passwords and profile/provider metadata are not persisted by this adapter. This is not an HttpOnly-cookie design.
- The app uses only a public Supabase publishable key plus the signed-in user's access token. Never put a service-role/secret key in Expo config, browser code, environment bundles, or this repository.

## Registration remains owner-controlled

The Profile screen supports email/password sign-in. New account creation is disabled in both the app and the selected Supabase project's Auth settings. The app flag must be explicitly set to the exact string `MONTE_WO_SUPABASE_SIGNUP_ENABLED=true`, and Supabase Auth sign-ups must also be deliberately enabled before registration can work. The current Auth site URL is `http://localhost:3000` and the redirect allow-list is empty; these need the real app origins before any email-confirmation flow is enabled. The app does not yet implement an email-confirmation deep-link callback, so users may need to return to the app and sign in after confirming.

## Database safety model

`0002_rebuild_local_sync.sql` is standalone and additive; it uses only Supabase's built-in Auth schema and roles. It stores only two record types in a dedicated table. The selected project has the migration recorded, RLS enabled with one owner-scoped SELECT policy, both RPCs present, and zero backup rows. Grant checks confirm anonymous access is denied, authenticated users cannot write/delete table rows directly, and only authenticated users can execute the two RPCs. Per-user behavior has not yet been exercised with a real signed-in account. Its safety boundary is:

1. **RLS is enabled.** Authenticated users may select only their own rows through `auth.uid()`; anonymous access is revoked. There are no direct authenticated insert, update or delete grants.
2. **Writes use narrow RPCs.** The insert-only merge RPC derives the athlete ID from `auth.uid()`, bounds batch/record sizes and payload shapes, is idempotent for identical payloads, and fails on an ID conflict instead of overwriting. The delete RPC has no target-user parameter and deletes only rows owned by `auth.uid()`.
3. **The app cannot mutate the existing governed strength/audit system.** No rank, verified-performance, reviewer, D1, or audit data is synced by this feature.
4. **Remote verification is bounded.** The migration ran; the table, RLS flag, owner SELECT policy, RPC existence, zero row count, and role grants were checked on the selected project. This does not prove PostgREST owner scoping or authenticated RPC behavior; test those with an approved account before announcing availability.

## Remaining app setup

The standalone backup schema is already installed on the selected project. Do not apply `0001_monte_wo.sql` as part of this feature; it is a broader, unused baseline and D1 remains authoritative. If setting up a different Supabase project later, review and apply only `0002_rebuild_local_sync.sql` to that explicitly selected target.

For the **web** app, configure these Cloudflare Pages variables when the deployment owner provides the target environment:

- `MONTE_WO_SUPABASE_URL` — bare `https://<project>.supabase.co` URL.
- `MONTE_WO_SUPABASE_PUBLISHABLE_KEY` — public `sb_publishable_...` key, never a secret/service-role key.
- `MONTE_WO_SUPABASE_SIGNUP_ENABLED` — leave `false` unless public account creation is approved and enabled in Supabase Auth.

`GET /api/supabase/config` returns only those public configuration values (and whether the app should display sign-up); its response is `no-store`. For native app builds, inject the same public values at build time. These deployment values have not been set, so current deployed builds remain device-only. The Supabase Auth site URL still points at localhost and its redirect allow-list is empty; the production app origin is needed before email confirmation or deep-link redirects can be enabled. No service-role key is needed for account or backup requests.

## Verification

Run the client/config/schema contracts and mobile checks locally:

```sh
node --test tests/supabase-client.test.js tests/supabase-sync-model.test.js tests/supabase-config.test.js tests/supabase-rebuild-schema.test.js
npm run typecheck --prefix apps/mobile
npm run test:build-safety --prefix apps/mobile
npm run export:web --prefix apps/mobile
```

The schema tests audit the SQL text and, where the local PostgreSQL grammar parser is installed, parse the migration. The live table/RLS/RPC structure is verified, but this is not an end-to-end sync test. Do not report cloud backup as working until deployment config is set and authenticated owner-scoped read/write/delete behavior has been tested with an approved account.

## Rollback for `0002` only

This is destructive to the optional cloud backup; it does not remove local device records. Use only after confirming the target and accepting that all cloud copies in this table will be erased:

```sql
begin;
drop function if exists public.mw_delete_app_sync_records();
drop function if exists public.mw_sync_app_records(jsonb);
drop table if exists public.mw_app_sync_records;
commit;
```

Do not use this rollback as a substitute for the in-app **Delete cloud backup** action when only one athlete's copy should be removed.
