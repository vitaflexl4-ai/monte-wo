// Goals engine: a commitment, not a badge. These tests exist to stop the feature drifting into gamification, and to
// pin the honesty rules: no invented starting point, no forecast, no score, and completion never implies a rank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  toGrams, fromGrams, bestSetG, createGoal, goalProgress, goalReading, orderGoals, restoreGoals,
  GoalError, MAX_GOALS,
} from '../shared/goals.js';

const w = (performedOn, exerciseId, sets) => ({ id: 'wk-' + performedOn, performedOn, title: 'T', exercises: [{ exerciseId, sets }] });
const benchHistory = [
  w('2026-11-01', 'bench-press', [{ load: '80', unit: 'kg', reps: 5 }]),
  w('2026-11-08', 'bench-press', [{ load: '85', unit: 'kg', reps: 5 }, { load: '90', unit: 'kg', reps: 3 }]),
  w('2026-11-15', 'squat', [{ load: '140', unit: 'kg', reps: 3 }]),
];

test('grams: exact conversion in both directions, no float drift', () => {
  assert.equal(toGrams('100', 'kg'), 100000);
  assert.equal(toGrams(2.5, 'kg'), 2500);
  assert.equal(toGrams('225', 'lb'), 102058);
  assert.equal(toGrams('225', 'lb'), Math.round(225 * 453.59237));
  assert.equal(fromGrams(100000, 'kg'), 100);
  assert.equal(fromGrams(102058, 'lb'), 225);
  // Round-tripping a plausible barbell load must not drift.
  for (const lb of [45, 95, 135, 185, 225, 275, 315, 405]) assert.equal(fromGrams(toGrams(lb, 'lb'), 'lb'), lb);
});

test('grams: nonsense is refused rather than silently coerced', () => {
  for (const bad of ['', 'abc', -5, 0, NaN, Infinity]) assert.throws(() => toGrams(bad, 'kg'), GoalError, String(bad));
  assert.throws(() => toGrams('100', 'stone'), /invalid unit/);
  assert.throws(() => toGrams('0.5', 'kg'), /target too light/, 'a 500 g target is not a strength goal');
});

test('best set comes only from real logged sets, and mixed units compare correctly', () => {
  assert.equal(bestSetG(benchHistory, 'bench-press'), 90000);
  assert.equal(bestSetG(benchHistory, 'squat'), 140000);
  assert.equal(bestSetG(benchHistory, 'deadlift'), null, 'never logged means no best, not zero');
  // 225 lb (102.06 kg) beats 100 kg.
  const mixed = [w('2026-11-01', 'x', [{ load: '100', unit: 'kg', reps: 1 }]), w('2026-11-02', 'x', [{ load: '225', unit: 'lb', reps: 1 }])];
  assert.equal(bestSetG(mixed, 'x'), 102058);
  // Junk rows cannot inflate a best.
  const junk = [w('2026-11-01', 'x', [{ load: 'NaN', unit: 'kg', reps: 1 }, { load: '50', unit: 'stone', reps: 1 }, { load: '-20', unit: 'kg', reps: 1 }])];
  assert.equal(bestSetG(junk, 'x'), null);
});

test('a goal needs a real starting point: no goal for a lift you have never logged', () => {
  assert.throws(() => createGoal({ id: 'g1', exerciseId: 'deadlift', targetG: 200000, workouts: benchHistory }), /no history/);
  assert.throws(() => createGoal({ id: 'g2', exerciseId: 'bench-press', targetG: 90000, workouts: benchHistory }), /already met/);
  assert.throws(() => createGoal({ id: 'g3', exerciseId: 'bench-press', targetG: 80000, workouts: benchHistory }), /already met/, 'a goal you already met is not a goal');
  const goal = createGoal({ id: 'g4', exerciseId: 'bench-press', targetG: 100000, workouts: benchHistory, createdAt: '2026-12-01T00:00:00.000Z' });
  assert.equal(goal.startG, 90000, 'the starting point is the athlete\'s own best');
  assert.equal(goal.targetG, 100000);
});

test('a goal carries no deadline, streak or points — it cannot become a quest', () => {
  const goal = createGoal({ id: 'g', exerciseId: 'bench-press', targetG: 100000, workouts: benchHistory });
  assert.deepEqual(Object.keys(goal).sort(), ['createdAt', 'exerciseId', 'id', 'startG', 'targetG']);
  assert.equal('deadline' in goal, false);
  assert.equal('points' in goal, false);
  assert.equal('xp' in goal, false);
});

test('progress measures against saved sets and is bounded to 100%', () => {
  const goal = createGoal({ id: 'g', exerciseId: 'bench-press', targetG: 100000, workouts: benchHistory });
  const p = goalProgress(goal, benchHistory);
  assert.equal(p.currentG, 90000);
  assert.equal(p.progress, 0.9);
  assert.equal(p.achieved, false);
  assert.equal(p.remainingG, 10000);
  assert.equal(p.hasData, true);

  const smashed = goalProgress(goal, [...benchHistory, w('2026-12-01', 'bench-press', [{ load: '140', unit: 'kg', reps: 2 }])]);
  assert.equal(smashed.achieved, true);
  assert.equal(smashed.progress, 1, 'never 140% — that would read as a score');
  assert.equal(smashed.remainingG, 0);
});

