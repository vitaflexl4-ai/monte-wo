# MONTE WO · Product Audit

**Date: 2026-12-12** · Author: Arena agent (product owner role) · Scope: the MONTE WO app (`apps/mobile`, exported
to `public/app/web/`), the website, and Liftoff as the direct competitor.

Labels: **verified** = measured in this repository or the vendor's own pages · **reviewer** = third-party review ·
**assumption** = my judgement, stated as such.

## 1. Evidence collected

| Measure | Value | How |
| --- | --- | --- |
| Screens in the app shell | 27 components, 13 stack routes, 5 tabs | `grep` over `apps/mobile/App.tsx` |
| Size of the single app file | 3,113 lines before this pass | `wc -l` |
| Ad-hoc hex colours in `App.tsx` | 36 distinct values | `grep -oE '#[0-9a-f]{6}'` |
| Distinct font sizes | 40 | `grep` over `App.tsx` + `src/*.tsx` |
| Disclaimer-style notices | 30 `<Notice>` blocks; "No rank was awarded" ×4, "DRAFT — NOT OFFICIAL" ×4 | `grep` |
| Persistence of an in-progress workout | **none** — sets lived in React state only | code read |
| Offline upload queue | **none** — sync was a manual per-workout button | code read |
| Trend/insight surface | **none** — History listed raw workouts | code read |

## 2. What is genuinely good (do not break it)

1. **The integrity model is real, not marketing.** Reviewer ≠ athlete, append-only audit, no manual awards, DRAFT
   standards cannot publish — enforced in `server/strength/engine.js` and tests. This is the asset Liftoff cannot
   copy without rebuilding its product *(verified in this repo; Liftoff's own method page confirms it has no referee)*.
2. **Offline-first device records** with a two-slot recovery archive (`shared/workout-archive.js`) — better than
   most competitors document.
3. **Honest states everywhere.** Nothing pretends to have users, ranks or integrations.
4. **Accessibility labelling** on interactive controls.
5. **One codebase, three targets** (iOS, Android, web) that is genuinely the same bundle.

## 3. What makes it feel like a website in a shell (the real problem)

| # | Problem | Evidence | Consequence |
| --- | --- | --- | --- |
| 1 | **A workout is lost if the app closes.** Sets lived in component state; only "Finish & save" persisted. | code read | Fatal for a gym app — phones lock, apps get killed. |
| 2 | **Logging costs too many taps.** One exercise row, one set at a time, no inline repeat, no rest awareness until this pass. | code read | The category bar is 2 taps/set (Hevy, verified). |
| 3 | **Navigation had no motion.** Stack screens had no animation config; tab bar was default-styled. | code read | Reads as a web page, not an app. |
| 4 | **No progress intelligence.** History printed `load × reps` lists. No chart, no trend, no frequency. | code read | The reason people open a tracker on a rest day is missing. |
| 5 | **30 disclaimers beat 3 useful numbers.** Honesty was delivered as warnings rather than as design. | `grep` | Trust fatigue: users stop reading, then stop caring. |
| 6 | **40 font sizes and 36 ad-hoc colours.** No type scale, no token set. | `grep` | Visual inconsistency; each screen looks like a different app. |
| 7 | **Sync was manual per workout** and only if signed in; no queue, no retry, no status. | `server/mobile/api.js` + app | An offline session stayed offline silently. |
| 8 | **Onboarding is a Welcome screen**, not a first win. | code read | No reason to log the first set. |

## 4. Liftoff, read honestly

**Strong** *(verified from liftoffrank.com)*: one legible nine-rank ladder; a **published, versioned standard** with a
re-fit cadence and an explicit limitations section; free core ranks; a retention loop (streaks, seasons, quests).
**Weak** *(verified/reviewer)*: the rank is self-reported with "no referee"; Epley applied uniformly inflates odd
lifts (reviewers report Titan/Olympian on machine shrugs); a 30-rep cap makes high-rep logs meaningless;
streaks break after 3 days and restores are **sold**; not offline-first; a reviewer describes ~200 onboarding
questions. Full sourced detail: `docs/COMPETITOR-LIFTOFF.md`.

**Where I disagree with copying Liftoff:** the temptation is to add more ranks, more exercises, more game. That
imports the incentive to over-report. MONTE WO's only durable advantage is that **a rank can be proved**. The
product should therefore be built as a superb *training tool* whose ceiling is a *credential*.

## 5. Gaps versus the mission (this pass)

| Mission requirement | Before | After this pass |
| --- | --- | --- |
| Offline workout logging, safe sync | device archive only; manual upload | **live session persists every set** + **queue with retry/idempotency** |
| Reliable persistence after close/reopen | ✗ | **✓ session restored on open; workout archive unchanged** |
| Smooth transitions | ✗ default | **✓ platform-aware stack animation, gesture back** |
| Distinctive identity / design system | ✗ | **✓ tokens, type scale, motion, primitives (`src/theme.ts`, `src/design.tsx`)** |
| Progress visualisation + insights | ✗ | **✓ chart, weekly frequency, lift leaders, honest reading** |
| Milestones / PRs | ✗ | **✓ debrief with own-history PRs only** |
| Session feedback | ✗ | **✓ factual debrief, ≤1 highlight, explicit "what this is not"** |
| Auth + session persistence | already strong (`src/api.ts`) | unchanged (verified, not regressed) |
| Installability (manifest/icons/splash) | partial | manifest + PWA verified by tests; icon/splash unchanged |
| Tests for the above | ✗ | **✓ 33 new unit assertions + a browser journey suite** |

## 6. Remaining limitations (stated, not hidden)

- **Supabase backup is schema-ready, not end-to-end live.** The standalone `0002_rebuild_local_sync.sql` schema is
  applied to the selected project; its RLS table and RPCs were verified, with zero backup rows. Public app config is
  not set, and no authenticated sync round-trip has been tested. The broader `0001_monte_wo.sql` baseline remains
  unapplied. D1 remains the verified workout/audit authority; no existing records were moved. See
  `docs/product/ROADMAP.md` §Stage 2b and `docs/release/SUPABASE.md`.
- **No approved thresholds exist**, so no rank can be awarded by anyone yet. That is a governance act.
- The Android **release** build still needs the owner's keystore; debug-signed test builds are the current state.
- The browser journey suite could not be executed in this sandbox (Playwright Chromium cannot be downloaded
  through the allow-listed network). It is wired into CI, where it runs.

## 7. What I would do next, in order

1. Approve the design system as the standard for every remaining screen (History, Ranks, Discipline, Profile are
   still on the old shell).
2. Calibrate and independently approve one discipline's standard → makes the credential real.
3. Configure the selected project's public app values and real redirect origins, then run an authenticated sync round-trip; keep the broader baseline as a separate architecture decision.
4. Ship the store builds with the owner's signing material.
