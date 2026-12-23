function countThisWeek(sessions, now = Date.now()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  return sessions.filter((session) => {
    const time = Date.parse(session.completedAt);
    return Number.isFinite(time) && time >= start.getTime() && time <= now;
  }).length;
}

function summarizeTrainingSnapshot(sessions, now = Date.now()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const recent = [];
  for (const session of Array.isArray(sessions) ? sessions : []) {
    const timestamp = Date.parse(session?.completedAt);
    if (!Number.isFinite(timestamp) || timestamp > now) continue;
    const setCount = (Array.isArray(session.logs) ? session.logs : []).reduce((total, log) => {
      if (Array.isArray(log?.sets)) return total + log.sets.length;
      return total + (Number.isInteger(log?.sets) && log.sets > 0 ? log.sets : 0);
    }, 0);
    recent.push({ session, timestamp, setCount });
  }
  recent.sort((a, b) => b.timestamp - a.timestamp);
  const week = recent.filter((item) => item.timestamp >= start.getTime());
  const trainingDays = new Set(week.map((item) => localDateKey(item.timestamp)).filter(Boolean));
  return {
    totalSessions: recent.length,
    totalSets: recent.reduce((total, item) => total + item.setCount, 0),
    sessionsThisWeek: week.length,
    setsThisWeek: week.reduce((total, item) => total + item.setCount, 0),
    trainingDaysThisWeek: trainingDays.size,
    latestSession: recent[0]?.session || null,
    recentSessions: recent.slice(0, 3).map(({ session, setCount }) => ({ session, setCount })),
  };
}

function estimateOneRepMax(load, reps) {
  if (!Number.isFinite(load) || !Number.isInteger(reps) || load <= 0 || reps < 1 || reps > 12) return null;
  return Math.round(load * (1 + reps / 30) * 10) / 10;
}

function localDateKey(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function summarizeNutrition(entries, dayKey) {
  const totals = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, meals: 0 };
  for (const entry of entries) {
    if (localDateKey(entry.loggedAt) !== dayKey) continue;
    totals.calories += Number.isFinite(entry.calories) ? entry.calories : 0;
    totals.proteinG += Number.isFinite(entry.proteinG) ? entry.proteinG : 0;
    totals.carbsG += Number.isFinite(entry.carbsG) ? entry.carbsG : 0;
    totals.fatG += Number.isFinite(entry.fatG) ? entry.fatG : 0;
    totals.meals += 1;
  }
  for (const key of ["proteinG", "carbsG", "fatG"]) totals[key] = Math.round(totals[key] * 10) / 10;
  return totals;
}

function sumWater(entries, dayKey) {
  return entries.reduce((sum, entry) => localDateKey(entry.loggedAt) === dayKey && Number.isFinite(entry.milliliters) ? sum + entry.milliliters : sum, 0);
}

function normalizeNutritionInput(input) {
  if (!input || typeof input.name !== "string") return null;
  const name = input.name.trim();
  const { calories, proteinG, carbsG, fatG } = input;
  if (!name || name.length > 80 || !Number.isInteger(calories) || calories < 0 || calories > 5000 || ![proteinG, carbsG, fatG].every((n) => Number.isFinite(n) && n >= 0 && n <= 500) || (calories === 0 && proteinG === 0 && carbsG === 0 && fatG === 0)) return null;
  const normalized = { name, calories, proteinG, carbsG, fatG };
  if (input.source !== undefined) {
    if (typeof input.source !== "string" || !input.source.trim() || input.source.length > 80) return null;
    normalized.source = input.source.trim();
  }
  if (input.basis !== undefined) {
    if (typeof input.basis !== "string" || !input.basis.trim() || input.basis.length > 100) return null;
    normalized.basis = input.basis.trim();
  }
  if (input.sourceUrl !== undefined) {
    if (typeof input.sourceUrl !== "string" || input.sourceUrl.length > 300 || !/^https:\/\//i.test(input.sourceUrl)) return null;
    normalized.sourceUrl = input.sourceUrl;
  }
  return normalized;
}

function isValidWaterAmount(milliliters) {
  return Number.isInteger(milliliters) && milliliters >= 50 && milliliters <= 2000;
}

function normalizeRoutineInput(name, exercises) {
  if (typeof name !== "string" || !Array.isArray(exercises)) return null;
  const normalizedName = name.trim();
  const movements = exercises.map((item) => typeof item === "string" ? item.trim() : "");
  if (!normalizedName || normalizedName.length > 48 || movements.length < 1 || movements.length > 20 || movements.some((item) => !item || item.length > 64)) return null;
  if (new Set(movements.map((item) => item.toLocaleLowerCase())).size !== movements.length) return null;
  return { name: normalizedName, exercises: movements };
}

function calendarGrid(year, month) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 0 || month > 11) return [];
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Math.ceil((offset + days) / 7) * 7;
  return Array.from({ length: cells }, (_, index) => {
    const day = index - offset + 1;
    return day < 1 || day > days ? null : localDateKey(new Date(year, month, day));
  });
}