test('achieving a goal never claims a rank', () => {
  const goal = createGoal({ id: 'g', exerciseId: 'bench-press', targetG: 95000, workouts: benchHistory });
  assert.equal(goalProgress(goal, benchHistory).achieved, false, 'not met yet');
  // Now the athlete actually logs the number.
  const trained = [...benchHistory, w('2026-12-10', 'bench-press', [{ load: '95', unit: 'kg', reps: 1 }])];
  const p = goalProgress(goal, trained);
  assert.equal(p.achieved, true, 'a logged set meets it');
  assert.match(p.note, /Met by a saved training set/);
  assert.match(p.note, /A rank still requires a reviewed performance/);
  assert.doesNotMatch(p.note, /awarded|earned|rank up|unlocked/i);
});

test('with no logged set the goal reports no data rather than 0%', () => {
  const goal = createGoal({ id: 'g', exerciseId: 'bench-press', targetG: 100000, workouts: benchHistory });
  const p = goalProgress(goal, []);
  assert.equal(p.hasData, false);
  assert.equal(p.currentG, 0);
  assert.equal(p.achieved, false, 'an empty history must never satisfy a goal');
  assert.match(goalReading(p), /No set logged for this lift yet/);
});

test('readings are factual: distance remaining, never a forecast or a nudge', () => {
  const goal = createGoal({ id: 'g', exerciseId: 'bench-press', targetG: 100000, workouts: benchHistory });
  const reading = goalReading(goalProgress(goal, benchHistory));
  assert.match(reading, /10 kg to go/);
  assert.match(reading, /already logged/);
  for (const banned of [/on track/i, /you(?:'| a)?re close/i, /predict/i, /should/i, /streak/i, /don(?:'|o)t (?:give|quit)/i, /\bXP\b/])
    assert.doesNotMatch(reading, banned, String(banned));
});

test('ordering surfaces unmet goals closest to met, keeps met goals as a record', () => {
  const goals = [
    { id: 'a', exerciseId: 'squat', targetG: 200000, startG: 140000, createdAt: '2026-11-01T00:00:00.000Z' },      // 70%
    { id: 'b', exerciseId: 'bench-press', targetG: 90000, startG: 85000, createdAt: '2026-11-02T00:00:00.000Z' },  // met (90 kg best)
    { id: 'c', exerciseId: 'bench-press', targetG: 100000, startG: 90000, createdAt: '2026-11-03T00:00:00.000Z' }, // 90%
  ];
  const ordered = orderGoals(goals, benchHistory);
  assert.equal(ordered.find((x) => x.goal.id === 'b').progress.achieved, true, 'b is met by a logged set');
  assert.deepEqual(ordered.map((x) => x.goal.id), ['c', 'a', 'b'], 'closest unmet first, met last, none dropped');
  assert.equal(ordered.length, 3);
});

test('restoring stored goals drops corruption instead of rendering broken cards', () => {
  const raw = [
    { id: 'ok', exerciseId: 'squat', targetG: 200000, startG: 140000, createdAt: '2026-11-01T00:00:00.000Z' },
    { id: 'ok', exerciseId: 'squat', targetG: 200000 },                       // duplicate id
    { id: 'bad-target', exerciseId: 'squat', targetG: 10 },                    // below the floor
    { id: 'no-exercise', targetG: 200000 },
    null, 'text', 42,
    { id: 'no-start', exerciseId: 'bench-press', targetG: 100000 },            // startG defaults to 0
  ];
  const out = restoreGoals(raw);
  assert.deepEqual(out.map((g) => g.id), ['ok', 'no-start']);
  assert.equal(out[1].startG, 0);
  assert.deepEqual(restoreGoals('nope'), []);
  assert.deepEqual(restoreGoals(null), []);
});

test('the goal list is bounded', () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ id: 'g' + i, exerciseId: 'squat', targetG: 200000, startG: 140000 }));
  assert.equal(restoreGoals(many).length, MAX_GOALS);
});

test('the engine imports no ranking, threshold or engagement module', () => {
  const src = readFileSync(new URL('../shared/goals.js', import.meta.url), 'utf8');
  // Strip comments: the module documents what it refuses to do, and that prose legitimately names those things.
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((line) => line.replace(/\/\/.*$/, '')).join('\n');
  assert.doesNotMatch(code, /thresholdsUg|epley|RANK_IDS/i);
  assert.doesNotMatch(code, /\bXP\b|quests|eggs|coins|streak/i);
  // And the module must not import anything that could award something.
  const imports = [...src.matchAll(/^import .*$/gm)].map((m) => m[0]);
  assert.deepEqual(imports, [], 'no imports at all: the engine cannot reach a ranking module');
});
