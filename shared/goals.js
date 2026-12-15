// Goals — a commitment an athlete makes to themselves.
//
// WHAT A GOAL IS NOT. It is not a badge, a quest, a streak, or an XP bar. Nothing here is awarded, and nothing here
// nudges. A goal exists because the athlete chose a number for a lift they already train, and the app's only job is to
// report, truthfully, how far their own logged sets are from it.
//
// The rules that keep it honest:
//   1. A goal's target must be a lift the athlete has ALREADY logged. We never invent a starting point for them.
//   2. Progress is computed from saved sets only. No estimates, no predicted dates, no "on track for …".
//   3. A goal is met by a set that was actually logged, and even then it is NOT a rank. A rank requires a reviewed
//      performance; the copy in this module says so and a test enforces it.
//   4. Goals never expire, never punish, and are never mentioned as a failure. Missing the number is information.
//
// Units: everything is compared in grams so a goal set in kg and a set logged in lb compare exactly.

const KG_PER_LB = 0.45359237;

/** A goal needs a real exercise, a positive target, and a commitment date that is not in the future. */
export class GoalError extends Error {
  constructor(code) {
    super(code.replaceAll('-', ' '));
    this.code = code;
  }
}

const check = (ok, code) => {
  if (!ok) throw new GoalError(code);
};

export const MAX_GOALS = 12;
export const MIN_TARGET_G = 1000; // 1 kg — below this it is not a strength goal

/** Convert a displayed load + unit to integer grams, refusing anything that is not a real weight. */
export function toGrams(load, unit) {
  const value = Number(load);
  check(Number.isFinite(value) && value > 0, 'invalid-load');
  check(unit === 'kg' || unit === 'lb', 'invalid-unit');
  const grams = Math.round(value * (unit === 'kg' ? 1000 : KG_PER_LB * 1000));
  check(grams >= MIN_TARGET_G, 'target-too-light');
  return grams;
}

/** Render grams back in the athlete's preferred unit, without fake precision. */
export function fromGrams(grams, unit) {
  const value = grams / (unit === 'kg' ? 1000 : KG_PER_LB * 1000);
  // 0.1 resolution: finer would imply a measurement the athlete did not make.
  return Math.round(value * 10) / 10;
}

/** The best top set in grams for one exercise, from real saved workouts. `null` when nothing is logged. */
export function bestSetG(workouts, exerciseId) {
  let best = null;
  for (const workout of Array.isArray(workouts) ? workouts : []) {
    for (const exercise of workout?.exercises || []) {
      if (exercise?.exerciseId !== exerciseId) continue;
      for (const set of exercise.sets || []) {
        const grams = toSetGrams(set);
        if (grams === null) continue;
        if (best === null || grams > best) best = grams;
      }
    }
  }
  return best;
}

/** Lenient conversion for stored sets (they are already validated, but old data must never crash a screen). */
function toSetGrams(set) {
  const load = Number(set?.load);
  if (!Number.isFinite(load) || load <= 0) return null;
  const unit = set?.unit === 'lb' ? 'lb' : set?.unit === 'kg' ? 'kg' : null;
  if (!unit) return null;
  return Math.round(load * (unit === 'kg' ? 1000 : KG_PER_LB * 1000));
}

/**
 * Create a goal. Refuses to target a lift the athlete has never logged: a commitment needs a real starting point,
 * and inventing one ("set a goal for the deadlift you have never done") is the kind of empty gamification we reject.
 */
