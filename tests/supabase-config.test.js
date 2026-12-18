import test from 'node:test';
import assert from 'node:assert/strict';
import { handleSupabaseConfig, publicSupabaseConfig } from '../server/supabase-config.js';

const url = 'https://exampleproject.supabase.co';
const publishableKey = 'sb_publishable_' + 'a'.repeat(32);

test('public Supabase config accepts only a bare HTTPS project URL and publishable key', () => {
  assert.deepEqual(publicSupabaseConfig({ MONTE_WO_SUPABASE_URL: url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: publishableKey }), { url, publishableKey, signUpEnabled: false });
  assert.deepEqual(publicSupabaseConfig({ MONTE_WO_SUPABASE_URL: url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: publishableKey, MONTE_WO_SUPABASE_SIGNUP_ENABLED: 'true' }), { url, publishableKey, signUpEnabled: true });
  assert.equal(publicSupabaseConfig({ MONTE_WO_SUPABASE_URL: url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: publishableKey, MONTE_WO_SUPABASE_SIGNUP_ENABLED: 'TRUE' }).signUpEnabled, false, 'only the explicit lowercase opt-in enables registration');
  for (const bad of [
    { MONTE_WO_SUPABASE_URL: 'http://exampleproject.supabase.co', MONTE_WO_SUPABASE_PUBLISHABLE_KEY: publishableKey },
    { MONTE_WO_SUPABASE_URL: 'https://exampleproject.supabase.co/path', MONTE_WO_SUPABASE_PUBLISHABLE_KEY: publishableKey },
    { MONTE_WO_SUPABASE_URL: url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_' + 'b'.repeat(32) },
    { MONTE_WO_SUPABASE_URL: url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: 'service_role_' + 'c'.repeat(32) },
    { MONTE_WO_SUPABASE_URL: url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: publishableKey + '_service_role' },
    { MONTE_WO_SUPABASE_URL: url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: 'short' },
  ]) assert.equal(publicSupabaseConfig(bad), null);
});

test('the config endpoint returns only public values and never spills server secrets', async () => {
  const request = new Request('https://monte.test/api/supabase/config');
  const res = await handleSupabaseConfig({ request, env: {
    MONTE_WO_SUPABASE_URL: url,
    MONTE_WO_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    USDA_FDC_API_KEY: 'must-not-be-returned',
    SUPABASE_SERVICE_ROLE_KEY: 'must-not-be-returned-either',
  } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await res.json(), { available: true, url, publishableKey, signUpEnabled: false });
});

test('unconfigured or unsafe settings produce an honest inert response', async () => {
  const request = new Request('https://monte.test/api/supabase/config');
  const empty = await handleSupabaseConfig({ request, env: {} });
  assert.equal(empty.status, 200);
  assert.deepEqual(await empty.json(), { available: false });
  const unsafe = await handleSupabaseConfig({ request, env: { MONTE_WO_SUPABASE_URL: url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_' + 'x'.repeat(40) } });
  assert.deepEqual(await unsafe.json(), { available: false });
});

test('the config endpoint accepts GET and HEAD only', async () => {
  const head = await handleSupabaseConfig({ request: new Request('https://monte.test/api/supabase/config', { method: 'HEAD' }), env: { MONTE_WO_SUPABASE_URL: url, MONTE_WO_SUPABASE_PUBLISHABLE_KEY: publishableKey } });
  assert.equal(head.status, 200);
  assert.equal(head.body, null);
  const response = await handleSupabaseConfig({ request: new Request('https://monte.test/api/supabase/config', { method: 'POST' }), env: {} });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
});


test('production Pages uses its public project even with missing or stale bindings', async () => {
  const request = new Request('https://vitaflex-monte-wo.pages.dev/api/supabase/config');
  for (const env of [{}, { MONTE_WO_SUPABASE_URL: 'wrong', MONTE_WO_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_never_expose' }]) {
    const res = await handleSupabaseConfig({ request, env });
    assert.deepEqual(await res.json(), {
      available: true,
      url: 'https://oldohuuwqxcsgjotrfat.supabase.co',
      publishableKey: 'sb_publishable_heka8CXXaLUXFzNmw7vD_g_kizBtpjQ',
      signUpEnabled: true,
    });
  }
  const disabled = await handleSupabaseConfig({ request, env: { MONTE_WO_SUPABASE_SIGNUP_ENABLED: 'false' } });
  assert.equal((await disabled.json()).signUpEnabled, false);
});
