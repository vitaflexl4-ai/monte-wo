// Supabase client boundary for MONTE WO.
//
// WHY THIS FILE EXISTS: the app must never contain a bare `fetch('https://xyz.supabase.co/...')` or a hard-coded
// key. Everything goes through here, so there is exactly one place to audit for (1) secrets, (2) what is sent over
// the network, and (3) what happens when the network is absent. Tests assert all three.
//
// CONFIGURATION: both values are PUBLIC by design (the anon key is meant to be shipped; RLS is what protects data).
// They are injected at build time, never committed. With no configuration the module is INERT: every call resolves
// to `{available: false}` and the app keeps working offline-first, exactly as it does today on Vercel.
//
// PRIVACY: a workout is the only thing uploaded, and only when the athlete is signed in. No device identifiers, no
// analytics, no location, no third-party trackers.

const STORE_KEY = 'montewo.supabase.session.v1';

/** Read configuration from the build environment. Public values only. */
export function readConfig(env = {}) {
  const url = typeof env.MONTE_WO_SUPABASE_URL === 'string' ? env.MONTE_WO_SUPABASE_URL.trim() : '';
  const anonKey = typeof env.MONTE_WO_SUPABASE_ANON_KEY === 'string' ? env.MONTE_WO_SUPABASE_ANON_KEY.trim() : '';
  const valid = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) && anonKey.length > 20;
  return valid ? { url, anonKey } : null;
}

/** A session is only usable if it has a token and has not expired. */
export function sessionUsable(session, nowSeconds = Math.floor(Date.now() / 1000)) {
  return !!(
    session &&
    typeof session.access_token === 'string' &&
    session.access_token.length > 20 &&
    Number.isFinite(session.expires_at) &&
    session.expires_at > nowSeconds + 30
  );
}

/**
 * The one request helper. Adds the public anon key, the athlete's token when present, and refuses to send anything
 * that looks like a privileged key.
 */
export function buildRequest(config, path, { method = 'GET', body, accessToken, headers = {} } = {}) {
  if (!config) throw new Error('supabase-not-configured');
  // Absolute or protocol-relative URLs would escape this origin; `//host` must be rejected before anything else.
  if (path.startsWith('//') || /^[a-z]+:\/\//i.test(path) || !/^\/(rest|auth|functions)\/v1\/[A-Za-z0-9_\-/]+$/.test(path))
    throw new Error('supabase-path-not-allowed');
  // A privileged key must be refused whichever field it arrives in.
  const token = accessToken || config.anonKey;
  if (/service_role/.test(token)) throw new Error('refusing-to-use-privileged-key');
  const serialised = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body);
  if (typeof serialised === 'string' && /service_role/.test(serialised)) throw new Error('refusing-to-send-privileged-key');
  return {
    url: `${config.url}${path}`,
    init: {
      method,
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...headers,
      },
      body: serialised,
    },
  };
}

/**
 * Map a queued offline mutation to the RPC that applies it.
 * Unknown operations are NOT silently dropped — they are reported so the queue can keep them and surface a problem.
 */
export function mapQueuedOperation(op) {
  if (!op || typeof op !== 'object') return { ok: false, reason: 'malformed' };
  if (op.type === 'workout.save') {
    const p = op.payload || {};
    if (typeof p.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(p.id)) return { ok: false, reason: 'bad-id' };
    if (typeof p.performedOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.performedOn)) return { ok: false, reason: 'bad-date' };
    if (typeof p.title !== 'string' || p.title.length < 1 || p.title.length > 100) return { ok: false, reason: 'bad-title' };
    if (!p.data || typeof p.data !== 'object') return { ok: false, reason: 'bad-data' };
    return {
      ok: true,
      path: '/rest/v1/rpc/mw_save_workout',
      body: { p_id: p.id, p_performed_on: p.performedOn, p_title: p.title, p_data: p.data },
    };
  }
  return { ok: false, reason: 'unsupported-operation' };
}

/**
 * Interpret an RPC result honestly. `alreadySaved` means the server already had it — success, not a duplicate.
 * A conflict (same id, different payload) must surface to the athlete; retrying forever would be a lie.
 */
export function interpretSaveResult(status, payload) {
  if (status === 200 || status === 201) {
    const already = !!(payload && payload.alreadySaved);
    return { state: 'saved', alreadySaved: already, retry: false };
  }
  if (status === 401 || status === 403) return { state: 'signed-out', retry: false };
  if (status === 409) return { state: 'conflict', retry: false, message: 'This workout changed elsewhere and was not saved.' };
  if (status === 400 || status === 422) return { state: 'invalid', retry: false };
  if (status === 429 || status >= 500) return { state: 'retry', retry: true };
  return { state: 'retry', retry: true };
}

/** Persist/restore the session without ever writing it anywhere but this device. */
export function saveSession(storage, session) {
  if (!session) return storage.removeItem(STORE_KEY);
  return storage.setItem(STORE_KEY, JSON.stringify({ access_token: session.access_token, refresh_token: session.refresh_token, expires_at: session.expires_at }));
}
export function loadSession(storage) {
  try {
    const raw = storage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export const SESSION_KEY = STORE_KEY;
