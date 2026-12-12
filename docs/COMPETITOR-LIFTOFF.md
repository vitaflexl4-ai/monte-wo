# Liftoff — direct competitor analysis and the MONTE WO counter-position

**Research date: 2026-12-12** · Batched research only (no crawling). Labels follow the repository convention:
**verified** = read on Liftoff's own pages or store listings; **reviewer-opinion** = credible third-party review;
**marketing** = vendor claim we could not independently confirm.

Machine-readable entry: [`content/intelligence/competitors.json`](../content/intelligence/competitors.json)
(`competitors[].name === "Liftoff"`), rendered in the Intelligence Command Center's competitor panel.

> Nothing here copies Liftoff's name, artwork, thresholds or code. It records what they do, where they are
> strong, and where MONTE WO's own rules make a defensible different product.

## What Liftoff is

A ranked workout tracker by Liftoff Labs Inc. (Montreal, formerly GymBros): ~4M+ downloads, 4.8★ on the US App
Store *(marketing/reviewer)*. Every logged set becomes a 1–1000 strength rating scaled by bodyweight and sex and
placed on nine ranks — **Wood → Bronze → Silver → Gold → Platinum → Diamond → Champion → Titan → Olympian**
*(verified)*. Ranks roll up to a per-muscle bodygraph and an overall rank; streaks, seasons, quests, leaderboards
and an in-app currency ("eggs") drive retention *(verified)*.

Their published method: Epley estimate `weight × (1 + reps ÷ 30)`, reps capped at 30, calibrated against
**546.7M working sets / 2.65M lifters**, re-fit 2026-08-19, an exercise needs **100,000 logged entries** to earn a
curve *(verified)*.

## Where Liftoff is genuinely strong (be honest about it)

| Strength | Evidence | What it means for us |
| --- | --- | --- |
| One legible ladder, instantly | *(verified)* nine named ranks, 0–100 LP per rank | Our nine ranks must stay this legible — we already own the names and art; keep the ladder front-and-centre |
| Published, versioned standard | *(verified)* dedicated `/research/strength-standards` page with a re-fit cadence | **This is the bar.** A standard nobody can read is a standard nobody trusts. Our DRAFT standards must be published the same way once approved |
| Explicit limits on their own method | *(verified)* states data is self-reported, sample selection-biased, estimates unreliable outside ~2–10 reps, "no referee" | Validates our direction. We can go one step further — see the wedge below |
| Free core, no paywall on ranks | *(verified)* logging, ranks, streaks, leaderboards free | Kills the "our rank is free" claim as a differentiator on its own |
| Retention loop that works | *(verified)* streaks, seasons (3/yr), quests, eggs shop | They win the dopamine game. We should not try to out-dopamine them — we choose a different game (see "deliberately not emulated") |
| Distribution | *(verified)* iOS + Android from one codebase, Apple Watch, Strava | We ship the same one-codebase/three-target shape already; do not let packaging be the excuse |

## Where Liftoff is structurally weak (sourced)

1. **Their rank has no referee — and they say so.** *(verified)* "The data is self-reported. There is no referee, and
   no way to verify form or depth on a logged rep." A rank built on self-reported sets cannot be *proved*, only
   asserted. Their economy (streaks, eggs, leaderboards) is tuned for volume of self-reports, not for correctness.
2. **Uniform formula, uneven coverage.** *(verified)* Epley is applied uniformly, so machine and odd lifts read
   differently than free-weight lifts. Reviewers report **Titan/Olympian-level ranks on "Hex Bar Shrugs" and
   "Glute kickback machine"** that "took like no effort" *(reviewer-opinion)*. Their own website says ranks cover
   **400** exercises while store notes say **500+** — an admitted inconsistency *(verified)*.
3. **High-rep logs are near-meaningless.** With reps capped at 30, `40 lb × (1 + 30/30) = 80 lb` maximum — no rep
   count can lift it higher *(our arithmetic from their published formula; verified formula)*. A reviewer with
   ≤40 lb dumbbells found the rank "based heavily on the weight rather than the reps" *(reviewer-opinion)*.
4. **A streak economy that punishes life.** Streaks break after **three days without a post**; broken streaks come
   back with **Super Restore / Mega Restore / Streak Revive bought with eggs** *(verified)*. Reviewers object
   strongly — "used to work out 3–4× a week… the app still takes away your streak if you don't work out daily"
   *(reviewer-opinion)*. Selling a fix for a self-inflicted penalty is a trust cost.
