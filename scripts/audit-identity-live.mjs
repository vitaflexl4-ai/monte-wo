// Read-only HTTP observations. Does not change DNS, settings, content or search-engine submissions.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {tags} from './audit-public-seo.mjs';
const out='docs/identity-seo-audit/evidence';mkdirSync(out,{recursive:true});
const preferred='https://vitaflexbusinessgroup.com', deployed='https://vitaflex.pages.dev';
const paths=[...readFileSync('public/sitemap.xml','utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
paths.push('/sony/open-notebook/','/website/cockpit.html','/website/home.html','/404.html','/founder/','/robots.txt','/sitemap.xml');
async function inspect(url){
 try{
  const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000)});const text=await r.text();
  const meta=tags(text,'meta'),get=k=>meta.filter(m=>(m.name||m.property)===k).map(m=>m.content);
  return {url,status:r.status,location:r.headers.get('location'),xRobotsTag:r.headers.get('x-robots-tag'),challenge:r.headers.get('cf-mitigated'),canonical:tags(text,'link').filter(a=>a.rel==='canonical').map(a=>a.href),title:text.match(/<title[^>]*>(.*?)<\/title>/s)?.[1],description:get('description'),robots:get('robots'),h1Count:[...text.matchAll(/<h1\b/gi)].length,ogUrl:get('og:url'),bytes:Buffer.byteLength(text)};
 }catch(e){return {url,error:String(e)}}
}
const rows=[];
for(let i=0;i<paths.length;i+=4)rows.push(...await Promise.all(paths.slice(i,i+4).map(p=>inspect(deployed+p))));
const probes=[];
for(const origin of [preferred,'https://www.vitaflexbusinessgroup.com','http://vitaflexbusinessgroup.com','http://www.vitaflexbusinessgroup.com']){
 for(const path of ['/','/sony/','/robots.txt','/sitemap.xml']){
  const row=await inspect(origin+path);probes.push(row);
 }
}
const issues=rows.filter(r=>r.error||![200,301,302,307,308,404].includes(r.status)||r.url.includes('/website/')||r.url.endsWith('/sony/open-notebook/'));
const summary={scope:'Full canonical sitemap plus discovery/legacy routes on domain-owning pages.dev; preferred and alternative host probes separately. No security bypass.',pathsChecked:rows.length,statusCounts:rows.reduce((a,r)=>(a[r.status||'error']=(a[r.status||'error']||0)+1,a),{}),issues,probes};
writeFileSync(out+'/live-http.json',JSON.stringify({summary,rows},null,2)+'\n');
console.log('::notice title=Live full-site audit summary::'+JSON.stringify({...summary,probes:undefined}));

console.log('::notice title=All domain observations::'+JSON.stringify(probes));
