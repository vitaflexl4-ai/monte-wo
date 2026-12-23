// Live workout session — the in-progress state of a training session, held on the device so a lifter can close
// the app mid-set and lose nothing. Pure functions over plain objects: no I/O, no timers, no rank mathematics.
//
// The finished session is converted to the SAME canonical WorkoutRecord the rest of the product validates and
// syncs (shared/workouts.js), so an offline set is not a second data model. Saving a session never awards a rank:
// a training set is a record, not a qualifying performance: the canonical Strength Index engine stays the only
// assessor, and this module never imports it.
export const LIVE_SESSION_VERSION = 1;
export const MAX_EXERCISES = 30;
export const MAX_SETS = 20;
export const DEFAULT_REST_SECONDS = 90;

const clone = (v) => JSON.parse(JSON.stringify(v));
const isUuid = (v) => typeof v === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const loadOk = (v) => typeof v === "string" && /^\d{1,4}(\.\d{1,3})?$/.test(v) && Number(v) > 0 && Number(v) <= 2204.622;

export class SessionError extends Error {
  constructor(code) { super(code.replaceAll("-", " ")); this.code = code; }
}
const check = (ok, code) => { if (!ok) throw new SessionError(code); };

/** A fresh session. `performedOn` is YYYY-MM-DD; ids are supplied by the caller (expo-crypto on device). */
export function startSession({ id, performedOn, title = "Training session" } = {}) {
  check(isUuid(id), "invalid-session-id");
  check(/^\d{4}-\d{2}-\d{2}$/.test(performedOn || ""), "invalid-session-date");
  return {
    version: LIVE_SESSION_VERSION,
    id,                       // doubles as the saved WorkoutRecord id → server sync stays idempotent
    title,
    performedOn,
    startedAt: null,          // set by the caller from its own clock (pure module: no Date.now here)
    updatedAt: null,
    restSeconds: DEFAULT_REST_SECONDS,
    exercises: [],
    notes: "",
  };
}

/**
 * Start a session from exercises copied out of a template.
 *
 * The copies are treated as UNLOGGED placeholders: the exercise is present, the sets the athlete used last time are
 * shown as reference, but nothing is counted until they log it. That distinction is the whole point — a template must
 * never making training appear to have happened. Every entry goes through the same validation as a manual add.
 */
export function startFromTemplate({ id, performedOn, title = "Training session" }, exercises = []) {
  const base = startSession({ id, performedOn, title });
  check(Array.isArray(exercises), "invalid-template");
  check(exercises.length <= MAX_EXERCISES, "too-many-exercises");
  const seen = new Set();
  for (const entry of exercises) {
    check(entry && typeof entry.exerciseId === "string" && entry.exerciseId.length > 0 && entry.exerciseId.length <= 100, "invalid-exercise");
    check(!seen.has(entry.exerciseId), "duplicate-exercise");
    seen.add(entry.exerciseId);
    base.exercises.push({ exerciseId: entry.exerciseId, sets: [] });
  }
  return base;
}

/** Validate a restored session before it is trusted. Unreadable state is rejected, never silently replaced. */
export function restoreSession(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new SessionError("unreadable-session");
  check(raw.version === LIVE_SESSION_VERSION, "unsupported-session-version");
  check(isUuid(raw.id) && /^\d{4}-\d{2}-\d{2}$/.test(raw.performedOn || ""), "unreadable-session");
  check(Array.isArray(raw.exercises) && raw.exercises.length <= MAX_EXERCISES, "unreadable-session");
  const seen = new Set();
  for (const exercise of raw.exercises) {
    check(typeof exercise.exerciseId === "string" && !seen.has(exercise.exerciseId), "unreadable-session");
    seen.add(exercise.exerciseId);
    check(Array.isArray(exercise.sets) && exercise.sets.length <= MAX_SETS, "unreadable-session");
    for (const set of exercise.sets) {
      check(loadOk(set.load) && ["kg", "lb"].includes(set.unit) && Number.isInteger(set.reps) && set.reps >= 1 && set.reps <= 1000, "unreadable-session");
    }
  }
  return clone(raw);
}

/** Add or replace a set at a given index (replace powers "edit the set I just logged"). */
export function putSet(session, { exerciseId, set, index = null }) {
  check(typeof exerciseId === "string" && exerciseId.length > 0 && exerciseId.length <= 100, "invalid-exercise");
  check(set && Number.isInteger(set.reps) && set.reps >= 1 && set.reps <= 1000, "invalid-reps");
  check(set && ["kg", "lb"].includes(set.unit) && loadOk(set.load), "invalid-load");
  const next = clone(session);
  let entry = next.exercises.find((e) => e.exerciseId === exerciseId);
  if (!entry) {
    check(next.exercises.length < MAX_EXERCISES, "too-many-exercises");
    entry = { exerciseId, sets: [] };
    next.exercises.push(entry);
  }
  if (index === null) {
    check(entry.sets.length < MAX_SETS, "too-many-sets");
    entry.sets.push({ reps: set.reps, load: set.load, unit: set.unit });
  } else {
    check(Number.isInteger(index) && index >= 0 && index < entry.sets.length, "invalid-set-index");
    entry.sets[index] = { reps: set.reps, load: set.load, unit: set.unit };
  }
  return next;
}

