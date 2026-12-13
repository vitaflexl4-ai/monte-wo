// Supabase client boundary — the only code allowed to talk to the database.
// These tests replace a live database for the parts that can be reasoned about without one: what is sent, what is
// refused, and what an error means. They are the reason the client cannot leak a privileged key or lose a workout.
import test from 'node:test';
import assert from 'node:assert/strict';

import * as S from '../apps/mobile/src/supabase.js';

const CFG = { url: 'https://abcdefghijklmno.supabase.co', anonKey: 'anon.public.key.that.is.long.enough.to.pass' };

test('configuration is public-only and inert when absent', () => {
  assert.equal(S.readConfig({}), null);
  assert.equal(S.readConfig({ MONTE_WO_SUPABASE_URL: 'http://insecure.example' }), null, 'plain http is refused');
  assert.equal(S.readConfig({ MONTE_WO_SUPABASE_URL: CFG.url, MONTE_WO_SUPABASE_ANON_KEY: 'short' }), null);
  assert.deepEqual(S.readConfig({ MONTE_WO_SUPABASE_URL: CFG.url, MONTE_WO_SUPABASE_ANON_KEY: CFG.anonKey }), CFG);
});

test('a request carries the anon key and never a privileged one', () => {
  const r = S.buildRequest(CFG, '/rest/v1/rpc/mw_save_workout', { method: 'POST', body: { a: 1 } });
  assert.equal(r.url, `${CFG.url}/rest/v1/rpc/mw_save_workout`);
  assert.equal(r.init.headers.apikey, CFG.anonKey);
  assert.equal(r.init.headers.Authorization, `Bearer ${CFG.anonKey}`);
  assert.equal(r.init.body, '{"a":1}');
});

test('only rest, auth and functions paths are allowed', () => {
  for (const bad of ['/storage/v1/object', 'https://evil.example/x', '/rest/v1/../../admin', '//evil'])
    assert.throws(() => S.buildRequest(CFG, bad, {}), /path-not-allowed/);
});

test('a service_role key is refused even if someone configures one by mistake', () => {
  assert.throws(() => S.buildRequest({ ...CFG, anonKey: 'x'.repeat(30) + '.service_role' }, '/rest/v1/x', {}), /privileged/);
  assert.throws(() => S.buildRequest(CFG, '/rest/v1/x', { body: { key: 'service_role' } }), /privileged/);
});

test('sessions are only used while valid', () => {
  const now = 1_000_000;
  assert.equal(S.sessionUsable(null, now), false);
  assert.equal(S.sessionUsable({ access_token: 'short', expires_at: now + 1000 }, now), false);
  assert.equal(S.sessionUsable({ access_token: 'a'.repeat(30), expires_at: now + 10 }, now), false, 'too close to expiry');
  assert.equal(S.sessionUsable({ access_token: 'a'.repeat(30), expires_at: now + 1000 }, now), true);
  assert.equal(S.sessionUsable({ access_token: 'a'.repeat(30), expires_at: 'soon' }, now), false, 'a bad expiry is not usable');
});

test('a queued workout maps to the idempotent RPC, malformed ones are kept and reported', () => {
  const good = S.mapQueuedOperation({
    type: 'workout.save',
    payload: { id: '3f1a2b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b', performedOn: '2026-12-11', title: 'Lower', data: { exercises: [] } },
  });
  assert.equal(good.ok, true);
  assert.equal(good.path, '/rest/v1/rpc/mw_save_workout');
  assert.equal(good.body.p_id, '3f1a2b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b');

  assert.equal(S.mapQueuedOperation(null).reason, 'malformed');
  assert.equal(S.mapQueuedOperation({ type: 'workout.save', payload: { id: 'x' } }).reason, 'bad-id');
  assert.equal(S.mapQueuedOperation({ type: 'workout.save', payload: { id: crypto.randomUUID(), performedOn: '12/11/2026', title: 'A', data: {} } }).reason, 'bad-date');
  assert.equal(S.mapQueuedOperation({ type: 'workout.save', payload: { id: crypto.randomUUID(), performedOn: '2026-12-11', title: '', data: {} } }).reason, 'bad-title');
  assert.equal(S.mapQueuedOperation({ type: 'telemetry.ping', payload: {} }).reason, 'unsupported-operation', 'unknown ops are not silently dropped');
});

test('save results distinguish success, duplicates, conflicts and transient failure', () => {
  assert.deepEqual(S.interpretSaveResult(200, { alreadySaved: false }), { state: 'saved', alreadySaved: false, retry: false });
  assert.deepEqual(S.interpretSaveResult(200, { alreadySaved: true }), { state: 'saved', alreadySaved: true, retry: false });
  assert.equal(S.interpretSaveResult(401, {}).state, 'signed-out');
  assert.equal(S.interpretSaveResult(403, {}).retry, false, 'authorisation failures must not spin forever');
  assert.equal(S.interpretSaveResult(409, {}).state, 'conflict', 'a real conflict is surfaced, not retried away');
  assert.equal(S.interpretSaveResult(422, {}).state, 'invalid');
  assert.equal(S.interpretSaveResult(500, {}).retry, true);
  assert.equal(S.interpretSaveResult(429, {}).retry, true);
});

test('the session round-trips locally and stores no profile data', () => {
  const store = new Map();
  const storage = { setItem: (k, v) => store.set(k, v), getItem: (k) => store.get(k) ?? null, removeItem: (k) => store.delete(k) };
  S.saveSession(storage, { access_token: 'a'.repeat(30), refresh_token: 'r'.repeat(20), expires_at: 1234, user: { email: 'x@y.z', name: 'Someone' } });
  const raw = store.get(S.SESSION_KEY);
  assert.match(raw, /access_token/);
  assert.doesNotMatch(raw, /x@y\.z|Someone/, 'the session blob must not carry profile data off the token');
  assert.deepEqual(S.loadSession(storage).expires_at, 1234);
  S.saveSession(storage, null);
  assert.equal(S.loadSession(storage), null);
  assert.equal(S.loadSession({ getItem: () => '{not json' }), null, 'a corrupt session is discarded, not fatal');
});
