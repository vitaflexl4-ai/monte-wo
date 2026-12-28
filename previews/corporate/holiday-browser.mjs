process.on('uncaughtException',error=>{console.log('::error title=Seasonal removal verification::'+error.message.replaceAll('\n',' '));process.exit(1);});
import {chromium,webkit} from '@playwright/test';
import {browserOptions} from '../../tests/browser-config.mjs';
import assert from 'node:assert/strict';
const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit:chromium).launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:browserOptions);
try{for(const width of [390,768,1440]){
 const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
 const origin=process.env.TEST_ORIGIN||'http://localhost:8091';
 const response=await page.goto(origin+'/');assert.equal(response.status(),200,origin+' homepage must load successfully');
 assert.ok(await page.locator('.institutional-header').count(),'Corporate page must be present, not an error page');
 assert.equal(await page.locator('.holiday-dialog').count(),0,'Seasonal popup must be absent for new visitors');
 assert.equal(await page.locator('script[src*="holiday.js"]').count(),0,'Page must not load retired popup');
 assert.ok(!/Merry Christmas|Happy New Year/i.test(await page.locator('body').innerText()));
 assert.ok(!await page.locator('body').evaluate(e=>e.classList.contains('holiday-open')));
 await page.reload();assert.equal(await page.locator('.holiday-dialog').count(),0);
 console.log(`PASS ${width}px: no seasonal greeting or holiday script; page scroll remains available.`);
 await page.close();
}}finally{await browser.close();}
