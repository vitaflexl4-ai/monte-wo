import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {validateIdentityHTML} from '../scripts/identity-seo-checks.mjs';
const read=p=>readFileSync(p,'utf8');
const ventures=JSON.parse(read('content/group/ventures.json')).filter(v=>v.listed!==false);
const home=read('public/index.html');
test('Portfolio: current holding page hides launch claims while preserving the venture registry',()=>{
 assert.deepEqual(ventures.map(v=>v.status),['Launching soon','Under development','In development']);
 assert.deepEqual(ventures.map(v=>v.stage),[2,1,1]);
 assert.match(home,/<h1 id="launch-title">In development<\/h1>/);
 assert.doesNotMatch(home,/class="venture-row |Bible Verse Memory App|MONTE WO|VitaFlex Intelligence|testimonials|available now/i);
 assert.ok(home.includes('id="ventures"'));
});
test('Portfolio: approved holding page and group assets remain unchanged',()=>{
 const old=execFileSync('git',['show','HEAD:public/index.html'],{encoding:'utf8'});
 for(const pattern of [/<header class="frame header">[\s\S]*?<\/header>/,/<section class="portfolio frame launch-hold"[\s\S]*?<\/section>/,/<footer class="frame footer">[\s\S]*?<\/footer>/])
  assert.equal(home.match(pattern)?.[0],old.match(pattern)?.[0]);
 for(const path of ['public/group.css','public/portfolio.css','public/portfolio.js','public/assets/group/vitaflex-monogram.png'])
  assert.deepEqual(readFileSync(path),execFileSync('git',['show','HEAD:'+path],{maxBuffer:16_000_000}),path);
});
test('Portfolio: each holding page has a canonical link, noindex and no false availability',()=>{
 for(const venture of ventures){
  const path=`/ventures/${venture.slug}/`, doc=read('public'+path+'index.html');
  validateIdentityHTML(path,doc);
  assert.equal((doc.match(/<h1\b/g)||[]).length,1);
  assert.match(doc,/<h1 id="launch-title">In development<\/h1>/);
  assert.match(doc,/name="robots" content="noindex, follow"/);
  assert.doesNotMatch(doc,/available now|store badge|testimonials|href="\/api\//i);
 }
});
test('Portfolio: local accessibility assets and reduced-motion rules are retained',()=>{
 const css=read('site/group/portfolio.css'), js=read('site/group/portfolio.js');
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/animation:none!important/);
 assert.match(css,/min-height:48px/);
 assert.match(js,/IntersectionObserver/);
 assert.ok(Buffer.byteLength(js)<4000);
 assert.equal(read('public/portfolio.css'),css);
 assert.equal(read('public/portfolio.js'),js);
 assert.ok(existsSync('site/group/CORMORANT-LICENSE.txt'));
});
