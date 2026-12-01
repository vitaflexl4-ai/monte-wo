import assert from 'node:assert/strict';
import {tags,inspectPublicHTML} from './audit-public-seo.mjs';
export const origin='https://vitaflexbusinessgroup.com';
export const placeholders=['/ventures/monte-wo/','/ventures/vitaflex-training/','/ventures/vitaflex-intelligence-corp/','/ventures/bible-verse-memory-app/'];
export const identityRoutes=['/','/sony/','/sony/open-notebook/',...placeholders];
export function validateIdentityHTML(path,html){
 const meta=tags(html,'meta'),content=k=>meta.filter(m=>(m.name||m.property)===k).map(m=>m.content);
 const scripts=[...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
 const nodes=scripts.flatMap(s=>s['@graph']||[s]),types=nodes.flatMap(n=>[n['@type']].flat());
 assert.equal(tags(html,'link').filter(t=>t.rel==='canonical').length,1,path);
 assert.ok(html.includes('href="'+origin+path+'"'),path+' canonical');
 if(placeholders.includes(path)){
  assert.deepEqual(content('robots'),['noindex, follow'],path+' stays available but must not be indexed');
  assert.ok(html.includes('>In development<'));return {path,noindex:true};
 }
 assert.deepEqual(inspectPublicHTML(html,origin+path).problems,[],path);
 assert.ok(!content('robots').some(v=>v.includes('noindex')));
 for(const type of ['WebPage','BreadcrumbList'])assert.ok(types.includes(type),path+' '+type);
 assert.ok(content('og:image')[0]?.startsWith(origin+'/assets/'));
 assert.equal(content('twitter:card').length,1);
 assert.ok(!JSON.stringify(nodes).match(/sameAs|aggregateRating|award|address|founder|jobTitle/),'No unverified social accounts or claims');
 const ids=new Set(nodes.filter(n=>n['@id']).map(n=>n['@id']));
 function refs(x){if(Array.isArray(x)){x.forEach(refs);return;}if(!x||typeof x!=='object')return;if(Object.keys(x).length===1&&x['@id'])assert.ok(ids.has(x['@id']),path+' unresolved node '+x['@id']);Object.values(x).forEach(v=>{if(v&&typeof v==='object')refs(v);});}
 nodes.forEach(refs);
 const breadcrumb=nodes.find(n=>n['@type']==='BreadcrumbList');
 breadcrumb.itemListElement.forEach((n,i)=>{assert.equal(n.position,i+1);assert.ok(n.item.startsWith(origin+'/'));});
 if(path==='/'){
  assert.equal(inspectPublicHTML(html,origin+'/').title,'VitaFlex Business Group');
  for(const type of ['Organization','WebSite'])assert.ok(types.includes(type));
 }
 if(path==='/sony/'){
  assert.equal(inspectPublicHTML(html,origin+path).title,'Sony Alexis | Personal Profile, Leadership & Learning');
  assert.ok(types.includes('Person')&&types.includes('ProfilePage'));
  const person=nodes.find(n=>n['@type']==='Person');assert.equal(person.alternateName,'Sony Holmes');
  assert.ok(person.image.startsWith(origin+'/assets/sony/'));
  assert.ok(!html.split('<body')[1].includes('Sony Holmes'),'Alias must not appear in visible page/body');
  assert.ok(!content('description')[0].includes('Sony Holmes'),'Alias is structured-data-only');
  assert.equal((html.match(/Sony Holmes/g)||[]).length,1,'Only Person.alternateName');
 }
 if(path==='/sony/open-notebook/'){
  assert.ok(types.includes('CollectionPage'));assert.ok(types.includes('CreativeWorkSeries'));
  assert.ok(!types.includes('BlogPosting'));assert.ok(!html.includes('datePublished'));
  assert.ok(html.includes('No articles have been published yet.'));
 }
 return {path,types,graphReferences:'resolved',canonical:origin+path};
}
export function validateSitemap(xml){
 const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);assert.equal(urls.length,53);assert.equal(new Set(urls).size,53);
 for(const path of placeholders)assert.ok(!urls.includes(origin+path),'Noindex placeholder in sitemap');
 for(const path of ['/','/sony/','/sony/open-notebook/','/sony/three-daily-wins/'])assert.ok(urls.includes(origin+path),path+' must be discoverable');
 for(const url of urls)assert.ok(url.startsWith(origin+'/')&&!url.includes('www.'));
 return {urls:urls.length,placeholdersExcluded:4,notebookIncluded:true};
}
