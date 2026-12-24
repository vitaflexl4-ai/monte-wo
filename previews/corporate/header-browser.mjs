import {chromium,webkit} from '@playwright/test';
import {browserOptions} from '../../tests/browser-config.mjs';
import assert from 'node:assert/strict';
const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit:chromium).launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:browserOptions);
try{for(const width of [390,768,1024,1180,1440])for(const route of ['/','/ventures/','/divisions/']){
 const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
 await page.goto((process.env.TEST_ORIGIN||'http://localhost:8091')+route);
 if(await page.locator('.holiday-dialog[open]').count())await page.getByRole('button',{name:'Close holiday greeting'}).click();
 await page.evaluate(()=>window.scrollTo({top:400,behavior:'instant'}));
 await page.waitForFunction(()=>document.body.classList.contains('header-scrolled')===(window.scrollY>80));
 const compact=await page.evaluate(()=>window.scrollY>80);
 const header=await page.locator('.institutional-header').boundingBox();assert.ok(header.y>=-1&&header.y<2);
 assert.ok(header.height<=(compact?112:228),'Header should be compact only after sufficient scroll');
 assert.ok(await page.locator('.masthead-logo').isVisible());
 if(width<=800){await page.locator('.menu').click();assert.ok(await page.locator('#navigation').isVisible());await page.keyboard.press('Escape');assert.equal(await page.locator('.menu').getAttribute('aria-expanded'),'false');}
 else assert.ok(await page.locator('#navigation').isVisible());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.evaluate(()=>window.scrollTo(0,0));await page.waitForFunction(()=>!document.body.classList.contains('header-scrolled'));
 console.log(`PASS persistent header ${width}px ${route}`);await page.close();
}}finally{await browser.close();}
