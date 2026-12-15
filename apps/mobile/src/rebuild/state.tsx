import React, { createContext, PropsWithChildren, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import { countThisWeek, estimateOneRepMax, isValidWaterAmount, normalizeNutritionInput, normalizeRoutineInput, normalizeWorkoutLogs } from "./model.js";
export { estimateOneRepMax };

export type NutritionEntry = { id: string; name: string; calories: number; proteinG: number; carbsG: number; fatG: number; loggedAt: string; source?: string; basis?: string; sourceUrl?: string };
export type WaterEntry = { id: string; milliliters: number; loggedAt: string };
export const thisWeekCount = countThisWeek;

export type RepTarget = { min: number; max: number };
export type MovementPrescription = { exercise: string; targets: RepTarget[]; note?: string };
export type Routine = { id: string; name: string; exercises: string[]; source?: "starter" | "custom"; prescriptions?: MovementPrescription[] };
export type SetLog = { exercise: string; sets: { reps: number; loadKg: number }[] };
export type Session = { id: string; name: string; completedAt: string; logs: SetLog[] };
type Active = { id: string; name: string; exercises: string[]; prescriptions?: MovementPrescription[] };
type AppData = { revision: number; routines: Routine[]; sessions: Session[]; plan: Routine | null; displayName: string; meals: NutritionEntry[]; waterEntries: WaterEntry[] };

export const STARTER_ROUTINES: Routine[] = [
  { id: "starter-pull", name: "Pull", source: "starter", exercises: ["Seated Cable Row", "Lat Pulldown", "Barbell Shrug", "Biceps Curl"] },
  { id: "starter-legs", name: "Legs", source: "starter", exercises: ["Squat", "Deadlift", "Lying Leg Curl", "Calf Raise"] },
  { id: "starter-push", name: "Push", source: "starter", exercises: ["Bench Press", "Overhead Press", "Incline Dumbbell Press", "Triceps Pushdown"] },
];
const EMPTY: AppData = { revision: 0, routines: STARTER_ROUTINES, sessions: [], plan: null, displayName: "Athlete", meals: [], waterEntries: [] };
const KEY = "montewo.product.rebuild.v1";
const slotKey = (slot: number) => `${KEY}.${slot}`;

async function readData(): Promise<AppData> {
  try {
    const raw: Array<string | null> = [];
    for (const slot of [0, 1]) {
      if (Platform.OS === "web") raw.push(window.localStorage.getItem(slotKey(slot)));
      else {
        const file = new File(Paths.document, `${slotKey(slot)}.json`);
        if (!file.exists) raw.push(null);
        else {
          if (file.size > 2_000_000) throw new Error("Saved training data is unexpectedly large.");
          raw.push(await file.text());
        }
      }
    }
    const stored = raw.filter((value): value is string => value !== null);
    if (!stored.length) return EMPTY;
    const valid: AppData[] = [];
    for (const value of stored) {
      try {
        const parsed = JSON.parse(value);
        if (parsed?.version === 1 && Number.isSafeInteger(parsed.revision) && parsed.revision >= 0 && Array.isArray(parsed.routines) && Array.isArray(parsed.sessions)) {
          const meals = parsed.meals === undefined ? [] : parsed.meals;
          const waterEntries = parsed.waterEntries === undefined ? [] : parsed.waterEntries;
          const sessions = parsed.sessions.map((item: any) => {
            const logs = normalizeWorkoutLogs(item?.logs);
            if (!item || typeof item.id !== "string" || typeof item.name !== "string" || item.name.length > 80 || typeof item.completedAt !== "string" || !Number.isFinite(Date.parse(item.completedAt)) || !logs || logs.reduce((sum, log) => sum + log.sets.length, 0) < 1) return null;
            return { id: item.id, name: item.name, completedAt: item.completedAt, logs };
          });
          const validMeal = (item: any) => item && typeof item.id === "string" && typeof item.name === "string" && item.name.length <= 80 && Number.isInteger(item.calories) && item.calories >= 0 && item.calories <= 5000 && [item.proteinG, item.carbsG, item.fatG].every((n) => Number.isFinite(n) && n >= 0 && n <= 500) && typeof item.loggedAt === "string" && Number.isFinite(Date.parse(item.loggedAt)) && (item.source === undefined || (typeof item.source === "string" && item.source.length <= 80)) && (item.basis === undefined || (typeof item.basis === "string" && item.basis.length <= 100)) && (item.sourceUrl === undefined || (typeof item.sourceUrl === "string" && item.sourceUrl.length <= 300 && /^https:\/\//i.test(item.sourceUrl)));
          const validWater = (item: any) => item && typeof item.id === "string" && Number.isInteger(item.milliliters) && item.milliliters >= 50 && item.milliliters <= 2000 && typeof item.loggedAt === "string" && Number.isFinite(Date.parse(item.loggedAt));
          if (sessions.length > 5000 || sessions.some((item: Session | null) => item === null) || !Array.isArray(meals) || meals.length > 5000 || !meals.every(validMeal) || !Array.isArray(waterEntries) || waterEntries.length > 10000 || !waterEntries.every(validWater)) continue;
          valid.push({ revision: parsed.revision, routines: parsed.routines, sessions: sessions as Session[], plan: parsed.plan || null, displayName: typeof parsed.displayName === "string" ? parsed.displayName.slice(0, 48) : "Athlete", meals, waterEntries });
        }
      } catch { /* a second valid slot may contain the previous committed copy */ }
    }
    if (!valid.length) throw new Error("Neither local save could be read safely.");
    return valid.sort((a, b) => b.revision - a.revision)[0];
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : "Local training data could not be read safely.");
  }
}

async function writeData(data: AppData) {
  const slot = data.revision % 2;
  const serialized = JSON.stringify({ version: 1, ...data });
  if (Platform.OS === "web") window.localStorage.setItem(slotKey(slot), serialized);
  else await new File(Paths.document, `${slotKey(slot)}.json`).write(serialized);
}

type ContextValue = {
  data: AppData;
  ready: boolean;
  storageStatus: string;
  storageWritable: boolean;
  active: Active | null;
  createPlan: (name: string, routineId: string) => Promise<void>;
  clearPlan: () => Promise<void>;
  addRoutine: (name: string, exercises: string[]) => Promise<void>;
  startWorkout: (routine?: Routine) => void;
  cancelWorkout: () => void;
  finishWorkout: (logs: SetLog[]) => Promise<void>;
  updateName: (name: string) => Promise<void>;
  addMeal: (meal: Omit<NutritionEntry, "id" | "loggedAt">) => Promise<void>;
  removeMeal: (id: string) => Promise<void>;
  addWater: (milliliters: number) => Promise<void>;
};
const Context = createContext<ContextValue | null>(null);

export function AppProvider({ children }: PropsWithChildren) {
  const [data, setData] = useState<AppData>(EMPTY);
  const dataRef = useRef<AppData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [storageStatus, setStorageStatus] = useState("Loading local training data…");
  const [storageWritable, setStorageWritable] = useState(true);
  const writableRef = useRef(true);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [active, setActive] = useState<Active | null>(null);

  useEffect(() => {
    let mounted = true;
    readData().then((next) => {
      if (!mounted) return;
      dataRef.current = next;
      setData(next);
      setStorageStatus(Platform.OS === "web" ? "Saved on this browser" : "Saved on this device");
      writableRef.current = true;
      setStorageWritable(true);
      setReady(true);
    }).catch((error) => {
      if (!mounted) return;
      setStorageStatus(error instanceof Error ? error.message : "Local storage unavailable.");
      writableRef.current = false;
      setStorageWritable(false);
      setReady(true);
    });
    return () => { mounted = false; };
  }, []);

  function commit(update: (current: AppData) => AppData): Promise<void> {
    const operation = queue.current.then(async () => {
      if (!writableRef.current) throw new Error("Local data could not be read safely. Changes are blocked to protect existing records.");
      const current = dataRef.current;
      const next = { ...update(current), revision: current.revision + 1 };
      await writeData(next);
      dataRef.current = next;
      setData(next);
      setStorageStatus(Platform.OS === "web" ? "Saved on this browser" : "Saved on this device");
    }).catch((error) => {
      setStorageStatus(error instanceof Error ? error.message : "Could not save locally. Keep the app open and try again.");
      throw error;
    });
    queue.current = operation.then(() => undefined, () => undefined);
    return operation;
  }
  function createPlan(name: string, routineId: string) {
    return commit((current) => {
      const base = current.routines.find((routine) => routine.id === routineId) || STARTER_ROUTINES[0];
      return { ...current, plan: { ...base, id: `plan-${Date.now()}`, name: name.trim() || base.name } };
    });
  }
  function clearPlan() { return commit((current) => ({ ...current, plan: null })); }
  function addRoutine(name: string, exercises: string[]) {
    const normalized = normalizeRoutineInput(name, exercises);
    if (!normalized) return Promise.reject(new Error("Use a routine name and 1–20 unique movement names (64 characters max each)."));
    const routine: Routine = { id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, ...normalized, source: "custom" };
    return commit((current) => {
      if (current.routines.length >= 100) throw new Error("Routine limit reached. Remove an old custom routine before adding another.");
      return { ...current, routines: [routine, ...current.routines] };
    });
  }
  function startWorkout(routine?: Routine) {
    const chosen = routine || { id: "empty", name: "Empty Workout", exercises: [] };
    setActive({ id: `session-${Date.now()}`, name: chosen.name, exercises: chosen.exercises, prescriptions: chosen.prescriptions });
  }
  function cancelWorkout() { setActive(null); }
  function finishWorkout(logs: SetLog[]) {
    if (!active) return Promise.reject(new Error("There is no active workout to save."));
    const normalizedLogs = normalizeWorkoutLogs(logs);
    if (!normalizedLogs || normalizedLogs.reduce((sum, log) => sum + log.sets.length, 0) < 1) return Promise.reject(new Error("Log at least one valid set before finishing the workout."));
    const session: Session = { id: active.id, name: active.name, completedAt: new Date().toISOString(), logs: normalizedLogs };
    return commit((current) => ({ ...current, sessions: [session, ...current.sessions] })).then(() => setActive(null));
  }
  function updateName(name: string) {
    return commit((current) => ({ ...current, displayName: name.trim().slice(0, 48) || "Athlete" }));
  }
  function addMeal(input: Omit<NutritionEntry, "id" | "loggedAt">) {
    const normalized = normalizeNutritionInput(input);
    if (!normalized) return Promise.reject(new Error("Enter a name and valid nutrition estimates (calories 0–5000, macros 0–500 g)."));
    const entry: NutritionEntry = { ...normalized, id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, loggedAt: new Date().toISOString() };
    return commit((current) => {
      if (current.meals.length >= 5000) throw new Error("Meal history is full. Remove older entries before adding another.");
      return { ...current, meals: [entry, ...current.meals] };
    });
  }
  function removeMeal(id: string) {
    return commit((current) => ({ ...current, meals: current.meals.filter((meal) => meal.id !== id) }));
  }
  function addWater(milliliters: number) {
    if (!isValidWaterAmount(milliliters)) return Promise.reject(new Error("Water amount must be between 50 and 2,000 mL."));
    const entry: WaterEntry = { id: `water-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, milliliters, loggedAt: new Date().toISOString() };
    return commit((current) => {
      if (current.waterEntries.length >= 10000) throw new Error("Water history is full.");
      return { ...current, waterEntries: [entry, ...current.waterEntries] };
    });
  }

  const value = useMemo(() => ({ data, ready, storageStatus, storageWritable, active, createPlan, clearPlan, addRoutine, startWorkout, cancelWorkout, finishWorkout, updateName, addMeal, removeMeal, addWater }), [data, ready, storageStatus, storageWritable, active]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAppData() {
  const value = useContext(Context);
  if (!value) throw new Error("useAppData must be used inside AppProvider");
  return value;
}
