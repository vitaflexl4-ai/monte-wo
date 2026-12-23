// Trend insight math (shared/trends.js). These numbers describe the athlete's own sessions only: no rank, no
// comparison to other people, and no trend claimed from too little data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  exerciseSeries as seriesOf,
  weeklyTrend as trendOf,
  weeklyFrequency as freqOf,
  consistencyWeeks as streakOf,
  liftLeaders as leadersOf,
  trendReading,
} from '../shared/trends.js';

const mod = { exerciseSeries: seriesOf, weeklyTrend: trendOf, weeklyFrequency: freqOf, consistencyWeeks: streakOf, liftLeaders: leadersOf };
const source = readFileSync(new URL('../apps/mobile/src/Trends.tsx', import.meta.url), 'utf8');

const w = (performedOn, exerciseId, load, reps = 5, unit = 'kg') => ({ performedOn, exercises: [{ exerciseId, sets: [{ load, reps, unit }] }] });

test('trend: a series keeps only the best set per day, ordered oldest to newest', () => {
  const series = mod.exerciseSeries([w('2026-12-02', 'bench-press', '100'), w('2026-12-01', 'bench-press', '95'), w('2026-12-01', 'bench-press', '98'), w('2026-12-02', 'back-squat', '150')], 'bench-press');
  assert.deepEqual(series, [{ date: '2026-12-01', kg: 98 }, { date: '2026-12-02', kg: 100 }]);
});

test('trend: lb sets are converted exactly, never mixed as raw numbers', () => {
  const series = mod.exerciseSeries([w('2026-12-01', 'bench-press', '220', 5, 'lb')], 'bench-press');
  assert.equal(series[0].kg, Math.round(220 * 0.45359237 * 10) / 10);
});

test('trend: a slope needs three points, and states direction honestly', () => {
  assert.equal(mod.weeklyTrend([{ date: '2026-11-01', kg: 100 }, { date: '2026-11-08', kg: 105 }]), null);
  const rising = mod.weeklyTrend([
    { date: '2026-11-01', kg: 100 }, { date: '2026-11-08', kg: 103 }, { date: '2026-11-15', kg: 106 },
  ]);
  assert.ok(rising.perWeek > 2 && rising.perWeek < 4);
  assert.equal(rising.changeKg, 6);
  const flat = mod.weeklyTrend([
    { date: '2026-11-01', kg: 100 }, { date: '2026-11-08', kg: 100 }, { date: '2026-11-15', kg: 100 },
  ]);
  assert.equal(flat.perWeek, 0);
});

test('trend: weekly frequency buckets real session dates and counts a day once', () => {
  const freq = mod.weeklyFrequency([w('2026-12-12', 'bench-press', '100'), w('2026-12-12', 'back-squat', '150'), w('2026-12-09', 'bench-press', '100')], '2026-12-12', 2);
  assert.equal(freq.length, 2);
  assert.equal(freq[freq.length - 1].sessions, 2, 'two distinct days in the current week');
});

test('trend: consistency counts consecutive active weeks and tolerates a not-yet-started week', () => {
  assert.equal(mod.consistencyWeeks([w('2026-12-05', 'bench-press', '100'), w('2026-11-28', 'bench-press', '100')], '2026-12-12'), 2);
  assert.equal(mod.consistencyWeeks([w('2026-10-01', 'bench-press', '100')], '2026-12-12'), 0);
});

test('trend: leaders report a real rise and stalls, ignoring thin histories', () => {
  const workouts = [
    w('2026-11-01', 'bench-press', '100'), w('2026-11-08', 'bench-press', '103'), w('2026-11-15', 'bench-press', '106'),
    w('2026-11-01', 'back-squat', '150'), w('2026-11-08', 'back-squat', '150'), w('2026-11-15', 'back-squat', '150'),
    w('2026-11-15', 'curl', '40'),
  ];
  const { improved, stalled } = mod.liftLeaders(workouts);
  assert.deepEqual(improved, { id: 'bench-press', changeKg: 6 });
  assert.deepEqual(stalled, ['back-squat']);
});

test('trend: the screen ships no rank comparison or contest language', () => {
  for (const banned of [/\branked\b/i, /leaderboard/i, /percentile/i, /top \d+%/i])
    assert.doesNotMatch(source.replace(/no ranks, no guesswork/gi, "").replace(/No comparison with other people is made or implied/gi, ""), banned);
  assert.match(source, /No comparison with other people is made or implied/);
  assert.match(source, /A week off is not a failure/);
});

test('trend: the written reading is honest at every direction', () => {
  assert.match(trendReading(null), /Not enough sessions/);
  assert.match(trendReading({ perWeek: 1.2, changeKg: 6 }), /rising/);
  assert.match(trendReading({ perWeek: -1.2, changeKg: -6 }), /drifting down/);
  assert.match(trendReading({ perWeek: 0, changeKg: 0 }), /holding steady/);
});

test('baseline: trends is hash-pinned like other shared contracts', () => {
  const p = 'shared/trends.js';
  const baseline = JSON.parse(readFileSync(new URL('../docs/website/baseline.json', import.meta.url), 'utf8'));
  assert.equal(baseline[p], createHash('sha256').update(readFileSync(new URL('../' + p, import.meta.url))).digest('hex'),
    `${p} changed: update only that entry in docs/website/baseline.json`);
});