function bestLoggedEstimate(sessions, exerciseNames) {
  const normalize = (value) => String(value || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const accepted = new Set(exerciseNames.map(normalize));
  let best = null;
  for (const session of sessions) {
    for (const log of session.logs || []) {
      if (!accepted.has(normalize(log.exercise))) continue;
      const sets = Array.isArray(log.sets) ? log.sets : [];
      for (const set of sets) {
        if (!Number.isFinite(set.loadKg) || set.loadKg <= 0) continue;
        const estimate = estimateOneRepMax(set.loadKg, set.reps);
        if (estimate !== null && (!best || estimate > best.estimateKg)) best = { estimateKg: estimate, loadKg: set.loadKg, reps: set.reps, completedAt: session.completedAt };
      }
    }
  }
  return best;
}

function summarizeExerciseProgress(sessions) {
  const byExercise = new Map();
  const normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  for (const session of sessions) {
    const timestamp = Date.parse(session.completedAt);
    if (!Number.isFinite(timestamp)) continue;
    const sessionBest = new Map();
    for (const log of session.logs || []) {
      const exercise = String(log.exercise || "").trim();
      const key = normalize(exercise);
      if (!key) continue;
      for (const set of Array.isArray(log.sets) ? log.sets : []) {
        if (!set || !Number.isFinite(set.loadKg) || set.loadKg <= 0) continue;
        const estimateKg = estimateOneRepMax(set.loadKg, set.reps);
        if (estimateKg === null) continue;
        const current = sessionBest.get(key);
        if (!current || estimateKg > current.estimateKg) {
          sessionBest.set(key, { exercise, completedAt: session.completedAt, timestamp, loadKg: set.loadKg, reps: set.reps, estimateKg });
        }
      }
    }
    for (const [key, performance] of sessionBest) {
      const exposures = byExercise.get(key) || [];
      exposures.push(performance);
      byExercise.set(key, exposures);
    }
  }
  return [...byExercise.values()].map((items) => {
    items.sort((a, b) => a.timestamp - b.timestamp);
    const exposures = items.slice(-6).map(({ timestamp, ...item }) => item);
    const latest = exposures[exposures.length - 1];
    const previous = exposures.length > 1 ? exposures[exposures.length - 2] : null;
    const changeKg = previous ? Math.round((latest.estimateKg - previous.estimateKg) * 10) / 10 : null;
    const trend = changeKg === null ? "first" : changeKg > 0.5 ? "up" : changeKg < -0.5 ? "down" : "steady";
    return { exercise: latest.exercise, exposures, latest, previous, changeKg, trend };
  }).sort((a, b) => Date.parse(b.latest.completedAt) - Date.parse(a.latest.completedAt) || a.exercise.localeCompare(b.exercise));
}

function summarizeMovementSets(sessions, catalog, now = Date.now()) {
  const categories = ["Arms", "Back", "Chest", "Core", "Legs", "Shoulders", "Cardio", "Other"];
  const counts = Object.fromEntries(categories.map((category) => [category, 0]));
  const normalize = (value) => String(value || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const aliases = new Map();
  for (const item of catalog) {
    if (!item || typeof item.group !== "string") continue;
    for (const name of [item.name, ...(Array.isArray(item.aliases) ? item.aliases : [])]) {
      const key = normalize(name);
      if (key) aliases.set(key, item.group);
    }
  }
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  let totalSets = 0, unmappedSets = 0, sessionCount = 0;
  for (const session of sessions) {
    const time = Date.parse(session.completedAt);
    if (!Number.isFinite(time) || time < start.getTime() || time > now) continue;
    sessionCount++;
    for (const log of session.logs || []) {
      const sets = Array.isArray(log.sets) ? log.sets.length : Number.isInteger(log.sets) ? log.sets : 0;
      if (sets <= 0) continue;
      const group = aliases.get(normalize(log.exercise));
      const category = categories.find((item) => item.toLocaleLowerCase() === String(group || "").toLocaleLowerCase()) || "Other";
      counts[category] += sets;
      totalSets += sets;
      if (category === "Other") unmappedSets += sets;
    }
  }
  return { counts, totalSets, unmappedSets, sessionCount };
}

function normalizeWorkoutLogs(logs) {
  if (!Array.isArray(logs) || logs.length > 40) return null;
  let totalSets = 0;
  const normalized = [];
  for (const log of logs) {
    if (!log || typeof log.exercise !== "string") return null;
    const exercise = log.exercise.trim();
    if (!exercise || exercise.length > 80) return null;
    let sets;
    if (Number.isInteger(log.sets)) {
      // Upgrade v1 aggregated records without losing the recorded set count or shared values.
      if (log.sets < 0 || log.sets > 20 || !Number.isInteger(log.reps) || log.reps < 1 || log.reps > 100 || !Number.isFinite(log.loadKg) || log.loadKg < 0 || log.loadKg > 1000) return null;
      sets = Array.from({ length: log.sets }, () => ({ reps: log.reps, loadKg: log.loadKg }));
    } else if (Array.isArray(log.sets)) {
      if (log.sets.length > 20) return null;
      sets = [];
      for (const set of log.sets) {
        if (!set || !Number.isInteger(set.reps) || set.reps < 1 || set.reps > 100 || !Number.isFinite(set.loadKg) || set.loadKg < 0 || set.loadKg > 1000) return null;
        sets.push({ reps: set.reps, loadKg: Math.round(set.loadKg * 100) / 100 });
      }
    } else return null;
    totalSets += sets.length;
    if (totalSets > 100) return null;
    normalized.push({ exercise, sets });
  }
  return normalized;
}

function normalizeMovementGroup(group) {
  return typeof group === "string" ? group.trim().toLocaleLowerCase() : "";
}

/** Same-pattern substitutes for the one-tap active-workout swap. Returns null when the
    current movement has no catalog pattern (nothing honest to suggest), otherwise the
    catalog names sharing its group that are not already taken by this session. */
function swapCandidates(catalog, current, taken) {
  if (!Array.isArray(catalog) || typeof current !== "string") return null;
  const key = current.trim().toLocaleLowerCase();
  if (!key) return null;
  const entry = catalog.find((item) => item && typeof item.name === "string"
    && (item.name.trim().toLocaleLowerCase() === key
      || (Array.isArray(item.aliases) && item.aliases.some((alias) => typeof alias === "string" && alias.trim().toLocaleLowerCase() === key))));
  if (!entry) return null;
  const group = normalizeMovementGroup(entry.group);
  if (!group) return null;
  const session = new Set((Array.isArray(taken) ? taken : [current]).map((name) => String(name).trim().toLocaleLowerCase()));
  session.add(key);
  const seen = new Set();
  const options = [];
  for (const item of catalog) {
    if (!item || typeof item.name !== "string" || normalizeMovementGroup(item.group) !== group) continue;
    const nameKey = item.name.trim().toLocaleLowerCase();
    if (session.has(nameKey) || seen.has(nameKey)) continue;
    seen.add(nameKey);
    options.push(item.name.trim());
  }
  return options;
}

module.exports = { countThisWeek, summarizeTrainingSnapshot, estimateOneRepMax, localDateKey, summarizeNutrition, sumWater, normalizeNutritionInput, isValidWaterAmount, normalizeRoutineInput, normalizeWorkoutLogs, calendarGrid, summarizeMovementSets, summarizeExerciseProgress, bestLoggedEstimate, swapCandidates };