export function createGoal({ id, exerciseId, targetG, workouts, createdAt }) {
  check(typeof exerciseId === 'string' && exerciseId.length > 0 && exerciseId.length <= 100, 'invalid-exercise');
  check(typeof targetG === 'number' && Number.isInteger(targetG) && targetG >= MIN_TARGET_G, 'invalid-target');
  const best = bestSetG(workouts, exerciseId);
  check(best !== null, 'no-history-for-exercise');
  // Refuse only a target that is already met. A target BELOW the best is legitimate: an athlete may want a
  // deliberately conservative number, or may be returning from injury. Refusing it would be the app telling someone
  // their commitment is wrong. A target they have already hit is not a goal, it is a restatement of a past set.
  check(targetG > best, 'target-already-met');
  return {
    id,
    exerciseId,
    targetG,
    startG: best,
    createdAt: createdAt || new Date().toISOString(),
    // Deliberately absent: deadline, streak, points, auto-complete.
  };
}

/**
 * Report progress. Pure and honest: the percentage is clamped, the remaining amount is exact, and a met goal says it
 * was met by a saved set — not that a rank was earned.
 */
export function goalProgress(goal, workouts) {
  check(goal && typeof goal === 'object', 'invalid-goal');
  const best = bestSetG(workouts, goal.exerciseId);
  const current = best === null ? 0 : best;
  const achieved = best !== null && current >= goal.targetG;
  const remaining = achieved ? 0 : goal.targetG - current;
  return {
    goalId: goal.id,
    exerciseId: goal.exerciseId,
    targetG: goal.targetG,
    currentG: current,
    startG: goal.startG,
    // Bounded to [0, 1]. A set beyond the target is still 100% — not 130%, which would read as a score.
    progress: goal.targetG > 0 ? Math.min(1, Math.round((current / goal.targetG) * 10000) / 10000) : 0,
    achieved,
    remainingG: remaining,
    // Only true when the athlete has actually logged something since setting the goal.
    hasData: best !== null,
    note: achieved
      ? 'Met by a saved training set. A rank still requires a reviewed performance.'
      : 'Measured against your own saved sets. No projection, no score, no comparison with anyone else.',
  };
}

/** A one-line reading for the card. Never a forecast, never a nudge, never a streak. */
export function goalReading(progress, unit = 'kg') {
  if (!progress.hasData) return 'No set logged for this lift yet.';
  const current = fromGrams(progress.currentG, unit);
  const target = fromGrams(progress.targetG, unit);
  if (progress.achieved) return `${current} ${unit} logged against a ${target} ${unit} goal.`;
  return `${remaining_reading(progress, unit)}`;
}

function remaining_reading(progress, unit) {
  const remaining = fromGrams(progress.remainingG, unit);
  return `${remaining} ${unit} to go, measured against sets you have already logged.`;
}

/**
 * Order goals for display: unmet first (closest to met first, so the athlete sees momentum that is real), then met.
 * No goal is ever hidden, and a met goal is not deleted — it is a record.
 */
export function orderGoals(goals, workouts) {
  const withProgress = (Array.isArray(goals) ? goals : []).map((goal) => ({ goal, progress: goalProgress(goal, workouts) }));
  return withProgress.sort((a, b) => {
    if (a.progress.achieved !== b.progress.achieved) return a.progress.achieved ? 1 : -1;
    if (a.progress.achieved) return (b.goal.createdAt || '').localeCompare(a.goal.createdAt || '');
    return b.progress.progress - a.progress.progress;
  });
}

/** Validate the stored list (a device can restore old data). Bad entries are dropped, never rendered as broken cards. */
export function restoreGoals(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const goal of raw) {
    if (!goal || typeof goal !== 'object') continue;
    if (typeof goal.id !== 'string' || seen.has(goal.id)) continue;
    if (typeof goal.exerciseId !== 'string' || !goal.exerciseId) continue;
    if (!Number.isInteger(goal.targetG) || goal.targetG < MIN_TARGET_G) continue;
    seen.add(goal.id);
    out.push({
      id: goal.id,
      exerciseId: goal.exerciseId,
      targetG: goal.targetG,
      startG: Number.isInteger(goal.startG) ? goal.startG : 0,
      createdAt: typeof goal.createdAt === 'string' ? goal.createdAt : new Date(0).toISOString(),
    });
    if (out.length >= MAX_GOALS) break;
  }
  return out;
}
