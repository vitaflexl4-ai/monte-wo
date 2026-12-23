// Session templates built from the athlete's own history.
//
// A template is a starting point, not a prescription. It answers one question honestly: "what did I actually do the
// last time I trained this way?" Every number in a template came from a workout this athlete logged — nothing is
// suggested by an algorithm, nothing is periodised for them, and nothing predicts a result.
//
// Rules that keep templates honest:
//   1. A template carries the loads and reps the athlete ACTUALLY used, with the date they used them. A template that
//      silently inflated a load would be the app training the athlete.
//   2. It is presented as history, not instruction: "last performed 2026-12-09", never "you should lift X".
//   3. Starting from a template never pre-fills a *performance*. It pre-fills a live session, which the athlete can
//      change set by set, and nothing is recorded until they log it.
//   4. No template is generated for a workout that was never saved. There is no invented example.

export class TemplateError extends Error {
  constructor(code) {
    super(code.replaceAll('-', ' '));
    this.code = code;
  }
}
const check = (ok, code) => {
  if (!ok) throw new TemplateError(code);
};

export const MAX_TEMPLATES = 6;
export const MAX_TEMPLATE_EXERCISES = 30;

/**
 * Build templates from saved workouts. One template per distinct exercise set ("shape"), keeping the most recent and
 * the most frequent version of that shape, because those are the two reasons someone repeats a session.
 */
export function buildTemplates(workouts, { limit = MAX_TEMPLATES, nameOf } = {}) {
  const display = (id, fallback) => (typeof nameOf === 'function' ? nameOf(id) || fallback : fallback);
  const list = (Array.isArray(workouts) ? workouts : []).filter(
    (w) => w && Array.isArray(w.exercises) && w.exercises.some((e) => (e.sets || []).length),
  );

  const byShape = new Map();
  for (const workout of list) {
    const exercises = workout.exercises.filter((e) => (e.sets || []).length);
    const shape = exercises.map((e) => e.exerciseId).sort().join('|');
    if (!shape) continue;
    const entry = byShape.get(shape) || { shape, count: 0, latest: null };
    entry.count += 1;
    if (!entry.latest || String(workout.performedOn) > String(entry.latest.performedOn)) entry.latest = workout;
    byShape.set(shape, entry);
  }

  const templates = [...byShape.values()]
    .map(({ shape, count, latest }) => {
      const exercises = latest.exercises
        .filter((e) => (e.sets || []).length)
        .slice(0, MAX_TEMPLATE_EXERCISES)
        .map((e) => ({
          exerciseId: e.exerciseId,
          // The exact sets that were logged, in order. Not a suggestion.
          sets: (e.sets || []).map((set) => ({ reps: Number(set.reps), load: String(set.load), unit: set.unit })),
        }));
      return {
        // Derived from the shape, so the same session shape keeps a stable identity across restores.
        id: 'tpl-' + hash(shape),
        label: labelFor(latest, display),
        performedOn: latest.performedOn,
        timesPerformed: count,
        exercises,
        totalSets: exercises.reduce((n, e) => n + e.sets.length, 0),
        sourceWorkoutId: latest.id,
      };
    })
    // Most-repeated first, then most recent: the athlete's real habits, not our preferences.
    .sort((a, b) => b.timesPerformed - a.timesPerformed || String(b.performedOn).localeCompare(String(a.performedOn)))
    .slice(0, Math.max(0, limit));

  return templates;
}

/** How often the athlete trained this shape, said plainly. */
export function templateReading(template) {
  check(template && typeof template === 'object', 'invalid-template');
  const n = template.timesPerformed;
  const times = n === 1 ? 'once' : `${n} times`;
  return `Trained ${times}. Last on ${template.performedOn}. Loads are exactly what you logged that day.`;
}

/**
 * The sets to carry into a new session. Pure: it returns data, and the live session decides whether to accept them.
 * Nothing here writes anything or marks a set as done.
 */
export function templateToExercises(template) {
  check(template && Array.isArray(template.exercises), 'invalid-template');
  return template.exercises.map((e) => ({ exerciseId: e.exerciseId, sets: (e.sets || []).map((s) => ({ ...s })) }));
}

/** A template needs a name an athlete would recognise, built from the lifts — never a workout name they never gave. */
function labelFor(workout, display = (id, fallback) => fallback) {
  const names = (workout.exercises || [])
    .filter((e) => (e.sets || []).length)
    .map((e) => display(e.exerciseId, e.name || e.exerciseId))
    .filter(Boolean);
  if (!names.length) return 'A session';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} + ${names[1]}`;
  return `${names[0]} + ${names.length - 1} more`;
}

/** Small stable hash so a template keeps its identity between restores without storing a random id. */
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
