import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {identityRoutes,validateIdentityHTML,validateSitemap} from './identity-seo-checks.mjs';
process.on('uncaughtException',error=>{console.error('::error title=Identity SEO verification::'+String(error.stack||error).replaceAll('\n',' | '));process.exit(1);});
const base=process.env.TEST_ORIGIN||process.env.VERIFY_ORIGIN||'https://vitaflex.pages.dev';
async function get(path){const r=await fetch(base+path+'?identity='+encodeURIComponent(process.env.GITHUB_SHA||Date.now()),{redirect:'manual',signal:AbortSignal.timeout(30000)});assert.equal(r.status,200,path);return r.text();}
const media=JSON.parse(readFileSync('content/sony/profile-media.json','utf8'));
const rows=[];
for(const path of identityRoutes){const html=await get(path);rows.push(validateIdentityHTML(path,html));if(path==='/sony/'){assert.ok(html.includes(media.hero.src));assert.ok(html.includes(media.social.src));}}
for(const image of [...media.hero.variants,media.secondary,media.social]){const r=await fetch(base+image.src,{signal:AbortSignal.timeout(30000)});assert.equal(r.status,200,image.src);assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync('public'+image.src),image.src+' must match the approved portrait');}
const sitemap=validateSitemap(await get('/sitemap.xml'));
const robots=await get('/robots.txt');
assert.ok(robots.includes('Sitemap: https://vitaflexbusinessgroup.com/sitemap.xml'));
for(const path of ['/api/','/strength/admin/','/intelligence/','/account/callback/'])assert.ok(robots.includes('Disallow: '+path));
mkdirSync('evidence',{recursive:true});
writeFileSync('evidence/identity-seo.json',JSON.stringify({base,rows,sitemap,robots:'public discovery and private exclusions retained',validation:'JSON syntax, graph types/references, canonical and indexability policy. Not external Schema.org or Google Rich Results validation.'},null,2)+'\n');
console.log('::notice title=Identity SEO verification::PASS 7 identity/placeholder pages; approved graphs and alternate name only in structured data; four noindex URLs retained; 53 preferred sitemap URLs including Notebook; private crawler exclusions intact.');
