// Live session engine (shared/live-session.js): the in-progress workout must survive closing the app, must
// produce the SAME canonical WorkoutRecord the rest of the product validates, and must never award a rank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  startSession, startFromTemplate, restoreSession, putSet, addExercise, removeSet, repeatLastSet, setRestSeconds, MAX_EXERCISES,
  totalSets, totalVolumeKg, isSessionEmpty, toWorkoutRecord, sessionSummary, SessionError,
} from '../shared/live-session.js';
import { validateWorkout } from '../shared/workouts.js';

const ID = '3f2b8c1e-4a5d-4e6f-8a9b-0c1d2e3f4a5b';
const TODAY = '2026-12-12';
const base = () => startSession({ id: ID, performedOn: TODAY });
const set = (load, reps, unit = 'kg') => ({ load, reps, unit });

test('session: a fresh session is empty, valid and carries no rank fields', () => {
  const s = base();
  assert.equal(isSessionEmpty(s), true);
  assert.equal(s.restSeconds, 90);
  assert.doesNotMatch(JSON.stringify(s), /rank|threshold|verified|score/i);
});

test('session: restore rejects garbage rather than replacing saved data', () => {
  for (const bad of [null, {}, { version: 2 }, { ...base(), id: 'nope' }, { ...base(), exercises: [{ exerciseId: 'x', sets: [{ load: '-5', reps: 1, unit: 'kg' }] }] }])
    assert.throws(() => restoreSession(bad), SessionError);
  assert.deepEqual(restoreSession(base()), base());
});

test('session: sets are added, replaced by index, and removed without leaving ghost exercises', () => {
  let s = putSet(base(), { exerciseId: 'bench-press', set: set('100', 5) });
  s = putSet(s, { exerciseId: 'bench-press', set: set('102.5', 3) });
  assert.equal(totalSets(s), 2);
  s = putSet(s, { exerciseId: 'bench-press', set: set('105', 3), index: 1 });
  assert.equal(s.exercises[0].sets[1].load, '105');
  s = removeSet(s, 'bench-press', 0);
  s = removeSet(s, 'bench-press', 0);
  assert.equal(s.exercises.length, 0, 'ghost exercise removed with its last set');
});

test('session: limits are enforced instead of silently truncating', () => {
  let s = base();
  for (let i = 0; i < 20; i++) s = putSet(s, { exerciseId: 'bench-press', set: set('100', 5) });
  assert.throws(() => putSet(s, { exerciseId: 'bench-press', set: set('100', 5) }), /too many sets/);
  assert.throws(() => putSet(base(), { exerciseId: 'bench-press', set: set('0', 5) }), /invalid load/);
  assert.throws(() => putSet(base(), { exerciseId: 'bench-press', set: set('100', 0) }), /invalid reps/);
});

test('session: repeat copies the previous set exactly (one-tap logging)', () => {
  let s = putSet(base(), { exerciseId: 'back-squat', set: set('140', 5) });
  s = repeatLastSet(s, 'back-squat');
  assert.deepEqual(s.exercises[0].sets, [set('140', 5), set('140', 5)]);
  assert.throws(() => repeatLastSet(base(), 'back-squat'), /no set to repeat/);
});

test('session: volume is computed in kg with exact lb conversion, never in a rank score', () => {
  let s = putSet(base(), { exerciseId: 'bench-press', set: set('100', 5) });
  assert.equal(totalVolumeKg(s), 500);
  s = putSet(s, { exerciseId: 'bench-press', set: set('100', 5, 'lb') });
  assert.equal(totalVolumeKg(s), Math.round((500 + 100 * 0.45359237 * 5) * 10) / 10);
});

test('session: the finished session becomes the canonical WorkoutRecord the validator accepts', () => {
  const s = putSet(base(), { exerciseId: 'bench-press', set: set('100', 5) });
  const record = toWorkoutRecord(s);
  assert.equal(record.id, ID, 'session id is the workout id → server sync is idempotent');
  assert.doesNotThrow(() => validateWorkout(record, new Set(['bench-press']), TODAY));
  assert.throws(() => toWorkoutRecord(base()), /empty session/);
});

