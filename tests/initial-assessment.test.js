import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source = readFileSync('apps/mobile/src/rebuild/InitialAssessment.tsx', 'utf8');
const screen = readFileSync('apps/mobile/src/rebuild/screens.tsx', 'utf8');

test('initial assessment is accessible from rank profile and uses existing device-only store', () => {
  assert.match(screen, /<InitialAssessment defaultUnit=\{data\.workoutWeightUnit\}/);
  for (const id of ['squat', 'bench', 'deadlift', 'curl']) assert.ok(source.includes(`id: "${id}"`));
  assert.match(source, /deviceStrength\.saveProfile/);
  assert.match(source, /deviceStrength\.addPerformance/);
  assert.match(source, /deviceStrength\.removePerformance/);
  assert.match(source, /deviceStrength\.clearAll/);
  assert.doesNotMatch(source, /fetch\(|requestMobileApi|syncAccountData/);
});
test('assessment retains actual-versus-estimate distinction and requires the existing form checks', () => {
  assert.match(source, /count === 1 \? "tested" : "estimated"/);
  assert.match(source, /rule\.checks\.map/);
  assert.match(source, /accessibilityRole="checkbox"/);
  assert.match(source, /not a rank and was not uploaded/);
  assert.match(source, /Confirm delete/);
});
