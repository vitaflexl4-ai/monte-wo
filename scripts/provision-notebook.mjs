// Approved scope: one Notebook-only D1 and two path-scoped Access apps. Never upgrades plans.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
process.on('uncaughtException',e=>{console.log('::error title=Notebook provisioning stopped::'+e.message.replaceAll('\n',' ').slice(0,1000));process.exit(1);});
const {account_id}=JSON.parse(readFileSync('deploy.config.json'));
const root=`accounts/${account_id}`;
async function api(path,method='GET',body){const r=await fetch('https://api.cloudflare.com/client/v4/'+path,{method,headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert.ok(r.ok&&j.success,`${method} ${path.replace(account_id,'ACCOUNT')} HTTP ${r.status}: ${(j.errors||[]).map(e=>e.code+': '+e.message).join(',')}`);return j.result;}
// Check permissions and existing resources BEFORE any mutation.
const project=await api(root+'/pages/projects/vitaflex');
const dbs=await api(root+'/d1/database');
const apps=await api(root+'/access/apps');
const org=await api(root+'/access/organizations');
const subscriptions=await api(root+'/subscriptions');
console.log('::notice::Notebook preflight read permissions confirmed; existing database count '+dbs.length);
// Do not infer Free entitlement from price=0; require explicit plan metadata.
const accessPlan=subscriptions.find(s=>/access|zero.?trust|teams/i.test(JSON.stringify(s.rate_plan||{})));
assert.ok(accessPlan&&/free/i.test(JSON.stringify(accessPlan.rate_plan)),'Cannot verify a Free Access entitlement. Stop without provisioning or plan changes.');
assert.ok(org.auth_domain&&/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(org.auth_domain),'Access organization auth domain unavailable');
let db=dbs.find(d=>d.name==='sony-open-notebook');
assert.ok(!project.deployment_configs.production.d1_databases?.NOTEBOOK_DB||db,'Unexpected Notebook binding; manual review required');
if(!db){assert.ok(dbs.length<10,'Free D1 database allowance cannot be assured');db=await api(root+'/d1/database','POST',{name:'sony-open-notebook'});console.log('::notice::Created approved Notebook-only D1');}
async function query(sql){const r=await api(root+'/d1/database/'+db.uuid+'/query','POST',{sql});console.log('::notice::Notebook migration applied');return r;}
for(const file of ['0001_editor.sql','0002_readership.sql','0003_single_owner.sql','0004_anonymous_history.sql'])await query(readFileSync('migrations/notebook/'+file,'utf8'));
// One audience for HTML + API prevents separate Access sessions breaking same-origin scripts/fetches.
const primary='vitaflexbusinessgroup.com/sony/open-notebook/admin';
let app=apps.find(a=>a.domain===primary);
const destinations=['sony/open-notebook/admin','api/notebook/admin'].map(path=>({type:'public',uri:'vitaflexbusinessgroup.com/'+path}));
const oldApi=apps.find(a=>a.domain==='vitaflexbusinessgroup.com/api/notebook/admin'&&a.name==='Notebook owner api/notebook/admin');
if(oldApi){const oldPolicies=await api(root+'/access/apps/'+oldApi.id+'/policies');assert.ok(oldPolicies.every(p=>p.name==='Notebook owner only'),'Unexpected legacy Notebook policy; stop');await api(root+'/access/apps/'+oldApi.id,'DELETE');}
if(!app)app=await api(root+'/access/apps','POST',{name:'Notebook owner sony/open-notebook/admin',type:'self_hosted',domain:primary,destinations,session_duration:'1h'});
else await api(root+'/access/apps/'+app.id,'PUT',{name:app.name,type:'self_hosted',domain:primary,destinations,session_duration:'1h',auto_redirect_to_identity:false});
const policies=await api(root+'/access/apps/'+app.id+'/policies');
assert.ok(policies.every(p=>p.name==='Notebook owner only'&&p.decision==='allow'&&p.include?.length===1&&p.include[0].email?.email==='vitaflexl4@gmail.com'),'Unexpected Notebook Access policy; refuse broadening');
if(!policies.length)await api(root+'/access/apps/'+app.id+'/policies','POST',{name:'Notebook owner only',decision:'allow',precedence:1,include:[{email:{email:'vitaflexl4@gmail.com'}}]});
const audiences=[app.aud];
console.log('::notice::One Notebook Access audience now protects both private HTML and API paths. No public archive path protected.');
// Preserve all existing binding and variable objects, including encrypted secrets.
const live=await api(root+'/pages/projects/vitaflex');const production=live.deployment_configs.production;
await api(root+'/pages/projects/vitaflex','PATCH',{deployment_configs:{production:{d1_databases:{...production.d1_databases,NOTEBOOK_DB:{id:db.uuid}},env_vars:{...production.env_vars,NOTEBOOK_ENABLED:{type:'plain_text',value:'true'},NOTEBOOK_ACCESS_ISSUER:{type:'plain_text',value:'https://'+org.auth_domain},NOTEBOOK_ACCESS_AUD:{type:'plain_text',value:audiences.join(',')}}}}});
console.log('::notice::Notebook D1 and path-scoped Access configured; no plan changes. Real owner login still requires owner.');
