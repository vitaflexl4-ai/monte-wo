// Supabase client boundary — tests verify the public-only config, Auth flow and owner-authenticated bounded requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../apps/mobile/src/supabase.js';

const CFG = { url: 'https://abcdefghijklmno.supabase.co', publishableKey: 'sb_publishable_' + 'p'.repeat(32), signUpEnabled: false };
const session = { access_token: 'a'.repeat(40), refresh_token: 'r'.repeat(24), expires_at: 2_000_000_000 };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('configuration is public-only and inert when absent', () => {
  assert.equal(S.readConfig({}), null);
  assert.equal(S.readConfig({ MONTE_WO_SUPABASE_URL: 'http://insecure.example' }), null, 'plain http is refused');
  assert.equal(S.readConfig({ MONTE_WO_SUPABASE_URL: CFG.url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: 'short' }), null);
  assert.equal(S.readConfig({ url: CFG.url, publishableKey: 'sb_secret_' + 'x'.repeat(30) }), null);
  const serviceRoleJwt = `header.${Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url')}.signature`;
  assert.equal(S.readConfig({ url: CFG.url, publishableKey: serviceRoleJwt }), null);
  assert.deepEqual(S.readConfig({ MONTE_WO_SUPABASE_URL: CFG.url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: CFG.publishableKey }), CFG);
  assert.equal(S.readConfig({ url: CFG.url, publishableKey: CFG.publishableKey, signUpEnabled: true }).signUpEnabled, true);
});

test('requests carry the publishable key plus the user token and refuse privileged keys', () => {
  const r = S.buildRequest(CFG, '/rest/v1/rpc/mw_sync_app_records', { method: 'POST', body: { p_records: [] }, accessToken: session.access_token });
  assert.equal(r.url, `${CFG.url}/rest/v1/rpc/mw_sync_app_records`);
  assert.equal(r.init.headers.apikey, CFG.publishableKey);
  assert.equal(r.init.headers.Authorization, `Bearer ${session.access_token}`);
  assert.equal(r.init.body, '{"p_records":[]}');
  assert.throws(() => S.buildRequest({ ...CFG, publishableKey: 'sb_secret_' + 'x'.repeat(30) }, '/rest/v1/rpc/mw_delete_app_sync_records', { method: 'POST', accessToken: session.access_token }), /privileged/);
  assert.throws(() => S.buildRequest(CFG, '/rest/v1/rpc/mw_delete_app_sync_records', { method: 'POST', accessToken: 'service_role' }), /privileged/);
  assert.throws(() => S.buildRequest(CFG, '/rest/v1/rpc/mw_sync_app_records', { method: 'POST', accessToken: session.access_token, body: { key: 'sb_secret_' + 'h'.repeat(32) } }), /privileged/);
  const serviceRoleJwt = `header.${Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url')}.signature`;
  assert.throws(() => S.buildRequest(CFG, '/rest/v1/rpc/mw_delete_app_sync_records', { method: 'POST', accessToken: serviceRoleJwt }), /privileged/);
  assert.throws(() => S.buildRequest(CFG, '/rest/v1/rpc/mw_sync_app_records', { method: 'POST', accessToken: session.access_token, body: { value: serviceRoleJwt } }), /privileged/);
  assert.doesNotThrow(() => S.buildRequest(CFG, '/auth/v1/token?grant_type=password', { method: 'POST', body: { email: 'a@example.com', password: 'my_service_role_password' } }), 'ordinary passwords are not mistaken for keys');
  assert.throws(() => S.buildRequest(CFG, '/auth/v1/signup', { method: 'POST', headers: { Authorization: 'Bearer service_role' } }), /header-not-allowed/);
  assert.throws(() => S.buildRequest(CFG, '/auth/v1/signup', { method: 'POST', headers: { Range: '0-1' + String.fromCharCode(13, 10) + 'Authorization: Bearer service_role' } }), /header-not-allowed/);
});

