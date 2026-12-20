# Workout and food sync v2

The app and `migrations/supabase/0003_rebuild_sync_mutations.sql` add opt-in, three-way sync for completed workouts and food entries. The existing account remains the ownership boundary; no sync occurs at sign-in. Plans, routines, water and strength assessments remain device-only.

## Safety and limits

- Sync stores an account-scoped local baseline. A change is propagated only when the other side matches that baseline; otherwise the conflict is retained without overwriting either side. Existing changes made before a v2 baseline exists may require manual review. A conflict-resolution UI is not yet available.
- Cloud updates and deletions use an authenticated compare-and-swap RPC; deletion markers prevent legacy inserts from resurrecting an ID. Unchanged records on another v2 device can be removed after a remote deletion; modified or unconfirmed local records are retained as conflicts.
- The server upgrade must be installed for v2 changes to propagate. If the deletion-marker table is absent, the app uses the prior insert-only sync and explicitly reports that the upgrade is needed. Network/authentication failures do not trigger fallback.
- Lost responses may mean an operation completed. Check both copies before retrying; mutations are conditional and deletion retries are idempotent.
- This is an additive migration, not applied by the app. It derives ownership from `auth.uid()`, retains existing RLS, does not upload data on installation, and contains no credentials. Whole-backup deletion also removes deletion markers.

## Release checks

Before production, verify the target project and migration history, back up data, apply 0003 to a disposable environment first, and test with two real accounts and two devices (including offline edits, account switching, timeouts, delete-backup, and legacy app compatibility). Obtain explicit approval before applying it to production. The supplied PGlite scripts test an isolated PostgreSQL-compatible database, not the production project or device UX:

```
MONTE_PGLITE_MODULE=/path/to/@electric-sql/pglite node scripts/test-sync-mutations.cjs
MONTE_PGLITE_MODULE=/path/to/@electric-sql/pglite node scripts/test-sync-v2-journey.cjs
```

The PGlite package is a test-only external prerequisite, not an app dependency. Run TypeScript, root tests, mobile safety tests and the deterministic web export check as well. Native device and Supabase production tests are still required.
