# MONTE WO — Product experience audit and decision register

**Status:** Owner directions recorded; unresolved details remain blocked. Single-repetition display implemented locally; no deployment authorized.  
**Scope:** Source and configuration review; not a full end-to-end, device, security or legal audit. This document does not authorize changes to ranking calculations, database, deployment or production settings.

## 1. Binding product decisions

- There is **no overall athlete rank**. Squat, Bench Press, Deadlift and Biceps Curl remain four independent Debitan–Lejand rankings. No averaging or aggregation without a separately validated and approved methodology.
- Account identity is the foundation; optional profile fields remain optional. Information is private by default. Members may explicitly select profile information, discipline rankings and verified achievements for publication; email and sensitive measurements must never be exposed.
- Authentication to both systems must not be replaced by matching email addresses. Training estimates, self-reported assessments and verified performances remain separate data types; exercise-name similarity never establishes ranking eligibility. Muscle-session tiers must be clearly distinguished from strength ranks.
- Verification requires continuous unedited video showing the complete attempt and relevant setup, visible load, date and identity linkage, bodyweight/category attestation, and additional angles where required. Only authorized reviewers or administrators may approve; self-approval and automated AI certification are prohibited. A published approved rulebook is required, and uncalibrated thresholds must never generate official ranks.
- Database migrations and production deployment require separate authorization after backup, migration review, testing and security verification. No purchases are authorized. Full end-to-end acceptance remains untested until actually performed.

### Approved decision SD-01 — single-repetition display: `show_both`

For a single-repetition entry, present **Training Estimate** from the existing training calculator and **Assessment Result** from the existing assessment calculation as separate, clearly labeled results. Preserve their separate records, provenance and types. Do not merge, substitute or automatically convert either into the other; name similarity does not confer qualification. No change to calculations, eligibility, thresholds, qualification logic or existing ranking behavior is authorized by this decision.

**Implementation criteria:**
1. Surface the existing training-calculator output and existing assessment-calculation output in independently labeled areas. Show each only when its own legitimate input/record is available; otherwise indicate it is unavailable or not entered. Do not silently create an assessment from a workout or a workout from an assessment. Any side-by-side comparison must not imply the two independent records are the same attempt without reliable explicit provenance.
2. Identify each result's source, units and input/record context; clearly distinguish estimates and self-reported results from verified performance. Existing formulas and rounding remain unchanged.
3. Do not infer eligibility from a matching exercise name, and do not change official rank submission, result, verification, rules, thresholds or calculations.
4. Preserve access to existing data; no migration or automatic upload is authorized by SD-01.

**Acceptance criteria (not yet tested):**
- With independently available single-rep inputs/results, both labels and their correct respective results are visible and understandable; each comes from its own existing calculation and source. A missing assessment or training record shows an honest missing state rather than a fabricated counterpart.
- Recording, editing or deleting either type does not create, mutate, delete or relabel the other. Training exercise aliases do not create assessments or qualifying performances.
- Regression tests compare results, eligibility, thresholds and verified/provisional status against the pre-change behavior, including units, rounding, unsupported populations and below-threshold cases.
- Test narrow and wide layouts, screen-reader labels and persistence on actual supported devices, and report implementation and test outcomes separately.

## 2. Updated implementation audit