test('only the precise Auth and rebuild-backup API paths and methods are accepted', () => {
  const valid = S.buildRequest(CFG, '/auth/v1/token?grant_type=password', { method: 'POST', body: {} });
  assert.match(valid.url, /grant_type=password$/);
  const query = S.buildRequest(CFG, '/rest/v1/mw_app_sync_records?select=record_type,record_id,payload&order=record_type.asc,record_id.asc', { accessToken: session.access_token });
  assert.match(query.url, /order=record_type.asc,record_id.asc$/);
  for (const bad of ['/storage/v1/object', 'https://evil.example/x', '/rest/v1/../../admin', '//evil', '/rest/v1/x?redirect=https://evil.example', '/rest/v1/x#fragment', '/rest/v1/mw_workouts'])
    assert.throws(() => S.buildRequest(CFG, bad, {}), /path-not-allowed/);
  assert.throws(() => S.buildRequest(CFG, '/rest/v1/mw_app_sync_records', { method: 'POST' }), /path-not-allowed/);
  assert.throws(() => S.buildRequest(CFG, '/rest/v1/rpc/mw_sync_app_records', { method: 'DELETE' }), /method-not-allowed/);
  assert.throws(() => S.buildRequest(CFG, '/rest/v1/rpc/mw_sync_app_records', { method: 'POST' }), /session-required/);
});

test('password sign-up and sign-in use Supabase Auth without persisting passwords', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url: String(url), options });
    return json({ ...session, user: { id: 'user-1', email: 'athlete@example.com' } });
  };
  const created = await S.signUpWithPassword(CFG, ' Athlete@Example.com ', 'correct horse battery staple', fetcher);
  assert.equal(created.session.access_token, session.access_token);
  assert.equal(created.user.email, 'athlete@example.com');
  const signedIn = await S.signInWithPassword(CFG, 'athlete@example.com', 'password123', fetcher);
  assert.equal(signedIn.refresh_token, session.refresh_token);
  assert.match(calls[0].url, /\/auth\/v1\/signup$/);
  assert.match(calls[1].url, /\/auth\/v1\/token\?grant_type=password$/);
  assert.equal(JSON.parse(calls[1].options.body).email, 'athlete@example.com');
  assert.equal(calls[1].options.headers.apikey, CFG.publishableKey);
  await assert.rejects(S.signUpWithPassword(CFG, 'bad', 'short', fetcher), /valid email/);
  await assert.rejects(S.signUpWithPassword(CFG, 'valid@example.com', 'short', fetcher), /8–128/);
});

test('email-confirmation sign-up returns a pending state instead of fabricating a session', async () => {
  const result = await S.signUpWithPassword(CFG, 'athlete@example.com', 'correct horse battery staple', async () => json({ user: { id: 'user-1', email: 'athlete@example.com' } }));
  assert.equal(result.session, null);
  assert.equal(result.confirmationRequired, true);
});

test('refresh, user lookup and logout use the exact account bearer token', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes('grant_type=refresh_token')) return json({ ...session, user: { id: 'user-1', email: 'athlete@example.com' } });
    if (String(url).endsWith('/auth/v1/user')) return json({ id: 'user-1', email: 'athlete@example.com' });
    return new Response(null, { status: 204 });
  };
  assert.equal((await S.refreshSession(CFG, session.refresh_token, fetcher)).access_token, session.access_token);
  assert.deepEqual(await S.getAuthUser(CFG, session.access_token, fetcher), { id: 'user-1', email: 'athlete@example.com' });
  await S.signOut(CFG, session.access_token, fetcher);
  assert.equal(calls[1].options.headers.Authorization, `Bearer ${session.access_token}`);
  assert.equal(calls[2].options.method, 'POST');
  assert.match(calls[2].url, /\/auth\/v1\/logout$/);
});

