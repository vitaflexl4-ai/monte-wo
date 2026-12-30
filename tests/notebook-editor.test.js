import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {validateRecord,transition,categories} from '../server/notebook/model.js';
import {handleNotebook} from '../server/notebook/api.js';
import {authorize} from '../server/notebook/auth.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const article=()=>({title:'Synthetic test only',slug:'synthetic-test-only',category:categories[0],excerpt:'Test excerpt',seoDescription:'Test description',sections:[{kind:'reflection',heading:'Test',paragraphs:['<script>not executed</script>']}],sources:[],tags:[]});
const actor={subject:'test-owner',email:'vitaflexl4@gmail.com',role:'owner'};
function request(path,method='GET',data,origin='https://site.example'){return new Request('https://site.example'+path,{method,headers:{Origin:origin,'Content-Type':'application/json','X-Notebook-Request':'editor'},...(data?{body:JSON.stringify(data)}:{})});}
test('Notebook admin fails closed before HTML or private data when not configured',async()=>{
 for(const p of ['/sony/open-notebook/admin/','/api/notebook/admin/status','/api/notebook/admin/articles']){
 const r=await handleNotebook({request:request(p),env:{}});assert.equal(r.status,503);assert.ok(!(await r.text()).includes('Structured sections'));assert.match(r.headers.get('Cache-Control'),/no-store/);}
});
test('No localhost/development authentication bypass for Notebook',async()=>{
 await assert.rejects(()=>authorize(new Request('http://localhost/sony/open-notebook/admin/'),{LOCAL_DEVELOPMENT:'true'}),/not configured/);
});
test('Editor state machine requires review and explicit approval; public publication is not an editor transition',()=>{
 const a=validateRecord(article());assert.equal(a.author,'Sony Alexis');assert.equal(transition('draft','in-review',a),'in-review');assert.equal(transition('in-review','approved',a),'approved');assert.throws(()=>transition('draft','published',a));assert.throws(()=>transition('approved','published',a));assert.throws(()=>transition('draft','approved',a));assert.throws(()=>transition('in-review','approved',{...a,sections:[]}));
});
test('Article validation rejects unsafe assets, invalid sources and missing research attribution',()=>{
 for(const change of [{slug:'../leak'},{category:'Invented'},{featuredImage:{src:'https://external.example/image.jpg',alt:'Test'}},{sources:[{title:'Test',url:'javascript:alert(1)'}]},{sections:[{kind:'research',heading:'Test',paragraphs:['Test']}]}])assert.throws(()=>validateRecord({...article(),...change}));
});
test('Authorized editor HTML is server-only, no-store, noindex and analytics honestly unavailable',async()=>{
 const deps={authorize:async()=>actor};
 const r=await handleNotebook({request:request('/sony/open-notebook/admin/'),env:{}},deps);assert.equal(r.status,200);assert.match(await r.text(),/Tracking is not yet available/);assert.match(r.headers.get('X-Robots-Tag'),/noindex/);assert.match(r.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
 const s=await handleNotebook({request:request('/api/notebook/admin/status'),env:{}},deps);assert.equal((await s.json()).analytics.collectionActive,false);
});
test('Cross-origin writes rejected before database mutation',async()=>{
 let writes=0;const env={NOTEBOOK_DB:{batch(){writes++;}}};const r=await handleNotebook({request:request('/api/notebook/admin/articles','POST',{article:article()},'https://attacker.example'),env},{authorize:async()=>actor});assert.equal(r.status,403);assert.equal(writes,0);
});
test('Private saved preview escapes article content',async()=>{
 const row={id:'12345678-1234-1234-1234-123456789abc',document:JSON.stringify(article()),revision:1,status:'draft'};
 const env={NOTEBOOK_DB:{prepare(){return{bind(){return{first:async()=>row}}}}}};
 const r=await handleNotebook({request:request('/api/notebook/admin/articles/'+row.id+'/preview'),env},{authorize:async()=>actor});assert.equal(r.status,200);const doc=await r.text();assert.ok(doc.includes('&lt;script&gt;'));assert.ok(!doc.includes('<script>not executed'));assert.ok(doc.includes('NOT PUBLISHED'));
});
test('Real RS256 Access signature, owner identity and Notebook role are all required',async()=>{
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='test-key';
 const now=Math.floor(Date.now()/1000),issuer='https://test-team.cloudflareaccess.com';
 const claims={iss:issuer,aud:['notebook-test'],sub:'verified-owner-subject',email:'vitaflexl4@gmail.com',iat:now,exp:now+300};
 async function token(c){const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');const data=encode({alg:'RS256',kid:'test-key'})+'.'+encode(c);const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(data));return data+'.'+Buffer.from(sig).toString('base64url');}
 let grant=true;const db={prepare(){return{bind(subject,email){assert.equal(subject,claims.sub);assert.equal(email,claims.email);return{run:async()=>({}),first:async()=>grant?{...actor,subject}:null};}}}};
 const env={NOTEBOOK_ENABLED:'true',NOTEBOOK_DB:db,NOTEBOOK_ACCESS_ISSUER:issuer,NOTEBOOK_ACCESS_AUD:'notebook-test'};
 const fetcher=async()=>Response.json({keys:[jwk]});
 const req=async c=>new Request('https://site.example/api/notebook/admin/status',{headers:{'Cf-Access-Jwt-Assertion':await token(c)}});
 assert.equal((await authorize(await req(claims),env,fetcher)).email,claims.email);
 await assert.rejects(()=>req({...claims,aud:['wrong-app']}).then(r=>authorize(r,env,fetcher)));
 await assert.rejects(()=>req({...claims,exp:now-1}).then(r=>authorize(r,env,fetcher)));
 await assert.rejects(()=>req({...claims,email:'another@example.org'}).then(r=>authorize(r,env,fetcher)));
 grant=false;await assert.rejects(()=>req(claims).then(r=>authorize(r,env,fetcher)),/not provisioned/);
});
test('Editor category registry matches public renderer and migration contains no seed content',async()=>{
 const {readFileSync}=await import('node:fs');
 assert.deepEqual(categories,JSON.parse(readFileSync('content/sony/open-notebook/categories.json')));
 const migration=readFileSync('migrations/notebook/0001_editor.sql','utf8');assert.ok(!/INSERT\s+INTO/i.test(migration));
});
test('Sitemap explicitly uses ASSETS fallback and includes only published Notebook query results',async()=>{
 const {onRequest}=await import('../functions/sitemap.xml.js');
 const request=new Request('https://site.example/sitemap.xml');let assets=0;
 const env={ASSETS:{fetch:async r=>{assert.equal(r,request);assets++;return new Response('<urlset><url><loc>https://site.example/</loc></url></urlset>');}}};
 let r=await onRequest({request,env});assert.equal(r.status,200);assert.equal(assets,1);
 env.NOTEBOOK_ENABLED='true';env.NOTEBOOK_DB={prepare(sql){assert.match(sql,/WHERE status='published'/);return{all:async()=>({results:[{slug:'published-test-only',updated_at:'2026-10-01T00:00:00Z'}]})};}};
 r=await onRequest({request,env});assert.match(await r.text(),/open-notebook\/published-test-only\//);assert.match(r.headers.get('Cache-Control'),/no-store/);
});
