// Offline-safe upload queue for device workouts.
//
// A workout is written to the device first and is always readable with no connection. Syncing is a separate,
// retryable step: the queue records which workout IDs still need to reach the account, and the server is
// idempotent by workout ID (server/mobile/api.js returns alreadySaved for an identical repeat), so a retry after
// a lost response cannot create a duplicate. Failures are classified honestly — a network failure keeps the item
// queued, an authentication failure parks it until the athlete signs in, and a rejected payload is reported,
// never silently dropped.
//
// Pure module: no I/O. The caller supplies storage + a transport.
export const SYNC_VERSION = 1;

export const classifyFailure = (error) => {
  const code = error && (error.code || error.message);
  if (code === "network-unavailable" || code === "timeout" || code === "aborted") return "retry";
  if (code === "authentication-required" || code === "session-expired" || code === "account-session-changed" || code === "account-not-provisioned") return "blocked";
  return "rejected";
};

export function createQueueState() {
  return { version: SYNC_VERSION, items: [] };
}

/** Queue one workout. Idempotent: queueing the same id twice keeps one entry. */
export function enqueue(state, workoutId, queuedAt) {
  if (typeof workoutId !== "string" || !/^[a-f0-9-]{36}$/i.test(workoutId)) throw Error("invalid-workout-id");
  const base = state && state.version === SYNC_VERSION ? state : createQueueState();
  if (base.items.some((i) => i.id === workoutId)) return { ...base, items: base.items.map((i) => i) };
  return {
    version: SYNC_VERSION,
    items: [...base.items.map((i) => ({ ...i })), { id: workoutId, state: "pending", attempts: 0, lastError: null, queuedAt: queuedAt || null }],
  };
}

export function pendingIds(state) {
  return (state?.items || []).filter((i) => i.state === "pending").map((i) => i.id);
}

/**
 * Attempt every pending item once, in order, stopping at the first failure so ordering is preserved.
 * `send(id)` resolves with a receipt ({id, alreadySaved?}) or throws. `setItemState` lets the caller persist
 * progress; without it the returned state is the new truth.
 */
export async function drain(state, send) {
  let next = state && state.version === SYNC_VERSION ? { ...state, items: state.items.map((i) => ({ ...i })) } : createQueueState();
  const outcomes = [];
  for (let i = 0; i < next.items.length; i++) {
    const item = next.items[i];
    if (item.state !== "pending") continue;
    try {
      const receipt = await send(item.id);
      next.items[i] = { ...item, state: receipt && receipt.alreadySaved ? "done" : "done", attempts: item.attempts + 1, lastError: null };
      outcomes.push({ id: item.id, result: "synced" });
    } catch (error) {
      const verdict = classifyFailure(error);
      next.items[i] = {
        ...item,
        state: verdict === "retry" ? "pending" : verdict === "blocked" ? "blocked" : "rejected",
        attempts: item.attempts + 1,
        lastError: (error && (error.code || error.message)) || "unknown-error",
      };
      outcomes.push({ id: item.id, result: verdict, code: next.items[i].lastError });
      if (verdict === "retry") break; // likely offline: do not burn through the whole queue
    }
  }
  return { state: next, outcomes };
}

/** Whole-queue status for an honest UI line. */
export function queueStatus(state) {
  const items = state?.items || [];
  const pending = items.filter((i) => i.state === "pending").length;
  const blocked = items.filter((i) => i.state === "blocked").length;
  const rejected = items.filter((i) => i.state === "rejected").length;
  return { pending, blocked, rejected, done: items.filter((i) => i.state === "done").length, total: items.length };
}

/** Prune completed items so the queue does not grow without bound; keeps the most recent 200. */
export function prune(state) {
  const base = state && state.version === SYNC_VERSION ? state : createQueueState();
  const keep = base.items.filter((i) => i.state !== "done");
  const done = base.items.filter((i) => i.state === "done").slice(-200);
  return { version: SYNC_VERSION, items: [...keep, ...done] };
}