test('sessions require valid access + refresh tokens and round-trip without profile data', () => {
  const now = 1_000_000;
  assert.equal(S.sessionUsable(null, now), false);
  assert.equal(S.sessionUsable({ access_token: 'short', refresh_token: 'refresh-token-long', expires_at: now + 1000 }, now), false);
  assert.equal(S.sessionUsable({ access_token: 'a'.repeat(30), refresh_token: 'r'.repeat(20), expires_at: now + 10 }, now), false, 'too close to expiry');
  assert.equal(S.sessionUsable({ access_token: 'a'.repeat(30), refresh_token: 'r'.repeat(20), expires_at: now + 1000 }, now), true);
  assert.equal(S.sessionUsable({ access_token: 'a'.repeat(30), refresh_token: 'r'.repeat(20), expires_at: 'soon' }, now), false);
  const raw = S.serializeSession({ ...session, user: { email: 'athlete@example.com', name: 'Someone' } });
  assert.match(raw, /access_token/);
  assert.doesNotMatch(raw, /athlete@example.com|Someone/);
  assert.equal(S.parseSession(raw).expires_at, session.expires_at);
  assert.equal(S.parseSession('{not json'), null);
});

test('private record reads paginate with bounded ranges; writes use only the idempotent RPC', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes('/mw_app_sync_records')) return json(calls.length === 1 ? Array.from({ length: 200 }, (_, i) => ({ record_type: 'workout', record_id: String(i), payload: { id: String(i) } })) : [{ record_type: 'nutrition', record_id: 'meal-1', payload: { id: 'meal-1' } }]);
    return json({ saved: 1, alreadySaved: 0 });
  };
  const rows = await S.fetchAppSyncRecords(CFG, session.access_token, fetcher);
  assert.equal(rows.length, 201);
  assert.equal(calls[0].options.headers.Range, '0-199');
  assert.equal(calls[1].options.headers.Range, '200-399');
  assert.equal(calls[0].options.headers.Authorization, `Bearer ${session.access_token}`);
  const records = [{ record_type: 'workout', record_id: 'session-1', payload: { id: 'session-1' } }];
  assert.deepEqual(await S.saveAppSyncBatch(CFG, session.access_token, records, fetcher), { saved: 1, alreadySaved: 0 });
  assert.match(calls[2].url, /\/rest\/v1\/rpc\/mw_sync_app_records$/);
  assert.deepEqual(JSON.parse(calls[2].options.body), { p_records: records });
  await assert.rejects(S.saveAppSyncBatch(CFG, session.access_token, [], fetcher), /1–100/);
  await assert.rejects(S.saveAppSyncBatch(CFG, session.access_token, records, async () => json({ saved: 2, alreadySaved: 0 })), /invalid sync receipt/);
});

test('the cloud read cap permits exactly 10,000 rows and rejects row 10,001', async () => {
  const fetchFor = (withExtra) => async (_url, options) => {
    const [start, end] = options.headers.Range.split('-').map(Number);
    if (start === 10_000) return json(withExtra ? [{ record_type: 'nutrition', record_id: 'extra', payload: { id: 'extra' } }] : []);
    return json(Array.from({ length: Math.min(500, end - start + 1) }, (_, i) => ({ record_type: 'workout', record_id: String(start + i), payload: { id: String(start + i) } })));
  };
  const exact = await S.fetchAppSyncRecords(CFG, session.access_token, fetchFor(false));
  assert.equal(exact.length, 10_000);
  await assert.rejects(S.fetchAppSyncRecords(CFG, session.access_token, fetchFor(true)), /exceeds the 10,000-record safety limit/);
});

test('cloud-backup deletion is an authenticated, owner-derived RPC only', async () => {
  let call;
  await S.deleteAppSyncRecords(CFG, session.access_token, async (url, options) => { call = { url: String(url), options }; return json({ deleted: 4 }); });
  assert.match(call.url, /\/rest\/v1\/rpc\/mw_delete_app_sync_records$/);
  assert.equal(call.options.headers.Authorization, `Bearer ${session.access_token}`);
  assert.deepEqual(JSON.parse(call.options.body), {});
  await assert.rejects(S.deleteAppSyncRecords(CFG, session.access_token, async () => json({ deleted: '4' })), /invalid deletion receipt/);
});

