# MONTE WO global product audit and master plan

**Historical audit snapshot:** Audit and proposal only · **Scope:** Repository inventory and focused source review, current working branch `arena/dafcc63b-monte-wo` based on `4a82210bce412357975ab2140c7979e6a0a6a73a`. Existing uncommitted changes predate this audit. No production settings, data, thresholds or application code were changed for this report.

**Later deployment update:** PR #46 deployed the rank-diagram artwork and PR #47 deployed device-only strength assessment logging. Those releases do not publish standards or award ranks. The dated findings below remain a historical snapshot, not a live deployment inventory.

**Product decision:** retain nine existing ranks and the four independent disciplines; use separate male and female reference tables. This is a product policy decision, not evidence that specific thresholds have been calibrated or approved. The owner has directed that thresholds must not be changed without approval. Official competition rankings require defined verification. Payment, attendance, streaks and XP never determine rank.

**Evidence boundary:** This is an inventory of the tracked repository and focused review of critical app, ranking, migrations, config, tests and documentation, not a line-by-line review of all 1,198 tracked files, a penetration test, a live production audit, or a real-device UX study. Findings labeled implemented refer to source behavior, not guaranteed live availability. Liftoff claims are from its own public pages, not independently tested. Some older repository documents conflict with newer source or the conversation's deployment history; use source and current deployment evidence rather than old release statements as proof of present status. Findings based on screenshots are visual observations, not full usability testing.

## 1. Executive assessment

MONTE WO has a substantial local-first training product and a deliberately governed ranking foundation. Its largest strategic gap is not artwork: users cannot yet earn a defensible starting official rank from the four lifts, because the bundled threshold tables are empty and the rebuilt app does not provide an end-to-end public ranking submission and verification experience. The product also has a split identity/data architecture: Supabase accounts and explicit backup coexist with a separate Cloudflare Access/D1 ranking pilot. Global social competition is not a completed connected product.

**Highest priorities**
1. Protect continuity: verify signup email delivery, sync, recovery, deletion and real-device native builds without touching existing user data.
2. Agree and independently approve complete, licensed and calibrated reference tables and exercise/verification rules for each lift before enabling rank awards. The separate-reference-table decision alone supplies no thresholds.
3. Deliver a safe, transparent starting-assessment → qualifying workout → self-reported result → independent verification journey, preserving offline privacy and four separate ranks.
4. Make the core workout loop excellent and accessible before adding global competition, paid services or expensive AI features.
5. Reconcile identity and authoritative ranking ownership before designing cross-region leaderboards at scale.

## 2. Current product audit

| Area | Verified in repository | Missing, limited, or not proven |
|---|---|---|
| App and navigation | Expo Router entry in `apps/mobile/src/app`; four primary tabs Home, Train, Explore, Profile; other routes remain reachable (`(tabs)/_layout.tsx`, `rebuild/explore.tsx`). Same RN code exports web. | Physical iOS/Android and broad assistive-technology testing not performed in this audit. Older rebuild docs still say six tabs. Two native paths coexist: Expo and older Capacitor shell. |
| Workout | Local routines, per-set reps/load, custom plans, programs including Limitless Split, session history and recovery-oriented local persistence (`rebuild/state.tsx`, `screens.tsx`, `shared/workout-archive.js`). | Advanced planning, validated adaptive overload and rich exercise-specific progression need product and technical work; no clinical claims. Do not equate logging with a verified lift. |
| Exercise content | Generated exercise and workout-library assets, organized media and guidance exist; catalog and tests exist (`apps/mobile/src/generated`, `apps/mobile/src/catalog.ts`). | Full coverage, media rights, form accuracy and parity with large competitors not independently audited. Availability differs across entries. |
| Analytics | Local session summaries, estimated 1RM and exercise trends exist (`rebuild/model.js`, `screens.tsx`). | Estimates are not actual tested singles or official ranks. Longitudinal UX, calibration and exports/imports need further verification. |
| Nutrition | Manual meal/water data and food search seams exist; USDA proxy and other source integration depend on configuration (`server/nutrition.js`, `rebuild/nutrition-services.js`). | Remote availability/coverage not rechecked in this audit. AI estimate contract is not evidence of a configured AI provider. |
| Rank identities | Nine rank identities and artwork; squat, bench, deadlift, curl are separate (`apps/mobile/src/generated/ranks.json`, `server/strength/engine.js`). | No approved threshold tables in bundled `content/strength/*-model-draft-1.json`: all have empty `categories` and `estimate: null`. No official rank should be inferred from training. |
| Ranking infrastructure | D1 engine, submission/review/versioning and publication controls exist in source; pilot is feature/config gated (`server/strength`, `migrations/0002_strength_index.sql`). | Current production D1 configuration, live verified results and real review workflow not checked in this audit. Rebuild app rank connection is read-only and separate from Supabase login. |
| Profile and accounts | Supabase email/password, account controls, local themes and explicit sync for selected records are implemented (`rebuild/state.tsx`, `supabase.js`, `migrations/supabase/0002_rebuild_local_sync.sql`). | Conversation records a confirmation email attempt but not delivery. Signup-to-confirm-to-sign-in, actual account deletion and multi-device recovery remain unverified end-to-end. Plan/routine/water and other device settings are not all included in current sync. |
| Notifications | Opt-in local daily native reminder code and permission handling exist (`rebuild/reminders.native.ts`, `reminder-core.js`). | New native build and real-device scheduling, reboot/time-zone/permission behavior not verified. Web is not equivalent. |
| Social/competition | UI contains honest placeholders (`rebuild/explore.tsx`, `screens.tsx`). | Connected clubs, verified competitions, public global rankings, social feed and coach workflows are not established by the inspected rebuild code. |
| UI changes in progress | Working tree contains a rank blueprint and corrected front/back art plus rebuilt web export, developed before this audit. | Uncommitted and not deployed; visual/device verification and full product acceptance remain outstanding. Audit authorization does not authorize their deployment. |

