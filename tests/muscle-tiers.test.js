// Muscle-tier + workout-folder model contracts (spec schema).
// Tiers are computed from session counts against the published ladder (Bati 0, Fò 10,
// Chanpyon 16, Mèt 20); fixtures here are synthetic TEST inputs, never shipped sample data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TIER_LADDER,
  SESSIONS_TARGET,
  MUSCLE_GROUPS,
  WORKOUT_FOLDERS,
  tierForCount,
  progressPercent,
  computeMuscleGroups,
  computeFolders,
} from '../apps/mobile/src/rebuild/muscle-tiers.js';

const catalog = [
  { name: 'Bench Press', group: 'Chest', aliases: ['Flat Barbell Bench Press', 'Incline Dumbbell Press'] },
  { name: 'Barbell Row', group: 'Back', aliases: ['Seated Cable Row'] },
  { name: 'Biceps Curl', group: 'Arms', aliases: ['Rope Pushdowns'] },
  { name: 'Squat', group: 'Legs', aliases: ['Leg Press', 'Walking Lunges'] },
  { name: 'Plank', group: 'Core', aliases: [] },
];

const session = (logs) => ({ id: 's1', name: 'Test', completedAt: '2026-12-16T10:00:00.000Z', logs });

test('ladder: spec thresholds and labels are the published ones', () => {
  assert.equal(SESSIONS_TARGET, 20);
  assert.deepEqual(
    TIER_LADDER.map((rung) => [rung.title, rung.minSessions, rung.label]),
    [
      ['Bati', 0, 'BUILDING'],
      ['Fò', 10, 'STRENGTH'],
      ['Chanpyon', 16, 'MASTERING'],
      ['Mèt', 20, 'ELITE'],
    ],
  );
});

test('tiers: counts map to the ladder at the exact boundaries', () => {
  assert.equal(tierForCount(0).title, 'Bati');
  assert.equal(tierForCount(9).title, 'Bati');
  assert.equal(tierForCount(10).title, 'Fò');
  assert.equal(tierForCount(15).title, 'Fò');
  assert.equal(tierForCount(16).title, 'Chanpyon');
  assert.equal(tierForCount(19).title, 'Chanpyon');
  assert.equal(tierForCount(20).title, 'Mèt');
  assert.equal(tierForCount(99).title, 'Mèt');
});

test('progress: X/20 percent rounds honestly and caps at 100', () => {
  assert.equal(progressPercent(0), 0);
  assert.equal(progressPercent(7), 35);
  assert.equal(progressPercent(18), 90);
  assert.equal(progressPercent(20), 100);
  assert.equal(progressPercent(25), 100);
  assert.equal(progressPercent(-3), 0);
});

test('muscle groups: schema matches the spec and empty logs give honest zeros', () => {
  assert.deepEqual(
    MUSCLE_GROUPS.map((group) => [group.id, group.views.join('+')]),
    [
      ['arms', 'front+back'],
      ['chest', 'front'],
      ['chest_back', 'front+back'],
      ['legs', 'front+back'],
      ['core', 'front'],
      ['core_posterior', 'back'],
    ],
  );
  for (const group of computeMuscleGroups([], catalog)) {
    assert.equal(group.sessionsCompleted, 0);
    assert.equal(group.progressPercent, 0);
    assert.equal(group.rankTitle, 'Bati');
    assert.equal(group.tierLabel, 'BUILDING');
  }
});

test('muscle groups: real logged sessions drive counts, tiers and progress', () => {
  const sessions = [
    session([{ exercise: 'Flat Barbell Bench Press', sets: [{ reps: 8, loadKg: 60 }] }]),
    session([{ exercise: 'Seated Cable Row', sets: [{ reps: 10, loadKg: 50 }] }]),
    session([{ exercise: 'Squat', sets: [{ reps: 5, loadKg: 100 }] }]),
    session([{ exercise: 'Rope Pushdowns', sets: [{ reps: 12, loadKg: 25 }] }]),
    session([{ exercise: 'Something Unmapped', sets: [{ reps: 10, loadKg: 20 }] }]),
    session([{ exercise: 'Plank', sets: [] }]),
  ];
  const byId = Object.fromEntries(computeMuscleGroups(sessions, catalog).map((group) => [group.id, group]));
  assert.equal(byId.chest.sessionsCompleted, 1);
  assert.equal(byId.chest_back.sessionsCompleted, 2); // bench session + row session
  assert.equal(byId.arms.sessionsCompleted, 1); // pushdowns alias -> Arms
  assert.equal(byId.legs.sessionsCompleted, 1);
  assert.equal(byId.core.sessionsCompleted, 0); // empty-sets log does not count
  assert.equal(byId.core_posterior.sessionsCompleted, 1); // Back via row session
  assert.equal(byId.chest.progressPercent, 5); // 1/20
  assert.equal(byId.chest.rankTitle, 'Bati');
});

test('folders: schema matches the spec and counts come from logged exercises only', () => {
  assert.deepEqual(
    WORKOUT_FOLDERS.map((folder) => [folder.id, folder.dayTitle, folder.exerciseIds.length]),
    [
      ['folder_push_chest', 'Push', 3],
      ['folder_legs_core', 'Legs', 3],
    ],
  );
  const push = session([{ exercise: 'Weighted Dips', sets: [{ reps: 8, loadKg: 0 }] }]);
  const legs = session([{ exercise: 'Walking Lunges', sets: [{ reps: 12, loadKg: 20 }] }]);
  const empty = session([{ exercise: 'Squat', sets: [] }]);
  const folders = computeFolders([push, legs, empty]);
  const byId = Object.fromEntries(folders.map((folder) => [folder.id, folder]));
  assert.equal(byId.folder_push_chest.sessionsCompleted, 1);
  assert.equal(byId.folder_legs_core.sessionsCompleted, 1);
  assert.equal(byId.folder_push_chest.progressPercent, 5);
  assert.equal(byId.folder_legs_core.rankTitle, 'Bati');
  const none = computeFolders([]);
  assert.equal(none[0].sessionsCompleted, 0);
  assert.equal(none[0].progressPercent, 0);
});
