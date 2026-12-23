import { normalizeNutritionInput, normalizeWorkoutLogs } from "./model.js";

export const SESSION_CAP = 5000;
export const MEAL_CAP = 5000;
const RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const WORKOUT_KEYS = ["id", "name", "completedAt", "logs"];
const NUTRITION_KEYS = ["id", "name", "calories", "proteinG", "carbsG", "fatG", "loggedAt", "source", "basis", "sourceUrl"];

// Device-local suppression only. It is never sent to Supabase and is not a cloud deletion.
export function validateSuppressedCloudRecords(items) {
  if (!Array.isArray(items) || items.length > SESSION_CAP + MEAL_CAP) return false;
  const seen = new Set();
  for (const item of items) {
    if (!hasOnlyKeys(item, ['record_type', 'record_id']) || !['workout', 'nutrition'].includes(item.record_type)
        || typeof item.record_id !== 'string' || !RECORD_ID.test(item.record_id)) return false;
    const key = `${item.record_type}\u0000${item.record_id}`;
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}
export function suppressCloudRecord(items, kind, id) {
  if (!validateSuppressedCloudRecords(items)) throw new Error('Local deletion markers are unreadable; nothing was changed.');
  const entry = {record_type: kind, record_id: id};
  if (!validateSuppressedCloudRecords([entry])) throw new Error('This record cannot be deleted safely.');
  if (items.some(item => item.record_type === kind && item.record_id === id)) return items;
  if (items.length >= SESSION_CAP + MEAL_CAP) throw new Error('Local deletion history is full. Nothing was deleted.');
  return [...items, entry];
}

function hasOnlyKeys(value, allowed) {
  return value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).every((key) => allowed.includes(key));
}

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

export function validateCloudRow(row) {
  if (!hasOnlyKeys(row, ["record_type", "record_id", "payload"])
      || !["workout", "nutrition"].includes(row.record_type)
      || typeof row.record_id !== "string" || !RECORD_ID.test(row.record_id)
      || !row.payload || typeof row.payload !== "object" || Array.isArray(row.payload)
      || typeof row.payload.id !== "string" || row.payload.id !== row.record_id) {
    throw new Error("Cloud backup contains an invalid record. Local data was not overwritten.");
  }
  if (row.record_type === "workout") {
    const source = row.payload;
    if (!hasOnlyKeys(source, WORKOUT_KEYS)
        || !Array.isArray(source.logs)
        || typeof source.name !== "string" || !source.name.trim() || source.name.length > 80
        || typeof source.completedAt !== "string" || !Number.isFinite(Date.parse(source.completedAt))) {
      throw new Error("Cloud backup contains an invalid workout. Local data was not overwritten.");
    }
    for (const log of source.logs) {
      if (!hasOnlyKeys(log, ["exercise", "sets"])) throw new Error("Cloud backup contains an invalid workout movement. Local data was not overwritten.");
      for (const set of Array.isArray(log?.sets) ? log.sets : []) {
        if (!hasOnlyKeys(set, ["reps", "loadKg"])) throw new Error("Cloud backup contains an invalid workout set. Local data was not overwritten.");
      }
    }
    const logs = normalizeWorkoutLogs(source.logs);
    if (!logs || logs.reduce((sum, log) => sum + log.sets.length, 0) < 1) {
      throw new Error("Cloud backup contains an invalid workout. Local data was not overwritten.");
    }
    const session = { id: source.id, name: source.name, completedAt: source.completedAt, logs };
    return { record: { record_type: "workout", record_id: source.id, payload: session }, session };
  }
  const source = row.payload;
  if (!hasOnlyKeys(source, NUTRITION_KEYS)) throw new Error("Cloud backup contains an invalid nutrition entry. Local data was not overwritten.");
  const normalized = normalizeNutritionInput(source);
  if (!normalized || typeof source.loggedAt !== "string" || !Number.isFinite(Date.parse(source.loggedAt))) {
    throw new Error("Cloud backup contains an invalid nutrition entry. Local data was not overwritten.");
  }
  const meal = { ...normalized, id: source.id, loggedAt: source.loggedAt };
  return { record: { record_type: "nutrition", record_id: meal.id, payload: meal }, meal };
}

/** Build an allowlisted cloud payload. Local routines, plans, water and display-name state never enter this list. */
export function localSyncRecords(data) {
  const workouts = data.sessions.map((session) => ({
    record_type: "workout",
    record_id: session.id,
    payload: {
      id: session.id,
      name: session.name,
      completedAt: session.completedAt,
      logs: session.logs.map((log) => ({
        exercise: log.exercise,
        sets: log.sets.map((set) => ({ reps: set.reps, loadKg: set.loadKg })),
      })),
    },
  }));
  const nutrition = data.meals.map((meal) => {
    const payload = {
      id: meal.id,
      name: meal.name,
      calories: meal.calories,
      proteinG: meal.proteinG,
      carbsG: meal.carbsG,
      fatG: meal.fatG,
      loggedAt: meal.loggedAt,
    };
    for (const key of ["source", "basis", "sourceUrl"]) if (meal[key] !== undefined) payload[key] = meal[key];
    return { record_type: "nutrition", record_id: meal.id, payload };
  });
  return [...workouts, ...nutrition];
}

/** Merge only absent IDs; a same-ID/different-payload record is counted and left untouched on both sides. */
export function mergeCloudRows(current, rawRows) {
  if (!Array.isArray(rawRows) || rawRows.length > SESSION_CAP + MEAL_CAP) throw new Error("Cloud backup exceeded the record limit. Local data was not changed.");
  const remote = new Map();
  for (const row of rawRows) {
    const valid = validateCloudRow(row);
    const key = `${valid.record.record_type}\u0000${valid.record.record_id}`;
    if (remote.has(key)) throw new Error("Cloud backup contains duplicate IDs. Local data was not changed.");
    remote.set(key, valid);
  }
  const suppressedItems = current.suppressedCloudRecords === undefined ? [] : current.suppressedCloudRecords;
  if (!validateSuppressedCloudRecords(suppressedItems)) throw new Error('Local deletion markers are unreadable; no backup records were merged.');
  const suppressed = new Set(suppressedItems.map(item => `${item.record_type}\u0000${item.record_id}`));
  const sessions = [...current.sessions];
  const meals = [...current.meals];
  const localByKey = new Map(localSyncRecords(current).map((record) => [`${record.record_type}\u0000${record.record_id}`, record]));
  let downloaded = 0;
  let conflicts = 0;
  for (const [key, remoteValue] of remote) {
    const local = localByKey.get(key);
    if (local) {
      if (canonical(local.payload) !== canonical(remoteValue.record.payload)) conflicts++;
      continue;
    }
    if (suppressed.has(key)) continue;
    if (remoteValue.session) sessions.push(remoteValue.session);
    else if (remoteValue.meal) meals.push(remoteValue.meal);
    downloaded++;
  }
  if (sessions.length > SESSION_CAP || meals.length > MEAL_CAP) throw new Error("Cloud backup would exceed local storage limits. No records were merged.");
  const merged = { ...current, sessions, meals };
  const toUpload = localSyncRecords(merged).filter((record) => !remote.has(`${record.record_type}\u0000${record.record_id}`));
  return { data: merged, downloaded, conflicts, toUpload };
}
