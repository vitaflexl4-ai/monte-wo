// Account feature contracts: confirmation-email copy, account deletion path, profile picture,
// and the anatomical figures replacing the old SVG body in every figure widget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');

test('signup: the confirm-email path is wired and announced', () => {
  const state = read('apps/mobile/src/rebuild/state.tsx');
  assert.ok(state.includes('Check your email to confirm the account'), 'no-session signup tells the user to confirm by email');
  const config = read('apps/mobile/app.config.ts');
  assert.match(config, /expo-image-picker/, 'image picker plugin configured for native builds');
});

test('delete account: edge function path is allowlisted and requires the user session', () => {
  const api = read('apps/mobile/src/supabase.js');
  assert.ok(api.includes("pathname === '/functions/v1/account-delete'"), 'account-delete path allowed');
  assert.ok(api.includes("pathname.startsWith('/functions/v1/')"), 'function calls require a user token');
  assert.ok(api.includes('refusing-to-use-privileged-key'), 'privileged keys stay refused');
  const state = read('apps/mobile/src/rebuild/state.tsx');
  assert.match(state, /const \{ config, session \} = await ensureFreshAccountSession\(\);\s*await supabaseDeleteAccount\(config, session.access_token, boundedFetch\)/, 'deletion uses a refreshed session token');
  assert.ok(state.includes('the cloud backup may already have been removed'), 'partial deletion is reported honestly');
  assert.ok(state.includes('writeStoredAuthSession(null)'), 'local session cleared after deletion');
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('label="Delete account"'), 'Profile offers account deletion');
  assert.ok(screens.includes('This permanently deletes your sign-in account'), 'deletion asks for explicit confirmation');
});

test('profile picture: pick, store and display are wired on Home and Profile', () => {
  const state = read('apps/mobile/src/rebuild/state.tsx');
  assert.ok(state.includes('function updateAvatar'), 'avatar update action exists');
  assert.ok(state.includes('startsWith("data:image/")'), 'only image data URLs are accepted');
  assert.ok(state.includes('avatar: string | null'), 'avatar lives in AppData');
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('launchImageLibraryAsync'), 'image picker launched from Profile');
  assert.ok(screens.includes('Add profile picture'), 'Profile offers picture upload');
  assert.ok(screens.includes('data.avatar ?'), 'Profile renders the picture when set');
  const home = read('apps/mobile/src/rebuild/home.tsx');
  assert.ok(home.includes('data.avatar ?'), 'Home identity card renders the picture when set');
});

test('figures: History movement balance uses the anatomical art, not the old SVG body', () => {
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('source={view === "f" ? figureFront : figureBack}'), 'movement balance swaps front/back figures');
  assert.ok(!screens.includes('PremiumFigure'), 'old SVG figure no longer imported into rebuild screens');
  assert.ok(!screens.includes('regionGroup'), 'SVG intensity mapping removed with the old figure');
});
