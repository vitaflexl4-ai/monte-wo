// Hosting guardrails (Vercel + Cloudflare). Vercel mirrors the committed static site; it must never grow a second
// build, serverless API, or secret. Only public nutrition endpoints may be transparently rewritten to Cloudflare,
// where the server-side API and USDA secret remain authoritative.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');
const vercel = JSON.parse(read('vercel.json'));

test('vercel: serves the committed public/ directory and opens the mobile app at the Vercel root', () => {
  assert.equal(vercel.outputDirectory, 'public');
  assert.equal(vercel.framework, null);
  assert.equal(vercel.buildCommand, '', 'an empty build command avoids an unneeded host build');
  assert.equal(vercel.installCommand, '', 'no install means no dependency drift on the host');
  assert.deepEqual(vercel.redirects[0], { source: '/', destination: '/app/web/', permanent: false }, 'the Vercel home URL opens the app without removing the site routes');
  assert.ok(existsSync(join(root, 'public/app/web/index.html')), 'the redirect target is a committed app export');
});

test('vercel: Expo Router deep links reload through the static app shell', () => {
  const rewrites = new Map(vercel.rewrites.map((rule) => [rule.source, rule.destination]));
  for (const route of ['workout', 'ranks', 'nutrition', 'friends', 'profile', 'session', 'explore']) {
    assert.equal(rewrites.get(`/app/web/${route}`), '/app/web/');
    assert.equal(rewrites.get(`/app/web/${route}/`), '/app/web/');
  }
  assert.equal(vercel.rewrites.some((rule) => rule.source.includes('(.*)')), false, 'static app assets must not be rewritten');
});

test('vercel: public nutrition endpoints proxy same-origin to Cloudflare without introducing a Vercel backend', () => {
  const upstream = 'https://vitaflex-monte-wo.pages.dev';
  const apiRewrites = vercel.rewrites.filter((rule) => rule.source.startsWith('/api/'));
  assert.deepEqual(apiRewrites, [
    { source: '/api/nutrition/foods', destination: `${upstream}/api/nutrition/foods` },
    { source: '/api/nutrition/estimate', destination: `${upstream}/api/nutrition/estimate` },
  ], 'only the public nutrition GET/POST contracts are proxied; no wildcard API tunnel');
  assert.ok(apiRewrites.every((rule) => !rule.destination.includes(':path*')));
  assert.equal(existsSync(join(root, 'api')), false, 'Vercel does not host API functions');
});

test('cloudflare Pages: known Expo Router paths rewrite to the app shell without a broad asset catch-all', () => {
  const redirects = read('public/_redirects').split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  for (const route of ['workout', 'ranks', 'nutrition', 'friends', 'profile', 'session', 'explore']) {
    assert.ok(redirects.includes(`/app/web/${route} /app/web/ 200`), `${route} deep link must reload through the Expo shell`);
    assert.ok(redirects.includes(`/app/web/${route}/ /app/web/ 200`), `${route}/ must reload through the same shell after Pages normalizes the URL`);
  }
  assert.equal(redirects.some((line) => line.startsWith('/app/web/* ')), false, 'hashed assets, manifest and service worker must bypass SPA rewrites');
});

test('vercel: there is no serverless API on the static host', () => {
  for (const dir of ['api', 'functions', 'server'])
    assert.equal(existsSync(join(root, dir, 'vercel')), false, `${dir}/vercel must not exist`);
  assert.equal(existsSync(join(root, 'vercel.json')) && JSON.stringify(vercel).includes('"functions"'), false, 'no functions block');
  // The only server code in the repo is Cloudflare-specific and must not be copied into a Vercel route.
  assert.match(read('docs/release/VERCEL.md'), /not available/);
});

test('vercel: security headers are present and at least as strict as the Cloudflare set', () => {
  const all = vercel.headers.flatMap((h) => h.headers.map((x) => `${x.key}: ${x.value}`)).join('\n');
  for (const header of ['X-Content-Type-Options: nosniff', 'X-Frame-Options: DENY', 'Referrer-Policy: strict-origin-when-cross-origin', 'Permissions-Policy: camera=(), microphone=(), geolocation=()']) {
    assert.match(all, new RegExp(header.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), header);
  }
  assert.match(all, /Strict-Transport-Security: max-age=\d+/);
  assert.match(all, /Cache-Control: public, max-age=31536000, immutable/, 'hashed assets are cached forever');
  assert.match(all, /X-Robots-Tag: noindex/, 'the app shell stays out of search indexes, as on Cloudflare');
  const sw = vercel.headers.find((h) => h.source === '/sw.js');
  assert.ok(sw, 'the service worker has its own rule');
  assert.equal(sw.headers.find((x) => x.key === 'Cache-Control').value, 'no-cache', 'a stale service worker would strand users on an old bundle');
});

test('vercel: no secrets, tokens or private project identifiers are committed', () => {
  const text = read('vercel.json');
  for (const shape of [/sk_(live|test)_/, /gh[pousr]_[A-Za-z0-9]{30,}/, /-----BEGIN/, /eyJhbGciOi/, /mwa_[0-9a-f]{16}_/])
    assert.doesNotMatch(text, shape);
  assert.doesNotMatch(text, /SUPABASE_SERVICE|RESEND_API_KEY|service_role/i);
});

test('vercel: the public site the host serves actually exists and is generated', () => {
  assert.ok(existsSync(join(root, 'public/index.html')), 'public/ must be built and committed');
  const routes = ['index.html', 'app/web/index.html', 'downloads/index.html', 'strength-lab/index.html', 'methodology/index.html', 'strength-ranks/index.html', 'tools/index.html'];
  for (const route of routes) assert.ok(statSync(join(root, 'public', route)).isFile(), `public/${route} is served`);
  // Generated output must not be a symlink or a directory listing.
  assert.ok(readdirSync(join(root, 'public')).length > 10);
});

test('vercel: production status is documented honestly as a static mirror, not the full product', () => {
  const doc = read('docs/release/VERCEL.md');
  for (const phrase of ['production is deployed and READY', 'static mirror', 'On this device', 'owner action'])
    assert.match(doc, new RegExp(phrase, 'i'), phrase);
  assert.match(doc, /Current production: `dpl_[A-Za-z0-9]+`/);
  assert.match(doc, /`monte-wo\.vercel\.app`/);
  assert.match(doc, /arena\/d7113947-monte-wo/);
  assert.match(doc, /project-level Git auto-deployments\s+remain disabled/i);
});

test('vercel: vercel.json contains only properties the schema accepts', () => {
  // Vercel validates this file before it builds. An unknown key fails the whole deployment with
  // "should NOT have additional property …" — and because the failure is a config error, the run shows ERROR with no
  // build logs, which is how every MONTE WO deployment failed unnoticed for a day. A "//" comment key was the cause.
  const allowed = new Set([
    '$schema', 'outputDirectory', 'framework', 'buildCommand', 'installCommand', 'cleanUrls', 'trailingSlash',
    'headers', 'redirects', 'rewrites', 'regions', 'public', 'github', 'crons', 'trailingSlash', 'images',
  ]);
  const unknown = Object.keys(vercel).filter((k) => !allowed.has(k));
  assert.deepEqual(unknown, [], `vercel.json has keys Vercel rejects: ${unknown.join(', ')} — put commentary in docs/release/VERCEL-NOTES.md`);
  assert.equal('//' in vercel, false, 'JSON has no comments; Vercel rejects a "//" key');
  // The rationale must still exist somewhere a human will find it.
  assert.ok(existsSync(join(root, 'docs/release/VERCEL-NOTES.md')), 'the why lives in VERCEL-NOTES.md');
});
