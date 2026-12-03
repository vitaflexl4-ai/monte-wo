// Reuse the existing cryptographic Access verifier; never another application's operator table.
import {verifyAccessJwt} from '../intelligence/auth.js';
import {requireThat} from './model.js';
export async function authorize(request,env,fetcher=fetch){
 requireThat(env.NOTEBOOK_ENABLED==='true'&&env.NOTEBOOK_DB,'Notebook administration is not configured',503);
 requireThat(/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.NOTEBOOK_ACCESS_ISSUER||'')&&env.NOTEBOOK_ACCESS_AUD,'Notebook identity is not configured',503);
 let claim;
 for(const audience of env.NOTEBOOK_ACCESS_AUD.split(',').filter(Boolean)){try{claim=await verifyAccessJwt(request,{
  INTEL_DB:env.NOTEBOOK_DB, // verifier checks readiness only; performs no DB query
  INTELLIGENCE_ACCESS_ISSUER:env.NOTEBOOK_ACCESS_ISSUER,
  INTELLIGENCE_ACCESS_AUD:audience
 },fetcher);break;}catch(e){if(e.status!==401)throw e;}}
 requireThat(claim,'Authentication required',401);
 requireThat(typeof claim.email==='string'&&claim.email.toLowerCase()==='vitaflexl4@gmail.com','Owner access required',403);
 const actor=await env.NOTEBOOK_DB.prepare('SELECT subject,email,role FROM notebook_operators WHERE subject=? AND lower(email)=? AND active=1').bind(claim.sub,claim.email.toLowerCase()).first();
 requireThat(actor?.role==='owner','Notebook owner is not provisioned',403);
 return actor;
}
