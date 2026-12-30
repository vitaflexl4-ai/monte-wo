import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const read=p=>readFileSync(p,'utf8');
const announcementPath='public/ventures/vitaflex-intelligence-corp/index.html';
test('Intelligence: current holding page is noindex and does not publish the former announcement',()=>{
 const doc=read(announcementPath);
 assert.match(doc,/<h1 id="launch-title">In development<\/h1>/);
 assert.match(doc,/name="robots" content="noindex, follow"/);
 assert.doesNotMatch(doc,/The most consequential changes often begin|mailto:|<form\b/);
 assert.match(doc,/rel="canonical" href="https:\/\/vitaflexbusinessgroup.com\/ventures\/vitaflex-intelligence-corp\/"/);
});
test('Announcement: unrelated tracked public files are unchanged in the working tree',()=>{
 const allowed=new Set(['public/sony/index.html','public/index.html','public/ventures/monte-wo/index.html','public/sw.js','public/sitemap.xml','public/group-routes.json','public/sony/intelligence-announcement.css','public/sony/book.css','public/sony/three-daily-wins/index.html',announcementPath]);
 for(const path of execFileSync('git',['ls-tree','-r','--name-only','HEAD','public'],{encoding:'utf8',maxBuffer:16_000_000}).trim().split('\n'))
  if(!allowed.has(path))assert.deepEqual(readFileSync(path),execFileSync('git',['show','HEAD:'+path],{maxBuffer:16_000_000}),path);
});
test('Book: current edition omits project promotion and unsupported cancellation claims',()=>{
 const book=read('public/sony/three-daily-wins/index.html');
 for(const marker of ['SPIRITUAL','PHYSICAL','INTELLECTUAL'])assert.ok(book.includes(marker));
 assert.doesNotMatch(book,/Bible Verse Memory App|MONTE WO|VITAFLEX INTELLIGENCE|UNDER DEVELOPMENT|NOT YET REVEALED|cancelled|discontinued|permanently unavailable|launch date/i);
 assert.match(read('public/sony/book.css'),/prefers-reduced-motion:reduce/);
});
