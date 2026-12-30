import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const registry=JSON.parse(read('content/group/ventures.json'));const ventures=registry.filter(v=>v.listed!==false);
test('Group: parent identity is explicit and separate from product runtime',()=>{
 const doc=read('public/index.html');
 for(const text of ['VITAFLEX','BUSINESS GROUP','id="ventures"','data-design="noir"','In development'])assert.ok(doc.includes(text),text);
 assert.doesNotMatch(doc,/mailto:|id="contact"|id="about"|hero-intro/);
 assert.doesNotMatch(doc,/src="\/(app|phone-cockpit|cockpit)\.js/);
 assert.match(doc,/canonical" href="https:\/\/vitaflexbusinessgroup.com\/"/);
});
test('Group: venture registry provides honest, resolvable destinations',()=>{
 assert.equal(ventures.length,3);
 for(const v of ventures){assert.ok(v.name&&v.category&&v.description&&v.slug);assert.ok(v.status===null||['Launching soon','Under development','In development'].includes(v.status));assert.ok(existsSync(v.portfolioHref?'public'+v.portfolioHref+'index.html':`public/ventures/${v.slug}/index.html`));if(v.logo)assert.ok(existsSync('public'+v.logo));if(v.destination)assert.ok(existsSync('public'+v.destination+'index.html'));}
 assert.equal(ventures[1].destination,null);assert.equal(ventures[1].status,'Under development');
});
test('Group: preserved product and offline upgrade remain available',()=>{
 assert.match(read('public/monte-wo/index.html'),/APP CONCEPT/);
 assert.match(read('public/monte-wo/index.html'),/NO ATHLETE DATA/);
 const sw=read('public/sw.js');assert.match(sw,/montewo-core-v31-corporate-product-merge/);assert.ok(sw.includes("'/group.css'"));
 assert.equal(sw.split("'/group.css'").length-1,1,'Repeated builds must not duplicate cache assets');
});

test('Group: supplied official logo replaces placeholders without changing originals',()=>{
 const home=read('public/index.html');
 assert.match(home,/property="og:image" content="https:\/\/vitaflexbusinessgroup.com\/assets\/group\/vitaflex-business-group.png"/);
 assert.match(home,/src="\/assets\/group\/vitaflex-monogram.png"/);
 assert.doesNotMatch(home,/group-sculpture.svg|brand-symbol/);
 for(const file of ['brand-assets/group/vitaflex-business-group-original.png','brand-assets/group/vitaflex-business-group-tagline-original.png','public/assets/group/favicon.png'])assert.ok(existsSync(file));
});

test('Group: Intelligence Corp registry and holding page stay distinct from private APIs',()=>{
 const venture=ventures.find(v=>v.slug==='vitaflex-intelligence-corp');
 assert.equal(venture.name,'VitaFlex Intelligence');assert.equal(venture.status,'In development');assert.equal(venture.logo,null);assert.equal(venture.destination,null);
 const home=read('public/index.html');assert.match(home,/<h1 id="launch-title">In development<\/h1>/);assert.doesNotMatch(home,/class="venture-row /);
 const detail=read('public/ventures/vitaflex-intelligence-corp/index.html');assert.match(detail,/In development/);assert.doesNotMatch(detail,/Fitness|Training|mailto:|href="\/intelligence|href="\/api\//);
 const sw=read('public/sw.js');for(const v of registry.filter(v=>!v.portfolioHref))assert.equal(sw.split(`'/ventures/${v.slug}/'`).length-1,1);
});

test('Group: Lifeline remains removed and current holding page is preserved',()=>{assert.ok(!ventures.some(v=>v.slug==='lifeline'));assert.equal(existsSync('public/ventures/lifeline'),false);assert.ok(!read('public/index.html').includes('/ventures/lifeline/'));assert.match(read('public/index.html'), /<h1 id="launch-title">In development<\/h1>/);});
