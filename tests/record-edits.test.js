import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const {editMeal,editWater,editSession,remove} = createRequire(import.meta.url)('../apps/mobile/src/rebuild/record-edits.js');
const date = '2026-11-05T10:00:00.000Z';
test('meal edits preserve identity and time, discard stale provider claims and validate', () => {
 const before = [{id:'a',loggedAt:date,name:'Rice',calories:200,proteinG:2,carbsG:40,fatG:1,source:'USDA',basis:'per 100 g',sourceUrl:'https://example.com'}];
 const result = editMeal(before,'a',{name:'Rice bowl',calories:300,proteinG:4,carbsG:50,fatG:3});
 assert.equal(result[0].id,'a'); assert.equal(result[0].loggedAt,date); assert.equal(result[0].source,'Manually edited'); assert.equal(result[0].sourceUrl,undefined); assert.equal(before[0].source,'USDA');
 assert.throws(()=>editMeal(before,'a',{name:'',calories:300,proteinG:4,carbsG:50,fatG:3}));
 assert.throws(()=>editMeal(before,'bad',{name:'A',calories:300,proteinG:4,carbsG:50,fatG:3}));
});
test('water edits and removals retain date and reject invalid or missing records', () => {
 const before=[{id:'w',loggedAt:date,milliliters:250}];
 assert.deepEqual(editWater(before,'w',500),[{...before[0],milliliters:500}]);
 assert.throws(()=>editWater(before,'w',0)); assert.throws(()=>remove(before,'bad'));
 assert.deepEqual(remove(before,'w'),[]); assert.equal(before.length,1);
});
test('workout edits preserve identity and timestamp, allow zero-set movements but require a valid set', () => {
 const before=[{id:'s',name:'Workout',completedAt:date,logs:[{exercise:'Squat',sets:[{reps:3,loadKg:50}]},{exercise:'Curl',sets:[]}]}];
 const after=editSession(before,'s',' Strength ',before[0].logs);
 assert.equal(after[0].id,'s'); assert.equal(after[0].completedAt,date); assert.equal(after[0].name,'Strength'); assert.equal(after[0].logs[1].sets.length,0);
 assert.throws(()=>editSession(before,'s','X',[{exercise:'Squat',sets:[]}]));
 assert.throws(()=>editSession(before,'s','X',[{exercise:'Squat',sets:[{reps:0,loadKg:50}]}]));
 assert.throws(()=>editSession(before,'missing','X',before[0].logs));
 assert.deepEqual(remove(before,'s'),[]); assert.equal(before[0].name,'Workout');
});
