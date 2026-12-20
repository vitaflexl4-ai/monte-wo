# MONTE WO — candidate rank thresholds for owner review

**Owner decision update:** The product owner approved the exact proposed numerical tables and answered yes when asked whether they have permission to use the Strength Level source data. This is an owner-reported permission, not an independently reviewed license or a copy of the permission. The tables remain unvalidated and are not published for official ranking. The local self-reported feature uses them without claiming independent verification. At the owner’s request, 2–10 rep assessments use an approximate Epley estimate for a device-only rating; this does not approve estimates for official awards. Approval of the numbers does not establish approval of the exercise rulebooks, independent technical review, verification procedures, or ranking service readiness. The original proposal and its caveats follow as a historical record.

**Historical proposal status — NOT APPROVED · NOT ENABLED · NOT A VALIDATED STANDARD.** These are candidate numbers to make decisions concrete, not official ranks, training recommendations, or evidence of fair calibration. They do not alter or feed the current rank engine. Owner approval of male/female table separation is not approval of these numbers. Separate verification rules and independent approval are still required before official awards. No production data or settings changed.

## Scope and construction

Candidate scope: four independent exercises, two reference categories (male and female), nine rank floors, measured as **total lifted kg for a tested single**, and one provisional adult age band 18–100. The existing engine accepts an age range, but applying one table across that band is a policy simplification, **not a validated age adjustment or a claim of equal fairness**. Athlete classification, minors, age-based competition categories, review/accessibility and unsupported populations require separate policy; do not silently force users into categories. No one should be required to attempt a maximal lift to participate.

These illustrative floors extend the previously discussed **five-anchor mapping**: Bati = community beginner (B), Fò = novice (N), Mèt = intermediate (I), Chanpyon = advanced (A), Lejand = elite (E); Debitan = 65% × B; Solid = (B + N)/2; Avanse = (N + I)/2; Titan = (A + E)/2. The 65% floor and intermediate placements are product-design choices, not measured percentiles. Two endpoint rows per category are taken from the linked reference pages; all nine floors between them would be **linearly interpolated by bodyweight**. No extrapolation outside 50–140 kg male or 40–120 kg female. The narrower supported ranges, two-node approximation and rounding can materially alter thresholds; comparisons with every source bodyweight row and subgroups are required before approval. Exact values are shown in kg; use exact kg/lb conversion in any future implementation and do not round an athlete up into a rank.

**This is a complete mathematical candidate over those ranges, not a complete validated global standard.** It omits youth and adults outside the endpoints and has no independent calibration, older-adult adjustment, technique-validation cohort, test-retest/estimation study, or publication permission. Endpoint data is from an external third party; license and derivative-use permission must be resolved before using these values in a product. Self-entered community data is not a representative general-population sample, does not verify form or indicate compliance with MONTE WO's exact lift rules, and the source publishes age and bodyweight views separately rather than proving the joint model used here. Strict curl has only 550 female qualifying results in the source's stated dataset and may use equipment or form unlike MONTE WO's straight-bar wall-strict rule. None of the 9 generated floors is asserted to be a valid percentile. Titan/Lejand implications need particular scrutiny. No dataset was downloaded, cohort analyzed, or independent validation performed here.

## Candidate node tables (kg)

For a bodyweight *w* between the endpoints, each rank floor is `floor_low + (floor_high - floor_low) × (w - bw_low) / (bw_high - bw_low)` without extrapolation. The results are hypothetical and should not be deployed or used to award rank.

### Squat

| Reference | Bodyweight kg | Debitan | Bati | Solid | Fò | Avanse | Mèt | Chanpyon | Titan | Lejand |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Male | 50 | 23.4 | 36 | 45.5 | 55 | 66.5 | 78 | 106 | 121.5 | 137 |
| Male | 140 | 91 | 140 | 157.5 | 175 | 195 | 215 | 261 | 284 | 307 |
| Female | 40 | 12.35 | 19 | 26.5 | 34 | 43.5 | 53 | 76 | 89 | 102 |
| Female | 120 | 39 | 60 | 71.5 | 83 | 97.5 | 112 | 145 | 163 | 181 |

### Bench press

| Reference | Bodyweight kg | Debitan | Bati | Solid | Fò | Avanse | Mèt | Chanpyon | Titan | Lejand |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Male | 50 | 17.55 | 27 | 34 | 41 | 49.5 | 58 | 78 | 89.5 | 101 |
| Male | 140 | 67.6 | 104 | 116.5 | 129 | 143.5 | 158 | 191 | 208 | 225 |
| Female | 40 | 6.5 | 10 | 14.5 | 19 | 26 | 33 | 49 | 58.5 | 68 |
| Female | 120 | 25.35 | 39 | 47.5 | 56 | 66.5 | 77 | 102 | 115 | 128 |

