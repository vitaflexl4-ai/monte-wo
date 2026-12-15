// Session templates: a template is a record of what the athlete actually did, offered back to them. These tests stop
// it becoming a prescription, a programme, or an invented suggestion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTemplates, templateReading, templateToExercises, MAX_TEMPLATES } from '../shared/templates.js';

const w = (id, performedOn, exercises) => ({ id, performedOn, title: 'Session', exercises });
const benchSquat = (d, load = '80') =>
  w('w-' + d, d, [
    { exerciseId: 'bench-press', name: 'Bench press', sets: [{ reps: 5, load, unit: 'kg' }, { reps: 5, load: '85', unit: 'kg' }] },
    { exerciseId: 'back-squat', name: 'Back squat', sets: [{ reps: 3, load: '140', unit: 'kg' }] },
  ]);

test('templates come only from saved workouts with real sets', () => {
  assert.deepEqual(buildTemplates([]), []);
  assert.deepEqual(buildTemplates(null), []);
  // A workout with no logged sets is not a template; there is nothing to repeat.
  assert.deepEqual(buildTemplates([w('a', '2026-12-01', [{ exerciseId: 'bench-press', sets: [] }])]), []);
  const t = buildTemplates([benchSquat('2026-12-01')]);
  assert.equal(t.length, 1);
  assert.equal(t[0].totalSets, 3);
});

test('the same session shape is one template, not one per workout', () => {
  const t = buildTemplates([benchSquat('2026-11-01'), benchSquat('2026-11-08'), benchSquat('2026-11-15')]);
  assert.equal(t.length, 1, 'same exercises means same template');
  assert.equal(t[0].timesPerformed, 3);
  assert.equal(t[0].performedOn, '2026-11-15', 'the most recent instance supplies the loads');
});

test('exercise order does not create a duplicate template', () => {
  const a = w('a', '2026-11-01', [{ exerciseId: 'bench-press', sets: [{ reps: 5, load: '80', unit: 'kg' }] }, { exerciseId: 'back-squat', sets: [{ reps: 3, load: '140', unit: 'kg' }] }]);
  const b = w('b', '2026-11-08', [{ exerciseId: 'back-squat', sets: [{ reps: 3, load: '145', unit: 'kg' }] }, { exerciseId: 'bench-press', sets: [{ reps: 5, load: '85', unit: 'kg' }] }]);
  const t = buildTemplates([a, b]);
  assert.equal(t.length, 1);
  assert.equal(t[0].timesPerformed, 2);
});

test('different shapes are different templates, most-repeated first', () => {
  const pushing = benchSquat('2026-11-01');
  pushing.exercises = [pushing.exercises[0]];
  const t = buildTemplates([benchSquat('2026-12-01'), pushing, pushing && w('p2', '2026-11-20', [pushing.exercises[0]])]);
  assert.ok(t.length >= 2);
  assert.ok(t[0].timesPerformed >= t[t.length - 1].timesPerformed, 'habit order, not our preference');
});

test('a template carries the exact loads that were logged, never a rounded or inflated number', () => {
  const t = buildTemplates([benchSquat('2026-12-09', '82.5')])[0];
  const bench = t.exercises.find((e) => e.exerciseId === 'bench-press');
  assert.deepEqual(bench.sets, [{ reps: 5, load: '82.5', unit: 'kg' }, { reps: 5, load: '85', unit: 'kg' }]);
  // Nothing is scaled, added, or "progressed".
  assert.equal(bench.sets[0].load, '82.5');
});

test('the reading is history, not instruction', () => {
  const one = buildTemplates([benchSquat('2026-12-09')])[0];
  assert.match(templateReading(one), /Trained once\. Last on 2026-12-09\./);
  assert.match(templateReading(one), /exactly what you logged that day/);
  const several = buildTemplates([benchSquat('2026-11-01'), benchSquat('2026-12-09')])[0];
  assert.match(templateReading(several), /Trained 2 times/);
  for (const banned of [/you should/i, /recommended/i, /target/i, /aim for/i, /next time lift/i, /progress to/i, /on track/i])
    assert.doesNotMatch(templateReading(several), banned, String(banned));
});

test('a template is stable across restores (same shape, same id)', () => {
  const a = buildTemplates([benchSquat('2026-12-01')])[0];
  const b = buildTemplates([benchSquat('2026-12-05')])[0];
  assert.equal(a.id, b.id, 'identity follows the shape, so a restored template is the same template');
  assert.match(a.id, /^tpl-[a-z0-9]+$/);
});

test('carrying a template into a session is pure data with no side effects', () => {
  const t = buildTemplates([benchSquat('2026-12-09')])[0];
  const before = JSON.stringify(t);
  const exercises = templateToExercises(t);
  assert.equal(exercises.length, 1 + 1);
  assert.equal(JSON.stringify(t), before, 'the template is not mutated');
  // Mutating the result must not reach back into the template.
  exercises[0].sets[0].load = '999';
  assert.equal(t.exercises[0].sets[0].load, '80');
});

test('templates are bounded and never empty-handed', () => {
  const many = [];
  for (let i = 0; i < 30; i++) many.push(w('w' + i, '2026-11-' + String((i % 28) + 1).padStart(2, '0'), [{ exerciseId: 'ex-' + i, name: 'Ex ' + i, sets: [{ reps: 5, load: '50', unit: 'kg' }] }]));
  assert.equal(buildTemplates(many).length, MAX_TEMPLATES);
  assert.equal(buildTemplates(many, { limit: 2 }).length, 2);
  assert.equal(buildTemplates(many, { limit: 0 }).length, 0);
});

test('labels are built from the lifts the athlete actually logged', () => {
  const single = buildTemplates([w('a', '2026-12-01', [{ exerciseId: 'bench-press', name: 'Bench press', sets: [{ reps: 5, load: '80', unit: 'kg' }] }])])[0];
  assert.equal(single.label, 'Bench press');
  const two = buildTemplates([benchSquat('2026-12-01')])[0];
  assert.equal(two.label, 'Bench press + Back squat');
  const three = buildTemplates([w('a', '2026-12-01', [
    { exerciseId: 'a', name: 'A', sets: [{ reps: 1, load: '50', unit: 'kg' }] },
    { exerciseId: 'b', name: 'B', sets: [{ reps: 1, load: '50', unit: 'kg' }] },
    { exerciseId: 'c', name: 'C', sets: [{ reps: 1, load: '50', unit: 'kg' }] },
  ])])[0];
  assert.equal(three.label, 'A + 2 more');
});

test('the module imports nothing and cannot reach a ranking or engagement engine', () => {
  const src = readFileSync(new URL('../shared/templates.js', import.meta.url), 'utf8');
  assert.deepEqual([...src.matchAll(/^import .*$/gm)].map((m) => m[0]), []);
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
  assert.doesNotMatch(code, /thresholdsUg|epley|RANK_IDS/i);
  assert.doesNotMatch(code, /\bXP\b|quests|eggs|coins|streak/i);
});

test('labels use the catalogue name the athlete sees, not the raw id', () => {
  const catalogue = { 'bench-press': 'Bench press', 'back-squat': 'Back squat' };
  const nameOf = (id) => catalogue[id];
  const t = buildTemplates([benchSquat('2026-12-01')], { nameOf })[0];
  assert.equal(t.label, 'Bench press + Back squat', 'never "bench-press"');
  // Without a resolver it still falls back to whatever name the workout carried.
  const plain = buildTemplates([benchSquat('2026-12-01')])[0];
  assert.equal(plain.label, 'Bench press + Back squat');
});
