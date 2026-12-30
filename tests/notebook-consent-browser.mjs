import {chromium} from '@playwright/test';
import {browserOptions} from './browser-config.mjs';
import {articleHTML} from '../server/notebook/public.js';
import assert from 'node:assert/strict';
const browser=await chromium.launch(browserOptions),origin=process.env.TEST_ORIGIN||'http://localhost:8080';
try{const p=await browser.newPage({viewport:{width:390,height:844}});let events=[];
 await p.route('**/api/notebook/events',async route=>{events.push(route.request().postDataJSON());await route.fulfill({status:204});});
 const doc={title:'Temporary consent fixture',slug:'test-only',category:'Faith, Scripture & Wisdom',tags:[],excerpt:'Temporary browser fixture only',sections:[{kind:'reflection',heading:'Temporary',paragraphs:Array(20).fill('Temporary test paragraph '.repeat(20)),citations:[]}],sources:[]};
 await p.route('**/sony/open-notebook/test-only/',route=>route.fulfill({contentType:'text/html',body:articleHTML({document:JSON.stringify(doc),slug:doc.slug,published_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'},[])}));
 await p.goto(origin+'/sony/open-notebook/test-only/');await p.getByRole('button',{name:'Allow optional measurement'}).waitFor();assert.equal(events.length,0);assert.equal(await p.evaluate(()=>localStorage.getItem('notebook-browser')),null);
 await p.getByRole('button',{name:'Decline',exact:true}).click();assert.equal(events.length,0);
 await p.getByRole('button',{name:'Allow optional measurement'}).click();await p.waitForFunction(()=>!!localStorage.getItem('notebook-browser'));await p.waitForTimeout(100);assert.equal(events.length,1);assert.equal(events[0].consent,true);
 await p.getByRole('button',{name:'Withdraw and delete this browser’s measurements'}).click();await p.waitForTimeout(100);assert.equal(events.at(-1).action,'delete');assert.equal(await p.evaluate(()=>localStorage.getItem('notebook-browser')),null);assert.equal(await p.evaluate(()=>localStorage.getItem('notebook-consent-expiry')),null);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));console.log('PASS consent browser: no identifier/request before consent or after decline; opt-in records once; withdrawal requests deletion and clears local identity. Synthetic routed page only.');
}finally{await browser.close();}
