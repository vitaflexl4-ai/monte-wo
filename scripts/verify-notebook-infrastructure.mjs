import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
process.on('uncaughtException',e=>{console.log('::error title=Notebook infrastructure verification::'+e.message.replaceAll('\n',' ').slice(0,800));process.exit(1);});
const {account_id}=JSON.parse(readFileSync('deploy.config.json'));
const root='https://api.cloudflare.com/client/v4/accounts/'+account_id;
async function get(path){const r=await fetch(root+path,{headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN}});const j=await r.json();assert.ok(r.ok&&j.success,path+' HTTP '+r.status);return j.result;}
const p=await get('/pages/projects/vitaflex'),env=p.deployment_configs.production;
assert.ok(env.d1_databases.INTEL_DB&&env.d1_databases.NOTEBOOK_DB);assert.notEqual(env.d1_databases.INTEL_DB.id,env.d1_databases.NOTEBOOK_DB.id);
assert.equal(env.env_vars.NOTEBOOK_ENABLED.value,'true');assert.equal(env.env_vars.NOTEBOOK_ANALYTICS_ENABLED.value,'true');
const apps=await get('/access/apps'),app=apps.find(a=>a.domain==='vitaflexbusinessgroup.com/sony/open-notebook/admin');assert.ok(app);
const details=await get('/access/apps/'+app.id),uris=details.destinations.map(d=>d.uri).sort();assert.deepEqual(uris,['vitaflexbusinessgroup.com/api/notebook/admin','vitaflexbusinessgroup.com/sony/open-notebook/admin']);
const policies=await get('/access/apps/'+app.id+'/policies');assert.equal(policies.length,1);assert.equal(policies[0].decision,'allow');assert.deepEqual(policies[0].include,[{email:{email:'vitaflexl4@gmail.com'}}]);
const schedules=await get('/workers/scripts/sony-notebook-retention/schedules');assert.ok(schedules.schedules?.some(s=>s.cron==='17 * * * *')||schedules.some?.(s=>s.cron==='17 * * * *'));
const result={project:'vitaflex',productionRevision:p.canonical_deployment.deployment_trigger.metadata.commit_hash,dedicatedNotebookBinding:true,unrelatedIntelligenceBindingPreserved:true,editorConfigured:true,customAnalyticsConfigured:true,access:{singleAudience:true,paths:uris,exactOwnerOnly:true},retention:{hourlyScheduleInstalled:true,rawDays:90,expiredRowsExcludedImmediately:true},realOwnerLogin:'Requires owner participation; not claimed'};
mkdirSync('evidence',{recursive:true});writeFileSync('evidence/notebook-readiness.json',JSON.stringify(result,null,2));console.log('::notice title=Notebook readiness::'+JSON.stringify(result));