### Deadlift

| Reference | Bodyweight kg | Debitan | Bati | Solid | Fò | Avanse | Mèt | Chanpyon | Titan | Lejand |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Male | 50 | 29.9 | 46 | 57 | 68 | 82 | 96 | 129 | 146.5 | 164 |
| Male | 140 | 103.35 | 159 | 178.5 | 198 | 220.5 | 243 | 294 | 320 | 346 |
| Female | 40 | 16.9 | 26 | 34.5 | 43 | 54 | 65 | 92 | 106.5 | 121 |
| Female | 120 | 45.5 | 70 | 83 | 96 | 112 | 128 | 164 | 183.5 | 203 |

### Strict curl

| Reference | Bodyweight kg | Debitan | Bati | Solid | Fò | Avanse | Mèt | Chanpyon | Titan | Lejand |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Male | 50 | 9.1 | 14 | 18 | 22 | 27.5 | 33 | 46 | 53 | 60 |
| Male | 140 | 30.55 | 47 | 54.5 | 62 | 70.5 | 79 | 98 | 108.5 | 119 |
| Female | 40 | 1.95 | 3 | 6 | 9 | 13.5 | 18 | 32 | 40 | 48 |
| Female | 120 | 14.95 | 23 | 30.5 | 38 | 47 | 56 | 78 | 90.5 | 103 |

## Exercise, submission and verification decisions still required

1. **Protocol alignment:** independently define and publish qualifying squat depth, paused bench criteria, conventional/sumo policy, and straight-bar strict-curl wall contact and equipment. The reference source may use different techniques or equipment; do not treat its benchmark as verified compliance.
2. **Rank eligibility:** agree whether a tested single is sufficient for a self-reported rank and whether any validated rep-estimate may qualify. The existing bundled models have no approved estimates. Show verified and self-reported achievements separately, and never use XP, attendance, streaks or purchases for progression.
3. **Evidence:** define identity/date/bodyweight/load proof, unedited footage, reviewer training, independent adjudication, conflict of interest, appeals, revocation, retention and geographic competition rules. No self-review or paid advantage. Operational reviewer capacity and privacy must be assessed before claiming verification.
4. **Calibration:** secure rights and provenance; acquire appropriate consented/permissioned and representative data, particularly female strict curl and beginner athletes; compare all bodyweight nodes, age categories, variation and equipment; pre-register rank meaning, inclusion/exclusion, statistical method, athlete-separated holdout and uncertainty; evaluate subgroup bias and progression. Compare low/high thresholds with safe and accessible equipment and real-world distributions. Avoid applying ratios universally.
5. **Approve exact versions:** a subject-matter reviewer and statistically qualified independent reviewer must examine the analysis, supported population, limitations, monotonicity and table spacing. Owner approval applies to exact final tables and rulebooks, followed by independent publication under existing safeguards. Define remediation for excluded/unclassified users. This proposal does not itself satisfy those conditions.

## Sources and status

- [Strength Level squat](https://strengthlevel.com/strength-standards/squat/kg), [bench press](https://strengthlevel.com/strength-standards/bench-press/kg), [deadlift](https://strengthlevel.com/strength-standards/deadlift/kg), [strict curl](https://strengthlevel.com/strength-standards/strict-curl/kg): source community bodyweight endpoint anchors, observed during preparation. Rights for implementation not established. Their levels and claims are not MONTE WO validation.
- [Sports Medicine – Open, competitive powerlifter study](https://link.springer.com/article/10.1186/s40798-026-01111-z): evidence that fixed bodyweight multiples vary with body mass; competition cohort is not a general-population standard.
- Existing technical governance and safety requirements: `docs/strength/METHODOLOGY.md`, `server/strength/engine.js`, `content/strength/*-model-draft-1.json` and `docs/product/GLOBAL-PRODUCT-AUDIT-2026.md`.

## Operational readiness observed

On this branch the production public `/api/strength/config` and `/api/mobile/config` both reported `available: false`. Separate Supabase account functionality must not be mistaken for a connected D1 rank profile. Mobile TypeScript and Android/iOS Expo JavaScript exports passed locally; those exports are **not** signed/installable native binaries and do not establish app-store or physical-device readiness. The repository's build-security policy records `publicReleaseAuthorized: false` pending updated security review. The live iPad/phone layout and real devices have not been visually validated in this work. No implementation, deployment or production configuration was changed.
