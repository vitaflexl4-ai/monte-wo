# Liftoff analysis and MONTE WO product direction

**Reviewed:** 12 December 2026
**Scope:** Public product claims on Liftoff's official website, compared with the current MONTE WO client in this repository. This is a product/feature analysis, not an independent audit of Liftoff's algorithms, data, or store builds.

## What Liftoff is good at

Liftoff presents a clear loop: log a set, get an estimated one-rep-max-derived score, see a rank, then return for streaks, quests, and leaderboards. Its official pages describe a 1–1000 score adjusted for bodyweight and sex, a nine-rank ladder, and rankings at lift, muscle, and overall levels. The product also bundles a workout/program generator, nutrition logging and AI food scanning, a 600-exercise library with video guides, charts/PRs, body measurements, social competition, Apple Watch/Health support, and workout-history imports. This is a strong, coherent engagement and breadth strategy—not just a collection of screens. ([Ranked workout tracker](https://liftoffrank.com/ranked-workout-tracker), [AI workout tracker](https://liftoffrank.com/ai-workout-tracker))

Liftoff also states meaningful limits: its public tracker page says cloud sync and AI food scanning need an internet connection, and that ranks cover 400 of its 600 exercises. Its paid tier is positioned around AI food scanning and deeper/long-range analytics, while core logging, ranks, streaks, and leaderboards are described as free. Those are Liftoff's own descriptions and may change. ([Ranked workout tracker](https://liftoffrank.com/ranked-workout-tracker))

## MONTE WO's opportunity

MONTE WO should not imitate Liftoff's Wood-to-Olympian ladder, social feed, streak pressure, mascot/reward economy, or AI food camera. Copying that surface would make MONTE WO a smaller clone while creating pressure to publish standards and social data before they are verified or connected.

MONTE WO already has a different foundation: workout and nutrition records stay on the device, incomplete services are labelled honestly, the four Discipline Ranks remain independent and explicitly draft, and training estimates are not described as rank awards. Its strongest route to distinction is **useful personal continuity with transparent evidence**: show what the athlete actually logged, what changed from their own previous exposure, and exactly how an estimate was calculated. Keep social comparison, cloud sync, and food lookup optional and honest rather than faking them.

## Improvement shipped in this pass

The Ranks → Analysis screen now has **Progress since last exposure**:

- Groups equivalent spelling/casing of the same movement and compares its latest logged exposure with the previous one.
- Uses the best eligible set from each session (1–12 reps) and shows the actual load × reps and dates beside its Epley estimate.
- Displays up to six recent exposures as a compact trend and labels first log / about even / estimate up / estimate down.
- Explicitly says estimates are approximate, depend on rep count, and are neither verified strength nor ranks. Unmatched custom movement names remain their own movement rather than being guessed into another lift.
- Is derived only from the user's saved sessions; it adds no account, network, leaderboard, or fabricated data requirement.

This is not a claim that MONTE WO now matches Liftoff's breadth. It is a small but real improvement to the decision quality and explainability of the existing local training record.

## Recommended next priorities

1. **Finish the local training loop:** exercise-specific session history with exact sets, simple planned progression, and a useful post-workout summary. Recommendations should be reproducible from the athlete's own logs and should never imply medical readiness.
2. **Make data portable:** user-controlled export/import with validation, previews, and no silent merges. This directly strengthens the local-first promise and reduces switching costs.
3. **Improve training usability:** optional rest timer, set notes/RPE, and accessible exercise guidance, without making unimplemented integrations appear connected.
4. **Make MONTE WO's standards credible before monetizing rank mechanics:** publish the methodology, limitations, source/provenance, and review process; keep awards disabled until standards are approved and tested.
5. **Then build optional services:** account sync, social tools, and nutrition data only after the new MONTE WO Supabase project is provided, policies are reviewed, and all connection states are truthful.

## Source notes

- Liftoff, [Ranked Workout Tracker](https://liftoffrank.com/ranked-workout-tracker) — rating/rank loop, training features, published limitations, and free/Pro positioning.
- Liftoff, [AI Workout Tracker](https://liftoffrank.com/ai-workout-tracker) — workout/program generation, nutrition/AI food scanning, and feature bundle.
- Liftoff, [About](https://liftoffrank.com/about) — its stated rationale for combining workout logging and gamification.
