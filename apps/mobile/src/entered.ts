// Whether this device has already entered the app.
//
// Why this is stored: without it, every launch — and every reload of the web build — drops a returning athlete back
// on the splash screen, even though the training they logged moments ago is still on the device. That is the most
// visible possible break in the "close the app and lose nothing" promise, so it has to be the first thing restored.
//
// It stores one boolean and nothing else. No name, no email, no usage history — see the privacy rules in AGENTS.md.
// Same storage driver shape as workout-storage.ts and session-store.ts: localStorage on web, the app's document
// directory natively. If storage is unavailable the app behaves exactly as before (shows the splash) and never throws.
import { Platform } from "react-native";
import { Paths, File } from "expo-file-system";

const WEB_KEY = "montewo.entered.v1";
const FILE = "montewo-entered-v1";

function file(): any {
  try {
    return new File(Paths.document, FILE);
  } catch {
    return null;
  }
}

export async function hasEntered(): Promise<boolean> {
  try {
    if (Platform.OS === "web") return window.localStorage.getItem(WEB_KEY) === "1";
    const f = file();
    if (!f) return false;
    if (!f.exists) return false;
    return f.textSync ? f.textSync().trim() === "1" : true;
  } catch {
    return false;
  }
}

export async function markEntered(): Promise<void> {
  try {
    if (Platform.OS === "web") { window.localStorage.setItem(WEB_KEY, "1"); return; }
    const f = file();
    if (!f) return;
    if (!f.exists) f.create();
    f.write("1");
  } catch {
    // A device that cannot persist this still works; it just shows the splash again.
  }
}

/** Used by the tests and by a future "start over" affordance. */
export async function clearEntered(): Promise<void> {
  try {
    if (Platform.OS === "web") { window.localStorage.removeItem(WEB_KEY); return; }
    const f = file();
    if (f && f.exists) f.delete();
  } catch {}
}

export const ENTERED_KEY = WEB_KEY;
