import React, { createContext, PropsWithChildren, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";
import { countThisWeek, estimateOneRepMax, isValidWaterAmount, normalizeNutritionInput, normalizeRoutineInput, normalizeWorkoutLogs } from "./model.js";
import { nutritionApiBase } from "./nutrition-api-base";
import { mergeCloudRows, MEAL_CAP, SESSION_CAP, suppressCloudRecord, validateSuppressedCloudRecords } from "./sync-model.js";
import { planSyncV2, applyLocalSyncAction, nextSyncBaseline, localActionStillCurrent } from "./sync-v2-planner.js";
import { editMeal as changeMeal, editWater as changeWater, editSession as changeSession, remove as removeRecord } from "./record-edits.js";
import { changeCustomRoutine, deleteCustomRoutine } from "./routine-edits.js";
import {
  deleteAppSyncRecords,
  fetchAppSyncRecords,
  fetchAppSyncDeletions,
  mutateAppSyncRecord,
  getAuthUser,
  parseSession,
  deleteAccount as supabaseDeleteAccount,
  readConfig,
  refreshSession,
  saveAppSyncBatch,
  serializeSession,
  SESSION_KEY,
  sessionUsable,
  signInWithPassword,
  signOut as supabaseSignOut,
  signUpWithPassword,
  updateAccountCredentials,
  type SupabaseConfig,
  type SupabaseSession,
} from "../supabase.js";
export { estimateOneRepMax };

export type NutritionEntry = { id: string; name: string; calories: number; proteinG: number; carbsG: number; fatG: number; loggedAt: string; source?: string; basis?: string; sourceUrl?: string };
export type WaterEntry = { id: string; milliliters: number; loggedAt: string };
export const thisWeekCount = countThisWeek;

export type RepTarget = { min: number; max: number };
export type MovementPrescription = { exercise: string; targets: RepTarget[]; note?: string };
export type Routine = { id: string; name: string; exercises: string[]; source?: "starter" | "custom"; prescriptions?: MovementPrescription[] };
export type SetLog = { exercise: string; sets: { reps: number; loadKg: number }[] };
export type Session = { id: string; name: string; completedAt: string; logs: SetLog[] };
type Active = { id: string; name: string; exercises: string[]; prescriptions?: MovementPrescription[]; logs?: SetLog[] };
type AppData = { theme: "steel" | "midnight"; workoutWeightUnit: "kg" | "lb"; revision: number; routines: Routine[]; sessions: Session[]; plan: Routine | null; displayName: string; avatar: string | null; meals: NutritionEntry[]; waterEntries: WaterEntry[]; suppressedCloudRecords: { record_type: "workout" | "nutrition"; record_id: string }[]; syncBaseline: { accountId: string; records: CloudRow[] } | null };
type SyncSummary = { uploaded: number; downloaded: number; conflicts: number };
type CloudRow = { record_type: "workout" | "nutrition"; record_id: string; payload: unknown };

export const STARTER_ROUTINES: Routine[] = [
  { id: "starter-pull", name: "Pull", source: "starter", exercises: ["Seated Cable Row", "Lat Pulldown", "Barbell Shrug", "Biceps Curl"] },
  { id: "starter-legs", name: "Legs", source: "starter", exercises: ["Squat", "Deadlift", "Lying Leg Curl", "Calf Raise"] },
  { id: "starter-push", name: "Push", source: "starter", exercises: ["Bench Press", "Overhead Press", "Incline Dumbbell Press", "Triceps Pushdown"] },
];
const EMPTY: AppData = { theme: "steel", workoutWeightUnit: "kg", revision: 0, routines: STARTER_ROUTINES, sessions: [], plan: null, displayName: "Athlete", avatar: null, meals: [], waterEntries: [], suppressedCloudRecords: [], syncBaseline: null };
const KEY = "montewo.product.rebuild.v1";
const slotKey = (slot: number) => `${KEY}.${slot}`;
const SYNC_BATCH = 100;

async function readData(): Promise<AppData> {
  try {
    const raw: Array<string | null> = [];
    for (const slot of [0, 1]) {
      if (Platform.OS === "web") raw.push(window.localStorage.getItem(slotKey(slot)));
      else {
        const file = new File(Paths.document, `${slotKey(slot)}.json`);
        if (!file.exists) raw.push(null);
        else {
          if (file.size > 8_000_000) throw new Error("Saved training data is unexpectedly large.");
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
          const suppressedCloudRecords = parsed.suppressedCloudRecords === undefined ? [] : parsed.suppressedCloudRecords;
          const syncBaseline = parsed.syncBaseline === undefined ? null : parsed.syncBaseline;
          const sessions = parsed.sessions.map((item: any) => {
            const logs = normalizeWorkoutLogs(item?.logs);
            if (!item || typeof item.id !== "string" || item.id.length > 128 || typeof item.name !== "string" || item.name.length > 80 || typeof item.completedAt !== "string" || !Number.isFinite(Date.parse(item.completedAt)) || !logs || logs.reduce((sum, log) => sum + log.sets.length, 0) < 1) return null;
            return { id: item.id, name: item.name, completedAt: item.completedAt, logs };
          });
          const validMeal = (item: any) => item && typeof item.id === "string" && item.id.length <= 128 && typeof item.name === "string" && item.name.length <= 80 && Number.isInteger(item.calories) && item.calories >= 0 && item.calories <= 5000 && [item.proteinG, item.carbsG, item.fatG].every((n) => Number.isFinite(n) && n >= 0 && n <= 500) && typeof item.loggedAt === "string" && Number.isFinite(Date.parse(item.loggedAt)) && (item.source === undefined || (typeof item.source === "string" && item.source.length <= 80)) && (item.basis === undefined || (typeof item.basis === "string" && item.basis.length <= 100)) && (item.sourceUrl === undefined || (typeof item.sourceUrl === "string" && item.sourceUrl.length <= 300 && /^https:\/\//i.test(item.sourceUrl)));
          const validWater = (item: any) => item && typeof item.id === "string" && Number.isInteger(item.milliliters) && item.milliliters >= 50 && item.milliliters <= 2000 && typeof item.loggedAt === "string" && Number.isFinite(Date.parse(item.loggedAt));
          if (sessions.length > SESSION_CAP || sessions.some((item: Session | null) => item === null) || !Array.isArray(meals) || meals.length > MEAL_CAP || !meals.every(validMeal) || !Array.isArray(waterEntries) || waterEntries.length > 10000 || !waterEntries.every(validWater) || !validateSuppressedCloudRecords(suppressedCloudRecords)) continue;
          if (syncBaseline !== null) {
            try { planSyncV2({accountId:syncBaseline.accountId, baseline:syncBaseline, current:{sessions,meals,suppressedCloudRecords}, remote:[], deletions:[]}); }
            catch { continue; }
          }
          valid.push({ theme: parsed.theme === "midnight" ? "midnight" : "steel", workoutWeightUnit: parsed.workoutWeightUnit === "lb" ? "lb" : "kg", revision: parsed.revision, routines: parsed.routines, sessions: sessions as Session[], plan: parsed.plan || null, displayName: typeof parsed.displayName === "string" ? parsed.displayName.slice(0, 48) : "Athlete", avatar: typeof parsed.avatar === "string" && parsed.avatar.startsWith("data:image/") && parsed.avatar.length <= 400_000 ? parsed.avatar : null, meals, waterEntries, suppressedCloudRecords, syncBaseline });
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
  if (serialized.length > 1_900_000) throw new Error("Local storage limit reached. Nothing was overwritten.");
  if (Platform.OS === "web") window.localStorage.setItem(slotKey(slot), serialized);
  else await new File(Paths.document, `${slotKey(slot)}.json`).write(serialized);
}

type ContextValue = {
  data: AppData;
  ready: boolean;
  storageStatus: string;
  storageWritable: boolean;
  active: Active | null;
  accountReady: boolean;
  accountAvailable: boolean;
  accountSignUpEnabled: boolean;
  accountEmail: string | null;
  accountStatus: string;
  accountBusy: boolean;
  offline: boolean;
  createAccount: (email: string, password: string) => Promise<{ confirmationRequired: boolean }>;
  signInToAccount: (email: string, password: string) => Promise<void>;
  signOutOfAccount: () => Promise<void>;
  changeAccountEmail: (email: string) => Promise<void>;
  changeAccountPassword: (password: string) => Promise<void>;
  syncAccountData: () => Promise<SyncSummary>;
  deleteCloudBackup: () => Promise<void>;
  createPlan: (name: string, routineId: string) => Promise<void>;
  clearPlan: () => Promise<void>;
  addRoutine: (name: string, exercises: string[]) => Promise<void>;
  editRoutine: (id: string, name: string, exercises: string[]) => Promise<void>;
  removeRoutine: (id: string) => Promise<void>;
  startWorkout: (routine?: Routine) => void;
  cancelWorkout: () => void;
  finishWorkout: (logs: SetLog[]) => Promise<void>;
  swapExercise: (from: string, to: string) => Promise<void>;
  updateActiveLogs: (logs: SetLog[]) => void;
  updateName: (name: string) => Promise<void>;
  updateWorkoutWeightUnit: (unit: "kg" | "lb") => Promise<void>;
  updateTheme: (theme: "steel" | "midnight") => Promise<void>;
  updateAvatar: (dataUrl: string | null) => Promise<void>;
  deleteAccount: () => Promise<void>;
  addMeal: (meal: Omit<NutritionEntry, "id" | "loggedAt">) => Promise<void>;
  editMeal: (id: string, input: Omit<NutritionEntry, "id" | "loggedAt">) => Promise<void>;
  removeMeal: (id: string) => Promise<void>;
  editWater: (id: string, amount: number) => Promise<void>;
  removeWater: (id: string) => Promise<void>;
  editSession: (id: string, name: string, logs: SetLog[]) => Promise<void>;
  removeSession: (id: string) => Promise<void>;
  addWater: (milliliters: number) => Promise<void>;
};
const Context = createContext<ContextValue | null>(null);

function appConfig(): SupabaseConfig | null {
  const extra = (Constants.expoConfig?.extra as any)?.supabase || {};
  return readConfig({ url: extra.url, publishableKey: extra.publishableKey, signUpEnabled: extra.signUpEnabled });
}

async function readStoredAuthSession(): Promise<SupabaseSession | null> {
  try {
    const raw = Platform.OS === "web" ? window.sessionStorage.getItem(SESSION_KEY) : await SecureStore.getItemAsync(SESSION_KEY);
    return parseSession(raw);
  } catch { return null; }
}

async function writeStoredAuthSession(session: SupabaseSession | null): Promise<void> {
  if (Platform.OS === "web") {
    if (!session) window.sessionStorage.removeItem(SESSION_KEY);
    else {
      const value = serializeSession(session);
      if (!value) throw new Error("Account session could not be stored safely.");
      window.sessionStorage.setItem(SESSION_KEY, value);
    }
    return;
  }
  if (!session) await SecureStore.deleteItemAsync(SESSION_KEY);
  else {
    const value = serializeSession(session);
    if (!value) throw new Error("Account session could not be stored safely.");
    await SecureStore.setItemAsync(SESSION_KEY, value);
  }
}

async function boundedFetch(input: RequestInfo | URL, init?: RequestInit, timeoutMs = 12000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(input, { ...init, signal: controller.signal }); }
  finally { clearTimeout(timer); }
}

/** Web reports connectivity for free. Native has no cheap signal without a new dependency, so it keeps the tap-then-report flow. */
export function webOffline(): boolean {
  return Platform.OS === "web" && typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Network-level failures (fetch TypeError, boundedFetch abort) wear friendly copy on every surface. */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError" || /network request failed|fetch failed|load failed|could not reach supabase|the request timed out/i.test(error.message));
}

export function AppProvider({ children }: PropsWithChildren) {
  const [data, setData] = useState<AppData>(EMPTY);
  const dataRef = useRef<AppData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [storageStatus, setStorageStatus] = useState("Loading local training data…");
  const [storageWritable, setStorageWritable] = useState(true);
  const writableRef = useRef(true);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [active, setActive] = useState<Active | null>(null);
  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig | null>(() => appConfig());
  const supabaseConfigRef = useRef<SupabaseConfig | null>(supabaseConfig);
  const authSessionRef = useRef<SupabaseSession | null>(null);
  const [accountReady, setAccountReady] = useState(false);
  const [accountAvailable, setAccountAvailable] = useState(!!supabaseConfig);
  const [accountSignUpEnabled, setAccountSignUpEnabled] = useState(!!supabaseConfig?.signUpEnabled);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [accountStatus, setAccountStatus] = useState("Checking optional account backup…");
  const [accountBusy, setAccountBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const accountRecheckRef = useRef(false);
  const [accountRecheckTick, setAccountRecheckTick] = useState(0);
  const accountInitRef = useRef<() => void>(() => {});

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

  // Web connectivity events: surface offline honestly, and re-run the read-only account
  // check that failed while disconnected. Sync itself is never retried automatically —
  // "Nothing uploads until you choose Sync" stays a promise, not a hope.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const update = () => {
      const isOffline = window.navigator.onLine === false;
      setOffline(isOffline);
      if (!isOffline && accountRecheckRef.current) setAccountRecheckTick((tick) => tick + 1);
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (accountRecheckTick > 0 && accountRecheckRef.current) accountInitRef.current();
  }, [accountRecheckTick]);

  useEffect(() => {
    let mounted = true;
    async function initializeAccount() {
      accountRecheckRef.current = false;
      let configCheckFailed = false;
      let config = appConfig();
      if (!config) {
        try {
          // 3-second bound: a lagging backend or network must never hold the boot sequence —
          // the catch below keeps local-only mode available immediately. Runs on every platform
          // so native builds can pick up the public config without a rebuild.
          const response = await boundedFetch(`${nutritionApiBase()}/api/supabase/config`, { method: "GET", credentials: "omit", cache: "no-store" }, 3000);
          if (response.ok) {
            const publicConfig = await response.json();
            if (publicConfig?.available === true) config = readConfig({ url: publicConfig.url, publishableKey: publicConfig.publishableKey, signUpEnabled: publicConfig.signUpEnabled });
          }
        } catch { accountRecheckRef.current = true; configCheckFailed = true; /* local-only mode remains available when the config route is offline */ }
      }
      if (!mounted) return;
      supabaseConfigRef.current = config;
      setSupabaseConfig(config);
      setAccountAvailable(!!config);
      setAccountSignUpEnabled(!!config?.signUpEnabled);
      if (!config) {
        setAccountStatus(configCheckFailed ? "Cloud backup could not be checked without a connection. Your records stay on this device." : "Optional cloud backup is not configured. Your records stay on this device.");
        setAccountReady(true);
        return;
      }
      let session = await readStoredAuthSession();
      if (!session) {
        setAccountStatus("Optional cloud backup is ready. Sign in only if you want an account copy.");
        setAccountReady(true);
        return;
      }
      if (!sessionUsable(session)) {
        try {
          session = await refreshSession(config, session.refresh_token, boundedFetch);
          await writeStoredAuthSession(session);
        } catch (error) {
          if ([400, 401, 403].includes((error as any)?.status)) {
            session = null;
            await writeStoredAuthSession(null).catch(() => undefined);
          } else {
            authSessionRef.current = session;
            accountRecheckRef.current = true;
            setAccountStatus("Account check needs an internet connection. Local data remains available; sign in again if sync is needed.");
            setAccountReady(true);
            return;
          }
        }
      }
      if (session && sessionUsable(session)) {
        try {
          const user = await getAuthUser(config, session.access_token, boundedFetch);
          authSessionRef.current = session;
          setAccountEmail(user.email);
          setAccountStatus("Signed in. Nothing uploads until you choose Sync.");
        } catch (error) {
          if ([400, 401, 403].includes((error as any)?.status)) {
            await writeStoredAuthSession(null).catch(() => undefined);
            setAccountStatus("Your account session expired. Sign in again to sync.");
          } else {
            authSessionRef.current = session;
            accountRecheckRef.current = true;
            setAccountStatus("Account could not be checked offline. Local data remains available; sync when connected.");
          }
        }
      } else {
        setAccountStatus("Sign in to enable optional cloud backup. Your local data was not uploaded.");
      }
      if (mounted) setAccountReady(true);
    }
    accountInitRef.current = () => { if (mounted) void initializeAccount(); };
    void initializeAccount();
    return () => { mounted = false; };
  }, []);

  function enqueueCommit<T>(prepare: (current: AppData) => { data: AppData; result: T }): Promise<T> {
    const operation = queue.current.then(async () => {
      if (!writableRef.current) throw new Error("Local data could not be read safely. Changes are blocked to protect existing records.");
      const current = dataRef.current;
      const prepared = prepare(current);
      const next = { ...prepared.data, revision: current.revision + 1 };
      await writeData(next);
      dataRef.current = next;
      setData(next);
      setStorageStatus(Platform.OS === "web" ? "Saved on this browser" : "Saved on this device");
      return prepared.result;
    }).catch((error) => {
      setStorageStatus(error instanceof Error ? error.message : "Could not save locally. Keep the app open and try again.");
      throw error;
    });
    queue.current = operation.then(() => undefined, () => undefined);
    return operation;
  }
  function commit(update: (current: AppData) => AppData): Promise<void> {
    return enqueueCommit((current) => ({ data: update(current), result: undefined }));
  }
  function createPlan(name: string, routineId: string) {
    return commit((current) => {
      const base = routineId === "__current_plan__" ? current.plan : current.routines.find((routine) => routine.id === routineId);
      if (!base) throw new Error("Choose an available routine for your plan.");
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
  function editRoutine(id: string, name: string, exercises: string[]) {
    return commit((current) => ({ ...current, routines: changeCustomRoutine(current.routines, id, name, exercises) }));
  }
  function removeRoutine(id: string) {
    return commit((current) => ({ ...current, routines: deleteCustomRoutine(current.routines, id) }));
  }
  function startWorkout(routine?: Routine) {
    const chosen = routine || { id: "empty", name: "Empty Workout", exercises: [] };
    setActive({ id: `session-${Crypto.randomUUID()}`, name: chosen.name, exercises: chosen.exercises, prescriptions: chosen.prescriptions, logs: (chosen.exercises || []).map((exercise) => ({ exercise, sets: [] })) });
  }
  function cancelWorkout() { setActive(null); }
  /** One-tap swap: rename the movement in the live session; logged sets ride along untouched. */
  function swapExercise(from: string, to: string): Promise<void> {
    const next = to.trim();
    if (!next || next.length > 80) return Promise.reject(new Error("Choose a substitute movement (80 characters max)."));
    const key = from.trim().toLocaleLowerCase();
    setActive((current) => (current ? {
      ...current,
      exercises: current.exercises.map((name) => (name.toLocaleLowerCase() === key ? next : name)),
      logs: current.logs?.map((log) => (log.exercise.toLocaleLowerCase() === key ? { ...log, exercise: next } : log)),
    } : current));
    return Promise.resolve();
  }
  /** Mirrors the session screen's working set log into the live session so a dismissed
      modal (or remount) resumes with everything already logged instead of an empty list. */
  function updateActiveLogs(next: SetLog[]) {
    setActive((current) => (current ? { ...current, logs: next } : current));
  }
  function finishWorkout(logs: SetLog[]) {
    if (!active) return Promise.reject(new Error("There is no active workout to save."));
    const normalizedLogs = normalizeWorkoutLogs(logs);
    if (!normalizedLogs || normalizedLogs.reduce((sum, log) => sum + log.sets.length, 0) < 1) return Promise.reject(new Error("Log at least one valid set before finishing the workout."));
    const session: Session = { id: active.id, name: active.name, completedAt: new Date().toISOString(), logs: normalizedLogs };
    return commit((current) => {
      if (current.sessions.length >= SESSION_CAP) throw new Error("Workout history is full. Remove older sessions before adding another.");
      return { ...current, sessions: [session, ...current.sessions] };
    }).then(() => setActive(null));
  }
  function updateName(name: string) {
    return commit((current) => ({ ...current, displayName: name.trim().slice(0, 48) || "Athlete" }));
  }

  // Profile picture: a capped data URL stored with the local profile (same lifetime as the
  // display name — this device only, never uploaded by sync).
  function updateTheme(theme: "steel" | "midnight") {
    return commit((current) => ({ ...current, theme }));
  }

  function updateWorkoutWeightUnit(unit: "kg" | "lb") {
    return commit((current) => ({ ...current, workoutWeightUnit: unit }));
  }

  function updateAvatar(dataUrl: string | null) {
    const valid = typeof dataUrl === "string" && dataUrl.startsWith("data:image/") && dataUrl.length <= 400_000;
    return commit((current) => ({ ...current, avatar: valid ? dataUrl : null }));
  }

  async function deleteAccount(): Promise<void> {
    if (!supabaseConfigRef.current || !authSessionRef.current) throw new Error("Sign in first to delete your account.");
    if (webOffline()) {
      setAccountStatus("You're offline — nothing was changed. Try again when you reconnect.");
      throw new Error("You're offline — nothing was changed. Try again when you reconnect.");
    }
    setAccountBusy(true);
    try {
      const { config, session } = await ensureFreshAccountSession();
      await supabaseDeleteAccount(config, session.access_token, boundedFetch);
      authSessionRef.current = null;
      await writeStoredAuthSession(null);
      setAccountEmail(null);
      setAccountStatus("Account deleted. Your sign-in and cloud backup are gone; local records remain on this device.");
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unknown error.";
      // The server deletes the backup before the account, and a lost response can
      // hide success. Never promise that nothing changed after sending a request.
      const message = `Account deletion was not confirmed; the cloud backup may already have been removed. Local records remain on this device. ${detail}`;
      setAccountStatus(message);
      throw new Error(message);
    } finally { setAccountBusy(false); }
  }
  function addMeal(input: Omit<NutritionEntry, "id" | "loggedAt">) {
    const normalized = normalizeNutritionInput(input);
    if (!normalized) return Promise.reject(new Error("Enter a name and valid nutrition estimates (calories 0–5000, macros 0–500 g)."));
    const entry: NutritionEntry = { ...normalized, id: `meal-${Crypto.randomUUID()}`, loggedAt: new Date().toISOString() };
    return commit((current) => {
      if (current.meals.length >= MEAL_CAP) throw new Error("Meal history is full. Remove older entries before adding another.");
      return { ...current, meals: [entry, ...current.meals] };
    });
  }
  function editMeal(id: string, input: Omit<NutritionEntry, "id" | "loggedAt">) { return commit(current => ({ ...current, meals: changeMeal(current.meals, id, input) })); }
  function removeMeal(id: string) { return commit(current => ({ ...current, meals: removeRecord(current.meals, id), suppressedCloudRecords: suppressCloudRecord(current.suppressedCloudRecords, "nutrition", id) })); }
  function editWater(id: string, amount: number) { return commit(current => ({ ...current, waterEntries: changeWater(current.waterEntries, id, amount) })); }
  function removeWater(id: string) { return commit(current => ({ ...current, waterEntries: removeRecord(current.waterEntries, id) })); }
  function editSession(id: string, name: string, logs: SetLog[]) { return commit(current => ({ ...current, sessions: changeSession(current.sessions, id, name, logs) })); }
  function removeSession(id: string) { return commit(current => ({ ...current, sessions: removeRecord(current.sessions, id), suppressedCloudRecords: suppressCloudRecord(current.suppressedCloudRecords, "workout", id) })); }
  function addWater(milliliters: number) {
    if (!isValidWaterAmount(milliliters)) return Promise.reject(new Error("Water amount must be between 50 and 2,000 mL."));
    const entry: WaterEntry = { id: `water-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, milliliters, loggedAt: new Date().toISOString() };
    return commit((current) => {
      if (current.waterEntries.length >= 10000) throw new Error("Water history is full.");
      return { ...current, waterEntries: [entry, ...current.waterEntries] };
    });
  }

  async function createAccount(email: string, password: string): Promise<{ confirmationRequired: boolean }> {
    const config = supabaseConfigRef.current;
    if (!config) throw new Error("Account backup is not configured. Your local records are unchanged.");
    if (!config.signUpEnabled) throw new Error("New account creation is currently disabled. Sign in with an existing account or contact the MONTE WO team.");
    setAccountBusy(true);
    try {
      const result = await signUpWithPassword(config, email, password, (input, init) => boundedFetch(input, init, 30000));
      if (!result.session) {
        setAccountEmail(null);
        setAccountStatus("Check your email to confirm the account, then sign in here. Nothing has been uploaded.");
        return { confirmationRequired: true };
      }
      const user = await getAuthUser(config, result.session.access_token, boundedFetch);
      await writeStoredAuthSession(result.session);
      authSessionRef.current = result.session;
      setAccountEmail(user.email);
      setAccountStatus("Account created and signed in. Local data stays here until you choose Sync.");
      return { confirmationRequired: false };
    } catch (error) {
      const raw = error instanceof Error ? error.message : "Account could not be created.";
      const message = /outcome is unknown/i.test(raw) ? `${raw} Check your email before trying again.` : raw;
      setAccountStatus(message);
      throw new Error(message);
    } finally { setAccountBusy(false); }
  }

  async function signInToAccount(email: string, password: string): Promise<void> {
    const config = supabaseConfigRef.current;
    if (!config) throw new Error("Account backup is not configured. Your local records are unchanged.");
    setAccountBusy(true);
    try {
      const session = await signInWithPassword(config, email, password, boundedFetch);
      const user = await getAuthUser(config, session.access_token, boundedFetch);
      await writeStoredAuthSession(session);
      authSessionRef.current = session;
      setAccountEmail(user.email);
      setAccountStatus("Signed in. Nothing uploads until you choose Sync.");
    } catch (error) {
      const raw = error instanceof Error ? error.message : "Sign-in failed.";
      // The confirmation path is a step, not a failure: say what to do next instead of the raw auth error.
      const message = /email/i.test(raw) && /confirm/i.test(raw) ? "Open the confirmation email first, then sign in." : raw;
      setAccountStatus(message);
      throw error instanceof Error ? new Error(message) : error;
    } finally { setAccountBusy(false); }
  }

  async function changeCredentials(change: { email: string } | { password: string }): Promise<void> {
    setAccountBusy(true);
    try {
      const { config, session } = await ensureFreshAccountSession();
      await updateAccountCredentials(config, session.access_token, change, boundedFetch);
      setAccountStatus("email" in change
        ? "Email change requested. Check your old and new inboxes for any confirmation links."
        : "Password updated. Use your new password the next time you sign in.");
    } catch (error) {
      setAccountStatus(error instanceof Error ? error.message : "Account update could not be confirmed.");
      throw error;
    } finally { setAccountBusy(false); }
  }
  const changeAccountEmail = (email: string) => changeCredentials({ email });
  const changeAccountPassword = (password: string) => changeCredentials({ password });

  async function signOutOfAccount(): Promise<void> {
    const config = supabaseConfigRef.current;
    const session = authSessionRef.current;
    authSessionRef.current = null;
    setAccountEmail(null);
    setAccountBusy(true);
    try {
      await writeStoredAuthSession(null);
      try { if (config && session) await supabaseSignOut(config, session.access_token, boundedFetch); }
      catch { setAccountStatus("Signed out on this device. Remote revocation could not be confirmed; local data is unchanged."); return; }
      setAccountStatus("Signed out. Local records remain on this device; the cloud copy is unchanged.");
    } finally { setAccountBusy(false); }
  }

  async function ensureFreshAccountSession(): Promise<{ config: SupabaseConfig; session: SupabaseSession }> {
    const config = supabaseConfigRef.current;
    let session = authSessionRef.current;
    if (!config || !session) throw new Error("Sign in before continuing. Local records are unchanged.");
    if (sessionUsable(session)) return { config, session };
    try {
      session = await refreshSession(config, session.refresh_token, boundedFetch);
      const user = await getAuthUser(config, session.access_token, boundedFetch);
      await writeStoredAuthSession(session);
      authSessionRef.current = session;
      setAccountEmail(user.email);
      return { config, session };
    } catch (error) {
      if ([400, 401, 403].includes((error as any)?.status)) {
        authSessionRef.current = null;
        setAccountEmail(null);
        await writeStoredAuthSession(null).catch(() => undefined);
        setAccountStatus("Your account session expired. Sign in again to continue.");
      }
      throw error;
    }
  }

  async function syncAccountData(): Promise<SyncSummary> {
    setAccountBusy(true);
    setAccountStatus("Reading your private backup…");
    try {
      if (webOffline()) throw new Error("You're offline — try Sync again when you reconnect.");
      const { config, session } = await ensureFreshAccountSession();
      const user = await getAuthUser(config, session.access_token, boundedFetch);
      const checkSession = () => {
        if (authSessionRef.current?.access_token !== session.access_token) throw new Error("The signed-in account changed; Sync stopped. Check both copies before retrying.");
      };
      const readRemote = async () => {
        checkSession();
        const [remote, deletions] = await Promise.all([
          fetchAppSyncRecords(config, session.access_token, boundedFetch),
          fetchAppSyncDeletions(config, session.access_token, boundedFetch),
        ]);
        checkSession();
        return {remote, deletions};
      };
      let initial;
      try { initial = await readRemote(); }
      catch (error) {
        // Backward compatibility while the additive migration is not installed. Never
        // interpret an authentication/network error as permission to fall back.
        if (!['PGRST205', '42P01'].includes((error as any)?.code)) throw error;
        checkSession();
        const remote = await fetchAppSyncRecords(config, session.access_token, boundedFetch);
        const merge = await enqueueCommit(current => { checkSession(); const result = mergeCloudRows(current, remote); return {data:result.data,result}; });
        let uploaded = 0;
        for (let offset = 0; offset < merge.toUpload.length; offset += SYNC_BATCH) {
          checkSession();
          const result = await saveAppSyncBatch(config, session.access_token, merge.toUpload.slice(offset, offset + SYNC_BATCH), boundedFetch);
          uploaded += result.saved;
        }
        setAccountStatus(`Legacy Sync: ${uploaded} uploaded · ${merge.downloaded} restored · ${merge.conflicts} conflicts. Cloud edit/delete sync needs the server upgrade.`);
        return {uploaded,downloaded:merge.downloaded,conflicts:merge.conflicts};
      }
      await queue.current;
      const original = dataRef.current;
      const plan = planSyncV2({accountId:user.id, baseline:original.syncBaseline, current:original, remote:initial.remote, deletions:initial.deletions});
      let skipped = 0, downloaded = 0, uploaded = 0, changed = 0;
      for (const action of plan.localChanges) {
        checkSession();
        const applied = await enqueueCommit(current => {
          checkSession();
          const result = applyLocalSyncAction(current, action);
          return {data:result.data,result:result.applied};
        });
        if (applied) downloaded++; else skipped++;
      }
      for (const action of plan.mutations) {
        checkSession(); await queue.current;
        if (!localActionStillCurrent(dataRef.current, action)) { skipped++; continue; }
        const result = await mutateAppSyncRecord(config, session.access_token, action.record_type, action.record_id, action.expected, action.replacement, boundedFetch);
        checkSession();
        if (['updated','unchanged','deleted','already-deleted'].includes(result.state)) changed++;
        else skipped++;
      }
      for (const row of plan.uploads) {
        checkSession(); await queue.current;
        if (!localActionStillCurrent(dataRef.current, row)) { skipped++; continue; }
        const result = await saveAppSyncBatch(config, session.access_token, [row], boundedFetch);
        checkSession(); uploaded += result.saved;
      }
      const final = await readRemote();
      const remaining = await enqueueCommit(current => {
        checkSession();
        const baseline = nextSyncBaseline(user.id, current.syncBaseline, current, final.remote, final.deletions);
        const unresolved = planSyncV2({accountId:user.id,baseline,current,remote:final.remote,deletions:final.deletions});
        return {data:{...current,syncBaseline:baseline},result:unresolved.conflicts.length};
      });
      const conflicts = remaining + skipped;
      const parts = [`${uploaded} uploaded`, `${downloaded} local changes`, `${changed} cloud changes`];
      if (conflicts) parts.push(`${conflicts} change${conflicts === 1 ? "" : "s"} need review; conflicting data was not overwritten`);
      setAccountStatus(`Sync complete: ${parts.join(" · ")}. Local records remain available offline.`);
      return {uploaded,downloaded,conflicts};
    } catch (error) {
      if (isNetworkError(error)) {
        const message = "Sync stopped: No internet connection or a timeout. Some changes may already have completed; check both copies before retrying.";
        setAccountStatus(message);
        throw new Error("Sync stopped; connection lost. Some changes may already have completed; check both copies before retrying.");
      }
      const message = error instanceof Error ? error.message : "Sync could not finish.";
      setAccountStatus(`Sync stopped: ${message} Some changes may already have completed; check both copies before retrying.`);
      throw error;
    } finally { setAccountBusy(false); }
  }

  async function deleteCloudBackup(): Promise<void> {
    if (webOffline()) {
      setAccountStatus("You're offline — nothing was changed. Try again when you reconnect.");
      throw new Error("You're offline — nothing was changed. Try again when you reconnect.");
    }
    setAccountBusy(true);
    try {
      const { config, session } = await ensureFreshAccountSession();
      const user = await getAuthUser(config, session.access_token, boundedFetch);
      await deleteAppSyncRecords(config, session.access_token, boundedFetch);
      if (authSessionRef.current?.access_token === session.access_token) {
        try { await commit(current => current.syncBaseline?.accountId === user.id ? {...current, syncBaseline:null} : current); }
        catch { setAccountStatus("Cloud backup was deleted, but the local sync baseline could not be cleared. Local workouts and food remain on this device."); return; }
      }
      setAccountStatus("Cloud backup deleted. Your local workouts and food entries remain on this device.");
    } catch (error) {
      if (isNetworkError(error)) {
        setAccountStatus("Cloud backup deletion was not confirmed. It may already have completed; local records remain on this device.");
        throw new Error("Cloud backup deletion was not confirmed. It may already have completed; local records remain on this device.");
      }
      const message = error instanceof Error ? error.message : "Cloud backup could not be deleted.";
      setAccountStatus(`Cloud backup was not confirmed deleted: ${message}`);
      throw error;
    } finally { setAccountBusy(false); }
  }

  const value = useMemo(() => ({
    data, ready, storageStatus, storageWritable, active, accountReady, accountAvailable, accountSignUpEnabled, accountEmail, accountStatus, accountBusy, offline,
    createAccount, signInToAccount, signOutOfAccount, changeAccountEmail, changeAccountPassword, syncAccountData, deleteCloudBackup, updateAvatar, deleteAccount,
    createPlan, clearPlan, addRoutine, editRoutine, removeRoutine, startWorkout, cancelWorkout, finishWorkout, swapExercise, updateActiveLogs, updateName, updateWorkoutWeightUnit, updateTheme, addMeal, editMeal, removeMeal, addWater, editWater, removeWater, editSession, removeSession,
  }), [data, ready, storageStatus, storageWritable, active, accountReady, accountAvailable, accountSignUpEnabled, accountEmail, accountStatus, accountBusy, offline]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAppData() {
  const value = useContext(Context);
  if (!value) throw new Error("useAppData must be used inside AppProvider");
  return value;
}
