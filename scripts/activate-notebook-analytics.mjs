import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {rollupSQL,refreshSQL,purgeSQL} from '../server/notebook/rollup.js';
process.on('uncaughtException',e=>{console.log('::error::'+e.message.replaceAll('\n',' ').slice(0,800));process.exit(1);});
const {account_id}=JSON.parse(readFileSync('deploy.config.json'));
const root='https://api.cloudflare.com/client/v4/accounts/'+account_id;
async function api(path,method='GET',body){const r=await fetch(root+path,{method,headers:{Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json();assert.ok(r.ok&&j.success,method+' '+path+' HTTP '+r.status);return j.result;}
const p=await api('/pages/projects/vitaflex'),prod=p.deployment_configs.production,id=prod.d1_databases.NOTEBOOK_DB?.id;assert.ok(id,'Notebook DB binding missing');
const db=(await api('/d1/database')).find(d=>d.uuid===id);assert.equal(db?.name,'sony-open-notebook');
mkdirSync('.arena',{recursive:true});writeFileSync('.arena/notebook-retention.json',JSON.stringify({name:'sony-notebook-retention',main:'../scripts/notebook-retention-worker.js',compatibility_date:'2026-01-01',account_id,workers_dev:false,triggers:{crons:['17 * * * *']},d1_databases:[{binding:'NOTEBOOK_DB',database_name:db.name,database_id:id}]}));
const result=spawnSync('npx',['wrangler','deploy','--config','.arena/notebook-retention.json'],{stdio:'inherit',env:{...process.env,WRANGLER_SEND_METRICS:'false'}});assert.equal(result.status,0,'Retention scheduler failed; analytics not enabled');
await api('/d1/database/'+id+'/query','POST',{sql:refreshSQL+';'+rollupSQL+';'+purgeSQL});
await api('/pages/projects/vitaflex','PATCH',{deployment_configs:{production:{env_vars:{...prod.env_vars,NOTEBOOK_ANALYTICS_ENABLED:{type:'plain_text',value:'true'}}}}});
console.log('::notice::Custom analytics configured with hourly Notebook-only retention. Expired records excluded immediately; physical purge hourly, subject to scheduler availability. No native CWA beacon installed.');
