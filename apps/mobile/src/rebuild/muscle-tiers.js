// Structured muscle-tier and workout-folder model.
// Schema follows the product spec: a four-step local tier ladder (Bati → Fò → Chanpyon → Mèt),
// muscle groups with figure views and accent colors, and workout folders with exercise metadata.
// Every value shown to the athlete is COMPUTED from their own logged sessions — nothing in this
// file is a sample result. Tiers are LOCAL session milestones (Bati 0, Fò 10, Chanpyon 16,
// Mèt 20 sessions per muscle group); they are not awarded MONTE ranks, which come only from
// the published D1 service.

export const TIER_LADDER = [
  { id: "bati", title: "Bati", tier: 1, label: "BUILDING", minSessions: 0 },
  { id: "fo", title: "Fò", tier: 2, label: "STRENGTH", minSessions: 10 },
  { id: "chanpyon", title: "Chanpyon", tier: 3, label: "MASTERING", minSessions: 16 },
  { id: "met", title: "Mèt", tier: 4, label: "ELITE", minSessions: 20 },
];

// Mèt milestone — the progress denominator shown as X/20 on every card.
export const SESSIONS_TARGET = 20;

export const MUSCLE_GROUPS = [
  { id: "arms", label: "Arms", views: ["front", "back"], accentHex: "#A855F7", sourceGroups: ["Arms"] },
  { id: "chest", label: "Chest", views: ["front"], accentHex: "#38BDF8", sourceGroups: ["Chest"] },
  { id: "chest_back", label: "Chest & Back", views: ["front", "back"], accentHex: "#38BDF8", sourceGroups: ["Chest", "Back"] },
  { id: "legs", label: "Legs", views: ["front", "back"], accentHex: "#F59E0B", sourceGroups: ["Legs"] },
  { id: "core", label: "Core", views: ["front"], accentHex: "#9333EA", sourceGroups: ["Core"] },
  { id: "core_posterior", label: "Core & Posterior", views: ["back"], accentHex: "#9333EA", sourceGroups: ["Core", "Back"] },
];

// Folders mirror the spec's workoutFolders entries (ids, codes, featured exercises, exerciseIds);
// `keywords` and `dayTitle` are implementation details used to match real logged sessions and to
// open the linked program day. No activation numbers live here — they come from the athlete's log.
export const WORKOUT_FOLDERS = [
  {
    id: "folder_push_chest",
    title: "Push & Chest",
    code: "01 · UPPER BODY",
    featuredExercise: "Pushups",
    targetMuscles: ["Chest", "Triceps", "Front Delts"],
    recommendedReps: 12,
    exerciseIds: ["ex_pushups", "ex_dips", "ex_pike_pushups"],
    dayTitle: "Push",
    accentHex: "#38BDF8",
    keywords: ["pushup", "push up", "bench", "barbell press", "dumbbell press", "overhead press", "shoulder press", "arnold press", "dip", "pushdown", "skullcrusher", "lateral raise", "fly", "pullover", "triceps", "pec"],
  },
  {
    id: "folder_legs_core",
    title: "Legs & Core",
    code: "02 · LOWER & CORE",
    featuredExercise: "Squats & Lunges",
    targetMuscles: ["Quads", "Glutes", "Hamstrings"],
    recommendedReps: 15,
    exerciseIds: ["ex_squats", "ex_lunges", "ex_plank"],
    dayTitle: "Legs",
    accentHex: "#F59E0B",
    keywords: ["squat", "lunge", "leg press", "leg extension", "leg curl", "calf", "adductor", "hamstring", "glute", "hip", "deadlift", "rdl", "plank", "leg day"],
  },
];

const normalize = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function tierForCount(count) {
  let picked = TIER_LADDER[0];
  for (const rung of TIER_LADDER) if (count >= rung.minSessions) picked = rung;
  return picked;
}

export function progressPercent(count) {
  return Math.min(100, Math.max(0, Math.round((count / SESSIONS_TARGET) * 100)));
}

// A session counts once for a group when any of its logged exercises maps to one of the
// group's source categories (catalog shape matches screens.tsx `movementCatalog`).
export function computeMuscleGroups(sessions, catalog) {
  const aliases = new Map();
  for (const item of catalog || []) {
    if (!item || typeof item.group !== "string") continue;
    for (const name of [item.name, ...(Array.isArray(item.aliases) ? item.aliases : [])]) {
      const key = normalize(name);
      if (key) aliases.set(key, item.group);
    }
  }
  const counts = Object.fromEntries(MUSCLE_GROUPS.map((group) => [group.id, 0]));
  for (const session of sessions || []) {
    const hit = new Set();
    for (const log of session.logs || []) {
      if (!Array.isArray(log.sets) || log.sets.length === 0) continue;
      const category = aliases.get(normalize(log.exercise));
      if (!category) continue;
      for (const group of MUSCLE_GROUPS) {
        if (group.sourceGroups.some((source) => source.toLocaleLowerCase() === String(category).toLocaleLowerCase())) hit.add(group.id);
      }
    }
    for (const id of hit) counts[id] += 1;
  }
  return MUSCLE_GROUPS.map((group) => {
    const count = counts[group.id];
    const rung = tierForCount(count);
    const progress = progressPercent(count);
    return {
      ...group,
      sessionsCompleted: count,
      sessionsTarget: SESSIONS_TARGET,
      tier: rung.tier,
      rankTitle: rung.title,
      tierLabel: rung.label,
      progressPercent: progress,
      activationScore: progress / 100,
    };
  });
}

export function computeFolders(sessions) {
  return WORKOUT_FOLDERS.map((folder) => {
    let count = 0;
    for (const session of sessions || []) {
      const matched = (session.logs || []).some((log) => {
        if (!Array.isArray(log.sets) || log.sets.length === 0) return false;
        const name = normalize(log.exercise);
        return folder.keywords.some((keyword) => name.includes(normalize(keyword)));
      });
      if (matched) count += 1;
    }
    const rung = tierForCount(count);
    return {
      ...folder,
      sessionsCompleted: count,
      sessionsTarget: SESSIONS_TARGET,
      tier: rung.tier,
      rankTitle: rung.title,
      tierLabel: rung.label,
      progressPercent: progressPercent(count),
    };
  });
}
