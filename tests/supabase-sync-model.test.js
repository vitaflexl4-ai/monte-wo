import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { localSyncRecords, mergeCloudRows, SESSION_CAP, MEAL_CAP } from '../apps/mobile/src/rebuild/sync-model.js';

const workout = (id, name = 'Upper') => ({
  id,
  name,
  completedAt: '2026-12-10T18:30:00.000Z',
  logs: [{ exercise: 'Bench Press', sets: [{ reps: 8, loadKg: 60 }] }],
});
const meal = (id, calories = 420) => ({
  id,
  name: 'Lunch',
  calories,
  proteinG: 28,
  carbsG: 42,
  fatG: 12,
  loggedAt: '2026-12-10T19:00:00.000Z',
  source: 'Open Food Facts',
  basis: 'per 100 g',
  sourceUrl: 'https://world.openfoodfacts.org/product/example',
});
const emptyData = (patch = {}) => ({ revision: 0, sessions: [], meals: [], routines: [], plan: null, displayName: 'Athlete', waterEntries: [], ...patch });

test('cloud payload allowlists only completed workouts and nutrition entries', () => {
  const local = emptyData({
    sessions: [{ ...workout('session-1'), accessToken: 'never-upload-this' }],
    meals: [{ ...meal('meal-1'), privateNote: 'never-upload-this' }],
    routines: [{ id: 'routine-1', name: 'Local routine', accessToken: 'local-only' }],
    plan: { id: 'plan-1', accessToken: 'local-only' },
    waterEntries: [{ id: 'water-1', milliliters: 500 }],
    displayName: 'Local name',
  });
  const rows = localSyncRecords(local);
  assert.deepEqual(rows.map(({ record_type }) => record_type), ['workout', 'nutrition']);
  assert.deepEqual(Object.keys(rows[0].payload).sort(), ['completedAt', 'id', 'logs', 'name']);
  assert.deepEqual(Object.keys(rows[1].payload).sort(), ['basis', 'calories', 'carbsG', 'fatG', 'id', 'loggedAt', 'name', 'proteinG', 'source', 'sourceUrl']);
  assert.doesNotMatch(JSON.stringify(rows), /never-upload-this|local-only|Local name/);
  assert.equal(SESSION_CAP, 5000);
  assert.equal(MEAL_CAP, 5000);
});

test('sync restores only missing IDs, counts conflicts, and never overwrites local records', () => {
  const localWorkout = workout('workout-local');
  const conflictMeal = meal('meal-conflict', 420);
  const localOnlyMeal = meal('meal-upload');
  const current = emptyData({ sessions: [localWorkout], meals: [conflictMeal, localOnlyMeal], routines: [{ id: 'r', name: 'Keep local' }], plan: { id: 'p' }, waterEntries: [{ id: 'water', milliliters: 500 }], displayName: 'Keep this name' });
  const remote = [
    { record_type: 'workout', record_id: 'workout-local', payload: { logs: [{ sets: [{ loadKg: 60, reps: 8 }], exercise: 'Bench Press' }], completedAt: localWorkout.completedAt, name: localWorkout.name, id: localWorkout.id } },
    { record_type: 'nutrition', record_id: 'meal-conflict', payload: meal('meal-conflict', 460) },
    { record_type: 'workout', record_id: 'workout-cloud', payload: workout('workout-cloud', 'Legs') },
    { record_type: 'nutrition', record_id: 'meal-cloud', payload: meal('meal-cloud', 610) },
  ];
  const merged = mergeCloudRows(current, remote);
  assert.equal(merged.downloaded, 2);
  assert.equal(merged.conflicts, 1);
  assert.equal(merged.data.sessions.length, 2);
  assert.deepEqual(merged.data.sessions.find((item) => item.id === 'workout-local'), localWorkout);
  assert.equal(merged.data.meals.find((item) => item.id === 'meal-conflict').calories, 420, 'remote conflict does not overwrite local nutrition');
  assert.equal(merged.data.routines, current.routines);
  assert.equal(merged.data.plan, current.plan);
  assert.equal(merged.data.waterEntries, current.waterEntries);
  assert.equal(merged.data.displayName, 'Keep this name');
  assert.deepEqual(merged.toUpload.map((item) => item.record_id), ['meal-upload'], 'only local IDs absent from cloud are uploaded');
  assert.equal(current.sessions.length, 1, 'input remains unchanged');
  assert.equal(current.meals.length, 2, 'input remains unchanged');
});

test('identical payloads ignore object-key ordering; same-ID payload changes remain conflicts', () => {
  const session = workout('same-id');
  const data = emptyData({ sessions: [session] });
  const remoteSame = { record_type: 'workout', record_id: session.id, payload: { logs: [{ exercise: 'Bench Press', sets: [{ loadKg: 60, reps: 8 }] }], id: session.id, name: session.name, completedAt: session.completedAt } };
  assert.equal(mergeCloudRows(data, [remoteSame]).conflicts, 0);
  const remoteChanged = { ...remoteSame, payload: { ...remoteSame.payload, name: 'Changed remotely' } };
  const result = mergeCloudRows(data, [remoteChanged]);
  assert.equal(result.conflicts, 1);
  assert.deepEqual(result.toUpload, [], 'the conflicting remote ID is not overwritten by an upload');
});

