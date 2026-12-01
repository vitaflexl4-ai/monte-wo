import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const harness = `
import {readFileSync} from 'node:fs';
const {account_id}=JSON.parse(readFileSync('deploy.config.json'));
let posts=0,gets=0;
const old={id:'test-existing-rule',action:'redirect',enabled:true,expression:'http.host eq "other.example"',action_parameters:{from_value:{status_code:302,target_url:{value:'https://other.example/'},preserve_query_string:true}}};
let rules=[old];
globalThis.fetch=async(url,opts={})=>{
 if(!url.startsWith('https://api.cloudflare.com/'))return new Response('',{status:301,headers:{location:'https://vitaflexbusinessgroup.com'+new URL(url).pathname+new URL(url).search}});
 const method=opts.method||'GET';
 if(url.includes('/zones?'))return Response.json({success:true,result:[{id:'test-zone',name:'vitaflexbusinessgroup.com',status:'active',account:{id:account_id}}]});
 if(method==='POST'){
  posts++;if(process.env.MOCK_CASE==='denied')return Response.json({success:false,errors:[{code:10000}]},{status:403});
  const rule=JSON.parse(opts.body);delete rule.position;rules=[{...rule,id:'test-new-rule'},...rules];return Response.json({success:true,result:{rules}});
 }
 gets++;
 return Response.json({success:true,result:{id:'test-ruleset',kind:'zone',phase:'http_request_dynamic_redirect',rules:process.env.MOCK_CASE==='concurrent'&&gets===2?[{...old,enabled:false}]:rules}});
};
process.on('exit',()=>console.log('MOCK_POSTS='+posts));
await import('./scripts/apply-canonical-host.mjs');
`;
for(const [scenario,code,posts] of [['success',0,1],['denied',1,1],['concurrent',1,0]])test('Canonical host: '+scenario+' (mocked network only)',()=>{
 const p=spawnSync(process.execPath,['--input-type=module','-e',harness],{encoding:'utf8',env:{...process.env,APPLY_CANONICAL_HOST:'owner-approved',MOCK_CASE:scenario}});
 assert.equal(p.status,code,p.stderr+'\n'+p.stdout);
 assert.ok(p.stdout.includes('MOCK_POSTS='+posts),p.stdout);
 if(scenario==='success'){
  assert.ok(p.stdout.includes('existing rules preserved'));
  assert.ok(p.stdout.includes('identity_check=1'));
 }
 if(scenario==='denied')assert.ok(p.stdout.includes('HTTP 403'));
 if(scenario==='concurrent')assert.ok(p.stdout.includes('Rules changed during review'));
});
