// Optional disposable PostgreSQL-compatible integration test; never connects to Supabase.
// MONTE_PGLITE_MODULE=/path/to/@electric-sql/pglite node scripts/test-sync-v2-journey.cjs
const {PGlite}=require(process.env.MONTE_PGLITE_MODULE || '@electric-sql/pglite');
const fs=require('fs'), assert=require('node:assert/strict');
(async()=>{
 const {planSyncV2,applyLocalSyncAction,nextSyncBaseline,localActionStillCurrent}=await import('../apps/mobile/src/rebuild/sync-v2-planner.js');
 const db=new PGlite();
 await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; insert into auth.users values ('11111111-1111-4111-8111-111111111111'); select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);`);
 await db.exec(fs.readFileSync('migrations/supabase/0002_rebuild_local_sync.sql','utf8')); await db.exec(fs.readFileSync('migrations/supabase/0003_rebuild_sync_mutations.sql','utf8'));
 const query=async(sql,params=[]) => (await db.query(sql,params)).rows;
 const identity='11111111-1111-4111-8111-111111111111';
 const entry=(id,calories)=>({id,name:'Lunch',calories,proteinG:10,carbsG:20,fatG:5,loggedAt:'2026-01-01T00:00:00.000Z'});
 const device=(items=[])=>({sessions:[],meals:items,suppressedCloudRecords:[],syncBaseline:null});
 const remote=async()=>({remote:await query('select record_type,record_id,payload from public.mw_app_sync_records order by record_type,record_id'),deletions:await query('select record_type,record_id from public.mw_app_sync_deletions order by record_type,record_id')});
 const sync=async(device)=>{
  let {remote:rows,deletions}=await remote();
  const plan=planSyncV2({accountId:identity,baseline:device.syncBaseline,current:device,remote:rows,deletions});
  for(const action of plan.localChanges){const applied=applyLocalSyncAction(device,action);assert.equal(applied.applied,true);device=applied.data;}
  for(const mutation of plan.mutations){assert.equal(localActionStillCurrent(device,mutation),true);const result=(await query('select public.mw_mutate_app_sync_record($1,$2,$3::jsonb,$4::jsonb) result',[mutation.record_type,mutation.record_id,JSON.stringify(mutation.expected),mutation.replacement===null?null:JSON.stringify(mutation.replacement)]))[0].result; assert.ok(['updated','unchanged','deleted','already-deleted'].includes(result.state));}
  for(const row of plan.uploads){assert.equal(localActionStillCurrent(device,row),true); await query('select public.mw_sync_app_records($1::jsonb)',[JSON.stringify([row])]);}
  ({remote:rows,deletions}=await remote());
  device.syncBaseline=nextSyncBaseline(identity,device.syncBaseline,device,rows,deletions);
  return {device,conflicts:plan.conflicts};
 };
 let a=device([entry('meal-1',100)]), b=device();
 ({device:a}=await sync(a)); ({device:b}=await sync(b)); assert.equal(b.meals[0].calories,100);
 a.meals=[entry('meal-1',120)]; ({device:a}=await sync(a)); assert.equal((await remote()).remote[0].payload.calories,120);
 ({device:b}=await sync(b)); assert.equal(b.meals[0].calories,120);
 b.meals=[]; b.suppressedCloudRecords=[{record_type:'nutrition',record_id:'meal-1'}]; ({device:b}=await sync(b)); assert.equal((await remote()).deletions.length,1);
 ({device:a}=await sync(a)); assert.equal(a.meals.length,0);
 await assert.rejects(()=>query('select public.mw_sync_app_records($1::jsonb)',[JSON.stringify([{record_type:'nutrition',record_id:'meal-1',payload:entry('meal-1',120)}])]));
 a=device([entry('meal-2',100)]); b=device(); ({device:a}=await sync(a)); ({device:b}=await sync(b));
 a.meals=[entry('meal-2',200)]; b.meals=[entry('meal-2',300)]; ({device:a}=await sync(a)); const conflict=await sync(b);
 assert.equal(conflict.conflicts[0].reason,'both-changed'); assert.equal(conflict.device.meals[0].calories,300); assert.equal((await remote()).remote[0].payload.calories,200);
 await db.close(); console.log('PGlite sync journey: two-device upload, edits, deletions, stale-client guard, and concurrent conflict passed');
})().catch(error=>{console.error(error);process.exit(1)});
