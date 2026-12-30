import test from 'node:test';
import assert from 'node:assert/strict';
import {Miniflare} from 'miniflare';
import {readFileSync} from 'node:fs';
import {handleNotebook} from '../server/notebook/api.js';
import {collect,report} from '../server/notebook/analytics.js';
import retention from '../scripts/notebook-retention-worker.js';
import {publicNotebook,articleHTML} from '../server/notebook/public.js';
const root='https://vitaflexbusinessgroup.com';
const actor={subject:'synthetic-test-subject',email:'vitaflexl4@gmail.com',role:'owner'};
function req(path,method='GET',data){return new Request(root+path,{method,headers:{Origin:root,'Content-Type':'application/json','X-Notebook-Request':'editor','User-Agent':'Notebook test browser'},...(data?{body:JSON.stringify(data)}:{})});}
test('Real local D1 editorial lifecycle, publication surface and analytics integrity (synthetic only)',async()=>{
 const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("test")}}',d1Databases:['NOTEBOOK_DB']});
 try{
 const db=await mf.getD1Database('NOTEBOOK_DB');
 // D1 exec requires single-line statements; execute real migration SQL independently.
 for(const file of ['0001_editor.sql','0002_readership.sql','0003_single_owner.sql','0004_anonymous_history.sql']){
 const sql=readFileSync('migrations/notebook/'+file,'utf8').replace(/--[^\n]*/g,'');for(const statement of sql.split(';').map(x=>x.trim()).filter(Boolean))await db.prepare(statement).run();}
 const env={NOTEBOOK_DB:db,NOTEBOOK_ENABLED:'true',NOTEBOOK_ANALYTICS_ENABLED:'true'},deps={authorize:async()=>actor};
 const admin=(path,method='GET',data)=>handleNotebook({request:req('/api/notebook/admin'+path,method,data),env},deps);
 const article={title:'Synthetic integration only <script>',slug:'temporary-integration-only',category:'Faith, Scripture & Wisdom',tags:[],excerpt:'Test fixture only',seoDescription:'Test fixture only',sections:[{kind:'reflection',heading:'Test only',paragraphs:['<script>never execute</script>']}],sources:[]};
 let response=await admin('/articles','POST',{article});assert.equal(response.status,201);const {id}=await response.json();
 let row=async()=> (await (await admin('/articles/'+id)).json()).article;
 const state=async status=>admin('/articles/'+id+'/state','POST',{revision:(await row()).revision,status});
 assert.equal((await state('approved')).status,409);assert.equal((await state('in-review')).status,200);assert.equal((await state('approved')).status,200);
 let r=await row();assert.equal(r.status,'approved');
 assert.equal((await admin('/articles/'+id+'/publish','POST',{revision:r.revision,confirm:'wrong'})).status,409);
 assert.equal((await admin('/articles/'+id+'/publish','POST',{revision:r.revision,confirm:'PUBLISH '+article.slug})).status,200);
 r=await row();assert.equal(r.status,'published');
 const context={env,request:req('/sony/open-notebook/'+article.slug+'/'),next:async()=>new Response('not public',{status:404})};
 response=await publicNotebook(context);assert.equal(response.status,200);assert.match(await response.text(),/&lt;script&gt;never execute/);
 assert.equal((await admin('/articles/'+id,'PUT',{revision:r.revision,article})).status,409);
 const event={consent:true,viewId:crypto.randomUUID(),visitorId:crypto.randomUUID(),slug:article.slug,activeSeconds:0,scroll:25,source:'search'};
 const send=v=>collect(req('/api/notebook/events','POST',v),env);
 assert.equal((await send({...event,consent:false})).status,400);
 assert.equal((await send(event)).status,204);assert.equal((await send(event)).status,204);
 assert.equal((await send({...event,activeSeconds:35,scroll:90})).status,204);await send({...event,activeSeconds:2,scroll:25});
 await db.prepare("INSERT INTO notebook_views VALUES(?,?,?,?,?,datetime('now','-91 days'),35,90)").bind(crypto.randomUUID(),crypto.randomUUID(),article.slug,article.category,'search').run();
 let purge;await retention.scheduled(null,env,{waitUntil(p){purge=p;}});await purge;assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM notebook_views').first()).n,1);
 const data=await report(db,new URL(root+'/?source=search'));assert.equal(data.totals.views,1);assert.equal(data.totals.estimated_visitors,1);assert.equal(data.totals.engaged,1);assert.equal(data.totals.completed,1);assert.equal(data.totals.active_seconds,35);
 await send({...event,viewId:crypto.randomUUID()});const two=await report(db,new URL(root));assert.equal(two.totals.views,2);assert.equal(two.totals.estimated_visitors,1);assert.equal(two.totals.estimatedReturningBrowsers,1);assert.equal(two.totals.averageActiveSeconds,17.5);
 const payload=(await db.prepare('SELECT * FROM notebook_views').all()).results[0];for(const k of ['email','name','ip','referrer'])assert.ok(!(k in payload));
 assert.equal((await send({...event,viewId:crypto.randomUUID(),slug:'not-published'})).status,404);
 assert.equal((await collect(req('/api/notebook/events','POST',event),{})).status,503);
 assert.equal((await send({action:'delete',visitorId:event.visitorId})).status,204);assert.equal((await report(db,new URL(root))).totals.views,0);
 assert.equal((await admin('/articles/'+id+'/unpublish','POST',{revision:r.revision,confirm:'UNPUBLISH '+article.slug})).status,200);
 assert.equal((await publicNotebook(context)).status,410);assert.equal((await send(event)).status,404);
 r=await row();assert.equal((await admin('/articles/'+id,'PUT',{revision:r.revision,article:{...article,slug:'changed-url'}})).status,409);
 assert.equal((await admin('/articles/'+id,'PUT',{revision:r.revision,article})).status,200);r=await row();assert.equal(r.approved_at,null);
 assert.equal((await admin('/articles/'+id,'PUT',{revision:r.revision-1,article})).status,409);
 await db.prepare("INSERT INTO notebook_views VALUES(?,?,?,?,?,datetime('now','-1 day'),40,90)").bind(crypto.randomUUID(),crypto.randomUUID(),article.slug,article.category,'search').run();
 await retention.scheduled(null,env,{waitUntil(p){purge=p;}});await purge;
 const year=await report(db,new URL(root+'/?start='+new Date(Date.now()-365*86400000).toISOString().slice(0,10)));
 assert.equal(year.mode,'non-identifying-aggregates');assert.equal(year.totals.views,1);assert.equal(year.totals.estimated_visitors,null);assert.equal(year.yearly[0].views,1);
 const aggregate=await db.prepare('SELECT * FROM notebook_daily').first();assert.ok(!('visitor_id' in aggregate));assert.ok(!('view_id' in aggregate));
 await retention.scheduled(null,env,{waitUntil(p){purge=p;}});await purge;assert.equal((await db.prepare('SELECT SUM(views) AS n FROM notebook_daily').first()).n,1);

 }finally{await mf.dispose();}
});
