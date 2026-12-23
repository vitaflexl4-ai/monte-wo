// Supabase client boundary for MONTE WO.
//
// Public configuration (project URL + publishable key) can reach the client. A service-role/secret key can never
// pass this boundary. Every table read is owner-scoped by RLS; writes use narrowly-scoped SECURITY DEFINER RPCs.
// The app remains local-first: authentication alone never uploads data. A signed-in athlete must choose Sync.

const STORE_KEY = 'montewo.supabase.session.v1';
const API_PATH = /^\/(rest|auth|functions)\/v1\/[A-Za-z0-9_\-/]+$/;
const QUERY_SHAPE = /^[A-Za-z0-9_~.,=&:+-]*$/;
const SYNC_READ_QUERY = 'select=record_type,record_id,payload&order=record_type.asc,record_id.asc';
const SYNC_DELETIONS_QUERY = 'select=record_type,record_id&order=record_type.asc,record_id.asc';
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function jwtHasServiceRole(value) {
  const parts = value.split('.');
  if (parts.length !== 3 || !/^[A-Za-z0-9_-]+$/.test(parts[1])) return false;
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let bits = 0;
  let buffer = 0;
  let decoded = '';
  for (const char of parts[1]) {
    const digit = alphabet.indexOf(char);
    if (digit < 0) return false;
    buffer = (buffer << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      decoded += String.fromCharCode((buffer >> bits) & 255);
      buffer &= (1 << bits) - 1;
    }
  }
  return /"role"\s*:\s*"service_role"/i.test(decoded);
}

function isPrivilegedKey(value) {
  return typeof value === 'string' && (/service_role/i.test(value) || /^sb_secret_/i.test(value) || jwtHasServiceRole(value));
}

function containsPrivilegedKey(value) {
  if (typeof value === 'string') return /^sb_secret_[A-Za-z0-9_-]{20,}$/i.test(value) || jwtHasServiceRole(value);
  if (Array.isArray(value)) return value.some(containsPrivilegedKey);
  if (value && typeof value === 'object') return Object.values(value).some(containsPrivilegedKey);
  return false;
}

/** Read public configuration from Expo extra or the same-origin Pages config endpoint. */
export function readConfig(env = {}) {
  const url = typeof (env.MONTE_WO_SUPABASE_URL ?? env.url) === 'string'
    ? String(env.MONTE_WO_SUPABASE_URL ?? env.url).trim()
    : '';
  const keyValue = env.MONTE_WO_SUPABASE_PUBLISHABLE_KEY
    ?? env.publishableKey
    ?? env.MONTE_WO_SUPABASE_ANON_KEY
    ?? env.anonKey;
  const publishableKey = typeof keyValue === 'string' ? keyValue.trim() : '';
  const valid = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)
    && publishableKey.length > 20
    && !isPrivilegedKey(publishableKey);
  const signUpEnabled = env.signUpEnabled === true || env.signUpEnabled === 'true' || env.MONTE_WO_SUPABASE_SIGNUP_ENABLED === 'true';
  return valid ? { url, publishableKey, signUpEnabled } : null;
}

/** A session is usable only while a valid access token has a little time left. */
export function sessionUsable(session, nowSeconds = Math.floor(Date.now() / 1000)) {
  return !!(
    session &&
    typeof session.access_token === 'string' &&
    session.access_token.length > 20 &&
    typeof session.refresh_token === 'string' &&
    session.refresh_token.length > 10 &&
    Number.isFinite(session.expires_at) &&
    session.expires_at > nowSeconds + 30
  );
}

