// MONTE WO — home redesign & navigation 2.0 contracts (static source guards).
// Pins the structural promises of the redesign without a browser: four primary tabs, Home as the
// landing route, hidden-but-alive deep links, an athlete-first home built only from real data,
// honest discovery states, and the app-shell rewrites on both hosts. Browser behaviour is covered
// by webapp-browser.mjs / product-journey-browser.mjs; rank honesty itself stays pinned by
// rank-honesty.test.js and the webapp claim scan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');

test('navigation: four primary tabs, Home is the landing route, deep-link routes stay alive', () => {
  const layout = read('apps/mobile/src/app/(tabs)/_layout.tsx');
  assert.match(layout, /initialRouteName="index"/, 'Home opens first');
  for (const tab of ['index', 'workout', 'explore', 'profile'])
    assert.ok(layout.includes(`name="${tab}"`), `${tab} tab exists`);
  for (const hidden of ['ranks', 'nutrition', 'friends']) {
    assert.ok(layout.includes(`name="${hidden}"`), `${hidden} remains a real route`);
    assert.ok(new RegExp(`name="${hidden}"[^\\n]*href: null`).test(layout), `${hidden} leaves the tab bar but stays deep-linkable`);
  }
  assert.doesNotMatch(layout, /title: "Workout"/, 'the old six-tab bar is gone');
  assert.match(layout, /tabBarLabelStyle: \{ fontSize: 12/, 'navigation labels are no longer tiny');
  // Root serves Home directly. A root Redirect to '/(tabs)/index' resolves to a literal
  // group path on the web build and renders expo-router's "Unmatched Route" at /app/web/.
  assert.ok(!existsSync(join(root, 'apps/mobile/src/app/index.tsx')), 'no competing root route — the Home tab serves / with no redirect hop');
  assert.ok(existsSync(join(root, 'apps/mobile/src/app/(tabs)/explore.tsx')), 'Explore route file exists');
  assert.ok(existsSync(join(root, 'apps/mobile/src/rebuild/explore.tsx')), 'Explore screen exists');
  // Every previous destination is still a reachable route file.
  for (const route of ['workout', 'ranks', 'nutrition', 'friends', 'profile'])
    assert.ok(existsSync(join(root, `apps/mobile/src/app/(tabs)/${route}.tsx`)), `${route} route kept`);
});

test('home: athlete-first hero built from real data, honest rank states, dominant start action', () => {
  const home = read('apps/mobile/src/rebuild/home.tsx');
  assert.ok(home.includes('YOUR CLIMB'), 'stable athlete hero anchor');
  assert.ok(home.includes('START TRAINING'), 'the dominant primary action exists');
  assert.ok(home.includes('bestLoggedEstimate'), 'performance snapshot reads actual stored records');
  assert.ok(home.includes('summarizeTrainingSnapshot'), 'activity reads the saved record');
  assert.ok(home.includes('normalizeD1RankProfile') && home.includes('requestMobileApi("/strength/me")'), 'rank state is read-only D1 data');
  assert.ok(home.includes('Reference ladder · rank identities, not personal results'), 'ladder copy refuses to imply personal results');
  assert.ok(home.includes('DRAFT — NOT OFFICIAL'), 'the draft banner survives');
  assert.doesNotMatch(home, /RANK AWARDED|Official rank awarded|verified athlete/i, 'no fabricated award language');
  assert.doesNotMatch(home, /threshold|interpolat|percent/i, 'no client-side rank progress math');
  // The logo-dominant old home is gone; shared helpers are reused, not duplicated screens.
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.doesNotMatch(screens, /export function HomeScreen/, 'old HomeScreen removed from screens.tsx');
  assert.match(screens, /export const DISCIPLINES/, 'discipline definitions are shared with Home');
});

test('train: history and nutrition are organised inside the Train experience', () => {
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('["Tracker", "My Plan", "Programs", "History"]'), 'Train gained a History segment');
  assert.ok(screens.includes('trackerTab === "History"'), 'History segment renders');
  assert.ok(screens.includes('title="Food & water log"'), 'Nutrition entry lives in Train');
  assert.ok(screens.includes('<TrainingCalendar sessions={data.sessions} />'), 'training calendar preserved in History');
  assert.ok(screens.includes('<WeeklyMovementMap sessions={data.sessions} />'), 'movement balance preserved in History');
});

test('explore: discovery shows honest not-connected states, never fabricated activity', () => {
  const explore = read('apps/mobile/src/rebuild/explore.tsx');
  assert.ok(explore.includes('No leaderboards yet'), 'leaderboards are honestly empty');
  assert.ok(explore.includes('Athlete discovery is not connected'), 'athlete discovery is honestly empty');
  assert.ok(explore.includes('No open challenges'), 'challenges are honestly empty');
  assert.ok(explore.includes('DRAFT — NOT OFFICIAL'), 'standards carry the draft banner');
  assert.doesNotMatch(explore, /mock|placeholder|sample athlete|is following you/i, 'no simulated social data');
});

test('deep links: explore joins the app-shell rewrites and the nutrition proxy stays', () => {
  const redirects = read('public/_redirects');
  assert.ok(redirects.includes('/app/web/explore /app/web/ 200'), 'Cloudflare serves /app/web/explore');
  assert.ok(redirects.includes('/app/web/explore/ /app/web/ 200'), 'trailing-slash variant too');
  const vercel = JSON.parse(read('vercel.json'));
  assert.ok(vercel.rewrites.some((rule) => rule.source === '/app/web/explore'), 'Vercel serves /app/web/explore');
  assert.ok(vercel.rewrites.some((rule) => rule.source === '/app/web/explore/'), 'Vercel serves the trailing-slash variant');
  // The pending food-usa proxy contract (commit carried over from the merged branch).
  assert.ok(vercel.rewrites.some((rule) => rule.source === '/api/nutrition/foods' && rule.destination.startsWith('https://')), 'USDA search proxies to Cloudflare');
  assert.ok(vercel.rewrites.some((rule) => rule.source === '/api/nutrition/estimate'), 'meal estimate proxies to Cloudflare');
});

test('menu hub: Explore lists ranks, nutrition and friends as rows', () => {
  const explore = read('apps/mobile/src/rebuild/explore.tsx');
  assert.ok(explore.includes('router.push("/(tabs)/ranks")'), 'ranks row');
  assert.ok(explore.includes('router.push("/(tabs)/nutrition")'), 'nutrition row');
  assert.ok(explore.includes('router.push("/(tabs)/friends")'), 'friends row');
  assert.ok(explore.includes('title="Food & water log"'), 'food log entry labelled');
  assert.ok(explore.includes('Section title="Your tools"'), 'tools section');
  assert.doesNotMatch(explore, /mock|placeholder|sample athlete|is following you/i, 'no simulated social data');
});

test('art placement: Home blueprint preview and workout day covers', () => {
  const home = read('apps/mobile/src/rebuild/home.tsx');
  assert.ok(home.includes('require("../../assets/generated/rank-blueprint.webp")'), 'blueprint artwork required on Home');
  assert.ok(home.includes('title="Body blueprint"'), 'preview section labelled');
  assert.ok(home.includes('params: { view: "Bodygraph" }'), 'preview deep-links to the Bodygraph segment');
  const screens = read('apps/mobile/src/rebuild/screens.tsx');
  assert.ok(screens.includes('day.title === "Push" || day.title === "Legs"'), 'day cover condition');
  assert.ok(screens.includes('day.title === "Push" ? cardPushChest : cardLegsCore'), 'cover maps to the right card');
  assert.ok(screens.includes('includes(String(params.view))'), 'ranks ?view whitelist');
});
