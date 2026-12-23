process.on('uncaughtException',e=>{console.log('::error title=Corporate endpoint check::'+e.message.replaceAll('\n',' '));process.exit(1)});
import assert from 'node:assert/strict';
// Newly uploaded Pages routes may briefly return 404 during edge propagation.
async function fetch(url,options){
 let response;for(let attempt=0;attempt<6;attempt++){
  response=await globalThis.fetch(url,options);
  if((options?.redirect==='manual'&&response.status!==404)||![404,503].includes(response.status))return response;
  if(attempt<5)await new Promise(resolve=>setTimeout(resolve,5000));
 }return response;
}
const origin=process.env.VERIFY_ORIGIN||'http://localhost:8091';
const paths=['/','/about-the-group/','/divisions/','/divisions/business-financial-consulting/','/divisions/digital-solutions-innovation/','/divisions/technology-cybersecurity/','/ventures/','/business-contact/','/sony/','/sony/open-notebook/','/sony/three-daily-wins/','/monte-wo/','/app/','/tools/','/account/callback/'];
for(const path of paths){const r=await fetch(origin+path);assert.equal(r.status,200,path);const html=await r.text();if(path==='/'){assert.match(html,/Business Growth/);assert.ok(!html.includes('launch-hold'));assert.ok(!html.includes('Beyond the Obvious'));}if(path==='/sony/')assert.equal((html.match(/Back to VitaFlex Business Group/g)||[]).length,2);if(path==='/divisions/digital-solutions-innovation/')assert.match(html,/Professional biography/);}
const sitemap=await fetch(origin+'/sitemap.xml');assert.equal(sitemap.status,200);const xml=await sitemap.text();assert.match(xml,/xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9"/);
const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);assert.equal(new Set(urls).size,urls.length);for(const url of urls){const r=await fetch(origin+new URL(url).pathname);assert.equal(r.status,200,url);}
for(const path of ['/api/notebook/admin/status','/sony/open-notebook/admin/']){const r=await fetch(origin+path,{redirect:'manual'});assert.ok([302,303,401,403,503].includes(r.status),path+' must deny without owner credentials; received HTTP '+r.status);}
console.log('::notice title=Corporate release verification::PASS '+paths.length+' page checks, '+urls.length+' sitemap URLs, biography return links, personal-site/product availability and private Notebook denial. No test enquiry sent.');
