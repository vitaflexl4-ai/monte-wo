# MONTE WO · Product Roadmap

**Date: 2026-12-12** · Owner: product (Arena agent) · Status of each item says exactly what is true today.

Scoring: **Impact** on the mission (1–5) · **Effort** in agent-days (S ≤ 1, M ≤ 3, L ≤ 8, XL > 8) ·
**Confidence** that it moves the metric.

## North star

> The number of athletes who can **prove** a strength result — not the number who can type one in.

Supporting metrics: sessions saved per active week; % of sessions with at least one top-set improvement;
verified-performance submissions per 100 athletes; 4-week retention of athletes with ≥3 saved sessions.

## Stage 2 — Prioritised backlog

### P0 · Shipped in this pass (do not re-litigate)

| # | Item | Impact | Effort | Success criterion | State |
| --- | --- | --- | --- | --- | --- |
| 1 | Live session with per-set device persistence | 5 | M | A reload mid-session restores every set | **shipped** |
| 2 | Offline sync queue, idempotent retry, honest status | 5 | M | A queue survives offline, drains once, surfaces blocked/rejected | **shipped** |
| 3 | Design system ("The Climb") + primitives | 4 | M | Zero ad-hoc colours/sizes in migrated screens | **shipped for Home/Train/Progress/Debrief** |
| 4 | Progress intelligence: chart, trend, frequency, leaders | 5 | M | Renders only from saved sessions; no rank language | **shipped** |
| 5 | Session debrief with own-history PRs only | 4 | S | ≤1 highlight, explicit "what this is not" | **shipped** |
| 6 | Next-step engine on the new dashboard | 4 | S | One action, derived from records | **shipped (v1)** |
| 7 | Motion: stack animation, gesture back, consistent tab bar | 3 | S | Perceived as an app, not a page | **shipped** |
| 8 | Journey test suite in CI | 4 | M | Logging → reload → finish → progress → offline all green | **shipped (runs in CI)** |

### P1 · Next (highest value, still unblocked)

| # | Item | Impact | Effort | Success criterion |
| --- | --- | --- | --- | --- |
| 9 | ~~Migrate History, Ranks, Discipline, Profile to the design system~~ **PARTIAL** — Ranks, Discipline, Profile, Account (Profile tab), Performance migrated | 4 | M | 5 screens use `ScreenV2` + primitives; Welcome, Library, Reviews, Review, Exercise, MuscleMap and the account-archive screen still v1 |
| 10 | ~~Goal setting that is a commitment, not a badge~~ **SHIPPED** — `shared/goals.js` + `Goals.tsx` | 5 | M | ✅ 13 engine tests; target must exceed your logged best; progress bounded to 100%; no deadline, streak or points |
| 11 | ~~Session templates built from your own history~~ **SHIPPED** — `shared/templates.js` + `repeat one of yours` in Train | 4 | S | ✅ 12 tests; loads are exactly what was logged, labelled "a record, not a recommendation" |
| 12 | **Wearable-free rest timer that survives backgrounding** (local notification) | 3 | S | Timer fires while the app is backgrounded |
| 13 | **Evidence capture flow**: record → attach to a performance → submit for review, with the DRAFT lock shown honestly | 5 | L | First reviewed performance in a pilot device |
| 14 | **Shareable progress card** (image) from a real session — no rank claims unless verified | 4 | M | Shares generated; content stays factual |

### P2 · Needs a decision from the owner