test('invalid, unexpected, duplicate and oversized cloud records fail closed before merge', () => {
  const current = emptyData({ sessions: [workout('local')] });
  const invalid = [
    { record_type: 'profile', record_id: 'p', payload: { id: 'p' } },
    { record_type: 'workout', record_id: 'cloud', payload: { ...workout('cloud'), secret: 'not-allowed' } },
    { record_type: 'workout', record_id: 'cloud', payload: { ...workout('cloud'), logs: [{ exercise: 'Bench', sets: [{ reps: 0, loadKg: 100 }] }] } },
    { record_type: 'nutrition', record_id: 'food', payload: { ...meal('food'), privateNote: 'not-allowed' } },
    { record_type: 'nutrition', record_id: 'food', payload: { ...meal('food'), sourceUrl: 'javascript:alert(1)' } },
    { record_type: 'nutrition', record_id: 'bad id', payload: meal('bad id') },
  ];
  for (const row of invalid) assert.throws(() => mergeCloudRows(current, [row]), /invalid|not|record/i);
  const duplicate = { record_type: 'workout', record_id: 'remote', payload: workout('remote') };
  assert.throws(() => mergeCloudRows(current, [duplicate, duplicate]), /duplicate IDs/);
  assert.throws(() => mergeCloudRows(current, Array.from({ length: SESSION_CAP + MEAL_CAP + 1 }, () => null)), /record limit/);
  assert.deepEqual(current.sessions, [workout('local')], 'no failure path mutates local state');
});

test('remote records respect local workout and nutrition capacity limits', () => {
  const maxWorkouts = emptyData({ sessions: Array.from({ length: SESSION_CAP }, (_, i) => workout(`local-${i}`)) });
  assert.throws(() => mergeCloudRows(maxWorkouts, [{ record_type: 'workout', record_id: 'cloud-extra', payload: workout('cloud-extra') }]), /exceed local storage limits/);
  const maxMeals = emptyData({ meals: Array.from({ length: MEAL_CAP }, (_, i) => meal(`meal-${i}`)) });
  assert.throws(() => mergeCloudRows(maxMeals, [{ record_type: 'nutrition', record_id: 'cloud-extra', payload: meal('cloud-extra') }]), /exceed local storage limits/);
});

test('local workout and meal writes respect the same capacity limits used during restore', () => {
  const state = readFileSync(new URL('../apps/mobile/src/rebuild/state.tsx', import.meta.url), 'utf8');
  assert.match(state, /current\.sessions\.length >= SESSION_CAP[\s\S]*Workout history is full/);
  assert.match(state, /current\.meals\.length >= MEAL_CAP[\s\S]*Meal history is full/);
});

test('auth alone never downloads or uploads records; Profile exposes explicit sync and cloud-only deletion', () => {
  const state = readFileSync(new URL('../apps/mobile/src/rebuild/state.tsx', import.meta.url), 'utf8');
  const screens = readFileSync(new URL('../apps/mobile/src/rebuild/screens.tsx', import.meta.url), 'utf8');
  const authStart = state.indexOf('async function createAccount');
  const syncStart = state.indexOf('async function syncAccountData');
  const authFlow = state.slice(authStart, syncStart);
  assert.ok(authStart >= 0 && syncStart > authStart);
  assert.doesNotMatch(authFlow, /fetchAppSyncRecords|saveAppSyncBatch|syncAccountData/);
  assert.match(state.slice(syncStart), /fetchAppSyncRecords[\s\S]*saveAppSyncBatch/);
  assert.match(screens, /Sync workouts and food entries/);
  assert.match(screens, /Sign out/);
  assert.match(screens, /Delete cloud backup/);
  assert.match(screens, /Your device records are kept/);
});

test('locally deleted records do not reappear on this device during sync; remote is not changed', async () => {
  const {suppressCloudRecord, validateSuppressedCloudRecords} = await import('../apps/mobile/src/rebuild/sync-model.js');
  const markers = suppressCloudRecord([], 'workout', 'deleted-session');
  const both = suppressCloudRecord(markers, 'nutrition', 'deleted-meal');
  assert.equal(validateSuppressedCloudRecords(both), true);
  assert.deepEqual(suppressCloudRecord(both, 'workout', 'deleted-session'), both);
  const remote = [
    {record_type:'workout',record_id:'deleted-session',payload:workout('deleted-session')},
    {record_type:'nutrition',record_id:'deleted-meal',payload:meal('deleted-meal')},
    {record_type:'workout',record_id:'other-session',payload:workout('other-session')},
  ];
  const current = emptyData({suppressedCloudRecords:both});
  const result = mergeCloudRows(current, remote);
  assert.deepEqual(result.data.sessions.map(s=>s.id), ['other-session']);
  assert.equal(result.data.meals.length,0);
  assert.equal(result.downloaded,1);
  assert.equal(result.toUpload.length,0);
  assert.deepEqual(result.data.suppressedCloudRecords,both);
  assert.equal(remote.length,3); // No cloud deletion has been requested.
  assert.equal(validateSuppressedCloudRecords([{record_type:'workout',record_id:'invalid id'}]),false);
  assert.throws(() => suppressCloudRecord([], 'water', 'x'));
  assert.throws(() => mergeCloudRows(emptyData({suppressedCloudRecords:[{record_type:'other',record_id:'x'}]}),[]), /deletion markers/);
});
