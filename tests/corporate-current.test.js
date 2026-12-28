import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {inspectPublicHTML,tags} from '../scripts/audit-public-seo.mjs';
const origin='https://vitaflexbusinessgroup.com';
const routes=['/','/about-the-group/','/divisions/','/divisions/business-financial-consulting/','/divisions/digital-solutions-innovation/','/divisions/technology-cybersecurity/','/ventures/','/insights/','/business-contact/'];
const read=path=>readFileSync(path,'utf8');
test('Current corporate release: every route has complete unique metadata and server-rendered navigation state',()=>{
 const titles=new Set(),descriptions=new Set();
 for(const route of routes){const html=read('public'+route+'index.html'),result=inspectPublicHTML(html,origin+route);assert.deepEqual(result.problems,[],route);assert.ok(!titles.has(result.title),route+' unique title');titles.add(result.title);assert.ok(!descriptions.has(result.description),route+' unique description');descriptions.add(result.description);assert.equal((html.match(/aria-current="page"/g)||[]).length,route==='/insights/'?0:1,route);}
});
test('Current corporate release: JSON-LD graph references resolve and contain no invented credentials',()=>{
 for(const route of routes){const html=read('public'+route+'index.html'),graph=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);const nodes=graph['@graph'],ids=new Set(nodes.map(n=>n['@id']));assert.equal(ids.size,4);for(const type of ['Organization','WebSite','WebPage','BreadcrumbList'])assert.ok(nodes.some(n=>n['@type']===type));const visit=value=>{if(!value||typeof value!=='object')return;if(Object.keys(value).length===1&&value['@id'])assert.ok(ids.has(value['@id']),value['@id']);Object.values(value).forEach(visit);};visit(graph);assert.doesNotMatch(JSON.stringify(graph),/sameAs|aggregateRating|award|founder|jobTitle|address/);assert.ok(existsSync('public'+new URL(nodes[0].logo).pathname));}
});
test('Current corporate release: historical venture anchor resolves and enquiry routing remains explicit',()=>{
 assert.match(read('public/index.html'),/id="ventures"/);
 const contact=read('public/contact.js');for(const local of ['business','digital','technology','ventures','inquiries'])assert.ok(contact.includes(local+'@vitaflexbusinessgroup.com'));assert.match(contact,/Open email app/);assert.doesNotMatch(contact,/Finish preview|Demo enquiry|not been sent|fetch\(/);assert.doesNotMatch(read('public/business-contact/index.html'),/contact-directory/);assert.doesNotMatch(read('public/index.html'),/src="\/holiday.js/);
});
test('Current corporate release: retained product and personal destinations remain separate and assets are versioned',()=>{
 for(const path of ['/about/','/contact/','/monte-wo/','/app/','/sony/','/sony/open-notebook/','/sony/three-daily-wins/'])assert.ok(existsSync('public'+path+'index.html'),path);
 const html=read('public/index.html');for(const name of ['preview.js','preview.css','contact.js'])assert.ok(html.includes('/'+name+'?v='),name);for(const image of tags(html,'img'))assert.ok(Object.hasOwn(image,'alt'));
});