test('legacy workout queue stays idempotent and never silently drops an unsupported operation', () => {
  const good = S.mapQueuedOperation({ type: 'workout.save', payload: { id: '3f1a2b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b', performedOn: '2026-12-11', title: 'Lower', data: { exercises: [] } } });
  assert.equal(good.ok, true);
  assert.equal(good.path, '/rest/v1/rpc/mw_save_workout');
  assert.equal(good.body.p_id, '3f1a2b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b');
  assert.equal(S.mapQueuedOperation(null).reason, 'malformed');
  assert.equal(S.mapQueuedOperation({ type: 'workout.save', payload: { id: 'x' } }).reason, 'bad-id');
  assert.equal(S.mapQueuedOperation({ type: 'workout.save', payload: { id: crypto.randomUUID(), performedOn: '12/11/2026', title: 'A', data: {} } }).reason, 'bad-date');
  assert.equal(S.mapQueuedOperation({ type: 'workout.save', payload: { id: crypto.randomUUID(), performedOn: '2026-12-11', title: '', data: {} } }).reason, 'bad-title');
  assert.equal(S.mapQueuedOperation({ type: 'workout.save', payload: { id: crypto.randomUUID(), performedOn: '2026-12-11', title: 'A', data: null } }).reason, 'bad-data');
  assert.equal(S.mapQueuedOperation({ type: 'telemetry.ping', payload: {} }).reason, 'unsupported-operation');
});

test('legacy save-result contract distinguishes success, conflict, invalid and retryable responses', () => {
  assert.deepEqual(S.interpretSaveResult(200, { alreadySaved: false }), { state: 'saved', alreadySaved: false, retry: false });
  assert.deepEqual(S.interpretSaveResult(200, { alreadySaved: true }), { state: 'saved', alreadySaved: true, retry: false });
  assert.equal(S.interpretSaveResult(401, {}).state, 'signed-out');
  assert.equal(S.interpretSaveResult(403, {}).retry, false);
  assert.equal(S.interpretSaveResult(409, {}).state, 'conflict');
  assert.equal(S.interpretSaveResult(422, {}).state, 'invalid');
  assert.equal(S.interpretSaveResult(500, {}).retry, true);
  assert.equal(S.interpretSaveResult(429, {}).retry, true);
});

test('legacy session adapter stores credentials only and discards corrupt or removed sessions', () => {
  const store = new Map();
  const storage = { setItem: (k, v) => store.set(k, v), getItem: (k) => store.get(k) ?? null, removeItem: (k) => store.delete(k) };
  S.saveSession(storage, { access_token: 'a'.repeat(30), refresh_token: 'r'.repeat(20), expires_at: 1234, user: { email: 'x@y.z', name: 'Someone' } });
  const raw = store.get(S.SESSION_KEY);
  assert.match(raw, /access_token/);
  assert.doesNotMatch(raw, /x@y\.z|Someone/);
  assert.equal(S.loadSession(storage).expires_at, 1234);
  S.saveSession(storage, null);
  assert.equal(S.loadSession(storage), null);
  assert.equal(S.loadSession({ getItem: () => '{not json' }), null);
});

test('conflicts and transient account failures remain distinguishable', async () => {
  await assert.rejects(S.signInWithPassword(CFG, 'athlete@example.com', 'password123', async () => json({ message: 'bad credentials' }, 400)), /bad credentials/);
  await assert.rejects(S.supabaseRequest(CFG, '/rest/v1/mw_app_sync_records?select=record_type,record_id,payload&order=record_type.asc,record_id.asc', { accessToken: session.access_token, fetcher: async () => { throw Error('offline'); } }), /Could not reach Supabase/);
});

test('credential updates require a user session and only allow one validated change', async () => {
  const token = 'user-token-' + 'a'.repeat(30);
  const requests = [];
  const fetcher = async (url, init) => { requests.push({ url, init }); return new Response('{}', { status: 200 }); };
  await S.updateAccountCredentials(CFG, token, { email: '  NEW@example.com ' }, fetcher);
  await S.updateAccountCredentials(CFG, token, { password: 'strongpassword123' }, fetcher);
  assert.equal(requests[0].init.method, 'PUT');
  assert.equal(requests[0].init.headers.Authorization, `Bearer ${token}`);
  assert.deepEqual(JSON.parse(requests[0].init.body), { email: 'new@example.com' });
  assert.deepEqual(JSON.parse(requests[1].init.body), { password: 'strongpassword123' });
  await assert.rejects(S.updateAccountCredentials(CFG, '', { email: 'person@example.com' }, fetcher), /session-required/);
  await assert.rejects(S.updateAccountCredentials(CFG, token, { email: 'bad' }, fetcher), /valid email/);
  await assert.rejects(S.updateAccountCredentials(CFG, token, { password: 'short' }, fetcher), /8–128/);
  await assert.rejects(S.updateAccountCredentials(CFG, token, { email: 'a@b.com', password: 'strongpassword123' }, fetcher), /one account setting/);
  assert.throws(() => S.buildRequest(CFG, '/rest/v1/mw_app_sync_records', { method: 'PUT', accessToken: token }), /path-not-allowed/);
});