test('session: summary reports only facts from the athlete’s own history, one honest highlight at most', () => {
  const s = putSet(base(), { exerciseId: 'bench-press', set: set('105', 5) });
  const history = [
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', performedOn: '2026-12-05', exercises: [{ exerciseId: 'bench-press', sets: [set('100', 5)] }] },
    { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', performedOn: '2026-12-01', exercises: [{ exerciseId: 'bench-press', sets: [set('102', 5)] }] },
  ];
  const out = sessionSummary(s, history);
  assert.equal(out.sets, 1);
  assert.equal(out.bestKg, 105);
  assert.deepEqual(out.records, [{ exerciseId: 'bench-press', kg: 105, gainedKg: 3 }]);
  assert.equal(out.highlight.code, 'personal-best');
  assert.equal(out.isFirstSession, false);
  assert.doesNotMatch(JSON.stringify(out), /rank|score|xp|streak/i);
});

test('session: the current session never counts as its own record', () => {
  const s = putSet(base(), { exerciseId: 'bench-press', set: set('105', 5) });
  const same = [{ ...toWorkoutRecord(s), performedOn: TODAY }];
  assert.equal(sessionSummary(s, same).records.length, 0);
  assert.equal(sessionSummary(s, []).isFirstSession, true);
});

test('session: rest settings are bounded', () => {
  assert.equal(setRestSeconds(base(), 120).restSeconds, 120);
  assert.throws(() => setRestSeconds(base(), 5), /invalid rest/);
  assert.throws(() => setRestSeconds(base(), 900), /invalid rest/);
});

test('session: the module imports no engine, thresholds or rank names', () => {
  const src = readFileSync(new URL('../shared/live-session.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /thresholdsUg|debitan|lejand|RANK_IDS|server\/strength/);
});

test('baseline: live-session is hash-pinned like other shared contracts', () => {
  const p = 'shared/live-session.js';
  const baseline = JSON.parse(readFileSync(new URL('../docs/website/baseline.json', import.meta.url), 'utf8'));
  assert.equal(baseline[p], createHash('sha256').update(readFileSync(new URL('../' + p, import.meta.url))).digest('hex'),
    `${p} changed: update only that entry in docs/website/baseline.json`);
});

test('adding an exercise records a plan, not a performance', () => {
  const start = startSession({ id: '11111111-1111-4111-8111-111111111111', performedOn: '2026-12-11' });
  const one = addExercise(start, 'bench');
  assert.equal(one.exercises.length, 1);
  assert.equal(one.exercises[0].exerciseId, 'bench');
  assert.deepEqual(one.exercises[0].sets, [], 'no set appears without being logged');
  // An exercise with no sets must never be counted as work done.
  assert.equal(totalSets(one), 0);
  assert.equal(totalVolumeKg(one), 0);
  assert.equal(isSessionEmpty(one), true, 'adding a movement does not make a session saveable');
  assert.throws(() => toWorkoutRecord(one), /empty session/i);
});

test('adding the same exercise twice is idempotent', () => {
  const one = addExercise(startSession({ id: '22222222-2222-4222-8222-222222222222', performedOn: '2026-12-11' }), 'bench');
  const again = addExercise(one, 'bench');
  assert.equal(again.exercises.length, 1, 'no duplicate rows');
  assert.deepEqual(again, one);
});

test('addExercise validates and bounds input', () => {
  const s0 = startSession({ id: '33333333-3333-4333-8333-333333333333', performedOn: '2026-12-11' });
  assert.throws(() => addExercise(s0, ''), /invalid exercise/);
  assert.throws(() => addExercise(s0, 'x'.repeat(101)), /invalid exercise/);
  let many = s0;
  for (let i = 0; i < MAX_EXERCISES; i++) many = addExercise(many, 'ex-' + i);
  assert.equal(many.exercises.length, MAX_EXERCISES);
  assert.throws(() => addExercise(many, 'one-too-many'), /too many exercises/);
});

test('adding an exercise does not mutate the input session', () => {
  const s0 = startSession({ id: '44444444-4444-4444-8444-444444444444', performedOn: '2026-12-11' });
  const copy = JSON.parse(JSON.stringify(s0));
  addExercise(s0, 'squat');
  assert.deepEqual(s0, copy);
});

test('starting from a template adds exercises but records no sets', () => {
  const s0 = startFromTemplate(
    { id: '55555555-5555-4555-8555-555555555555', performedOn: '2026-12-12' },
    [{ exerciseId: 'bench-press', sets: [{ reps: 5, load: '80', unit: 'kg' }] }, { exerciseId: 'back-squat' }],
  );
  assert.deepEqual(s0.exercises.map((e) => e.exerciseId), ['bench-press', 'back-squat']);
  for (const e of s0.exercises) assert.deepEqual(e.sets, [], 'a template never writes a set for the athlete');
  assert.equal(totalSets(s0), 0);
  assert.equal(isSessionEmpty(s0), true, 'a templated session is not yet a workout');
  assert.throws(() => toWorkoutRecord(s0), /empty session/i);
});

test('startFromTemplate validates its input like any other session', () => {
  const id = '66666666-6666-4666-8666-666666666666';
  assert.throws(() => startFromTemplate({ id, performedOn: '2026-12-12' }, 'nope'), /invalid template/);
  assert.throws(() => startFromTemplate({ id, performedOn: '2026-12-12' }, [{ exerciseId: '' }]), /invalid exercise/);
  assert.throws(() => startFromTemplate({ id, performedOn: '2026-12-12' }, [{ exerciseId: 'a' }, { exerciseId: 'a' }]), /duplicate exercise/);
  assert.throws(() => startFromTemplate({ id: 'bad', performedOn: '2026-12-12' }), /invalid session id/);
  const many = Array.from({ length: MAX_EXERCISES + 1 }, (_, i) => ({ exerciseId: 'ex' + i }));
  assert.throws(() => startFromTemplate({ id, performedOn: '2026-12-12' }, many), /too many exercises/);
});
