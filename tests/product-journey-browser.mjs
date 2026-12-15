// MONTE WO product journeys (public/app/web/, the same bundle the native builds ship).
//
// Proves the core promises end to end in a real browser, with no backend running:
//   1. A session survives a full page reload (device persistence) — the "close the app and lose nothing" claim.
//   2. Logging a set, then finishing, produces a saved workout AND a debrief that states facts only.
//   3. The Progress tab renders a chart from the saved session and never claims a rank.
//   4. Nothing fabricates an account, a rank or a sync; the offline state is honest.
//   5. The manifest is standalone and the saved session is scoped to the app.
// Needs Playwright Chromium (`npx playwright install chromium`); CI runs it, the sandbox may not have it.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';

const ROOT = new URL('../public/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(ROOT, path));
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
const settle = (page, ms = 500) => page.waitForTimeout(ms);

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  watch(page);

  step = 'load + get started';
  assert.equal((await page.goto(APP, { waitUntil: 'load' })).status(), 200);
  await page.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 45000 });
  await page.getByRole('button', { name: 'Get Started', exact: true }).click();
  await tab(page, 'Train').waitFor({ timeout: 20000 });

  step = 'train: begin a session';
  await tab(page, 'Train').click();
  await page.getByRole('button', { name: 'Begin a session' }).click();
  await page.getByText('SETS', { exact: true }).first().waitFor({ timeout: 10000 });

  step = 'train: add an exercise';
  await page.getByRole('button', { name: /^Add an exercise$|^Add another exercise$/ }).click();
  await page.getByRole('textbox',{name:'Search exercises',exact:true}).fill('bench');
  // The catalogue's own name is sentence case ("Bench press"); match it case-insensitively rather than pinning a
  // capitalisation the exercise library does not use.
  const addBench = page.getByRole('button', { name: /^Add bench press$/i });
  await addBench.waitFor({ timeout: 8000 });
  await addBench.click();

  step = 'train: log a set';
  // Exact textbox match: the stepper's −/+ buttons describe their action in their own accessible name, so a bare
// getByLabel would be ambiguous between the field and its two buttons.
  const field=(name)=>page.getByRole('textbox',{name,exact:true});
  await field('LOAD · KG').fill('100');
  await field('REPS').fill('5');
  await page.getByRole('button', { name: 'Log set' }).click();
  await page.getByText(/100 kg × 5/).first().waitFor({ timeout: 8000 });
  await page.getByText('REST', { exact: false }).first().waitFor({ timeout: 5000 });

  step = 'persistence: the in-progress session survives a reload';
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 45000 });
  await tab(page, 'Train').click();
  await page.getByText(/100 kg × 5/).first().waitFor({ timeout: 15000 });
  await page.getByText('Resumed where you left off.', { exact: false }).first().waitFor({ timeout: 5000 });

  step = 'finish: saved workout + honest debrief';
  await page.getByRole('button', { name: /Finish & save workout/ }).click();
  await page.getByText('SESSION SAVED', { exact: true }).first().waitFor({ timeout: 15000 });
  const debrief = await page.evaluate(() => document.body.innerText);
  assert.match(debrief, /Your record starts here\.|Work logged\./);
  assert.match(debrief, /WHAT THIS IS NOT/i);
  assert.match(debrief, /does not earn a Discipline Rank/i);
  // Word-bounded on purpose: an unanchored /XP/i matches the "Explore" tab and fails on the tab bar, not the copy.
  assert.doesNotMatch(debrief, /Official rank awarded|Verified rank earned|\bXP\b|streak restored/i);
  await page.getByRole('button', { name: 'Done' }).click();

  step = 'progress: a chart from the saved session';
  await tab(page, 'Progress').click();
  await page.getByText(/TOP SET OVER TIME|TRAINING FREQUENCY/).first().waitFor({ timeout: 15000 });
  const progress = await page.evaluate(() => document.body.innerText);
  assert.match(progress, /Bench press/i);
  assert.match(progress, /No comparison with other people is made or implied/);
  assert.doesNotMatch(progress, /percentile|leaderboard|top \d+%/i);

  step = 'home: sync state is honest without an account';
  await tab(page, 'Home').click();
  await page.getByText('On this device', { exact: true }).first().waitFor({ timeout: 10000 });
  const home = await page.evaluate(() => document.body.innerText);
  assert.match(home, /Saved locally/);
  assert.doesNotMatch(home, /Signed in as|Synced\.|Official rank awarded/i);

  step = 'history is preserved across a reload (workout archive)';
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 45000 });
  await tab(page, 'Progress').click();
  await page.getByText(/Bench press/i).first().waitFor({ timeout: 15000 });

  step = 'installability: standalone manifest with resolvable icons';
  const manifest = await page.request.get(APP + 'manifest.webmanifest');
  assert.equal(manifest.status(), 200);
  const m = await manifest.json();
  assert.equal(m.display, 'standalone');
  for (const icon of m.icons) assert.equal((await page.request.get(base + icon.src)).status(), 200, icon.src);

  step = 'offline: the app opens from the worker with the saved workout intact';
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 }).catch(() => {});
  await context.setOffline(true);
  const offline = await page.goto(APP, { waitUntil: 'load' });
  assert.equal(offline.status(), 200);
  await page.waitForFunction(() => document.getElementById('root')?.childElementCount > 0, null, { timeout: 45000 });
  // Already onboarded on this device: the app reopens inside, on the dashboard, with no account and no network.
  await page.getByText('Welcome to the climb.', { exact: false }).first().waitFor({ timeout: 25000 });
  assert.equal(await page.getByRole('button', { name: 'Get Started', exact: true }).count(), 0, 'no splash for a returning device');
  await tab(page, 'Progress').click();
  await page.getByText(/Bench press/i).first().waitFor({ timeout: 15000 });
  await context.setOffline(false);

  step = 'desktop viewport';
  const desktop = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const wide = await desktop.newPage();
  watch(wide);
  assert.equal((await wide.goto(APP, { waitUntil: 'load' })).status(), 200);
  await wide.getByRole('button', { name: 'Get Started', exact: true }).click();
  await tab(wide, 'Train').waitFor({ timeout: 20000 });
  await desktop.close();
  await context.close();

  step = 'defects';
  assert.deepEqual(problems, [], 'no page errors or unexpected console errors');
  console.log('Product journey test passed: session persistence across reload, honest debrief, progress chart, offline open, desktop. ');
} catch (error) {
  annotate('product journey failed at: ' + step, error && error.message);
  if (problems.length) annotate('product journey — page problems', problems.slice(0, 10).join(' | '));
  throw error;
} finally {
  await browser.close();
  server.close();
}