/** Build a request only for Supabase Auth, PostgREST or RPC paths on the configured project. */
export function buildRequest(config, path, { method = 'GET', body, accessToken, headers = {} } = {}) {
  if (!config) throw new Error('supabase-not-configured');
  if (typeof path !== 'string' || path.startsWith('//') || /^[a-z]+:\/\//i.test(path) || path.includes('#'))
    throw new Error('supabase-path-not-allowed');
  const split = path.indexOf('?');
  const pathname = split < 0 ? path : path.slice(0, split);
  const query = split < 0 ? '' : path.slice(split + 1);
  if (!API_PATH.test(pathname) || pathname.includes('..') || pathname.includes('\\') || (query && !QUERY_SHAPE.test(query)))
    throw new Error('supabase-path-not-allowed');
  if (!['GET', 'POST', 'PUT'].includes(method)) throw new Error('supabase-method-not-allowed');
  const allowed =
    (pathname === '/auth/v1/signup' && method === 'POST' && !query)
    || (pathname === '/auth/v1/token' && method === 'POST' && ['grant_type=password', 'grant_type=refresh_token'].includes(query))
    || (pathname === '/auth/v1/user' && ['GET', 'PUT'].includes(method) && !query)
    || (pathname === '/auth/v1/logout' && method === 'POST' && !query)
    || (pathname === '/rest/v1/mw_app_sync_records' && method === 'GET' && query === SYNC_READ_QUERY)
    || (pathname === '/rest/v1/mw_app_sync_deletions' && method === 'GET' && query === SYNC_DELETIONS_QUERY)
    || (pathname === '/rest/v1/rpc/mw_mutate_app_sync_record' && method === 'POST' && !query)
    || (pathname === '/rest/v1/rpc/mw_sync_app_records' && method === 'POST' && !query)
    || (pathname === '/rest/v1/rpc/mw_delete_app_sync_records' && method === 'POST' && !query)
    || (pathname === '/rest/v1/rpc/mw_save_workout' && method === 'POST' && !query)
    || (pathname === '/functions/v1/account-delete' && method === 'POST' && !query);
  if (!allowed) throw new Error('supabase-path-not-allowed');
  const key = config.publishableKey || config.anonKey;
  if (typeof key === 'string' && isPrivilegedKey(key)) throw new Error('refusing-to-use-privileged-key');
  if (typeof config.url !== 'string' || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.url)
      || typeof key !== 'string' || key.length <= 20)
    throw new Error('supabase-public-config-invalid');
  const userTokenRequired = pathname === '/auth/v1/user' || pathname === '/auth/v1/logout' || pathname.startsWith('/rest/v1/') || pathname.startsWith('/functions/v1/');
  if (userTokenRequired && isPrivilegedKey(accessToken)) throw new Error('refusing-to-use-privileged-key');
  if (userTokenRequired && (typeof accessToken !== 'string' || accessToken.length <= 20))
    throw new Error('supabase-user-session-required');
  const token = accessToken ?? key;
  if (typeof token !== 'string' || token.length <= 20 || isPrivilegedKey(token)) throw new Error('refusing-to-use-privileged-key');
  const serialised = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body);
  let bodyValue = body;
  if (typeof body === 'string') {
    try { bodyValue = JSON.parse(body); } catch { /* a plain text body is checked as one value */ }
  }
  if (containsPrivilegedKey(bodyValue)) throw new Error('refusing-to-send-privileged-key');
  if (!headers || typeof headers !== 'object' || Array.isArray(headers)) throw new Error('supabase-header-not-allowed');
  const safeHeaders = {};
  for (const [name, value] of Object.entries(headers)) {
    const normalized = name.toLowerCase();
    if (!['range', 'range-unit'].includes(normalized) || typeof value !== 'string' || /[\r\n]/.test(value))
      throw new Error('supabase-header-not-allowed');
    safeHeaders[normalized === 'range' ? 'Range' : 'Range-Unit'] = value;
  }
  return {
    url: `${config.url}${path}`,
    init: {
      method,
      headers: {
        ...safeHeaders,
        apikey: key,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: serialised,
    },
  };
}

function errorFromPayload(payload, status) {
  const text = payload && typeof payload === 'object'
    ? (payload.msg || payload.error_description || payload.message || payload.error)
    : '';
  const message = typeof text === 'string' && text.trim() ? text.trim().slice(0, 240) : `supabase-request-failed-${status}`;
  const error = new Error(message);
  error.status = status;
  error.code = typeof payload?.code === 'string' ? payload.code.slice(0, 80) : '';
  return error;
}

export async function supabaseRequest(config, path, options = {}) {
  const { fetcher = globalThis.fetch, ...requestOptions } = options;
  if (typeof fetcher !== 'function') throw new Error('supabase-fetch-unavailable');
  const request = buildRequest(config, path, requestOptions);
  let response;
  try {
    response = await fetcher(request.url, request.init);
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('The request timed out. Its outcome is unknown. Your local data is unchanged.');
    throw new Error('Could not reach Supabase. Check your connection and try again; your local data is unchanged.');
  }
  let payload = null;
  try { payload = await response.json(); } catch { /* empty response is valid for sign-out */ }
  if (!response.ok) throw errorFromPayload(payload, response.status);
  return payload;
}

