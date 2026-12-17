// MONTE WO product journeys (public/app/web/, the same bundle the native builds ship).
//
// Proves the local-first rebuild app's core promises in a real browser, with no backend running:
//   1. Start and finish a workout; the exact set is saved locally and survives a full page reload.
//   2. Personal progress reads that saved set without presenting it as a rank or peer comparison.
//   3. Profile honestly remains device-only when the config endpoint is unavailable.
//   4. The standalone manifest works and the saved workout remains available after an offline reload.
// Needs Playwright Chromium (`npx playwright install chromium`); CI runs it, the sandbox may not have it.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, readFileSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';

const ROOT = new URL('../public/', import.meta.url).pathname;
const APP_SHELL_ROUTES = new Set(readFileSync(join(ROOT, '_redirects'), 'utf8').split(/\r?\n/).map((line) => line.trim().split(/\s+/)).filter(([, destination, status]) => destination === '/app/web/' && status === '200').map(([source]) => source));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const requestPath = path;
  if (path.endsWith('/')) path += 'index.html';
  let file = normalize(join(ROOT, path));
  if (!existsSync(file) && APP_SHELL_ROUTES.has(requestPath)) file = join(ROOT, 'app/web/index.html');
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const APP = base + '/app/web/';
const annotate = (title, text) => console.log(`::error title=${title}::${String(text).replace(/\r?\n/g, ' ').slice(0, 900)}`);

const browser = await chromium.launch();
const problems = [];
let step = 'start';
const watch = (page) => {
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/\/api\/|ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
};
const tab = (page, name) => page.getByRole('tab', { name: new RegExp('^' + name) });

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  watch(page);

  step = 'load local-first athlete Home';
  assert.equal((await page.goto(APP, { waitUntil: 'load' })).status(), 200);
  await page.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 45000 });
  await page.getByText('YOUR CLIMB', { exact: true }).waitFor({ timeout: 20000 });
  await tab(page, 'Home').waitFor({ timeout: 20000 });

  step = 'start a local workout';
  await tab(page, 'Train').click();
  await page.getByText('Planned Workout', { exact: true }).waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: /Start Empty Workout/ }).click();
  await page.getByText('WORKOUT IN PROGRESS', { exact: true }).waitFor({ timeout: 10000 });
  await page.getByRole('textbox', { name: 'Movement name', exact: true }).fill('Bench Press');
  await page.getByRole('button', { name: 'Add movement', exact: true }).click();
  await page.getByRole('button', { name: /Add set/ }).click();
  await page.getByRole('textbox', { name: 'Weight (kg)', exact: true }).fill('100');
  await page.getByRole('textbox', { name: 'Reps', exact: true }).fill('5');
  await page.getByRole('button', { name: 'Finish workout', exact: true }).click();
  // Expo Router can keep the covered workout route mounted under the session stack; target the newest visible copy.
  await page.getByText('Planned Workout', { exact: true }).last().waitFor({ timeout: 15000 });

  step = 'personal progress stays descriptive, not a rank';
  await tab(page, 'Home').click();
  await page.getByRole('button', { name: /View my rank/ }).click();
  await page.getByText('Your Discipline Ranks', { exact: true }).waitFor({ timeout: 10000 });
  await tab(page, 'Analysis').click();
  // Profile surfaces the same real set, so use the first matching row in the Ranks screen.
  await page.getByText(/Latest top set 100 kg × 5/).first().waitFor({ timeout: 15000 });
  let progress = await page.evaluate(() => document.body.innerText);
  assert.match(progress, /Bench Press/);
  assert.match(progress, /Epley estimate/);
  assert.match(progress, /not verified strength or ranks/i);
  assert.doesNotMatch(progress, /Official rank awarded|Verified rank earned|\bXP\b|streak restored/i);

  step = 'Profile stays unauthenticated (device-only tag or sign-in form)';
  await tab(page, 'Profile').click();
  await page.getByText('Optional cloud backup', { exact: true }).waitFor({ timeout: 10000 });
  // Baked-in config is legitimate: with no session the honest surface is the sign-in form;
  // without config it is the device-only tag. Either way nothing may look signed in (asserted below).
  const deviceOnly = page.getByText('DEVICE ONLY', { exact: true });
  const signInEmail = page.getByRole('textbox', { name: 'Email', exact: true });
  if (!(await deviceOnly.waitFor({ timeout: 5000 }).then(() => true, () => false))) await signInEmail.waitFor({ timeout: 20000 });
  assert.ok((await deviceOnly.count()) || (await signInEmail.count()), 'Profile shows the device-only tag or the sign-in form');
  const profile = await page.evaluate(() => document.body.innerText);
  assert.doesNotMatch(profile, /SIGNED IN|Synced\.|Signed in as/i);

  step = 'local workout persists across a full reload';
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 45000 });
  // Reload restores the last tab (Profile was active), so navigate back to the ranks screen
  // the same way a user would; the segment state resets to Your Rank.
  await tab(page, 'Home').click();
  await page.getByRole('button', { name: /View my rank/ }).click();
  await page.getByText('Your Discipline Ranks', { exact: true }).waitFor({ timeout: 20000 });
  await tab(page, 'Analysis').click();
  await page.getByText(/Latest top set 100 kg × 5/).first().waitFor({ timeout: 15000 });
  // Covered tab screens stay mounted under the ranks route, so the finished session can
  // appear on more than one screen — target the newest (ranks) copy, as elsewhere above.
  await page.getByText('Empty Workout', { exact: true }).last().waitFor({ timeout: 10000 });

  step = 'installability: standalone manifest with resolvable icons';
  const manifest = await page.request.get(APP + 'manifest.webmanifest');
  assert.equal(manifest.status(), 200);
  const m = await manifest.json();
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  for (const icon of m.icons) assert.equal((await page.request.get(base + icon.src)).status(), 200, icon.src);

  step = 'offline: saved workout remains available from the app service worker';
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  assert.equal(scope, APP);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 }).catch(() => {});
  await context.setOffline(true);
  const offline = await page.goto(APP, { waitUntil: 'load' });
  assert.equal(offline.status(), 200);
  await page.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 45000 });
  await page.getByText('YOUR CLIMB', { exact: true }).waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: /View my rank/ }).click();
  await tab(page, 'Analysis').click();
  await page.getByText(/Latest top set 100 kg × 5/).first().waitFor({ timeout: 20000 });
  await context.setOffline(false);

  step = 'desktop viewport';
  const desktop = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const wide = await desktop.newPage();
  watch(wide);
  assert.equal((await wide.goto(APP, { waitUntil: 'load' })).status(), 200);
  await wide.getByText('YOUR CLIMB', { exact: true }).waitFor({ timeout: 20000 });
  await tab(wide, 'Profile').waitFor({ timeout: 20000 });
  await desktop.close();
  await context.close();

  step = 'defects';
  assert.deepEqual(problems, [], 'no page errors or unexpected console errors');
  console.log(`Product journey passed: local workout, saved set, personal progress, device-only account state, reload + offline persistence (worker ${scope}), desktop.`);
} catch (error) {
  annotate('product journey failed at: ' + step, error && error.message);
  if (problems.length) annotate('product journey — page problems', problems.slice(0, 10).join(' | '));
  throw error;
} finally {
  await browser.close();
  server.close();
}
