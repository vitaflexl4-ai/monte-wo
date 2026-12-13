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

test('app: the next step is rendered on the dashboard, Ranks and the discipline screen', () => {
  const app = read('apps/mobile/App.tsx');
  const dashboard = read('apps/mobile/src/HomeV2.tsx');
  // The v2 dashboard owns Home now, so the count is 2 in App.tsx (Ranks, discipline) + 1 in HomeV2.
  // Every count is explicit so removing the guidance from any screen fails loudly.
  assert.equal([...app.matchAll(/<NextStep\b/g)].length, 2, 'Ranks and the discipline screen still guide the athlete');
  assert.equal([...dashboard.matchAll(/<NextStep\b/g)].length, 1, 'the dashboard leads with the next step');
  // The overlay text lives with the primitive so it cannot drift between screens.
  assert.match(read('apps/mobile/src/NextStep.tsx'), /YOUR NEXT STEP/);
  // WeekStrip is the dashboard's honest week view; DisciplineScorecard is the per-discipline DRAFT surface.
  assert.match(dashboard, /<WeekStrip/, 'the dashboard shows the week without inventing a streak');
  assert.match(app, /<DisciplineScorecard/, 'the discipline screen shows the DRAFT scorecard');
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

test('core loop: previous-set prefill, one-tap repeat and a rest timer exist', () => {
  // The live session screen (LiveTrain) is the only place sets are logged now, so the loop lives there.
  // App.tsx used to hold a duplicate copy that could drift; it was removed rather than left to rot.
  const live = read('apps/mobile/src/LiveTrain.tsx');
  assert.match(live, /Use last session values/, 'the athlete can reuse last time\'s numbers');
  assert.match(live, /Repeat the last set/, 'one tap repeats the set');
  assert.match(live, /repeatLastSet/, 'the repeat goes through the shared engine, not a copy');
  assert.match(live, /restLeft|Resting, \$\{restLeft\} seconds left/, 'a rest timer is visible');
  assert.match(live, /setRestSeconds|restSeconds/, 'rest length comes from the session, not a hard-coded guess');
  assert.match(live, /accessibilityLabel/, 'the loop is operable by assistive technology');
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
