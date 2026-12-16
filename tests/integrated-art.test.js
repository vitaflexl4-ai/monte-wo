// Artwork-honesty + boot reliability contracts.
// The owner-supplied images are DESIGN EXAMPLES, not app content: no generated artwork may be
// embedded in the app's content screens (splash keeps the brand poster only), the profile keeps
// its email/password sign-in and sign-up UI, the /api/supabase/config fetch is bounded to
// 3 seconds with a local-only fallback on every platform, and the service worker keeps its
// offline shell fallback.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');
const sizeOf = (p) => statSync(join(root, p)).size;

test('art: content screens embed no generated artwork — the images stay reference material', () => {
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  const home = read('apps/mobile/src/rebuild/home.tsx');
  assert.ok(!screens.includes('assets/generated'), 'screens.tsx requires no generated artwork');
  assert.ok(!home.includes('assets/generated'), 'home.tsx requires no generated artwork');
  assert.ok(!screens.includes('Illustrative exercise artwork'), 'no Programs gallery artwork caption');
  assert.ok(!screens.includes('day.title === "Push" || day.title === "Legs"'), 'no workout day-cover placement');
  assert.ok(!home.includes('Body blueprint'), 'no Home blueprint preview card');
});

test('art: the splash keeps only the brand poster', () => {
  const splash = read('apps/mobile/public/index.html');
  assert.match(splash, /id="mw-splash"[\s\S]{0,200}assets\/generated\/brand-poster\.webp/, 'boot splash shows the poster');
  const poster = 'apps/mobile/assets/generated/brand-poster.webp';
  assert.ok(sizeOf(poster) > 15_000, `poster exists with real bytes (${sizeOf(poster)})`);
});

test('profile: email/password sign-in and sign-up stay wired', () => {
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('label="Email"') && screens.includes('label="Password"'), 'email and password fields');
  assert.ok(screens.includes('signInToAccount(email, password)'), 'sign-in action');
  assert.ok(screens.includes('createAccount(email, password)'), 'sign-up action');
  assert.ok(screens.includes('I already have an account'), 'mode toggle');
  const config = read('apps/mobile/app.config.ts');
  assert.match(config, /supabase\.co/, 'public Supabase URL is configured');
  assert.match(config, /sb_publishable_/, 'publishable (never secret) key is configured');
  const state = read('apps/mobile/src/rebuild/state.tsx');
  assert.ok(!state.includes('if (!config && Platform.OS === "web")'), 'config fetch is not web-only');
});

test('boot: supabase config fetch is bounded to 3 seconds and falls back to local-only', () => {
  const state = read('apps/mobile/src/rebuild/state.tsx');
  assert.match(state, /timeoutMs = 12000/, 'boundedFetch keeps a default bound');
  const configCall = state.slice(state.indexOf('supabase/config') - 120, state.indexOf('supabase/config') + 320);
  assert.match(configCall, /,\s*3000\)/, 'the config call passes a 3000ms timeout');
  assert.match(state, /local-only mode remains available when the config route is offline/, 'catch falls back to local-only mode');
});

test('offline: the app service worker keeps its shell and offline fallback', () => {
  const sw = read('public/app/web/sw.js');
  assert.match(sw, /cache\.match\(SCOPE\)/, 'navigations fall back to the cached shell');
  assert.match(sw, /has not been cached yet/, 'uncached requests get an explicit offline response');
  assert.match(sw, /mw-webapp-/, 'build-scoped caches are used');
});
