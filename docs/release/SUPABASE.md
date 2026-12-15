# MONTE WO — Supabase (PostgreSQL) layer

**Status: designed, authored, tested — NOT DEPLOYED.** No MONTE WO table exists in any database yet. This document
exists so that nothing about that state is ambiguous.

## Why it is not live: a hard account limit, not a decision

I attempted to create a dedicated Supabase project and the API refused:

> The following organization members have reached their maximum limits for the number of active free projects within
> organizations where they are an administrator or owner: **vitaflexl4-ai (2 project limit)**.

The organisation `lsnmlerdbamwwhcodcqf` ("vitaflexl4-ai's Org") already holds two projects:
`flex-ai-auth` (inactive) and `vitaflexl4-ai's Project` (active). I inspected the active project and **it is a
different product** — 55 tables for a personal-finance app (`accounts`, `expenses`, `budgets`, `savings_goals`,
`statement_lines`, …) plus a bible-reading module. Creating MONTE WO tables inside it would mix two products in one
database, one backup policy and one blast radius. I did not do that.

**Options, for the owner to choose (this is a decision I must not make alone):**

| Option | Effect | Cost |
| --- | --- | --- |
| A. Upgrade the org to Pro | a third project appears; MONTE WO gets its own isolated database | paid plan |
| B. Pause/delete `flex-ai-auth` (already INACTIVE) | frees a slot; MONTE WO gets its own project | destroys that project's data if deleted |
| C. Put MONTE WO in the existing active project under an `mw_` schema | no new project | **not recommended** — shared blast radius, shared backups, confusing RLS, two products in one Postgres |

Once a project exists, applying this work is one command and needs no code change:

```sh
supabase link --project-ref <new-ref>
supabase db push            # applies migrations/supabase/0001_monte_wo.sql
```

## What was built

```
migrations/supabase/0001_monte_wo.sql   the schema: 7 tables, 12 policies, 6 functions, 4 triggers
apps/mobile/src/supabase.js             the client boundary (+ supabase.d.ts)
tests/supabase-schema.test.js           11 structural security assertions
tests/supabase-client.test.js            8 client-contract assertions
```

### Design decisions worth defending

1. **The database cannot award a rank.** A workout or a performance is a *claim*. Only a row in `mw_reviews`, written
   by an athlete who is not the claimant, can produce a verified result. This is enforced by a trigger, not by
   application code, so a compromised client cannot grant itself a rank.
2. **Append-only where history matters.** `mw_performances`, `mw_reviews` and `mw_audit` reject `UPDATE` and `DELETE`
   with a trigger. A correction is a new row pointing at the row it corrects via `correction_of`. This matches the
   existing D1 implementation and the repository's append-only rule in `AGENTS.md`.
3. **RLS on every table, scoped to `auth.uid()`.** No policy targets `anon` or `public`. `mw_audit` has RLS enabled
   with **no policies at all**, which denies every client by construction; the only writer is a `SECURITY DEFINER`
   function with a pinned `search_path`.
4. **Integer grams, never floats.** Bodyweight and load are stored as `bigint` grams so a ranking input never drifts.
   Pounds are converted with the exact factor `453.59237`.
5. **Idempotent offline sync.** `mw_save_workout(uuid, …)` takes a client-generated id. An identical re-send returns
   `alreadySaved: true`; a *different* payload under the same id raises a conflict instead of silently overwriting.
   Losing or rewriting an athlete's history is the worst possible outcome, so it is the loudest failure.
6. **Reps are capped at 10 and typed.** A "tested" result must be a single; an "estimated" result must be 2–10 reps.
   Beyond 10 reps an estimate is not credible, so the database will not store one.
7. **Goals are met by saved sets, never by badges.** `mw_goal_progress` computes the real best top set. Its response
   carries the line *"Met by a saved training set. A rank still requires a reviewed performance."*

### Deliberately absent

- XP, coins, quests, streaks-as-rewards — see the rejected list in `docs/product/ROADMAP.md`.
- Public leaderboards and any cross-athlete read path. There is no policy that lets one athlete read another's rows.
- Public registration. Auth is invite/beta only until the owner opens it; RLS does not imply open signup.
- A `profiles` table mirroring `auth.users` for anything public. Athletes are not discoverable.

## Verification without a database

The migration is parsed with the real PostgreSQL grammar (`pglast`) and audited structurally: RLS coverage, absence
of `anon` policies, `auth.uid()` scoping, append-only triggers, the self-review prohibition, `SECURITY DEFINER`
hardening, and the conflict-vs-duplicate behaviour of `mw_save_workout`. **These tests prove the properties, not the
execution.** The first real run against PostgreSQL may still surface a driver-level problem; that is why the file
begins with `begin;` and ends with `commit;`, so a partial apply is impossible.

## Rollback

The migration is one transaction. To reverse it:

```sql
begin;
drop table if exists public.mw_goals, public.mw_audit, public.mw_reviews, public.mw_reviewers,
  public.mw_performances, public.mw_workouts, public.mw_profiles cascade;
drop function if exists public.mw_save_workout(uuid, date, text, jsonb);
drop function if exists public.mw_goal_progress(uuid);
commit;
```

## Secrets

None are in this repository. The client ships only the **public anon key** and the project URL, both injected at
build time (`MONTE_WO_SUPABASE_URL`, `MONTE_WO_SUPABASE_ANON_KEY`). The `service_role` key is never sent to a client
and `apps/mobile/src/supabase.js` actively refuses to transmit anything containing it — a test asserts this.

## Relationship to the existing Cloudflare/D1 backend

Unchanged. The decision in `docs/product/ROADMAP.md` §2b stands: D1 remains the system of record for strength and
audit records; Supabase is introduced for identity (Auth/Resend), goals and templates, and would only become
authoritative for training records after a planned dual-write cutover with parity checks. Nothing here cuts over
anything by itself.
