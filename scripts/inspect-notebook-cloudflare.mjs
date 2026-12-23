/** Read-only architecture metadata. Never emits env values, API keys, Access policies or database rows. */
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
const {account_id}=JSON.parse(readFileSync('deploy.config.json'));
const root='accounts/'+account_id, results={readOnly:true,resourcesCreated:0};
async function get(path){try{const r=await fetch('https://api.cloudflare.com/client/v4/'+path,{headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN},signal:AbortSignal.timeout(25000)});let j;try{j=await r.json();}catch{return {status:r.status,available:false};}return {status:r.status,available:r.ok&&j.success===true,data:j.result};}catch{return {status:null,available:false};}}
const project=await get(root+'/pages/projects/vitaflex');
results.host={status:project.status,available:project.available};
if(project.available){const p=project.data;results.host={...results.host,name:p.name,domains:p.domains,source:p.source?.type||'direct-upload',productionBranch:p.production_branch,revision:p.canonical_deployment?.deployment_trigger?.metadata?.commit_hash};
 results.environments={};for(const stage of ['production','preview']){const e=p.deployment_configs?.[stage]||{};results.environments[stage]={d1Bindings:Object.entries(e.d1_databases||{}).map(([binding,v])=>({binding,id:v.id})),r2BindingNames:Object.keys(e.r2_buckets||{}),kvBindingNames:Object.keys(e.kv_namespaces||{}),serviceBindingNames:Object.keys(e.services||{}),configurationNames:Object.keys(e.env_vars||{}).filter(n=>/ACCESS|NOTEBOOK|BLOG|CMS|ANALYTICS|GA4/.test(n)),analyticsConfigured:Boolean(p.web_analytics_tag||p.web_analytics_token)};}}
for(const [key,path,map] of [
 ['databases',root+'/d1/database',d=>({name:d.name,id:d.uuid})],
 ['workers',root+'/workers/scripts',d=>({name:d.id})],
 ['webAnalytics',root+'/rum/site_info/list',d=>({host:d.host||null,enabled:d.enabled??null,autoInstall:d.auto_install??null,rules:(d.rules||[]).map(r=>({host:r.host||null,paths:r.paths||null,enabled:r.enabled??null}))})],
 ['accessApplications',root+'/access/apps',d=>({name:d.name,type:d.type,domain:d.domain})]
]){const r=await get(path);const rows=Array.isArray(r.data)?r.data:Array.isArray(r.data?.sites)?r.data.sites:null;results[key]={status:r.status,available:r.available,items:rows?rows.map(map):null};}
mkdirSync('evidence',{recursive:true});writeFileSync('evidence/notebook-cloudflare-inventory.json',JSON.stringify(results,null,2)+'\n');
for(const [key,value]of Object.entries(results))console.log('::notice title=Notebook infrastructure '+key+'::'+JSON.stringify(value));
