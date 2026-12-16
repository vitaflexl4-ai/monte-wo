// Generated-art integration + boot reliability contracts.
// Pins: the four owner-supplied artworks are wired where intended (splash, Train header,
// Bodygraph, Programs), every placement carries an honest "illustrative" framing where the
// artwork contains example figures, the /api/supabase/config fetch is bounded to 3 seconds
// with a local-only fallback, and the service worker keeps its offline shell fallback.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');
const sizeOf = (p) => statSync(join(root, p)).size;

test('art: the four generated artworks exist and are wired into the app', () => {
  const assets = [
    'apps/mobile/assets/generated/brand-poster.webp',
    'apps/mobile/assets/generated/rank-blueprint.webp',
    'apps/mobile/assets/generated/card-legs-core.webp',
    'apps/mobile/assets/generated/card-push-chest.webp',
    'apps/mobile/public/assets/generated/brand-poster.webp',
  ];
  for (const asset of assets) {
    assert.ok(sizeOf(asset) > 15_000, `${asset} exists with real bytes (${sizeOf(asset)})`);
  }
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  for (const name of ['brand-poster', 'rank-blueprint', 'card-legs-core', 'card-push-chest']) {
    assert.ok(screens.includes(`assets/generated/${name}.webp`), `screens.tsx requires ${name}`);
  }
  const splash = read('apps/mobile/public/index.html');
  assert.match(splash, /id="mw-splash"[\s\S]{0,200}assets\/generated\/brand-poster\.webp/, 'boot splash shows the poster');
});

test('art: placements with example figures carry an illustrative disclaimer', () => {
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('Progress percentages shown in artwork are illustrative examples, not your data.'), 'Bodygraph disclaimer covers artwork percentages');
  assert.ok(screens.includes('Illustrative exercise artwork. Tier and progress figures shown are design examples, not your data.'), 'Programs gallery disclaimer present');
  assert.ok(screens.includes('accessibilityLabel="Illustrative rank and progress blueprint'), 'blueprint image is labelled illustrative');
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