/**
 * Add an exercise to the session with NO sets. Adding a movement is a plan, not a performance: nothing is recorded
 * as done until a set is logged, so this cannot inflate a count, a volume or a trend. Idempotent by exercise.
 */
export function addExercise(session, exerciseId) {
  check(typeof exerciseId === "string" && exerciseId.length > 0 && exerciseId.length <= 100, "invalid-exercise");
  const next = clone(session);
  if (next.exercises.some((e) => e.exerciseId === exerciseId)) return next;
  check(next.exercises.length < MAX_EXERCISES, "too-many-exercises");
  next.exercises.push({ exerciseId, sets: [] });
  return next;
}

export function removeSet(session, exerciseId, index) {
  const next = clone(session);
  const entry = next.exercises.find((e) => e.exerciseId === exerciseId);
  if (!entry) throw new SessionError("unknown-exercise");
  check(Number.isInteger(index) && index >= 0 && index < entry.sets.length, "invalid-set-index");
  entry.sets.splice(index, 1);
  if (!entry.sets.length) next.exercises = next.exercises.filter((e) => e.exerciseId !== exerciseId);
  return next;
}

/** Copy the athlete's previous set on this exercise — the one-tap repeat that keeps logging fast. */
export function repeatLastSet(session, exerciseId) {
  const entry = session.exercises.find((e) => e.exerciseId === exerciseId);
  check(entry && entry.sets.length, "no-set-to-repeat");
  return putSet(session, { exerciseId, set: entry.sets[entry.sets.length - 1] });
}

export function setRestSeconds(session, seconds) {
  check(Number.isInteger(seconds) && seconds >= 15 && seconds <= 600, "invalid-rest");
  return { ...clone(session), restSeconds: seconds };
}

export function totalSets(session) {
  return (session?.exercises || []).reduce((n, e) => n + e.sets.length, 0);
}

export function totalVolumeKg(session) {
  const LB = 0.45359237;
  let total = 0;
  for (const exercise of session?.exercises || []) {
    for (const set of exercise.sets) {
      const kg = set.unit === "lb" ? Number(set.load) * LB : Number(set.load);
      if (Number.isFinite(kg)) total += kg * set.reps;
    }
  }
  return Math.round(total * 10) / 10;
}

export function isSessionEmpty(session) {
  return !session || !(session.exercises || []).some((e) => e.sets.length);
}

/**
 * The canonical WorkoutRecord for saving. Throws if the session has no sets (nothing to save) — the caller must
 * show an honest state, not a fabricated empty workout.
 */
export function toWorkoutRecord(session) {
  check(!isSessionEmpty(session), "empty-session");
  return {
    id: session.id,
    title: (session.title || "Training session").trim().slice(0, 100),
    performedOn: session.performedOn,
    exercises: session.exercises
      .filter((e) => e.sets.length)
      .map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.map((s) => ({ reps: s.reps, load: s.load, unit: s.unit })) })),
  };
}

/**
 * A credible, non-gamified debrief for a finished session. Compares this session to the athlete's own history on
 * the same exercises (never to other people, never to a rank). Returns only facts plus at most one highlight;
 * when there is nothing meaningful to say it says nothing.
 */
export function sessionSummary(session, history = []) {
  const volumeKg = totalVolumeKg(session);
  const sets = totalSets(session);
  const exercises = (session.exercises || []).filter((e) => e.sets.length).length;
  const bestKg = (() => {
    let best = 0;
    for (const e of session.exercises) for (const s of e.sets) {
      const kg = s.unit === "lb" ? Number(s.load) * 0.45359237 : Number(s.load);
      if (kg > best) best = kg;
    }
    return Math.round(best * 10) / 10;
  })();

  // Personal best per exercise, measured against earlier sessions only (never against this one).
  const previousBest = new Map();
  for (const workout of history) {
    if (!workout || workout.id === session.id) continue;
    for (const e of workout.exercises || []) {
      for (const s of e.sets || []) {
        const kg = s.unit === "lb" ? Number(s.load) * 0.45359237 : Number(s.load);
        if (Number.isFinite(kg) && kg > (previousBest.get(e.exerciseId) || 0)) previousBest.set(e.exerciseId, kg);
      }
    }
  }
  const records = [];
  for (const e of session.exercises) {
    let top = 0;
    for (const s of e.sets) {
      const kg = s.unit === "lb" ? Number(s.load) * 0.45359237 : Number(s.load);
      if (kg > top) top = kg;
    }
    const prior = previousBest.get(e.exerciseId) || 0;
    if (top > 0 && prior > 0 && top > prior) records.push({ exerciseId: e.exerciseId, kg: Math.round(top * 10) / 10, gainedKg: Math.round((top - prior) * 10) / 10 });
  }

  return {
    volumeKg,
    sets,
    exercises,
    bestKg,
    records,
    // One honest highlight at most. Rises in progress are stated as a change in your own record.
    highlight: records.length
      ? { code: "personal-best", exerciseId: records[0].exerciseId, gainedKg: records[0].gainedKg }
      : null,
    isFirstSession: !history.some((w) => w && w.id !== session.id),
  };
}