| Area | Observed status | Implication |
|---|---|---|
| Identity | Supabase account login and Cloudflare Access/D1 rank pilot are distinct. Name, avatar and most preferences are local. | Account-backed identity and a secure linking/recovery design are needed; do not equate identities by email. |
| Privacy | Local profile data is not a public profile; Supabase backup has owner-scoped read policy. Public granular sharing is not implemented. | A future publication surface requires server-enforced allowlists, explicit consent and revocation. Existing policy metadata is not a substitute for adversarial cross-account testing. |
| Workout | Sets, completed sessions and edits exist locally; active workout is held in application state. | Restart recovery, timer and pause/resume are missing; distinguish implementation from real-device validation. |
| Rank | Local assessment references are self-reported; production rank API reported unavailable during the prior audit. Draft rulebooks and unvalidated local thresholds are not published official standards. | Do not represent references as verified or official. Maintain four independent records and preserve publication/review gates. |
| Single-rep values | `apps/mobile/src/rebuild/model.js` computes training estimates as rounded `load × (1 + reps/30)` for 1–12 reps; `server/strength/personal-reference.js` uses actual load for a tested single and an estimate for multi-rep assessment. | At one rep the training estimate may exceed the entered load, subject to rounding. SD-01 approves separate display, **not a formula change**. Values can come from different records and must not imply they are the same attempt. |
| Training aliases | `screens.tsx` maps several movement names to training estimate groups, including variations not equivalent to the assessment rulebook. | Alias-based summaries remain descriptive training data only, never proof of form, equipment or qualification. |
| Muscle-session tiers | Local tiers use rank-like labels but represent activity, not strength. | Existing distinction is insufficient for a definitive usability judgment; review all surfaces and ensure future presentation cannot be confused with official rank. |
| Backup | `0002_rebuild_local_sync` is present in the most recently inspected production migration history; `0003_rebuild_sync_mutations` was absent. | Production edit/delete sync must not be claimed active. Recheck history immediately before any deployment. |
| Acceptance | Automated checks previously passed on an earlier implementation; no full account-to-rank physical-device journey was performed. | Acceptance remains untested; prior CI is not proof of email delivery, accessibility, real devices, or cross-account isolation. |

## 3. Decision register — approved directions and unresolved details

The owner has approved the directions below. Alternatives retained from the audit are context, not approved substitutes. Unresolved details require relevant product, security, operational or legal approval. No production change is authorized.

### DR-01 — Secure identity linking

**Approved direction:** Keep Supabase and Cloudflare/D1 identities separate until explicitly linked; require authenticated proof of control of both, a secure single-use challenge, explicit identity mapping, audit, and secure recovery/unlinking. Never rely on email matching alone. **Blocked details:** protocol, subject binding, replay/expiry handling, conflict resolution and security review.

**Question:** How can an authenticated Supabase member securely connect an existing Cloudflare/D1 rank identity?

- **A. Dual-session proof:** Require a fresh authenticated session with each provider and have a trusted backend bind immutable provider subject identifiers in a one-to-one link record. *Risk/consequence:* Requires cross-provider callback, replay protection, server-side verification, audit, support for expired sessions and a carefully scoped linking service; two sign-ins create friction. Email may help a member find an account but never proves ownership.
- **B. Separately reviewed identity federation:** Make an approved identity provider authoritative for both services, mapping verified immutable subjects through the existing rank authorization boundary. *Risk/consequence:* Potentially smoother ongoing use but a larger authentication migration, provider dependency, legacy-account reconciliation and new attack surface. Existing Access/reviewer controls must not be weakened.
- **C. Leave systems separate:** No identity link and separate sign-ins. *Risk/consequence:* Lowest immediate integration risk; fragmented experience and no unified account-backed rank profile.

**Approval needed:** identity authority, unique-link constraints, reauthentication and conflict handling; security review and two-account authorization tests. Do not merge by email.

### DR-02 — Account recovery and unlinking

**Approved direction:** Provide secure recovery and unlinking with audit records. **Blocked details:** recovery proof, authorization, dispute handling, notifications and retention.

**Question:** How can users recover access or unlink identities without transferring another athlete's rank?

- **A. Dual reauthentication for unlink/relink:** Require recent authentication to both identities, revoke the link and log the change. *Risk/consequence:* Strong possession check but excludes users who lost one account; needs session expiry and race handling.
- **B. Manual recovery:** Authorized support reviews a documented, independent proof process, with separate approver, audit, cooling-off/notifications and dispute handling. *Risk/consequence:* Staff cost, social engineering and privacy risk; proof, retention and appeal rules need approval. Never fall back to email equality alone.
- **C. No recovery link changes without both identities:** Retain separate records until both can be authenticated. *Risk/consequence:* Reduces takeover paths but can leave legitimate athletes unable to link old results.

**Approval needed:** recovery proof and roles, notification, data ownership after unlink, cooldown, audit retention and dispute process. Password-reset email delivery and session revocation must be tested separately.

### DR-03 — Profile publication and discovery

**Approved direction:** Private by default; individual eligible-field choices; private and unlisted shareable links; discovery requires a separate explicit opt-in. Revocation must remove public access. **Blocked details:** eligible field list, endpoint and cache revocation guarantees, abuse controls and consent UX. Email and sensitive measurements are never public.