function toSession(payload) {
  const value = payload?.session && typeof payload.session === 'object' ? payload.session : payload;
  const access_token = value?.access_token;
  const refresh_token = value?.refresh_token;
  if (typeof access_token !== 'string' || access_token.length < 20 || typeof refresh_token !== 'string' || refresh_token.length < 10)
    return null;
  const expiresIn = Number(value.expires_in);
  const expiresAt = Number(value.expires_at);
  const expires_at = Number.isFinite(expiresAt) ? expiresAt : Math.floor(Date.now() / 1000) + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 3600);
  if (!Number.isFinite(expires_at)) return null;
  return { access_token, refresh_token, expires_at, user: value.user || payload?.user || null };
}

export async function signUpWithPassword(config, email, password, fetcher = globalThis.fetch) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!EMAIL_SHAPE.test(normalizedEmail)) throw new Error('Enter a valid email address.');
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new Error('Password must be 8–128 characters.');
  const payload = await supabaseRequest(config, '/auth/v1/signup', { method: 'POST', body: { email: normalizedEmail, password }, fetcher });
  const session = toSession(payload);
  return { session, user: payload?.user || session?.user || null, confirmationRequired: !session };
}

/** Update credentials only for the current authenticated user. Email changes may require confirmation. */
export async function updateAccountCredentials(config, accessToken, change, fetcher = globalThis.fetch) {
  if (!change || typeof change !== 'object' || Array.isArray(change)) throw new Error('Choose an email or password to update.');
  const keys = Object.keys(change);
  if (keys.length !== 1 || !['email', 'password'].includes(keys[0])) throw new Error('Change one account setting at a time.');
  const value = change[keys[0]];
  if (keys[0] === 'email' && (typeof value !== 'string' || !EMAIL_SHAPE.test(value.trim()) || value.trim().length > 254)) throw new Error('Enter a valid email address.');
  if (keys[0] === 'password' && (typeof value !== 'string' || value.length < 8 || value.length > 128)) throw new Error('Password must be 8–128 characters.');
  const body = keys[0] === 'email' ? { email: value.trim().toLowerCase() } : { password: value };
  return supabaseRequest(config, '/auth/v1/user', { method: 'PUT', body, accessToken, fetcher });
}

/** Permanently delete the signed-in account: the edge function removes the cloud backup
 * rows with the caller's own session, then deletes the auth user with the server-side key. */
export async function deleteAccount(config, accessToken, fetcher = globalThis.fetch) {
  return supabaseRequest(config, '/functions/v1/account-delete', { method: 'POST', accessToken, fetcher });
}

export async function signInWithPassword(config, email, password, fetcher = globalThis.fetch) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!EMAIL_SHAPE.test(normalizedEmail)) throw new Error('Enter a valid email address.');
  if (typeof password !== 'string' || password.length < 1 || password.length > 128) throw new Error('Enter your password.');
  const payload = await supabaseRequest(config, '/auth/v1/token?grant_type=password', { method: 'POST', body: { email: normalizedEmail, password }, fetcher });
  const session = toSession(payload);
  if (!session) throw new Error('Sign-in response did not contain a valid session.');
  return session;
}

