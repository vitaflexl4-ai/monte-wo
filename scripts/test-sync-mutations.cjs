// Run in a disposable PGlite database: MONTE_PGLITE_MODULE=/path/to/@electric-sql/pglite node scripts/test-sync-mutations.cjs
// This test never connects to the user's Supabase project.
const {PGlite}=require(process.env.MONTE_PGLITE_MODULE || '@electric-sql/pglite');
const fs=require('fs'); const assert=require('node:assert/strict');
(async()=>{
 const db = new PGlite();
 await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated; insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');`);
 await db.exec(fs.readFileSync('migrations/supabase/0002_rebuild_local_sync.sql','utf8'));
 await db.exec(fs.readFileSync('migrations/supabase/0003_rebuild_sync_mutations.sql','utf8'));
 const q=async(sql,params=[]) => (await db.query(sql,params)).rows;
 const user = async(id) => db.exec(`select set_config('request.jwt.claim.sub','${id}',false)`);
 const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
 const meal=(id,calories=200)=>({id,name:'Lunch',calories,proteinG:10,carbsG:20,fatG:5,loggedAt:'2026-01-01T00:00:00.000Z'});
 const put=async(id,calories=200)=>q('select public.mw_sync_app_records($1::jsonb) as result',[JSON.stringify([{record_type:'nutrition',record_id:id,payload:meal(id,calories)}])]);
 const mutate=async(id,oldv,newv)=> (await q('select public.mw_mutate_app_sync_record($1,$2,$3::jsonb,$4::jsonb) as result',['nutrition',id,JSON.stringify(oldv),newv===null?null:JSON.stringify(newv)]))[0].result.state;
 await user(A); await put('meal-1');
 assert.equal(await mutate('meal-1',meal('meal-1',201),meal('meal-1',210)),'conflict');
 assert.equal(await mutate('meal-1',meal('meal-1'),meal('meal-1',210)),'updated');
 assert.equal(await mutate('meal-1',meal('meal-1'),null),'conflict');
 await assert.rejects(()=>mutate('meal-1',meal('meal-1',210),{...meal('meal-1',220),evil:'x'}));
 assert.equal((await q('select payload from public.mw_app_sync_records where record_id=$1',['meal-1']))[0].payload.calories,210);
 assert.equal(await mutate('meal-1',meal('meal-1',210),null),'deleted');
 assert.equal(await mutate('meal-1',meal('meal-1',210),null),'already-deleted');
 await assert.rejects(()=>put('meal-1'));
 assert.equal((await q('select count(*)::int as n from public.mw_app_sync_records'))[0].n,0);
 await user(B); await put('meal-1',250); assert.equal(await mutate('meal-1',meal('meal-1',250),meal('meal-1',260)),'updated');
 await db.exec('set role authenticated');
 assert.equal((await q('select count(*)::int as n from public.mw_app_sync_deletions'))[0].n,0);
 await assert.rejects(()=>q("delete from public.mw_app_sync_records"));
 await user(A); assert.equal((await q('select count(*)::int as n from public.mw_app_sync_deletions'))[0].n,1);
 await assert.rejects(()=>q('select public.mw_guard_sync_insert()'));
 await q('select public.mw_delete_app_sync_records()');
 assert.equal((await q('select count(*)::int as n from public.mw_app_sync_deletions'))[0].n,0);
 await user(''); await assert.rejects(()=>mutate('meal-1',meal('meal-1'),null));
 console.log('PGlite: CAS, validation, rollback, anti-resurrection, RLS, authentication, and cross-user isolation passed');
 await db.close();
})().catch(e=>{console.error(e); process.exit(1)});
