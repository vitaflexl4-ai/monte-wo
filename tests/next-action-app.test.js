// The app surfaces (next step card, week strip, method check) must stay honest: no rank math in the UI,
// no invented target loads or predicted ranks, and the DRAFT state must be visible wherever a rank is implied.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('app: the next-step engine is imported from shared/, not re-implemented in the app', () => {
  const app = read('apps/mobile/App.tsx');
  assert.match(app, /from "\.\.\/\.\.\/shared\/next-action\.js"/);
  assert.match(app, /decideNextAction\(/);
  assert.doesNotMatch(app, /thresholdsUg|epley|RANK_IDS\s*\[/i);
});

test('app: the next step is rendered on Home, Ranks and the discipline screen', () => {
  const app = read('apps/mobile/App.tsx');
  assert.equal([...app.matchAll(/<NextStep\b/g)].length, 3);
  assert.match(app, /<WeekStrip/);
  assert.match(app, /<DisciplineScorecard/);
});

test('app: the UI never predicts a future rank or invents a target weight', () => {
  for (const p of ['apps/mobile/src/NextStep.tsx', 'shared/next-action.js']) {
    const text = read(p);
    assert.doesNotMatch(text, /you(?:'| a)?re (?:almost|nearly) (?:at|a) (?:titan|lejand|chanpyon)/i, p);
    assert.doesNotMatch(text, /target\s*(?:load|weight)\s*[:=]\s*\d/i, p);
    assert.doesNotMatch(text, /\b(?:wood|bronze|silver|gold|platinum|diamond)\b/i, p, 'no copied competitor rank names');
  }
});

test('app: verification is described as review, never as an automatic award', () => {
  const ui = read('apps/mobile/src/NextStep.tsx');
  assert.match(ui, /DRAFT — NOT OFFICIAL/);
  assert.match(ui, /Self-reported/);
  assert.match(ui, /no rank can be awarded until the standard is approved/);
});

test('app: tone check — the practice strip is not a punitive streak', () => {
  const ui = read('apps/mobile/src/NextStep.tsx');
  assert.match(ui, /not a streak/);
  assert.match(ui, /Resting is part of the plan/);
});

test('core loop: previous performance prefill, one-tap repeat and a rest timer exist', () => {
  const app = read('apps/mobile/App.tsx');
  assert.match(app, /LAST TIME · /);
  assert.match(app, /\+ Same set/);
  assert.match(app, /setRestUntil\(Date\.now\(\) \+ 90_000\)/);
  assert.match(app, /accessibilityLabel=\{`Rest timer/);
});

test('core loop: the weekly strip is factual — no currency, no streak loss, no XP', () => {
  const ui = read('apps/mobile/src/NextStep.tsx');
  for (const banned of [/\beggs?\b/i, /\bXP\b/, /streak (?:lost|broken|restore)/i, /\bcoins?\b/i, /\bquests?\b/i])
    assert.doesNotMatch(ui, banned);
  assert.match(ui, /\{count\} of 7 logged/);
});

test('honesty: the app imports method limits from shared/, never re-derives them', () => {
  const ui = read('apps/mobile/src/NextStep.tsx');
  assert.match(ui, /shared\/rank-honesty\.js/);
  assert.match(ui, /estimateOneRepMax\(/);
  assert.doesNotMatch(ui, /1 \+ Math\.min\([^)]*\)\s*\/\s*30/, 'formula duplicated in the UI');
});