### UX observations and technical debt

- User-provided screenshots showed Front and Back reversed in the deployed experience. Pre-existing working-tree changes swap the actual assets across density variants, but their final device behavior is not yet visually verified.
- The requested rank blueprint should make the source, discipline, status and applicable standard clear. A muscle region can point to a lift, but must not imply an independently measured muscle rank or combined rank.
- The user's screenshots show large tablet layouts and content pushed below the fold. Test iPad split view, portrait and landscape, 320–430px phones, larger text, screen readers, touch targets and keyboard navigation before declaring responsive design complete.
- Separate Supabase and D1 sign-ins create a confusing distinction between an account and a rank profile. Consolidation requires an identity/security design, not simply reusing an ID or weakening Access.
- Repository docs conflict: `docs/product/MONTE-WO-APP-REBUILD.md` describes older six-tab and signup states; `docs/release/ARCHITECTURE.md` and release reports include historical configurations. Establish an owner, date and live-state evidence for operational docs.
- Ranking activity milestones in `rebuild/muscle-tiers.js` use rank-like names despite not being strength ranks. Current working tree adds local-milestone wording; review all remaining surfaces for confusion.
- Native Expo and Capacitor approaches, historical screens and generated exports increase maintenance surface. Inventory dependencies before any retirement; do not delete working routes or assets.

## 3. Liftoff competitive comparison

