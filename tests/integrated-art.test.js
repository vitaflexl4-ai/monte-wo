// Asset organization + data-binding contracts.
// The supplied artwork ships ONLY as organized, trimmed, scaled layers bound to live session
// data: assets/home (hero), assets/blueprint (front/back figures), assets/folders (silhouettes).
// No baked example numbers, no screenshot embeds; the profile keeps its email/password auth,
// the /api/supabase/config fetch stays bounded to 3 seconds with a local-only fallback, and the
// service worker keeps its offline shell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');
const sizeOf = (p) => statSync(join(root, p)).size;

const ROLE_ASSETS = [
  'apps/mobile/assets/home/athlete-hero',
  'apps/mobile/assets/blueprint/front',
  'apps/mobile/assets/blueprint/back',
  'apps/mobile/assets/folders/push_chest_silhouette',
  'apps/mobile/assets/folders/legs_core_silhouette',
];

test('assets: role folders carry base + @2x + @3x exports with real bytes', () => {
  for (const base of ROLE_ASSETS) {
    for (const scale of ['', '@2x', '@3x']) {
      const file = `${base}${scale}.webp`;
      assert.ok(sizeOf(file) > 6_000, `${file} exists with real bytes (${sizeOf(file)})`);
    }
  }
});

test('home: layered athlete hero is wired with a native CTA', () => {
  const home = read('apps/mobile/src/rebuild/home.tsx');
  assert.ok(home.includes('assets/home/athlete/focus.webp') && home.includes('assets/home/athlete/drive.webp'), 'supplied portraits used for both session states');
  assert.ok(home.includes('Open workout tracker'), 'native CTA button on the hero');
  assert.match(home, /accessibilityLabel="MONTE WO training inspiration"/);
  assert.match(home, /resizeMode="contain" accessibilityLabel="MONTE WO training inspiration"/, 'portrait stays visible rather than cropping on wide screens');
  assert.match(home, /maxWidth: 340, height: 220/, 'hero artwork remains bounded on tablets');
  assert.ok(!home.includes('assets/generated'), 'no legacy generated embeds on Home');
});

test('blueprint: front/back/both figure layers and live tier cards are wired', () => {
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('assets/blueprint/front.webp'), 'front figure required');
  assert.ok(screens.includes('assets/blueprint/back.webp'), 'back figure required');
  assert.ok(screens.includes('items={["Front", "Back", "Both"]}'), 'three-way view switcher');
  assert.ok(screens.includes('computeMuscleGroups(data.sessions, movementCatalog)'), 'tier cards computed from real sessions');
  assert.ok(screens.includes('not awarded MONTE ranks'), 'local-tier honesty disclaimer');
  assert.ok(!screens.includes('assets/generated'), 'no legacy generated embeds in screens');
});

test('folders: silhouettes are wired and progress comes from the athlete log', () => {
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('assets/folders/push_chest_silhouette.webp'), 'push silhouette required');
  assert.ok(screens.includes('assets/folders/legs_core_silhouette.webp'), 'legs silhouette required');
  assert.ok(screens.includes('computeFolders(data.sessions)'), 'folder progress computed from real sessions');
  assert.ok(screens.includes('Workout folders'), 'folders section labelled');
  assert.ok(!screens.includes('day.title === "Push" || day.title === "Legs"'), 'no old day-cover placement');
});

test('honesty: no baked example numbers or editor screenshots anywhere in the UI source', () => {
  const sources = [
    'apps/mobile/src/rebuild/screens.tsx',
    'apps/mobile/src/rebuild/home.tsx',
    'apps/mobile/src/rebuild/muscle-tiers.js',
  ];
  const banned = ['82% Activated', '35% TO NEXT RANK', '7/20 Sessions', 'Describe your edit', 'LEVEL 4'];
  for (const file of sources) {
    const text = read(file);
    for (const needle of banned) {
      assert.ok(!text.includes(needle), `${file} must not contain "${needle}"`);
    }
  }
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

test('splash: the boot screen keeps only the brand poster', () => {
  const splash = read('apps/mobile/public/index.html');
  assert.match(splash, /id="mw-splash"[\s\S]{0,200}assets\/generated\/brand-poster\.webp/, 'boot splash shows the poster');
});


test('training posters preserve faces at phone and tablet widths', () => {
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.match(screens, /trackerTab === "History" \? trainingPosters\.history : trackerTab === "Programs" \? trainingPosters\.programs : trainingPosters\.tracker/);
  assert.match(screens, /resizeMode="contain" accessibilityLabel="Training inspiration poster"/);
  assert.match(screens, /maxWidth: 340, height: 200/);
  for (const name of ['back', 'flex', 'focus']) assert.ok(sizeOf(`apps/mobile/assets/training-posters/${name}.webp`) > 6000);
});