**Question:** Which fields can a member publish, and how can others find them?

- **A. Private by default; explicit unlisted share link:** Per-field server-side allowlist with revocation. *Risk/consequence:* Link can be forwarded, indexed or cached unless designed against it; token rotation and cache invalidation required.
- **B. Private by default; opt-in discoverable profile:** Separate discovery consent and per-field publication, with user-controlled unpublish. *Risk/consequence:* Greater exposure, indexing, scraping and moderation burden; a published value can be copied and cannot be recalled from third parties.
- **C. No public profile yet:** Keep sharing disabled until permissions and authorization tests are ready. *Risk/consequence:* Safest interim option but no sharing feature.

**Approval needed:** shareable field allowlist (including each individual discipline and each verified achievement), link/discovery visibility, revocation/caching and whether discoverability is separately opt-in. Emails and sensitive measurements are never public. Enforce views and permissions server-side; client toggles alone are insufficient.

### DR-04 — Reviewer appointment and conflicts

**Approved in principle:** Authorized administrators appoint reviewers; reviewers cannot approve their own submissions or cases with conflicts of interest. Detailed policy and security review remain blocked.

**Question:** Who appoints and supervises authorized reviewers/admins, and how are conflicts handled?

- **A. Centrally appointed reviewers:** Named administrators grant and revoke least-privilege roles; log grants and review events. *Risk/consequence:* Clear accountability but staff bottlenecks and concentration of privilege.
- **B. Delegated appointments with oversight:** Scoped administrators appoint reviewers under audited central rules. *Risk/consequence:* Scales better but increases inconsistent authorization and conflict-of-interest risk.
- **C. No reviewer appointments yet:** Keep verified submissions unavailable. *Risk/consequence:* No false verification, but no official verification experience.

**Approval needed:** appointment and revocation authority, training, separation of duties, conflicts beyond prohibited self-approval, escalation and ongoing access review. Existing role and self-approval code must be validated end to end before reliance.

### DR-05 — Appeals and corrections

**Approved in principle:** An independent appeal process is required. Exact process, roles and policy require final confirmation before implementation.

**Question:** How can rejected, flagged or later-disputed results be challenged or corrected?

- **A. Independent second review:** An authorized reviewer who did not make the original decision examines the appeal and records an auditable decision. *Risk/consequence:* Independence and traceability, but needs sufficient trained staff and a defined standard of review.
- **B. Review panel:** Multiple authorized reviewers make the decision. *Risk/consequence:* More checks but longer turnaround, operational cost and governance complexity.
- **C. Defer verified submissions:** Do not enable them until an appeal process exists. *Risk/consequence:* Safest until operations are ready, but delays verified results.

**Approval needed:** appeal windows, grounds, independence, evidence revisions, decisions, notification, revocation/correction and historical record treatment. No new evidence requirement is approved by these options.

### DR-06 — Evidence storage and retention

**Approved in principle:** Evidence must remain separate from training estimates and self-reported assessments. Exact policy, retention/deletion periods and privacy implications require proposed policy and final confirmation before implementation.

**Question:** How long is sensitive evidence retained and who may access or delete it?

- **A. Fixed retention with documented deletion:** Private access-controlled objects, auditable access and deletion at an approved deadline. *Risk/consequence:* Lower exposure but may limit later appeals and auditability.
- **B. Purpose-based retention:** Different approved periods for pending, rejected, appealed and verified cases, with legal holds where required. *Risk/consequence:* Better alignment to operational needs but more complex implementation and risk of inconsistent deletion.
- **C. No evidence collection until policy is approved:** *Risk/consequence:* Avoids premature collection and exposure; verified submissions remain unavailable.

**Approval needed:** exact periods, purpose, jurisdiction, encryption/access, storage location, user deletion/export, backups, legal holds and incident response, with legal review where appropriate. Existing upload size/format in code is not approval of a broader evidence policy.

### DR-07 — Published exercise rulebooks and threshold versions

**Approved in principle:** Each discipline requires an explicit published version-controlled rulebook and explicitly mapped, approved variations. Exact existing versions and proposed changes must be presented for review before publication; do not invent evidence requirements, angles or qualifying standards.

**Question:** Which exact exercise versions, categories and calibrated threshold models can be published?

