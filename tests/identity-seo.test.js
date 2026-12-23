import {assertMergePreserved} from './helpers/merge-preservation.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {identityRoutes,validateIdentityHTML,validateSitemap} from '../scripts/identity-seo-checks.mjs';
const read=p=>readFileSync(p,'utf8');
test('Identity SEO: factual linked graphs, canonical/social metadata, private alternate name and placeholder noindex',()=>{
 for(const path of identityRoutes)validateIdentityHTML(path,read('public'+path+'index.html'));
});
test('Identity SEO: approved sitemap has exactly 53 preferred URLs including Notebook and excluding four placeholders',()=>validateSitemap(read('public/sitemap.xml')));
test('Identity SEO: approved visible bodies, including the owner-approved portrait refresh, remain stable',()=>{
 const pins=JSON.parse(read('tests/fixtures/identity-seo-visible-bodies.json'));
 assert.equal(Object.keys(pins).length,7);
 for(const [path,hash]of Object.entries(pins))assert.equal(createHash('sha256').update(read(path).match(/<body\b[\s\S]*/)[0]).digest('hex'),hash,path);
});
test('Identity SEO: no content published, credentials/photos altered, or crawler/security rules changed',()=>{
 assert.deepEqual(JSON.parse(read('content/sony/open-notebook/articles.json')),[]);
 const source=JSON.parse(read('content/group/founder.json'));assert.equal(source.alternateName,'Sony Holmes');
 const pins=JSON.parse(read('tests/fixtures/venture-lock-preservation.json'));
 for(const p of ['public/sony/three-daily-wins/index.html','public/sony/book.js','public/sony/book.css','public/robots.txt','public/_redirects','public/_headers']){
  if(pins[p])assertMergePreserved(p,pins[p],createHash('sha256').update(readFileSync(p)).digest('hex'));
 }
});
test('Identity SEO: validator rejects loss of alias, inappropriate placeholder indexing or missing sitemap entries',()=>{
 assert.throws(()=>validateIdentityHTML('/sony/',read('public/sony/index.html').replace('Sony Holmes','Sony')),/Sony Holmes/);
 assert.throws(()=>validateIdentityHTML('/ventures/monte-wo/',read('public/ventures/monte-wo/index.html').replace('noindex, follow','index, follow')));
 assert.throws(()=>validateSitemap(read('public/sitemap.xml').replace('<url><loc>https://vitaflexbusinessgroup.com/sony/open-notebook/</loc></url>','')));
});
test('Portrait approval: supplied likeness preserved, optimized responsive images and social metadata consistently updated',()=>{
 const media=JSON.parse(read('content/sony/profile-media.json'));
 assert.equal(createHash('sha256').update(readFileSync('brand-assets/sony/sony-alexis-black-polo-original.png')).digest('hex'),'a357f3615d0e8a5f3da3767f3a7586582feec46052edcf21e845faa2bec83b72');
 assert.deepEqual(media.hero.variants.map(v=>v.width),[480,768,1122]);
 assert.equal(media.hero.height,1402);assert.equal(media.social.width,1200);assert.equal(media.social.height,630);
 for(const image of [...media.hero.variants,media.secondary,media.social]){
  assert.ok(image.src.includes('black-polo'));assert.ok(readFileSync('public'+image.src).length<100000);
 }
 const profile=read('public/sony/index.html'),notebook=read('public/sony/open-notebook/index.html');
 for(const doc of [profile,notebook]){assert.ok(doc.includes(media.social.src));assert.doesNotMatch(doc,/sony-executive-|black suit|pocket square/);}
 assert.ok(profile.includes(media.hero.src));assert.ok(profile.includes(media.secondary.src));
 assert.ok(!profile.split('<body')[1].includes('Sony Holmes'));
});
