import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { changeCustomRoutine, deleteCustomRoutine } = createRequire(import.meta.url)('../apps/mobile/src/rebuild/routine-edits.js');
const initial = [{id:'starter',name:'Starter',source:'starter',exercises:['Squat']},{id:'user',name:'Mine',source:'custom',exercises:['Bench']}];
test('edit keeps id, validates inputs and does not mutate source', () => {
 const next = changeCustomRoutine(initial, 'user', ' Updated ', ['Squat', 'Curl']);
 assert.equal(next[1].id, 'user'); assert.equal(next[1].name, 'Updated'); assert.deepEqual(initial[1].exercises, ['Bench']);
 assert.throws(() => changeCustomRoutine(initial, 'user', '', []));
 assert.throws(() => changeCustomRoutine(initial, 'starter', 'X', ['Curl']));
});
test('delete targets only a custom routine, preserves starters and refuses stale ids', () => {
 assert.deepEqual(deleteCustomRoutine(initial, 'user').map(x=>x.id), ['starter']);
 assert.throws(() => deleteCustomRoutine(initial, 'starter'));
 assert.throws(() => deleteCustomRoutine(initial, 'missing'));
 assert.equal(initial.length, 2);
});
