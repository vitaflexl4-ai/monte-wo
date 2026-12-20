// Offline hardening contracts: honest connectivity surfacing, read-only reconnect rechecks,
// pre-flight guards for network-bound account actions, and friendly network-error copy.
// The local-first promise is pinned here too: nothing auto-uploads when the connection returns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');

test('connectivity: web online/offline events surface an offline state', () => {
  const state = read('apps/mobile/src/rebuild/state.tsx');
  assert.ok(state.includes('export function webOffline()'), 'webOffline helper exists');
  assert.ok(state.includes('window.addEventListener("online", update)'), 'online listener registered');
  assert.ok(state.includes('window.addEventListener("offline", update)'), 'offline listener registered');
  assert.ok(state.includes('accountBusy, offline,'), 'offline exposed on the context value');
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes("You're offline — your records stay on this device. Sync and account checks resume when you reconnect."), 'Profile shows the offline line');
});

test('reconnect recheck is read-only: sync is never retried automatically', () => {
  const state = read('apps/mobile/src/rebuild/state.tsx');
  // The only occurrence of a sync call in state must be its own definition — no listener, effect,
  // or recheck path may invoke it. "Nothing uploads until you choose Sync" stays a promise.
  const calls = state.match(/syncAccountData\(/g) || [];
  assert.equal(calls.length, 1, `syncAccountData must only be defined, never auto-called (found ${calls.length} call sites)`);
  assert.ok(state.includes('Nothing uploads until you choose Sync'), 'upload promise copy intact');
  assert.ok(state.includes('if (accountRecheckTick > 0 && accountRecheckRef.current) accountInitRef.current()'), 'recheck re-runs the account check on reconnect');
  assert.ok(state.includes('accountRecheckRef.current = true;'), 'network failures arm the recheck');
});

test('network-bound account actions pre-flight offline and map network errors to friendly copy', () => {
  const state = read('apps/mobile/src/rebuild/state.tsx');
  assert.ok(state.includes('export function isNetworkError(error'), 'isNetworkError helper exists');
  assert.ok(state.includes('if (webOffline()) throw new Error("You\'re offline — try Sync again when you reconnect.")'), 'sync pre-flights offline');
  assert.ok(state.includes('Sync stopped: No internet connection'), 'sync maps network failures');
  assert.ok(state.includes('Cloud backup deletion was not confirmed. It may already have completed'), 'cloud deletion reports an unknown outcome after network failures');
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('isNetworkError(e) ? "No internet connection — nothing was sent.'), 'account actions map network errors centrally');
  assert.ok(screens.includes("You're offline — food search needs a connection. Your log stays on this device."), 'food search pre-flights offline');
  assert.ok(screens.includes('Food search needs a connection — try again'), 'food search maps network failures');
});

test('no new dependency was added for connectivity', () => {
  const pkg = JSON.parse(read('apps/mobile/package.json'));
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  for (const forbidden of ['netinfo', '@react-native-community/netinfo', 'react-native-netinfo']) {
    assert.ok(!Object.keys(deps).some((name) => name.includes(forbidden)), `${forbidden} must not be added`);
  }
});
