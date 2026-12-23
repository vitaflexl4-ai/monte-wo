import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
process.on('uncaughtException',e=>{console.log('::error title=Notebook live verification stopped::'+e.message.replaceAll('\n',' ').slice(0,800));process.exit(1);});
const origin=process.env.NOTEBOOK_VERIFY_ORIGIN||'https://vitaflexbusinessgroup.com',results=[];
for(const path of ['/sony/open-notebook/','/sony/open-notebook/admin/','/api/notebook/admin/status','/sony/notebook-engagement.js']){
 const r=await fetch(origin+path,{redirect:'manual'});results.push({path,status:r.status});console.log('::notice title=Notebook endpoint::'+JSON.stringify({path,status:r.status,host:new URL(origin).hostname,accessRedirect:(r.headers.get('location')||'').includes('cloudflareaccess.com')}));
 if(path.includes('admin'))assert.ok([302,303,401,403].includes(r.status),'Private route must deny/redirect unauthenticated: '+path);
 else assert.equal(r.status,200);
}
// Valid shape for a deliberately nonexistent slug: must reject without storing a fabricated view.
const probe=await fetch(origin+'/api/notebook/events',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','User-Agent':'Notebook readiness check'},body:JSON.stringify({consent:true,viewId:crypto.randomUUID(),visitorId:crypto.randomUUID(),slug:'notebook-readiness-nonexistent-article',activeSeconds:0,scroll:0,source:'direct'})});
assert.equal(probe.status,404,'Collector must be configured and reject nonexistent article without storing a view');results.push({test:'nonexistent article rejected without storing measurement',status:probe.status});
const r=await fetch(origin+'/api/notebook/events',{method:'POST',headers:{Origin:'https://invalid.example','Content-Type':'application/json'},body:'{}'});assert.equal(r.status,403);results.push({test:'cross-origin collector rejected; no event submitted',status:r.status});
mkdirSync('evidence',{recursive:true});writeFileSync('evidence/notebook-live.json',JSON.stringify({results,realOwnerLogin:'Requires owner participation; not claimed',realReaderData:'Not fabricated; no article published by this release'},null,2));console.log('::notice title=Notebook live verification::'+JSON.stringify(results));