- **A. Independently review and publish versioned rulebooks and calibrated models:** Document each exact version, movement, equipment and required views; validate source rights, population, calibration and fairness; preserve independent publication and review gates. *Risk/consequence:* Supports defensible official results but needs domain expertise, research, permissions and time. Owner approval of local reference numbers alone does not validate them.
- **B. Keep existing drafts and local self-reported references only:** *Risk/consequence:* No fabricated official results, but official qualification and verified rank remain unavailable.
- **C. Amend drafts for review as new versions:** *Risk/consequence:* Can resolve ambiguities but changes technique or eligibility and requires separate approval and independent review; never silently revise existing published versions.

**Current source versions (all `draft-1`, not published):**
- `squat-standard-draft-1`: barbell back squat; `raw-barbell`.
- `bench-standard-draft-1`: paused barbell bench press; `raw-barbell`.
- `deadlift-standard-draft-1`: conventional deadlift; `raw-barbell`.
- `curl-standard-draft-1`: wall-strict straight-bar curl; `straight-bar`.

The exact existing check text is in the four `content/strength/*-standard-draft-1.json` files. **Proposed rulebook changes for approval: none yet**; exact textual diffs, additional-angle triggers, supported populations, approved variation mappings, model calibration and publication authority still need domain review. Training exercise aliases are not approved mappings. Existing approved baseline evidence requirements in section 1 are not superseded.

### DR-08 — Single-repetition discrepancy

**Resolved:** SD-01 approves `show_both` with the safeguards and acceptance criteria in section 1. It does not approve changing either calculation.

**Separate future question:** Should the training calculator's one-rep formula ever change?
- **A. Retain current formulas and explain the difference:** *Risk/consequence:* Preserves historical behavior but requires clear labeling to avoid suggesting the higher estimate is the actual lift.
- **B. Propose a revised training-only display/calculation:** *Risk/consequence:* May reduce confusion but changes historical comparisons and requires explicit approval, regression and migration/compatibility review; it must not alter ranking eligibility.
- **C. Defer further calculation decisions:** *Risk/consequence:* Keeps behavior stable while SD-01 proceeds as a display-only decision.

No formula modification or rank change is approved. The exact placement and comparison interaction for independently recorded results remain a design decision subject to SD-01's no-conversion safeguard.

### DR-09 — Backup, migration and production rollout

**Approved gates:** Verified backup; schema/migration review; disposable-environment testing; security/access-control review; data-integrity and rollback testing; full end-to-end acceptance testing. Production requires separate explicit authorization after gates.

**Question:** What is the safest authorized path to activate production sync and future account features?

- **A. Staged additive rollout:** Verify project and current schema/history; obtain and verify a restorable backup; review migration and rollback; test disposable Supabase plus two real test accounts and devices, legacy compatibility, offline changes, account switching, retries and deletion; perform cross-account/security checks; obtain separate approval; monitor and verify production. *Risk/consequence:* Longer rollout and operational coordination; reduces but does not eliminate data loss or privacy risk.
- **B. Continue current insert-only backup:** No migration. *Risk/consequence:* No new database change, but edits/deletions do not propagate through v2 and conflicts can require manual handling.
- **C. Disable or defer new sync behavior:** *Risk/consequence:* Avoids reliance on unverified mutation behavior but reduces functionality; any production configuration change still needs authorization.

**Approval needed:** backup/restore owner and evidence, staging environment, migration and rollback plan, test accounts/devices, security signoff, deployment window and separate production authorization. The prior PGlite tests are not production Supabase or real-device tests. A shared Supabase project contains another product's table; preserve its data and scope all changes narrowly. No migration or deployment is authorized by this document.

## 4. Testing and release gates

- **Not tested in this audit:** new registration through confirmation, recovery delivery, real-device onboarding and workouts, interrupted-session recovery, account switching, cross-account authorization, public-profile isolation, evidence upload/reviewer workflow and end-to-end rank progression.
- For SD-01, run focused calculation/source isolation and unchanged-ranking regression tests, plus actual mobile/desktop accessibility and layout checks. Report exactly what was run and failures separately from implementation completion.
- Before enabling cloud changes: verified restorable backup, migration review, disposable environment, two-account/two-device journeys, legacy/offline/conflict cases, security review and separate production approval.
- Before official verification: published approved rulebooks, calibrated independently reviewed thresholds, authorized reviewers, approved evidence operations, secure identity linking and adversarial tests. No AI certification or self-approval.
- Native public release remains gated by `apps/mobile/security/reviewed-advisories.json` (`publicReleaseAuthorized: false`); a JavaScript export or web availability is not a native device release.