| # | Item | Impact | Effort | Blocker |
| --- | --- | --- | --- | --- |
| 15 | **Authoritative store → Supabase/Postgres** (see analysis below) | 4 | XL | Owner approval + migration plan |
| 16 | Calibrate one discipline's MONTE Standard (OpenPowerlifting CC0 ecosystem as dataset) and take it through independent approval | 5 | XL | Governance, not code |
| 17 | Public registration for accounts | 3 | M | Owner approval (explicitly withheld today) |
| 18 | Coach/club layer (a coach sees an athlete's device-synced record) | 4 | L | Privacy model + consent design |
| 19 | Community comparison **only** across verified performances, opt-in | 3 | L | Needs 16 + 17 |

### Deliberately rejected

- **XP, coins, quests, streak-restore purchases, daily-quest gating.** Liftoff's economy *(verified)* rewards
  volume of self-reports; importing it would corrupt the verification model that is our only moat.
- **Self-reported global leaderboards.** Meaningless without a referee; we would be copying the exact weakness.
- **Ranks on 400 exercises.** A standard we can defend beats 400 that behave like the reviewer's machine-shrug
  anecdote. Breadth only after depth.
- **Notifications that exist to pull users back.** We send a notification only when there is something true to say.

## Stage 2b — Bounded Supabase addition; no wholesale migration

The user authorized a bounded Supabase addition for optional email/password auth and an **explicit, user-triggered**
backup of completed rebuild-app workouts and nutrition entries. Standalone `0002_rebuild_local_sync.sql` is now applied
to the selected project; its RLS table and RPCs exist and the table is empty. The broader `0001_monte_wo.sql` baseline
remains unapplied. Supabase Auth signup is disabled; deployed app config and production redirect URLs are still
outstanding, so no authenticated sync has been exercised and no records were uploaded. The app remains local-first;
signing in does not upload, and D1 remains authoritative for verified strength and audit records. This does not
authorize wholesale history migration, Resend, account-backed plans/social features, or production deployment. See
`docs/release/SUPABASE.md`.

The mission also discusses Supabase/PostgreSQL as a possible authoritative store. Today the authoritative store is
**D1** and it already gives us: authenticated sync, idempotency by workout ID, append-only audit for strength
records, and a zero-cost operating model. Moving it is a genuine engineering project with real risks:

| Factor | D1 + Pages Functions (today) | Supabase/Postgres (proposed) |
| --- | --- | --- |
| Auth | Enrolled-account + PKCE mobile grants, `SecureStore` on device *(verified)* | Supabase Auth + RLS — genuinely better DX for accounts |
| Data integrity | Append-only triggers, exact-rational engine, tests | Postgres constraints — comparable if we bring the same rigor |
| Transactional email | none wired | **Resend is a clear win** (verification, review outcomes) |
| Cost | Free tier, zero budget | Free tier adequate, but a second platform to operate |
| Migration risk | — | Every existing session token, audit row and evidence record |
| RLS | N/A (server-side authorization) | **Requires careful policy design** — a wrong policy is a data breach |

**Longer-term recommendation:** keep verified strength/audit on D1 and introduce Postgres only table-by-table after
security review. The bounded backup described above is the only Supabase product scope authorized here. Goals,
templates, coach links, Resend, social/account plans, a dual-write window, or any move of existing workouts still
require a separate decision; do not infer approval for them from the local backup implementation.

## Stage 2c — What "better than Liftoff" means, measurably

| Dimension | Liftoff *(sourced)* | MONTE WO target |
| --- | --- | --- |
| Can a rank be proved? | No referee (their words) | **Verified** tier from a reviewer who is not the athlete |
| Mid-session app kill | (not documented) | **Zero sets lost** — shipped and test-guarded |
| Offline | Not offline-first (their words) | Session + queue fully offline — shipped |
| Method limits visible | On a research page | **Next to the log** (Method Check) |
| Rest-day penalty | Streak breaks in 3 days; restores sold | **None. "Resting is part of the plan."** |
| Progress insight | Charts (deeper ones Pro) | Chart + trend + frequency + leaders, all free |

---

## Verification status — 2026-12-13

The product journey is now **executed**, not just written. `tests/product-journey-browser.mjs` still needs Playwright
Chromium, which cannot be installed in every environment; to close that gap `tests/product-journey-dom.test.js` runs the
same journey against the real component tree in a DOM via `scripts/dom-harness/`. Writing it found four defects that
static checks and the unrun browser test had missed:

| # | Defect | Effect | Fix |
| --- | --- | --- | --- |
| 1 | "Add an exercise" never added the exercise — it only set an expanded id | The core loop was unreachable: no stepper, no way to log a set | `addExercise()` in `shared/live-session.js` (records a plan, *no* set) + wired into `LiveTrain` |
| 2 | Onboarding state was never persisted | Every launch and every web reload dumped a returning athlete on the splash despite their session being saved | `apps/mobile/src/entered.ts` + restore before the navigator mounts |
| 3 | A resumed session rendered every exercise collapsed | "Resumed where you left off" was a claim the screen did not honour | the last-trained exercise opens by default |
| 4 | The anti-comparison statement was gated behind ≥3 sessions | A new athlete never saw the honesty guard; it was only promised to people who already trusted it | permanent footer on the Progress screen |

Those four would have shipped. That is the argument for executing journeys rather than writing them.

Suites at this commit: unit **357/357**, native 11/11, native-api 6/6, agent-api 12/12, agent-mcp 6/6, webapp 7/7,
dashboard 9/9, `tsc --noEmit` clean, `npm run build` deterministic, `check:webapp` matches (86 files).

---

## P1 item 10 — goals, shipped

Goals are a **commitment**, not a badge. `shared/goals.js` (pure, zero imports, 13 tests) plus `apps/mobile/src/Goals.tsx`
and `montewo.goals.v1` on the device.

The rules that make it honest, each enforced by a test:

| Rule | Why |
| --- | --- |
| A goal needs a lift you have **already logged** | No invented starting point. `no-history-for-exercise` |
| The target must be **above your logged best** | A number you already hit is a record, not a goal. `target-already-met` |
| Progress is computed **only** from saved sets | No estimates, no projections, no predicted dates |
| Progress is **bounded to 100%** | 130% would read as a score |
| Meeting a goal never claims a rank | "Met by a saved training set. A rank still requires a reviewed performance." |
| No deadline, streak, points or reminder | The object's keys are `id, exerciseId, targetG, startG, createdAt` — asserted |
| A goal **below your best is allowed** | An athlete returning from injury may set a conservative number; refusing it would be the app telling them their commitment is wrong |

An empty history reports **"No set logged for this lift yet"**, never 0% — a goal must not look failed because nothing
has been measured.

## P1 item 11 — session templates, shipped

`shared/templates.js` groups saved workouts by their exercise shape, keeps the most recent instance of each shape, and
offers back the sets that were actually logged. `shared/live-session.js` gained `startFromTemplate()`, which creates
the exercises and **zero sets** — a template can never make training appear to have happened.

| Rule | Why it matters |
| --- | --- |
| Every load comes from a workout the athlete saved | Nothing is scaled or "progressed" for them |
| The screen says "a record, not a recommendation" | A template is history, not coaching |
| `Trained 2 times. Last on 2026-11-15.` | Frequency and recency, stated plainly |
| No template without a saved session | The empty state says so; nothing is invented |
| Identity is derived from the shape | A restored template is the same template |
| The label uses the catalogue name | "Bench press", never `bench-press` (a bug the harness caught) |
