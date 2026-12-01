/** Approved, narrowly scoped hostname normalization on the existing zone.
 * No DNS, TLS, WAF, bot/security settings, applications or paid services changed.
 * Adds one redirect rule; preserves all existing rules and fails on concurrent changes.
 */
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const domain='vitaflexbusinessgroup.com',phase='http_request_dynamic_redirect';
const {account_id}=JSON.parse(readFileSync('deploy.config.json','utf8'));
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const report={domain,testMode:Boolean(process.env.MOCK_CASE),scope:'Only WWW or HTTP to preferred HTTPS hostname; preserve path/query; no security/DNS changes',changed:false};
async function api(method,path,body,allow404=false){
 const r=await fetch('https://api.cloudflare.com/client/v4/'+path,{method,headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
 if(allow404&&r.status===404)return null;
 let json;try{json=await r.json();}catch{throw new Error('Cloudflare returned a non-JSON response; no retry of mutations');}
 if(!r.ok||!json.success)throw new Error('Cloudflare '+method+' failed: HTTP '+r.status+' codes '+(json.errors||[]).map(e=>e.code).join(','));
 return json.result;
}
try{
 assert.equal(process.env.APPLY_CANONICAL_HOST,'owner-approved','Explicit approval marker required');
 const zones=await api('GET','zones?name='+domain+'&account.id='+encodeURIComponent(account_id));
 const zone=zones.find(z=>z.name===domain&&z.account?.id===account_id&&z.status==='active');assert.ok(zone,'Existing active domain/account not found');
 const endpoint='zones/'+zone.id+'/rulesets/phases/'+phase+'/entrypoint';
 const before=await api('GET',endpoint,null,true);
 const rule={ref:'sony_identity_canonical_hostname',description:'Official identity: canonical HTTPS non-WWW hostname',enabled:true,expression:'(http.host eq "www.vitaflexbusinessgroup.com") or (http.host eq "vitaflexbusinessgroup.com" and http.request.scheme eq "http")',action:'redirect',action_parameters:{from_value:{status_code:301,target_url:{expression:'concat("https://vitaflexbusinessgroup.com", http.request.uri.path)'},preserve_query_string:true}}};
 const own=before?.rules?.find(r=>r.ref===rule.ref);
 if(own){
  for(const key of ['expression','action','action_parameters','enabled'])assert.deepEqual(own[key],rule[key],'Existing owned redirect differs; do not overwrite blindly');
  report.result='Exact canonical redirect already installed';
 }else{
  const current=await api('GET',endpoint,null,true);assert.equal(digest(current),digest(before),'Rules changed during review; stop');
  report.preexistingRuleCount=before?.rules?.length||0;
  if(before){
   assert.equal(before.phase,phase);assert.equal(before.kind,'zone');
   if(before.rules?.length)rule.position={before:before.rules[0].id};
   await api('POST','zones/'+zone.id+'/rulesets/'+before.id+'/rules',rule);
  }else{
   await api('POST','zones/'+zone.id+'/rulesets',{name:'Canonical hostname redirect',kind:'zone',phase,rules:[rule]});
  }
  report.changed=true;
  const after=await api('GET',endpoint);
  assert.ok(after.rules?.some(r=>r.ref===rule.ref&&r.action==='redirect'));
  const prior=(before?.rules||[]).map(r=>r.id);assert.deepEqual(after.rules.filter(r=>prior.includes(r.id)),before?.rules||[],'Existing rules must remain exact and ordered');
  report.result='Canonical redirect installed; existing rules preserved';
 }
 report.probes=[];
 for(const url of ['https://www.'+domain+'/sony/?identity_check=1','http://'+domain+'/sony/?identity_check=1','https://www.'+domain+'/sony/open-notebook/?identity_check=1']){
  const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(30000)});report.probes.push({url,status:r.status,location:r.headers.get('location'),challenge:r.headers.get('cf-mitigated')});await r.body?.cancel();
 }
}catch(error){report.error=error.message;process.exitCode=1;}
mkdirSync('evidence',{recursive:true});writeFileSync('evidence/canonical-host.json',JSON.stringify(report,null,2)+'\n');
console.log((report.error?'::error':'::notice')+' title=Canonical hostname correction::'+JSON.stringify(report));