## 5. References in the repository

- `apps/mobile/src/rebuild/screens.tsx`, `state.tsx`, `model.js`, `InitialAssessment.tsx`, `RankDiagram.tsx`, `muscle-tiers.js` — app behavior, local storage and rank-related UI.
- `apps/mobile/src/strength-local.ts`, `server/strength/personal-reference.js`, `server/strength/engine.js`, `server/strength/api.js` — separate personal references, official evaluation and review API.
- `content/strength/*-standard-draft-1.json`, `content/strength/proposals/`, `docs/product/RANK-THRESHOLD-CANDIDATES.md` — draft rulebooks, owner-approved local references and limitations.
- `migrations/supabase/0002_rebuild_local_sync.sql`, `0003_rebuild_sync_mutations.sql`, `docs/sync/SYNC-V2-ROLLOUT.md` — existing backup and pending mutation rollout.
- `apps/mobile/security/reviewed-advisories.json` — native release gate.

## 6. Implementation plan and acceptance criteria

### Phase A — Single-repetition display (implementation in progress; non-production)
- Display the independently selected best logged training single and most recent single-rep assessment for each discipline, including source, value and date. These are not asserted to be the same attempt. Show missing or unavailable sources honestly. Preserve the original training formula, assessment calculation and all rank gates.
- Acceptance: two clearly labeled sources; independently missing/editable/deletable records; no inferred assessment or qualification from an exercise alias; unchanged formula, threshold and official eligibility regression tests; accessible responsive layouts and actual-device validation.

### Phase B — Secure linking and member identity (design before implementation)
- Specify a server-validated, single-use, time-limited challenge binding immutable authenticated subject identifiers from both existing systems, explicit one-to-one mapping, replay resistance, audited link/unlink, reauthentication, recovery and conflict handling. The exact protocol and recovery policy require security review; never bind by email.
- Acceptance: prove control of both accounts; replay, expiry, conflict, unauthorized linking, cross-account access and privilege-escalation tests fail safely; unlink/recovery preserve result ownership and audit history. No automatic upload on sign-in.

### Phase C — Private profiles and sharing (design before implementation)
- Design account-owned profile and preference records with optional fields and server-enforced publication allowlists. Unlisted links require explicit publication; search discovery is a separate opt-in. Revocation removes access from application endpoints and controlled caches. Public links cannot guarantee copies or external caches are erased.
- Acceptance: private-by-default, per-field permission and separate discovery checks, never publish email/sensitive measurements, anonymous and cross-account authorization tests, revocation and cache tests, edits persist according to member-selected sync and privacy controls.

### Phase D — Verification and rulebooks (blocked pending final policies)
- Present exact rulebook draft versions and proposed diffs; propose reviewer, conflict, appeals and evidence retention/deletion policies with privacy implications. Do not implement unresolved policies or publish draft rules or uncalibrated thresholds.
- Acceptance: approved versioned rulebooks and calibrated models, independent human review, authorized reviewer conflict/self-approval denial, auditable appeals, private evidence access and approved retention, no AI certification or automatic qualification.

### Phase E — Sync, security and rollout (production blocked)
- Independently verify backup/restore; review schema and 0003; test isolated migrations, rollback and data integrity; test access control with two accounts and two devices, legacy clients and offline/conflicts. Verify full acceptance journey before requesting separate production authorization.
- Acceptance: all mandated gates documented with actual evidence; no changes to other products sharing the Supabase project; no deployment or production migration without separate explicit approval.

### Status and test record
- Identity linking, publication, discovery, reviewer policy, evidence retention, exercise publication and production rollout: **not implemented by this work**.
- Single-rep display: implemented in the working branch as separate read-only views of existing records; no calculation, ranking or database changes. It is not deployed.
- Full end-to-end acceptance, accessibility review, physical-device testing, production sync and email delivery: **not tested by this work**. Automated results: root suite 486 passed; mobile build-safety 70 passed; TypeScript passed; deterministic web build and export check passed. These results do not establish full acceptance or physical-device behavior.
