import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const origin='https://vitaflexbusinessgroup.com',results=[];
for(const path of ['/sony/open-notebook/','/sony/open-notebook/admin/','/api/notebook/admin/status','/sony/notebook-engagement.js']){
 const r=await fetch(origin+path,{redirect:'manual'});results.push({path,status:r.status});
 if(path.includes('admin'))assert.ok([302,303,401,403].includes(r.status),'Private route must deny/redirect unauthenticated: '+path);
 else assert.equal(r.status,200);
}
const r=await fetch(origin+'/api/notebook/events',{method:'POST',headers:{Origin:'https://invalid.example','Content-Type':'application/json'},body:'{}'});assert.equal(r.status,403);results.push({test:'cross-origin collector rejected; no event submitted',status:r.status});
mkdirSync('evidence',{recursive:true});writeFileSync('evidence/notebook-live.json',JSON.stringify({results,realOwnerLogin:'Requires owner participation; not claimed',realReaderData:'Not fabricated; no article published by this release'},null,2));console.log('::notice title=Notebook live verification::'+JSON.stringify(results));
