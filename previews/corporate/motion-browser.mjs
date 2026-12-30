import {chromium} from '@playwright/test';
import {browserOptions} from '../../tests/browser-config.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch(browserOptions);
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 await page.goto((process.env.TEST_ORIGIN||'http://localhost:8091')+'/');
 assert.equal(await page.locator('.motion-toggle').count(),0,'Pause button must be absent');
 await page.waitForFunction(()=>{const v=document.querySelector('#business-loop');return v?.loop&&!v.paused&&v.currentTime>5;});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(()=>!document.querySelector('#business-loop').hasAttribute('src'));
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.setViewportSize({width:390,height:844});
 await page.waitForFunction(()=>!document.querySelector('#business-loop').hasAttribute('src'));
 console.log('PASS no pause button, continuous desktop motion, reduced-motion and mobile still fallbacks.');
}finally{await browser.close();}