5. **Not offline-first.** *(verified, vendor's own statement)* AI scanner and cloud sync need a connection.
6. **Onboarding friction.** A reviewer describes ~200 setup questions before the advertised ranking
   *(reviewer-opinion)*; Liftoff's own pricing page advises how to skip the trial screen *(verified)*.
7. **No verification anywhere in the product.** No evidence review, no reviewer, no audit trail, no distinction
   between a claimed and a proven lift *(verified by absence across their features, FAQ and methodology)*.

## The MONTE WO counter-position

**Liftoff tells you your rank. MONTE WO is built so your rank can be proved.**

That sentence is only credible because of rules this repository already enforces in code and tests — not
aspirations:

| Liftoff | MONTE WO (enforced today) |
| --- | --- |
| Self-reported, no referee *(their words)* | **Provisional** vs **MONTE Verified**; verification only from an authorized reviewer who is **not the athlete**; append-only audit; no manual awards (`AGENTS.md`, `server/strength/engine.js`) |
| Standard published on a research page | Standard published **and** the product shows the method's limits **next to your log** (new *Method Check* surface, `apps/mobile/src/NextStep.tsx` → `shared/rank-honesty.js`) |
| 400–600 exercises, ranks on 400–500 | **Four disciplines, four independent standards.** Narrow on purpose: a standard we can defend beats 400 that read like the reviewer's shrug anecdote |
| Streak breaks in 3 days; restores sold | **No streak penalty.** The weekly strip says "not a streak — resting is part of the plan" |
| Rank Calculator limited to a few free uses *(reviewer)* | One-rep-max, percentages, plates, converter, warm-up **free forever**, plus an in-app estimate that states it is an estimate |
| Not offline-first | Device-local record first (`apps/mobile/src/strength-local.ts`, `workout-storage.ts`), account optional |
| Paywalls analytics / long-timeframe charts | No paid tier; history and standards never locked (`docs/COMPETITOR-MATRIX.md` rec. 3) |

### Deliberately NOT emulated

Daily quests as a *requirement*, in-app currency, streak-restore purchases, self-reported global leaderboards, and
"ranks on 400 exercises" breadth. Each of those is Liftoff's moat and our distraction — copying them would import
exactly the incentive to over-report that our verification model exists to remove.

## What shipped in this pass (toward beating Liftoff on the athlete's terms)

1. **Next-step clarity** — `shared/next-action.js`, unit-tested (`tests/next-action.test.js`), rendered on Home,
   the Ranks screen and every discipline screen (`apps/mobile/src/NextStep.tsx`). One explicit next action derived
   from the athlete's own records; never a predicted rank, never an invented target weight.
2. **Minimal-tap recording** — previous performance prefill ("LAST TIME … USE"), one-tap "+ Same set", and a
   1:30 rest timer on the Train screen (`apps/mobile/App.tsx`). The category bar (Hevy/Strong), without copying them.
3. **Method Check** — the honesty differentiator: estimated 1RM, sample depth, range quality and verification state
   shown *beside* the log, computed by `shared/rank-honesty.js` (`tests/rank-honesty.test.js`). This is the feature
   Liftoff's own admissions make valuable, and the one their self-reported model cannot ship without undermining itself.
4. **Weekly practice strip** — a factual "7 of 7 logged" with rest days shown as rest, no streak loss.
5. **This analysis** + a sourced Liftoff entry in the living competitor matrix.

**Honest gaps (not fixed here, not claimed):** no approved thresholds exist, so no MONTE rank can be awarded by
anyone yet — Liftoff's single biggest real advantage is that its ladder is live and ours is DRAFT. Closing that is a
governance act (calibration + independent approval + `RANKING_PUBLISH_ENABLED`), not a code change, and the strategy
below is ordered accordingly.

## How we actually win (sequenced, owner-gated)

1. **Publish a real standard, honestly.** Calibrate the four draft models with a transparent, cited dataset (the
   OpenPowerlifting CC0 ecosystem is the reference this repo already trusts), publish hold-out and bias reports,
   and get a publisher ≠ author. This is the only thing that turns "no referee" from our slogan into our product.
2. **Make Verified the credential.** Provisional ranks are the free on-ramp; MONTE Verified is what a coach, a gym
   or a friend can check. Liftoff has no path to a checked claim; make ours the reason to switch.
3. **Own "narrow and provable".** Four disciplines with real standards + reviewed evidence is a sharper promise
   than 400 half-curves. Say so in the copy, without naming competitors in-app.
4. **Win the offline, $0, no-punishment athlete.** The reviewers complaining about streak loss and lock-in are our
   audience. No currency, no streak tax, no locked history.
5. **Then breadth — never before depth.** Only add a discipline once its standard is approvable; the engine and
   evidence workflow already generalize.

## Source register (all accessed 2026-12-12)

- Liftoff official: `liftoffrank.com`, `/ranked-workout-tracker`, `/research/strength-standards`, `/en/faq`, `/about`
- Google Play listing `com.gymbros.app` (reviews quoted as reviewer-opinion)
- Third-party reviews: `griptapp.com/compare/liftoff-review`, `sensai.fit/blog/liftoff-review`
