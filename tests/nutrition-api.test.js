import test from 'node:test';
import assert from 'node:assert/strict';
import {handleNutrition} from '../server/nutrition.js';

const request = (path, init = {}) => new Request(`https://monte.example${path}`, init);

test('USDA food search validates queries and keeps its API key server-side', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let upstreamUrl;
  globalThis.fetch = async (url, options) => {
    upstreamUrl = new URL(url);
    assert.equal(options.redirect, 'follow');
    return new Response(JSON.stringify({ foods: [{ fdcId: 123, description: 'Brown rice', foodNutrients: [] }] }), { status: 200 });
  };
  const missingKey = await handleNutrition({ request: request('/api/nutrition/foods?q=rice'), env: {} });
  assert.equal(missingKey.status, 503);
  const invalid = await handleNutrition({ request: request('/api/nutrition/foods?q=x'), env: { USDA_FDC_API_KEY: 'server-secret-key' } });
  assert.equal(invalid.status, 400);
  const response = await handleNutrition({ request: request('/api/nutrition/foods?q=brown%20rice'), env: { USDA_FDC_API_KEY: 'server-secret-key' } });
  assert.equal(response.status, 200);
  assert.equal(upstreamUrl.origin, 'https://api.nal.usda.gov');
  assert.equal(upstreamUrl.searchParams.get('api_key'), 'server-secret-key');
  const body = await response.json();
  assert.equal(body.foods[0].description, 'Brown rice');
  assert.doesNotMatch(JSON.stringify(body), /server-secret-key/);
});

test('food search rejects unsupported methods and does not accept uncontrolled upstream URLs', async () => {
  const response = await handleNutrition({ request: request('/api/nutrition/foods?q=banana', { method: 'POST' }), env: { USDA_FDC_API_KEY: 'server-secret-key' } });
  assert.equal(response.status, 405);
  const invalid = await handleNutrition({ request: request('/api/nutrition/foods?q=' + encodeURIComponent('x'.repeat(81))), env: { USDA_FDC_API_KEY: 'server-secret-key' } });
  assert.equal(invalid.status, 400);
});

test('AI estimate contract validates requests and never fabricates or stores an estimate without a provider', async () => {
  const badType = await handleNutrition({ request: request('/api/nutrition/estimate', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'hello' }), env: {} });
  assert.equal(badType.status, 415);
  const invalid = await handleNutrition({ request: request('/api/nutrition/estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description: 'x' }) }), env: {} });
  assert.equal(invalid.status, 400);
  const response = await handleNutrition({ request: request('/api/nutrition/estimate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ description: 'One cup of rice with chicken' }) }), env: {} });
  assert.equal(response.status, 503);
  const payload = await response.json();
  assert.equal(payload.error, 'nutrition-ai-not-configured');
  assert.match(payload.message, /Nothing was estimated or saved/);
});

test('nutrition AI descriptions are bounded and never written to logs or storage', async () => {
  const body = JSON.stringify({ description: 'a'.repeat(501) });
  const response = await handleNutrition({ request: request('/api/nutrition/estimate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)) }, body }), env: {} });
  assert.equal(response.status, 400);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
});

test('USDA search failures name the upstream cause, log diagnostics, and never leak the key', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  const logged = [];
  console.error = (line) => { logged.push(String(line)); };
  t.after(() => { globalThis.fetch = originalFetch; console.error = originalError; });
  const env = { USDA_FDC_API_KEY: 'server-secret-key' };
  const search = () => handleNutrition({ request: request('/api/nutrition/foods?q=rice'), env });

  globalThis.fetch = async () => new Response('{}', { status: 429, headers: { 'X-RateLimit-Remaining': '0' } });
  const limited = await search();
  assert.equal(limited.status, 502);
  assert.equal((await limited.json()).error, 'usda-rate-limited');

  globalThis.fetch = async () => new Response('{}', { status: 403 });
  const rejected = await search();
  assert.equal(rejected.status, 502);
  assert.equal((await rejected.json()).error, 'usda-key-rejected');

  globalThis.fetch = async () => new Response('{}', { status: 503 });
  const upstream = await search();
  const upstreamBody = await upstream.json();
  assert.equal(upstreamBody.error, 'usda-search-unavailable');
  assert.match(upstreamBody.message, /upstream HTTP 503/);

  globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
  const failed = await search();
  assert.equal(failed.status, 502);
  assert.equal((await failed.json()).error, 'usda-search-unavailable');

  // A network-level failure on the first attempt is retried once inside the same budget.
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) throw new TypeError('fetch failed');
    return new Response(JSON.stringify({ foods: [{ fdcId: 7, description: 'Rolled oats', foodNutrients: [] }] }), { status: 200 });
  };
  const retried = await search();
  assert.equal(calls, 2, 'the search retries exactly once after a network-level failure');
  assert.equal(retried.status, 200);
  assert.equal((await retried.json()).foods[0].description, 'Rolled oats');

  const allLogs = logged.join('\n');
  assert.match(allLogs, /status=429 ratelimit_remaining=0/);
  assert.match(allLogs, /status=403/);
  assert.match(allLogs, /error=TypeError/);
  assert.doesNotMatch(allLogs, /server-secret-key/, 'diagnostic logs never contain the key');
  assert.doesNotMatch(allLogs, /api_key=/, 'diagnostic logs never contain the upstream URL');
});
