import test from 'node:test';
import assert from 'node:assert/strict';
import {planSyncV2} from '../apps/mobile/src/rebuild/sync-v2-planner.js';
const A='11111111-1111-4111-8111-111111111111', B='22222222-2222-4222-8222-222222222222';
const meal=(calories)=>({id:'meal-1',name:'Lunch',calories,proteinG:10,carbsG:20,fatG:5,loggedAt:'2026-01-01T00:00:00.000Z'});
const row=(calories)=>({record_type:'nutrition',record_id:'meal-1',payload:meal(calories)});
const data=(value, suppressedCloudRecords=[])=>({sessions:[],meals:value===null?[]:[meal(value)],suppressedCloudRecords});
const marker={record_type:'nutrition',record_id:'meal-1'};
const baseline=(value,accountId=A)=>({accountId,records:[row(value)]});
const plan=(args={})=>planSyncV2({accountId:A,baseline:baseline(100),current:data(100),remote:[row(100)],deletions:[],...args});
test('one-sided edits become conditional cloud or guarded local actions',()=>{
 const local=plan({current:data(120)}); assert.equal(local.mutations.length,1); assert.equal(local.mutations[0].expected.calories,100); assert.equal(local.mutations[0].replacement.calories,120);
 const remote=plan({remote:[row(130)]}); assert.equal(remote.localChanges[0].action,'replace'); assert.equal(remote.localChanges[0].expected.calories,100); assert.equal(remote.localChanges[0].replacement.calories,130);
});
test('concurrent edits or changed account always preserve both sides',()=>{
 assert.equal(plan({current:data(120),remote:[row(130)]}).conflicts[0].reason,'both-changed');
 assert.equal(plan({baseline:baseline(100,B),current:data(120)}).conflicts[0].reason,'different-without-baseline');
 assert.equal(plan({baseline:null,current:data(120)}).conflicts[0].reason,'different-without-baseline');
});
test('explicit local deletion only becomes CAS when cloud still equals baseline',()=>{
 const deleted=data(null,[marker]); const safe=plan({current:deleted});
 assert.equal(safe.mutations[0].replacement,null); assert.equal(safe.mutations[0].expected.calories,100);
 assert.equal(plan({current:deleted,remote:[row(130)]}).conflicts[0].reason,'local-deletion-unconfirmed');
 assert.equal(plan({current:deleted,baseline:null}).conflicts[0].reason,'local-deletion-unconfirmed');
});
test('remote deletion never destroys modified or unconfirmed local data',()=>{
 const safe=plan({remote:[],deletions:[marker]}); assert.equal(safe.localChanges[0].action,'delete'); assert.equal(safe.localChanges[0].expected.calories,100);
 assert.equal(plan({current:data(120),remote:[],deletions:[marker]}).conflicts[0].reason,'remote-deleted-local-unconfirmed');
 assert.equal(plan({baseline:null,remote:[],deletions:[marker]}).conflicts[0].reason,'remote-deleted-local-unconfirmed');
});
test('new rows upload or restore; missing baseline rows are conflicts, not silent resurrection',()=>{
 assert.equal(plan({baseline:null,remote:[]}).uploads.length,1);
 assert.equal(plan({baseline:null,current:data(null)}).localChanges[0].action,'restore');
 assert.equal(plan({remote:[]}).conflicts[0].reason,'cloud-record-missing');
 assert.equal(plan({current:data(null)}).conflicts[0].reason,'local-record-missing');
});
test('malformed, duplicate or contradictory state fails closed',()=>{
 assert.throws(()=>plan({deletions:[marker]}),/both an active/);
 assert.throws(()=>plan({remote:[row(100),row(100)]}),/Duplicate/);
 assert.throws(()=>plan({deletions:[{...marker,record_id:'bad id'}]}),/Invalid deletion/);
 assert.throws(()=>plan({accountId:'not-a-uuid'}),/identity/);
});

test('local actions use expected snapshots and do not overwrite concurrent edits', async()=>{
 const {applyLocalSyncAction}=await import('../apps/mobile/src/rebuild/sync-v2-planner.js');
 const replace=plan({remote:[row(130)]}).localChanges[0];
 const changed=applyLocalSyncAction(data(100),replace); assert.equal(changed.applied,true); assert.equal(changed.data.meals[0].calories,130);
 const raced=applyLocalSyncAction(data(120),replace); assert.equal(raced.applied,false); assert.equal(raced.data.meals[0].calories,120);
 const del=plan({remote:[],deletions:[marker]}).localChanges[0]; assert.equal(applyLocalSyncAction(data(120),del).applied,false); assert.equal(applyLocalSyncAction(data(100),del).data.meals.length,0);
 const restore=plan({baseline:null,current:data(null)}).localChanges[0]; assert.equal(applyLocalSyncAction(data(null,[marker]),restore).applied,false); assert.equal(applyLocalSyncAction(data(null),restore).data.meals[0].calories,100);
});
test('baseline advances only for matching records and never imports another account baseline', async()=>{
 const {nextSyncBaseline}=await import('../apps/mobile/src/rebuild/sync-v2-planner.js');
 assert.equal(nextSyncBaseline(A,baseline(100),data(120),[row(120)],[]).records[0].payload.calories,120);
 assert.equal(nextSyncBaseline(A,baseline(100),data(120),[row(130)],[]).records[0].payload.calories,100);
 assert.equal(nextSyncBaseline(A,baseline(100,B),data(120),[row(130)],[]).records.length,0);
 assert.equal(nextSyncBaseline(A,baseline(100),data(null),[],[marker]).records.length,0);
});
