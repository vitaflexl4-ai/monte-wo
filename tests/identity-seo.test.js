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
test('Identity SEO: every changed HTML body is byte-for-byte identical to pre-SEO release',()=>{
 const pins=JSON.parse(read('tests/fixtures/identity-seo-visible-bodies.json'));
 assert.equal(Object.keys(pins).length,7);
 for(const [path,hash]of Object.entries(pins))assert.equal(createHash('sha256').update(read(path).match(/<body\b[\s\S]*/)[0]).digest('hex'),hash,path);
});
test('Identity SEO: no content published, credentials/photos altered, or crawler/security rules changed',()=>{
 assert.deepEqual(JSON.parse(read('content/sony/open-notebook/articles.json')),[]);
 const source=JSON.parse(read('content/group/founder.json'));assert.equal(source.alternateName,'Sony Holmes');
 const pins=JSON.parse(read('tests/fixtures/venture-lock-preservation.json'));
 for(const p of ['public/sony/three-daily-wins/index.html','public/sony/book.js','public/sony/book.css','public/robots.txt','public/_redirects','public/_headers']){
  if(pins[p])assert.equal(createHash('sha256').update(readFileSync(p)).digest('hex'),pins[p],p);
 }
});
test('Identity SEO: validator rejects loss of alias, inappropriate placeholder indexing or missing sitemap entries',()=>{
 assert.throws(()=>validateIdentityHTML('/sony/',read('public/sony/index.html').replace('Sony Holmes','Sony')),/Sony Holmes/);
 assert.throws(()=>validateIdentityHTML('/ventures/monte-wo/',read('public/ventures/monte-wo/index.html').replace('noindex, follow','index, follow')));
 assert.throws(()=>validateSitemap(read('public/sitemap.xml').replace('<url><loc>https://vitaflexbusinessgroup.com/sony/open-notebook/</loc></url>','')));
});
