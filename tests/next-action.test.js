// Next-action clarity (shared/next-action.js): ONE honest next step from what the athlete already logged.
// The module must stay free of rank mathematics and must never invent a threshold, a target load or a rank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  decideNextAction,
  retestPrompt,
  progressBetween,
  EVIDENCE_FRESH_DAYS,
} from '../shared/next-action.js';
import standards from '../apps/mobile/src/generated/standards.json' with { type: 'json' };

const TODAY = '2026-12-12';
const baseline = JSON.parse(readFileSync(new URL('../docs/website/baseline.json', import.meta.url), 'utf8'));
const standardList = standards.disciplines.map((d) => ({ discipline: d.id, status: standards.rulebooks.find((r) => r.discipline === d.id).status }));

const perf = (over = {}) => ({
  discipline: 'bench', load: '100', unit: 'kg', reps: 1, resultType: 'tested', performedOn: '2026-12-10', kg: 100,
  assessment: { status: 'draft' }, ...over,
});

test('next-action: no records → set a baseline profile, and say nothing is awarded for it', () => {
  const n = decideNextAction({ today: TODAY, standards: standardList });
  assert.equal(n.action, 'profile');
  assert.match(n.detail, /Nothing is awarded/);
});

test('next-action: a fresh tested single → film evidence; DRAFT standards mean no rank is implied', () => {
  const n = decideNextAction({ performances: [perf({ performedOn: '2026-12-11' })], today: TODAY, standards: standardList });
  assert.equal(n.action, 'evidence');
  assert.equal(n.discipline, 'bench');
  assert.match(n.detail, /DRAFT standards no rank can be awarded yet/);
  assert.doesNotMatch(JSON.stringify(n), /Lejand|Titan|percentile|target\s+\d/i);
});

test('next-action: evidence ages out and prompts a re-test, not a guaranteed rank', () => {
  const old = new Date(Date.parse(TODAY) - (EVIDENCE_FRESH_DAYS + 1) * 86400000).toISOString().slice(0, 10);
  const n = decideNextAction({ performances: [perf({ performedOn: old })], today: TODAY, standards: standardList });
  assert.equal(n.action, 'retest');
  assert.match(n.detail, new RegExp(`${EVIDENCE_FRESH_DAYS} days`));
});

test('next-action: an estimate alone is routed to a tested single', () => {
  const n = decideNextAction({ performances: [perf({ resultType: 'estimated', reps: 5 })], today: TODAY, standards: standardList });
  assert.equal(n.action, 'retest');
  assert.match(n.headline, /tested single/);
});

test('next-action: training sessions without a performance → log a performance for a discipline with none', () => {
  const workouts = [{ performedOn: '2026-12-11', exercises: [{ exerciseId: 'back-squat', sets: [{ reps: 5, load: '140', unit: 'kg' }] }] }];
  const n = decideNextAction({ workouts, today: TODAY, standards: standardList });
  assert.equal(n.action, 'performance');
  assert.ok(['squat', 'bench', 'deadlift', 'curl'].includes(n.discipline));
});

test('next-action: future-dated performances are ignored rather than trusted', () => {
  const n = decideNextAction({ performances: [perf({ performedOn: '2027-01-01' })], today: TODAY, standards: standardList });
  assert.equal(n.action, 'performance');
});

test('next-action: with approved standards the same evidence step references review, never an automatic award', () => {
  const approved = standardList.map((s) => ({ ...s, status: 'approved' }));
  const n = decideNextAction({ performances: [perf({ performedOn: '2026-12-11' })], today: TODAY, standards: approved });
  assert.equal(n.action, 'evidence');
  assert.match(n.detail, /reviewer/);
});

test('retestPrompt: returns null when nothing is due, and a specific discipline when one is', () => {
  assert.equal(retestPrompt({ performances: [perf({ performedOn: '2026-12-01' })], today: TODAY }), null);
  const due = retestPrompt({ performances: [perf({ performedOn: '2026-10-01' })], today: TODAY });
  assert.equal(due.action, 'retest');
  assert.equal(due.discipline, 'bench');
  assert.match(due.headline, /days old/);
});

test('progressBetween: signed percent change, and null when there is no previous load', () => {
  assert.equal(progressBetween(100, 105), 5);
  assert.equal(progressBetween(100, 95), -5);
  assert.equal(progressBetween(0, 105), null);
  assert.equal(progressBetween(undefined, 105), null);
});

test('next-action: the module contains no rank or threshold mathematics', () => {
  const source = readFileSync(new URL('../shared/next-action.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /thresholdsUg|epley|RANK_IDS|debitan|lejand/i);
});

test('baseline: a dependency-free shared module, hash-pinned like other protected sources', () => {
  const p = 'shared/next-action.js';
  assert.equal(baseline[p], createHash('sha256').update(readFileSync(new URL('../' + p, import.meta.url))).digest('hex'),
    `${p} changed: update only that entry in docs/website/baseline.json`);
});