test('a timed out auth request does not claim that nothing happened', async () => {
  const fetcher = async () => { const e = new Error('aborted'); e.name = 'AbortError'; throw e; };
  await assert.rejects(S.signUpWithPassword(CFG, 'person@example.com', 'strongpassword123', fetcher), /outcome is unknown/);
});

test('conditional backup mutations are owner authenticated, bounded and never accept inconsistent receipts', async () => {
  const before = {id:'meal-1', name:'Lunch', calories:100};
  const after = {...before, calories:120};
  let calls = 0;
  const fetcher = async (url, options) => {
    calls++;
    assert.match(String(url), /\/rpc\/mw_mutate_app_sync_record$/);
    assert.equal(options.headers.Authorization, `Bearer ${session.access_token}`);
    assert.deepEqual(JSON.parse(options.body), {p_kind:'nutrition',p_id:'meal-1',p_expected:before,p_replacement:after});
    return json({state:'updated'});
  };
  assert.deepEqual(await S.mutateAppSyncRecord(CFG, session.access_token, 'nutrition', 'meal-1', before, after, fetcher), {state:'updated'});
  await assert.rejects(S.mutateAppSyncRecord(CFG, session.access_token, 'nutrition', 'bad id', before, after, fetcher), /Invalid backup/);
  await assert.rejects(S.mutateAppSyncRecord(CFG, session.access_token, 'nutrition', 'meal-1', before, {...after,id:'other'}, fetcher), /Invalid backup/);
  assert.equal(calls,1);
  await assert.rejects(S.mutateAppSyncRecord(CFG, session.access_token, 'nutrition', 'meal-1', before, null, async()=>json({state:'updated'})), /invalid change receipt/);
  await assert.rejects(S.mutateAppSyncRecord(CFG, session.access_token, 'nutrition', 'meal-1', before, after, async()=>json({state:'deleted'})), /invalid change receipt/);
  assert.deepEqual(await S.mutateAppSyncRecord(CFG, session.access_token, 'nutrition', 'meal-1', before, null, async()=>json({state:'conflict'})),{state:'conflict'});
  assert.throws(()=>S.buildRequest(CFG, '/rest/v1/rpc/mw_mutate_app_sync_record', {method:'POST'}),/session-required/);
});

test('deletion marker reads are owner authenticated, allowlisted and validate every marker', async () => {
  const rows = [{record_type:'workout',record_id:'w-1'}, {record_type:'nutrition',record_id:'m-1'}];
  const data = await S.fetchAppSyncDeletions(CFG, session.access_token, async (url,options)=>{
    assert.match(String(url), /mw_app_sync_deletions\?select=record_type,record_id/);
    assert.equal(options.headers.Authorization, `Bearer ${session.access_token}`);
    return json(rows);
  });
  assert.deepEqual(data,rows);
  await assert.rejects(S.fetchAppSyncDeletions(CFG, session.access_token, async()=>json([{record_type:'workout',record_id:'x',athlete_id:'other'}])),/invalid deletion markers/);
  await assert.rejects(S.fetchAppSyncDeletions(CFG, session.access_token, async()=>json([{record_type:'water',record_id:'x'}])),/invalid deletion markers/);
  assert.throws(()=>S.buildRequest(CFG,'/rest/v1/mw_app_sync_deletions?select=*',{accessToken:session.access_token}),/path-not-allowed/);
});
