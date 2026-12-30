import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require = createRequire(import.meta.url);
const {singleRepDisplay} = require('../apps/mobile/src/rebuild/single-rep-display.js');
const {estimateOneRepMax} = require('../apps/mobile/src/rebuild/model.js');
const assessment = (id, load, performedOn, discipline='squat', reps=1) => ({id, createdAt: `${performedOn}T10:00:00Z`, data:{discipline, load, unit:'kg', reps, resultType:reps===1?'tested':'estimated', performedOn}});
const sessions = [{completedAt:'2026-01-02T12:00:00Z',logs:[{exercise:'Front Squat',sets:[{loadKg:90,reps:1},{loadKg:200,reps:5}]},{exercise:'Bench Press',sets:[{loadKg:300,reps:1}]}]}];

test('independent records show their own single rep results with source and dates',()=>{
 const records = [assessment('a','80','2026-01-01'),assessment('b','70','2026-01-03'),assessment('c','500','2026-01-04','squat',5)];
 const before = JSON.stringify({sessions,records});
 const result = singleRepDisplay(sessions,records,'squat',['Squat','Front Squat']);
 assert.equal(result.training.estimateKg,estimateOneRepMax(90,1));
 assert.equal(result.training.exercise,'Front Squat');
 assert.equal(result.training.completedAt,sessions[0].completedAt);
 assert.equal(result.assessment.id,'b');
 assert.equal(result.assessment.data.load,'70');
 assert.equal(JSON.stringify({sessions,records}),before);
});
test('missing sources do not create or infer a counterpart, including matching exercise names',()=>{
 assert.equal(singleRepDisplay(sessions,[],'squat',['Front Squat']).assessment,null);
 assert.equal(singleRepDisplay([], [assessment('a','80','2026-01-01')], 'squat',['Squat']).training,null);
 assert.equal(singleRepDisplay(sessions,[],'curl',['Biceps Curl']).training,null);
 assert.equal(singleRepDisplay([],[],'squat',['Squat']).assessment,null);
});
test('removing either input independently leaves the other unchanged',()=>{
 const record=assessment('a','80','2026-01-01');
 const both=singleRepDisplay(sessions,[record],'squat',['Front Squat']);
 assert.deepEqual(singleRepDisplay(sessions,[],'squat',['Front Squat']).training,both.training);
 assert.deepEqual(singleRepDisplay([],[record],'squat',['Front Squat']).assessment,both.assessment);
});
test('presentation labels independent sources and explicitly disclaims qualification',()=>{
 const source=readFileSync('apps/mobile/src/rebuild/screens.tsx','utf8');
 assert.match(source,/>Training Estimate<\/Text>/);
 assert.match(source,/>Assessment Result<\/Text>/);
 assert.match(source,/They may be different attempts/);
 assert.match(source,/never to qualify a lift/);
 assert.match(source,/No single-rep assessment saved/);
});