export async function refreshSession(config, refreshToken, fetcher = globalThis.fetch) {
  if (typeof refreshToken !== 'string' || refreshToken.length < 10) throw new Error('supabase-refresh-token-missing');
  const payload = await supabaseRequest(config, '/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: refreshToken }, fetcher });
  const session = toSession(payload);
  if (!session) throw new Error('Session refresh did not return a valid session. Sign in again.');
  return session;
}

export async function getAuthUser(config, accessToken, fetcher = globalThis.fetch) {
  const user = await supabaseRequest(config, '/auth/v1/user', { accessToken, fetcher });
  if (!user || typeof user.id !== 'string' || typeof user.email !== 'string') throw new Error('Supabase returned an invalid account profile.');
  return { id: user.id, email: user.email };
}

export async function signOut(config, accessToken, fetcher = globalThis.fetch) {
  if (!accessToken) return;
  await supabaseRequest(config, '/auth/v1/logout', { method: 'POST', accessToken, fetcher });
}

const PAGE_SIZE = 200;
const MAX_SYNC_ROWS = 10_000;

/** RLS limits these pages to the signed-in athlete. Pagination is bounded and never requests other identities. */
export async function fetchAppSyncRecords(config, accessToken, fetcher = globalThis.fetch) {
  const rows = [];
  for (let offset = 0; offset < MAX_SYNC_ROWS; offset += PAGE_SIZE) {
    const end = offset + PAGE_SIZE - 1;
    const page = await supabaseRequest(
      config,
      '/rest/v1/mw_app_sync_records?select=record_type,record_id,payload&order=record_type.asc,record_id.asc',
      { accessToken, headers: { 'Range-Unit': 'items', Range: `${offset}-${end}` }, fetcher },
    );
    if (!Array.isArray(page) || page.length > PAGE_SIZE) throw new Error('Supabase returned an invalid backup page. Local data is unchanged.');
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
    if (offset + PAGE_SIZE === MAX_SYNC_ROWS) {
      const probe = await supabaseRequest(
        config,
        '/rest/v1/mw_app_sync_records?select=record_type,record_id,payload&order=record_type.asc,record_id.asc',
        { accessToken, headers: { 'Range-Unit': 'items', Range: `${MAX_SYNC_ROWS}-${MAX_SYNC_ROWS}` }, fetcher },
      );
      if (!Array.isArray(probe) || probe.length > 1) throw new Error('Supabase returned an invalid backup page. Local data is unchanged.');
      if (probe.length) throw new Error('Cloud backup exceeds the 10,000-record safety limit. Local data is unchanged.');
      return rows;
    }
  }
  throw new Error('Cloud backup exceeds the 10,000-record safety limit. Local data is unchanged.');
}

/** The database RPC validates ownership, record shape and ID conflicts; it never overwrites an existing record. */
export async function saveAppSyncBatch(config, accessToken, records, fetcher = globalThis.fetch) {
  if (!Array.isArray(records) || records.length < 1 || records.length > 100) throw new Error('Backup batches must contain 1–100 records.');
  const receipt = await supabaseRequest(config, '/rest/v1/rpc/mw_sync_app_records', {
    method: 'POST',
    accessToken,
    body: { p_records: records },
    fetcher,
  });
  if (!receipt || !Number.isInteger(receipt.saved) || !Number.isInteger(receipt.alreadySaved)
      || receipt.saved < 0 || receipt.alreadySaved < 0 || receipt.saved + receipt.alreadySaved !== records.length)
    throw new Error('Supabase returned an invalid sync receipt. Local records remain on this device.');
  return { saved: receipt.saved, alreadySaved: receipt.alreadySaved };
}

/** Read owner-scoped deletion markers; these contain IDs only, not deleted food/workout data. */
export async function fetchAppSyncDeletions(config, accessToken, fetcher = globalThis.fetch) {
  const rows = [];
  const seen = new Set();
  for (let offset = 0; offset < MAX_SYNC_ROWS; offset += PAGE_SIZE) {
    const end = offset + PAGE_SIZE - 1;
    const page = await supabaseRequest(config, '/rest/v1/mw_app_sync_deletions?select=record_type,record_id&order=record_type.asc,record_id.asc',
      { accessToken, headers: { 'Range-Unit': 'items', Range: `${offset}-${end}` }, fetcher });
    if (!Array.isArray(page) || page.length > PAGE_SIZE || page.some(row => !row || Object.keys(row).sort().join(',') !== 'record_id,record_type' || !['workout','nutrition'].includes(row.record_type) || typeof row.record_id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(row.record_id)))
      throw new Error('Supabase returned invalid deletion markers. Local records were not changed.');
    for (const row of page) {
      const key = `${row.record_type}\u0000${row.record_id}`;
      if (seen.has(key)) throw new Error('Supabase returned duplicate deletion markers. Local records were not changed.');
      seen.add(key);
    }
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
  // Fail closed at the cap; do not silently omit a deletion.
  throw new Error('Cloud deletion history reached the safety limit. Local records were not changed.');
}

/** Apply one conditional change. Conflicts and missing records are returned, never overwritten. */
export async function mutateAppSyncRecord(config, accessToken, kind, id, expected, replacement, fetcher = globalThis.fetch) {
  const validBody = body => body && typeof body === 'object' && !Array.isArray(body) && body.id === id;
  if (!['workout','nutrition'].includes(kind) || typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(id) || !validBody(expected) || (replacement !== null && !validBody(replacement)))
    throw new Error('Invalid backup change; nothing was sent.');
  const result = await supabaseRequest(config, '/rest/v1/rpc/mw_mutate_app_sync_record', {
    method:'POST', accessToken, body:{p_kind:kind,p_id:id,p_expected:expected,p_replacement:replacement}, fetcher,
  });
  if (!result || Object.keys(result).join(',') !== 'state' || !['updated','unchanged','deleted','already-deleted','conflict','missing'].includes(result.state)
      || (replacement === null && ['updated','unchanged'].includes(result.state))
      || (replacement !== null && ['deleted','already-deleted'].includes(result.state)))
    throw new Error('Supabase returned an invalid change receipt. The cloud outcome is unknown; local records remain unchanged.');
  return { state: result.state };
}

/** Delete only this user's cloud backup; the database derives identity from auth.uid(). */
export async function deleteAppSyncRecords(config, accessToken, fetcher = globalThis.fetch) {
  const result = await supabaseRequest(config, '/rest/v1/rpc/mw_delete_app_sync_records', { method: 'POST', accessToken, body: {}, fetcher });
  if (!result || !Number.isInteger(result.deleted) || result.deleted < 0)
    throw new Error('Supabase returned an invalid deletion receipt. Cloud backup removal could not be confirmed.');
  return { deleted: result.deleted };
}

/** Existing offline queue contract used by the older native workout flow. Unknown ops remain visible to callers. */
export function mapQueuedOperation(op) {
  if (!op || typeof op !== 'object') return { ok: false, reason: 'malformed' };
  if (op.type === 'workout.save') {
    const p = op.payload || {};
    if (typeof p.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(p.id)) return { ok: false, reason: 'bad-id' };
    if (typeof p.performedOn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.performedOn)) return { ok: false, reason: 'bad-date' };
    if (typeof p.title !== 'string' || p.title.length < 1 || p.title.length > 100) return { ok: false, reason: 'bad-title' };
    if (!p.data || typeof p.data !== 'object') return { ok: false, reason: 'bad-data' };
    return { ok: true, path: '/rest/v1/rpc/mw_save_workout', body: { p_id: p.id, p_performed_on: p.performedOn, p_title: p.title, p_data: p.data } };
  }
  return { ok: false, reason: 'unsupported-operation' };
}

/** Existing older account-save result contract. */
export function interpretSaveResult(status, payload) {
  if (status === 200 || status === 201) return { state: 'saved', alreadySaved: !!(payload && payload.alreadySaved), retry: false };
  if (status === 401 || status === 403) return { state: 'signed-out', retry: false };
  if (status === 409) return { state: 'conflict', retry: false, message: 'This workout changed elsewhere and was not saved.' };
  if (status === 400 || status === 422) return { state: 'invalid', retry: false };
  return { state: 'retry', retry: true };
}

function sanitizeSession(session) {
  if (!session || typeof session.access_token !== 'string' || typeof session.refresh_token !== 'string' || !Number.isFinite(session.expires_at)) return null;
  // Deliberately keep only credentials. Profile details and provider metadata are never stored in this blob.
  return JSON.stringify({ access_token: session.access_token, refresh_token: session.refresh_token, expires_at: session.expires_at });
}
export function serializeSession(session) {
  return session ? sanitizeSession(session) : null;
}
export function parseSession(raw) {
  try {
    if (typeof raw !== 'string' || raw.length > 8192) return null;
    const session = JSON.parse(raw);
    return sanitizeSession(session) ? { access_token: session.access_token, refresh_token: session.refresh_token, expires_at: session.expires_at } : null;
  } catch {
    return null;
  }
}

/** Legacy synchronous storage adapter retained for the existing app. New native code uses SecureStore directly. */
export function saveSession(storage, session) {
  if (!session) return storage.removeItem(STORE_KEY);
  const value = sanitizeSession(session);
  if (!value) throw new Error('supabase-session-invalid');
  return storage.setItem(STORE_KEY, value);
}
export function loadSession(storage) {
  try { return parseSession(storage.getItem(STORE_KEY)); } catch { return null; }
}
export const SESSION_KEY = STORE_KEY;
