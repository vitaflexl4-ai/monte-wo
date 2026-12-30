import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const read=p=>readFileSync(p,'utf8');
test('Branding: venture registry remains distinct while the home page is on hold',()=>{
 const registry=JSON.parse(read('content/group/ventures.json')),visible=registry.filter(v=>v.listed!==false);
 assert.deepEqual(visible.map(v=>v.name),['Monte Wo','Bible Verse Memory App','VitaFlex Intelligence']);
 assert.equal(visible[1].status,'Under development');
 assert.equal(registry.find(v=>v.slug==='vitaflex-training').listed,false);
 assert.ok(existsSync('public/ventures/vitaflex-training/index.html'));
 const home=read('public/index.html');
 assert.match(home,/<h1 id="launch-title">In development<\/h1>/);
 assert.doesNotMatch(home,/Bible Verse Memory App|VitaFlex <em>Training|class="venture-row /);
});
test('Branding: original group assets remain exact and holding pages do not expose private APIs',()=>{
 for(const p of ['public/assets/group/vitaflex-monogram.png','public/assets/group/vitaflex-business-group.png','public/assets/group/favicon.png','public/group.css'])
  assert.deepEqual(readFileSync(p),execFileSync('git',['show','HEAD:'+p],{maxBuffer:16_000_000}),p);
 const intel=read('public/ventures/vitaflex-intelligence-corp/index.html');
 assert.match(intel,/src="\/assets\/group\/vitaflex-monogram.png"/);
 assert.match(intel,/<h1 id="launch-title">In development<\/h1>/);
 assert.doesNotMatch(intel,/VitaFlen|Intelligense|href="\/api\/|mailto:/);
 assert.ok(existsSync('public/assets/intelligence/monogram-orbit.png'));
});
