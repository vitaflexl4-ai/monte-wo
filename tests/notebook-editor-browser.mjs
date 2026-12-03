import {chromium} from '@playwright/test';
import {browserOptions} from './browser-config.mjs';
import {editorHTML,editorJS} from '../server/notebook/editor.js';
import {categories} from '../server/notebook/model.js';
import assert from 'node:assert/strict';
// UI-only authenticated-route stubs: NOT a real owner login test or production bypass.
const browser=await chromium.launch(browserOptions),origin=process.env.TEST_ORIGIN||'http://localhost:8080';
try{for(const width of [390,1440]){const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/sony/open-notebook/admin/',r=>r.fulfill({contentType:'text/html',body:editorHTML}));
 await page.route('**/api/notebook/admin/**',async route=>{const p=new URL(route.request().url()).pathname;let data={};if(p.endsWith('/editor.js'))return route.fulfill({contentType:'text/javascript',body:editorJS});if(p.endsWith('/status'))data={categories,analytics:{collectionActive:true}};else if(p.endsWith('/articles'))data={articles:[]};else if(p.endsWith('/analytics'))data={scope:{start:'2026-01-01',end:'2026-01-31'},totals:{views:0,estimated_visitors:0},articles:[],categories:[],sources:[],daily:[],weekly:[],monthly:[],yearly:[],definitions:{views:'Synthetic UI fixture only'},note:'Synthetic UI fixture only'};await route.fulfill({contentType:'application/json',body:JSON.stringify(data)});});
 await page.goto(origin+'/sony/open-notebook/admin/');await page.getByText('Authenticated owner workspace. Optional measurement is configured; use the dashboard for actual data.',{exact:true}).waitFor();
 assert.equal(await page.locator('#category option').count(),6);await page.getByRole('button',{name:'Create draft'}).click();assert.equal(await page.locator('#state').textContent(),'New draft');
 await page.getByRole('button',{name:'Load actual measurements'}).click();await page.getByText('Selected period',{exact:true}).waitFor();assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.close();}
 console.log('PASS private editor UI stubs: desktop/mobile, six categories, draft creation UI, authenticated status, dashboard response rendering and no overflow or JavaScript errors. Not a real owner login test.');
}finally{await browser.close();}
