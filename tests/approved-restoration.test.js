import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {assertSonyBiography} from './helpers/personal-preservation.mjs';
import {validateIdentityHTML,validateSitemap} from '../scripts/identity-seo-checks.mjs';
const ref=JSON.parse(readFileSync('tests/fixtures/approved-corporate-reference.json'));
const current=JSON.parse(readFileSync('tests/fixtures/current-public-protection.json')).files;
const sha=b=>createHash('sha256').update(b).digest('hex');
test('Corporate restoration: original reference paths match exact current approved bytes',()=>{
 for(const path of Object.keys(ref.files)){
  const file='public'+(path==='/'?'/index.html':path.endsWith('/')?path+'index.html':path);
  if(path==='/ventures/lifeline/'){assert.equal(existsSync(file),false);continue;}
  assert.ok(current[file],file+' requires a pinned current baseline');
  assert.equal(sha(readFileSync(file)),current[file],file);
 }
 validateSitemap(readFileSync('public/sitemap.xml','utf8'));
});
test('Corporate restoration: Sony biography remains intact',()=>assertSonyBiography(readFileSync('public/sony/index.html','utf8')));
test('Corporate restoration: current holding page is honest and contains no rejected prototype',()=>{
 const h=readFileSync('public/index.html','utf8');validateIdentityHTML('/',h);
 assert.match(h,/<h1 id="launch-title">In development<\/h1>/);
 assert.equal((h.match(/class="venture-row /g)||[]).length,0);
 assert.doesNotMatch(h,/presence-score|business\.js|business\.css|business-contact|Daily Devotion|Three Daily Wins|PERSONAL REFLECTIONS/);
});