Liftoff describes 400 ranked exercises, estimated-1RM scoring adjusted for bodyweight and sex, a body map and overall rank; a generator; nutrition scanning; leaderboards; import; and iOS/Android capabilities. These are **vendor claims**, not results of hands-on testing. It states its self-reported sample is selected and has no referee for logged form. [1](https://liftoffrank.com/ranked-workout-tracker) [2](https://liftoffrank.com/research/strength-standards) [3](https://liftoffrank.com/)

| Product dimension | Liftoff's stated offering | MONTE WO evidence / opportunity |
|---|---|---|
| Ranking | Many exercises, estimated set-to-rank loop and overall score. | Four independent lifts and nine own identities. Governed engine exists; approved tables, broad access and end-to-end user flow remain outstanding. Do not copy its overall-rank model. |
| Credibility | Publishes methodology and discloses self-report limits. | Differentiate with inspectable standards, exact provenance, clear self-report vs independently verified statuses, evidence and appeals. No unsupported scientific superiority claim. |
| Training | Generator, routines and history advertised. | Local sets/routines/programs and trends exist; improve on-device continuity, coaching clarity and simple progression. |
| Community | Friends and leaderboards advertised. | Real club, national and global leaderboards not established. Start only with consent, eligibility and moderation policy. |
| Mobility | Watch/Health and imports advertised. | Web and Expo code exist; native distribution and device tests are incomplete. Integrations and import are potential future projects, not a parity claim. |
| Business | Vendor describes free core and optional Pro. | No evidence in inspected rebuild of a completed subscription platform. Paid convenience must never buy higher rank, review priority or leaderboard placement. |

## 4. Gap analysis and scope decisions

**Must preserve:** four independent disciplines and nine identities; workout and nutrition data; explicit opt-in sync; existing routes, exercise guides and artwork; established rank integrity and privacy protections. No payments, streaks or attendance determine ranks.

**Missing before a credible first-rank launch:** (1) approved complete tables per lift, male/female reference category, bodyweight and supported ages; (2) exact movement/gear/attestation rules and safe entry path; (3) explicit estimate vs actual-single policy; (4) user-submitted assessment workflow and audit; (5) independent verification and appeals; (6) production-ready account/identity design; (7) device and accessibility testing; (8) governance and operating capacity. No combined rank is needed to qualify across four independent disciplines.

**Later:** club membership and consent, social graphs and blocking, competition entry/results and correction, national eligibility and anti-fraud policy, geographic rankings, coaching permissions, subscription entitlements, localization and tax/legal compliance. These are proposed, not implemented by this audit.

## 5. Proposed product and technical architecture

- **Client:** retain Expo/React Native with web export; use the current local-first repository and narrowly versioned domain models. Keep live workouts available offline. Explain what is local, what is queued and what is uploaded.
- **Edge:** Cloudflare Pages and existing Functions for same-origin web routing, public catalog and API boundaries; R2 for private evidence and authorized media. Do not add paid systems or turn on services during audit.
- **Identity:** Supabase Auth for athlete accounts is already integrated for backup. The D1 rank pilot uses Cloudflare Access and separate principals. Propose a reviewed identity bridge or migration to one authoritative subject with explicit account linking, step-up auth for reviewers/admins, and no identity matching by email alone. Maintain the existing protections until the replacement is independently tested and approved.
- **Authority:** choose one authoritative write path for rank events; do not dual-write D1 and Postgres as peers. Recommend exploring Postgres as the long-term transactional system for athlete/competition data, while keeping current D1 ranking authoritative until a separately approved, reconciled migration. Client projections are read models, never rank authority.
- **Offline:** retain `Nothing uploads until you choose Sync`. In the future, provide explicit per-category consent and a visible queue, deterministic IDs, idempotency keys, server receipts, bounded batches, retry backoff, tombstones, versioned conflicts and recovery/export. A workout sync must never implicitly submit a ranking claim or evidence. A user can explicitly select a qualifying set and separately confirm submission.
- **Performance:** profile on low-end devices and real networks before optimizations. Use pagination, virtualized lists, appropriately sized images, lazy content, background/resumable uploads, edge-cached public immutable content only, and monitoring for startup time, crash-free sessions, latency and sync failures. Keep private API and evidence out of shared caches.
- **Notifications:** keep local reminders opt-in; only design remote notifications after consent, quiet hours, privacy, device tokens and deletion semantics are specified. No silent pressure or rank progress from reminders.

## 6. Database architecture proposal

This is a target-domain model, **not a migration or claim that these tables are deployed**. The repository's `migrations/supabase/0001_monte_wo.sql` states that broader schema was not applied; `0002_rebuild_local_sync.sql` implements a narrower backup table with own-row read policy and security-definer RPCs. Production state must be checked separately before any future migration.

| Domain | Proposed entities / invariant |
|---|---|
| Identity & privacy | `athletes`, `profile_revisions`, `consents`, `account_links`; immutable classification snapshot per submission, account owner access, explicit public-profile opt-in. Sensitive bodyweight/category data is private by default. |
| Training | `workouts`, `workout_exercises`, `sets`, `programs`, `program_days`, `personal_records`; owner-scoped stable IDs, version, source and correction metadata. Imported training is not verified competition evidence. |
| Standards | `disciplines`, `rank_definitions`, `rulebook_versions`, `model_versions`, `threshold_nodes`, `publications`; four independent tables per category/age/bodyweight node; append-only approved versions and source/license/calibration metadata. |
| Performance | `assessment_claims`, `measurement_snapshots`, `result_calculations`, `rank_events`; record exact input, tested/estimated type, eligibility, model/rule version and reason. Server is authoritative for awards. |
| Verification | `evidence_objects`, `review_assignments`, `review_events`, `appeals`, `audit_events`; private storage, narrow role-based access, no self-review, immutable decision revisions and reversal trail. |
| Competition | `clubs`, `club_memberships`, `events`, `event_entries`, `attempts`, `officials`, `event_results`, `leaderboard_snapshots`; conflict-of-interest rules and reproducible eligibility/standings snapshots. |
| Community & commerce | `profiles_public`, `follows`, `blocks`, `reports`, `moderation_actions`, `plans`, `subscriptions`, `entitlements`; keep billing isolated from rankings and no purchase-based ranking/review advantage. |

**Authorization:** default-deny RLS, `auth.uid()` owner restrictions, least-privilege grants, no service keys in clients, reviewed security-definer functions with fixed search paths and bounded inputs; role/club membership checks server-side. Audit access, cross-tenant tests, backups and restore drills. Reconcile append-only integrity with legal deletion/retention using minimization and documented anonymization/retention policies before launch. Index athlete/date, discipline/status and competition/eligibility; partition only after measured need. Public rankings expose only consented fields.

## 7. Ranking-engine specification: proposed, no thresholds changed

### 7.1 Categories and measurements
- Preserve the order Debitan, Bati, Solid, Fò, Avanse, Mèt, Chanpyon, Titan, Lejand. Each of squat, bench press, deadlift and strict curl has its own rank; no combined rank is required or awarded by this plan.
- Use **separate male and female reference tables**, selected through an explicit, privacy-aware, documented athlete classification procedure. Separate identity/gender display from competitive reference category; define appeals, corrections, eligibility, nonbinary/unclassified participation, minors and supported jurisdictions before launch. Do not silently assign a category or extrapolate outside validated populations.
- Athlete snapshot includes bodyweight, unit, measurement date, age/age band, reference category and measurement provenance. Establish valid ranges, freshness and category boundaries through governance. Exact bodyweight can remain private; avoid collecting unnecessary identity information.
- Show both absolute lifted load and relative context (e.g., load/bodyweight) as descriptive metrics. Do not assume a universal fixed ratio creates fair thresholds across body sizes. A current peer-reviewed competition study found non-linear body-mass effects and cautions on applicability beyond the sampled competitive population. [4](https://link.springer.com/article/10.1186/s40798-026-01111-z)
- Inputs preserve exact kg/lb conversions. True tested single means an actual one-repetition attempt, not proof of a physiological maximum. A multi-rep estimate is labeled estimated, never silently converted into a verified single. Whether and within which rep ranges estimates may award a self-reported rank needs explicit evidence and approval; current bundled models do not permit it.

### 7.2 Four-lift qualification and progression
1. User may choose any discipline first; four independent assessments populate four independent cards. Four-lift onboarding is a checklist, not a combined score or requirement to make a dangerous attempt.
2. User explicitly selects or enters an effort, captures lift/date/load/reps/bodyweight, verifies the exact exercise variation and attests to the published checks. No auto-upload; submission is a separate consented action.
3. Server validates the category/rulebook/version, compares against approved per-discipline thresholds with exact arithmetic, and records result and rank event. Below the lowest threshold is unranked; unsupported inputs remain unsupported. Do not auto-award Debitan for account creation.
4. A later qualifying effort may increase the **self-reported** result for that lift under approved policy. No streak, training volume, paid benefit or manual override can change it. Define correction, expiry and reclassification policy before implementation.
5. Separately, evidence can be submitted for independent review, producing MONTE Verified only after all requirements are satisfied. Show higher self-reported and lower verified results separately; never relabel the former as verified.
6. Next-rank progress uses the published interval and exact measurement. Explain if a review is required, and distinguish distance in load from rank awarded. Never manufacture percentages for unapproved tables.

### 7.3 Verification and governance
- Version technique standards per discipline including bar/variation, range, safety, permissible equipment, attempt date, total weight, bodyweight and attestations; existing proposed rulebooks under `content/strength/` are a starting point, not automatically approved.
- Unedited continuous evidence with identity/date/load and suitable views; secure upload; reviewer access only. Explicit pending, approved, rejected, inconclusive, appeal and revocation paths; no reviewer self-approval or conflict of interest. Review staff and appeal independence are operational requirements, not merely database fields.
- Store model/rulebook/evidence identifiers and revisions with each immutable result. Publication requires independent author/publisher separation, a reviewed exact-version artifact, and tests. Existing D1 code contains such governance patterns; preserve rather than bypass them.
- Before approval: rights and provenance for every source; calibration plan for four exercises and the two reference tables; representation by bodyweight and age, quality controls, athlete-level holdouts, subgroup error, uncertainty, threshold monotonicity and independent review. Strict curl has a particular evidence gap. Competitor data should not be copied or marketed as validated MONTE WO standards without rights and validation.
- Safety: no mandatory maximal test, safe equipment and spotting guidance; users may remain unranked. Estimates and goals are not medical guidance.

## 8. Training, community and competition design

**Training:** durable local workout → start routine → log sets/load/reps → safely save → review PRs and trends → optionally plan next workout. Plans should cite the user's own comparable history and require acceptance. Track exercise variation, set type and equipment to avoid treating incomparable lifts as qualifying. Offer export/import and deterministic conflict handling before large-scale social features.

**Athletes and coaches:** privacy-first profile visibility, consented coach invitations with scoped permissions, revocable access, no coach ability to modify an athlete's official result. Clubs need join/leave flows, administrators, membership history, moderation and geographic identity policy.

**Competitions:** sanction event/rulebook/version; approve officials and conflict disclosures; register athletes and classification; capture independently observed attempts; adjudicate, appeal and publish immutable result snapshots. Define tie-breaking, status, eligibility, duplicate entries, revocation and historical corrections before launch.

**Leaderboards:** club → national → continental → global from eligible verified result projections only; explicitly separate self-reported leaderboards if ever authorized. Filter discipline, reference category, age band, bodyweight or absolute/relative format as approved. Geography requires consent, residency/nationality policy and fair representation; users can participate privately without public listing. No invented overall score. Show version, result date, verification level, opt-out and correction history.

**Commerce:** free access to core rank eligibility and equal review rules. If subscriptions are approved later, restrict entitlements to noncompetitive convenience (for example advanced analytics), with server-authoritative entitlements, platform-compliant purchases and transparent cancellation. No payment can influence standards, rank, verification priority or placement. No service purchases are authorized by this report.

## 9. Security, privacy, scalability and release readiness

| Risk | Evidence / uncertainty | Recommended control |
|---|---|---|
| Account confirmation and recovery | Earlier session observed an account and a recorded confirmation send, not email delivery; SMTP/domain/Resend delivery remain unverified. | End-to-end test a controlled account, delivery status, spam, redirect and password recovery; do not log secrets or disturb user data. |
| Exposed mail credentials | Prior conversation exposed a Resend key and webhook secret; rotation status unknown. | Coordinate rotation with any shared service such as Slumi, update dependent systems securely, and confirm old secrets revoked; never repeat keys in a ticket or chat. |
| Split auth and rank identity | Supabase and Cloudflare Access/D1 are distinct source paths. | Threat-model identity linking, unique subjects, unlink/recovery and reviewer authorization. No identity merge by email alone. |
| Backup and deletion | Source has bounded Supabase RLS/RPC and delete-account edge invocation. Real cross-user isolation, backup restore and actual deletion have not been tested here. | Test with disposable accounts and controlled data, validate permissions/retention and error/timeout behavior; explicitly protect existing data. |
| Rank integrity | Empty models and separate publication/review gates; live bindings unknown. | Preserve independent approval, server authority, immutable versions and anti-self-review checks. Never allow entitlement changes to bypass these. |
| Evidence privacy | D1 API has private evidence design; production bucket and reviewer operations unverified. | Private object storage, upload limits, malware/abuse controls, narrowly scoped authenticated access, retention/deletion and incident response. |
| Dependency and store release | `apps/mobile/security/reviewed-advisories.json` records a historical restricted build exception and `publicReleaseAuthorized: false`. This is not a current vulnerability scan. | Re-run dependency review, upgrade/reassess, and separately approve distribution. Native device builds/reminder behavior must be tested. |
| Scale & cost | No load test or current quotas reviewed. | Set SLOs and per-user quotas, instrument aggregate metrics, exercise load tests and restore drills, stage pagination/cache changes; forecast costs before any purchase. |

Security review is an engineering assessment based on source, not proof of absence of vulnerabilities. Do not disclose tokens, health data or private evidence in logs. Privacy, deletion, child/minor eligibility, data residency and competition/marketing claims require appropriate legal review before regional launch.

## 10. Prioritized roadmap, complexity and dependencies

Estimates are **rough engineering person-weeks**, not commitments; they exclude external approvals, waiting time, localization/legal review, vendor cost and scientific data acquisition. Tasks can overlap where dependencies permit. No implementation is authorized by this document.

| Phase | Outcome | Rough effort | Key dependencies and exit criteria |
|---|---|---:|---|
| P0 · Protect and verify | Device/account journey, delivery diagnostics, rotation coordination, isolated backup/deletion tests, document current deployment; preserve working tree. | 1–3 | Access and test accounts; successful signup → email → sign-in and backup restore evidence, no production data disturbance. |
| P1 · Training excellence | Fast logging, accessible exercise guidance, reliable history/export and transparent local PRs. | 4–8 | UX testing, data format/version, device testing; no auto-sync and no regression of existing routines. |
| P1 · Standards and governance, parallel | Full male/female reference tables, bodyweight/age support, four rulebooks, data rights, independent validation and verification SOPs. | 6–16+ engineering/product; research calendar may be longer | Data and expert access, owner threshold approval, separate independent publisher; compare exact boundaries and document limitations. This is the critical path to official awards. |
| P2 · First-rank journey | Four independent user-controlled assessments and clear self-report/verified progression, transparent next target and evidence/appeal flow. | 6–12 | P0 and approved P1 standards; authoritative identity design, staff and secure evidence; audited end-to-end flow and no payment/attendance influence. |
| P3 · Clubs and verified events | Membership, officials, competitions, moderation, audit and verified club standings. | 8–16 | P2, privacy/legal, staff and anti-abuse controls; reversible pilot and independent adjudication. |
| P4 · National/continental/global | Geography and consent rules, verified eligible leaderboard projections, performance and abuse monitoring. | 8–20 | P3 real data, eligibility/appeals, pagination, privacy and scale tests; no invented overall rank. |
| P5 · Social, coaches and business | Scoped coaching/social, optional subscriptions and localization. | 8–20+ | Consent, moderation capacity, app store/legal policies and explicit business approval; payment independence verified by tests and operational policy. |

### Approval gates and measurable outcomes

- **Before thresholds:** select source licenses and category/age scope; publish candidate tables and review evidence; owner approves exact version; independent technical and domain reviewers validate. Explicit approval of separate male/female references is not approval of any numerical thresholds.
- **Before ranking rollout:** show reproducible tested boundaries, no rank without valid qualifying effort, self-report vs verified separation, reviewer independence, model version and recovery; ensure existing user data survives.
- **Before public competition:** real official workflows, abuse/appeal response capacity, rules for nationality, consent and privacy, equitable access and a monitored pilot.
- **Measures:** workout completion and data recovery success; account confirmation delivery; rank eligibility comprehension; assessment completion and review turnaround; verification overturn/appeal rates; app startup/crash-free rates; accessibility pass rate; no ranked outcome attributable to payment or attendance. Set numerical targets after baseline measurement.

## 11. Evidence and verification notes

- Primary repo: `apps/mobile/src/rebuild/{state.tsx,screens.tsx,model.js,muscle-tiers.js}`, `apps/mobile/src/app/(tabs)/_layout.tsx`, `server/strength/{engine.js,api.js}`, `migrations/0002_strength_index.sql`, `migrations/supabase/{0001_monte_wo.sql,0002_rebuild_local_sync.sql}`, `content/strength/*`, `wrangler.toml`, `apps/mobile/security/reviewed-advisories.json`.
- Earlier on this branch, before this audit, the root suite reported 452 passing and 2 skipped, mobile build-safety reported 70 passing, TypeScript and deterministic web export checks passed. A later small pending-review display change received targeted tests, typecheck and export checks. These are **not** a new execution of all tests during this audit, nor evidence of physical-device validation.
- Existing design work and generated export were left in place; this document does not approve or ship them.
- Liftoff public product claims: [1](https://liftoffrank.com/ranked-workout-tracker), [2](https://liftoffrank.com/research/strength-standards), [3](https://liftoffrank.com/). Evidence on body-mass scaling in competitive powerlifters: [4](https://link.springer.com/article/10.1186/s40798-026-01111-z). Source claims and populations must not be generalized beyond their scope.
