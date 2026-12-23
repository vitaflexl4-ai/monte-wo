import {chromium} from '@playwright/test';
import {browserOptions} from './browser-config.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const origin=process.env.TEST_ORIGIN||'http://localhost:8080';
// Synthetic renderer fixtures are injected only in-memory, never published or saved under public/.
const html=execFileSync('python3',['-c',`import sys
sys.path[:0]=['scripts','tests']
from sony_notebook import validate,render_archive,CATEGORIES
from test_sony_notebook import fixture
items=[]
for i in range(15):
 a=fixture('test-'+str(i),'2024-%02d-01'%(i+1) if i<12 else '2025-%02d-01'%(i-11))
 a['title']='Temporary fixture '+str(i)
 a['category']=CATEGORIES[i%6]
 items.append(a)
print(render_archive(validate(items)))`],{encoding:'utf8'});
const browser=await chromium.launch(browserOptions);
try{
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900}});
  await p.goto(origin+'/sony/open-notebook/');await p.setContent(html.replace(/<script type="module" src="[^"]+"><\/script>/g,''));await p.addScriptTag({type:'module',content:readFileSync('public/sony/notebook-archive.js','utf8')});await p.waitForFunction(()=>!document.getElementById('notebook-filters').hidden);
  assert.equal(await p.locator('.notebook-issue:visible').count(),12);
  assert.equal(await p.locator('.notebook-issue').first().getAttribute('data-category'),'Business & Entrepreneurship');
  await p.getByRole('button',{name:'Load more articles'}).click();assert.equal(await p.locator('.notebook-issue:visible').count(),15);
  await p.getByLabel('Search articles').fill('fixture 14');assert.equal(await p.locator('.notebook-issue:visible').count(),1);
  await p.getByRole('button',{name:'Clear filters'}).click();await p.waitForFunction(()=>document.querySelectorAll('.notebook-issue:not([hidden])').length===12);assert.equal(await p.locator('.notebook-issue:visible').count(),12);
  await p.getByLabel('Category',{exact:true}).selectOption('Faith, Scripture & Wisdom');assert.equal(await p.locator('.notebook-issue:visible').count(),3);
  await p.getByLabel('Search articles').fill('doesnotexist');assert.ok(await p.locator('#archive-no-results').isVisible());
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.close();
 }
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});const p=await context.newPage();await p.goto(origin+'/sony/open-notebook/');await p.setContent(html);assert.equal(await p.locator('.notebook-issue:visible').count(),15);assert.ok(await p.locator('#notebook-filters').isHidden());await context.close();
 console.log('PASS synthetic-only archive: latest ordering, 12-card load more, category, search, clear, empty results, desktop/mobile overflow and complete no-JS archive. No fixture published.');
}finally{await browser.close();}
