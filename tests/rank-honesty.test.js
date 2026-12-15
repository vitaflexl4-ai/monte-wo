// Honesty helpers (shared/rank-honesty.js): published limits of an estimated 1RM. These must describe the
// METHOD, never award or compare a rank, and must never touch the canonical engine's thresholds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { logHonesty, estimateOneRepMax, honestyNote, ESTIMATE_REP_CAP } from '../shared/rank-honesty.js';

const baseline = JSON.parse(readFileSync(new URL('../docs/website/baseline.json', import.meta.url), 'utf8'));

test('honesty: rep ranges are classified at the documented boundaries', () => {
  assert.equal(logHonesty(1), 'optimal');
  assert.equal(logHonesty(10), 'optimal');
  assert.equal(logHonesty(11), 'high-rep');
  assert.equal(logHonesty(30), 'high-rep');
  assert.equal(logHonesty(31), 'repeat-range');
  assert.equal(logHonesty(0), 'unknown');
  assert.equal(logHonesty(NaN), 'unknown');
});

test('honesty: Epley estimate matches the published formula and caps reps at 30', () => {
  assert.equal(estimateOneRepMax('100', 1), 100 * (1 + 1 / 30));
  assert.equal(estimateOneRepMax('100', 10), 100 * (1 + 10 / 30));
  // At the cap, 40 lb can never estimate above 80 lb however many reps are logged — the documented limit.
  assert.equal(estimateOneRepMax('40', 500), 80);
  assert.equal(estimateOneRepMax('40', ESTIMATE_REP_CAP), 80);
});

test('honesty: unusable input returns null rather than a fabricated number', () => {
  assert.equal(estimateOneRepMax('0', 5), null);
  assert.equal(estimateOneRepMax('abc', 5), null);
  assert.equal(estimateOneRepMax('100', 0), null);
});

test('honesty: every class has plain-language copy, and high reps warn about drift', () => {
  assert.match(honestyNote(5), /2–10 rep range/);
  assert.match(honestyNote(15), /drifts/);
  assert.match(honestyNote(40), /endurance/);
  assert.doesNotMatch(honestyNote(40), /rank|tier|score/i);
});

test('honesty: the module performs no rank comparison or threshold lookup', () => {
  const source = readFileSync(new URL('../shared/rank-honesty.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /thresholdsUg|RANK_IDS|debitan|lejand|requireVerifiedFrom/i);
  assert.match(source, /server\/strength\/engine\.js/, 'must point at the canonical engine as the only assessor');
});

test('baseline: rank-honesty is hash-pinned like other protected sources', () => {
  const p = 'shared/rank-honesty.js';
  assert.equal(baseline[p], createHash('sha256').update(readFileSync(new URL('../' + p, import.meta.url))).digest('hex'),
    `${p} changed: update only that entry in docs/website/baseline.json`);
});
