// Device persistence for the live session and the offline sync queue.
//
// Same storage driver shape as the workout archive (localStorage on web, the app's document directory natively)
// so behavior is identical on every target. The live session is written after every change, which is what makes
// "close the app mid-set and lose nothing" true rather than aspirational.
import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import { restoreSession, LIVE_SESSION_VERSION, type LiveSession } from "../../../shared/live-session.js";
import { createQueueState, enqueue, SYNC_VERSION, type SyncState } from "../../../shared/sync-queue.js";
import { restoreGoals, type Goal } from "../../../shared/goals.js";

const LIVE_KEY = "montewo.live-session.v1";
const QUEUE_KEY = "montewo.sync-queue.v1";
const MAX_CHARS = 400000;

async function readText(key: string): Promise<string | null> {
  try {
    if (Platform.OS === "web") return window.localStorage.getItem(key);
    const file = new File(Paths.document, key + ".json");
    if (!file.exists) return null;
    if (file.size > MAX_CHARS) throw Error("oversized");
    return await file.text();
  } catch {
    throw Error("Device storage could not be read. Nothing was replaced.");
  }
}
async function writeText(key: string, text: string) {
  try {
    if (Platform.OS === "web") window.localStorage.setItem(key, text);
    else new File(Paths.document, key + ".json").write(text);
  } catch {
    throw Error("Device storage could not save. Check free space and storage permissions.");
  }
}
async function removeKey(key: string) {
  try {
    if (Platform.OS === "web") window.localStorage.removeItem(key);
    else {
      const file = new File(Paths.document, key + ".json");
      if (file.exists) file.delete();
    }
  } catch {
    throw Error("Device storage could not clear this record.");
  }
}

export const liveSessionStore = {
  async load(): Promise<LiveSession | null> {
    const text = await readText(LIVE_KEY);
    if (text === null) return null;
    return restoreSession(JSON.parse(text));
  },
  async save(session: LiveSession) {
    if (session.version !== LIVE_SESSION_VERSION) throw Error("Unsupported session version.");
    await writeText(LIVE_KEY, JSON.stringify(session));
  },
  async clear() {
    await removeKey(LIVE_KEY);
  },
};

/** Goals live on the device next to the session, under the same driver and the same failure behaviour. */
export const GOALS_KEY = "montewo.goals.v1";

export const goalsStore = {
  async load(): Promise<Goal[]> {
    const text = await readText(GOALS_KEY);
    if (text === null) return [];
    try {
      return restoreGoals(JSON.parse(text));
    } catch {
      // Corrupt data is discarded rather than rendered as broken commitment cards.
      return [];
    }
  },
  async save(goals: Goal[]) {
    await writeText(GOALS_KEY, JSON.stringify(goals));
  },
};

export const syncQueueStore = {
  async load(): Promise<SyncState> {
    const text = await readText(QUEUE_KEY);
    if (text === null) return createQueueState();
    const parsed = JSON.parse(text);
    if (parsed?.version !== SYNC_VERSION || !Array.isArray(parsed.items)) return createQueueState();
    return parsed;
  },
  async save(state: SyncState) {
    await writeText(QUEUE_KEY, JSON.stringify(state));
  },
  async queue(workoutId: string, queuedAt: string) {
    const next = enqueue(await syncQueueStore.load(), workoutId, queuedAt);
    await syncQueueStore.save(next);
    return next;
  },
};

/** One-time signup onboarding flag — device-local, never part of AppData and never synced. */
const ONBOARDING_KEY = "montewo.onboarding.v1";

export const onboardingStore = {
  async seen(): Promise<boolean> {
    try { return (await readText(ONBOARDING_KEY)) === "1"; } catch { return false; }
  },
  async markSeen(): Promise<void> {
    // Non-critical: if storage refuses, the flow may show again rather than lose anything.
    try { await writeText(ONBOARDING_KEY, "1"); } catch { /* nothing to recover */ }
  },
};
