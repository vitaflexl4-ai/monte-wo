process.on('uncaughtException',error=>{console.log('::error title=Holiday greeting verification::'+error.message.replaceAll('\n',' '));process.exit(1);});
import {chromium,webkit} from '@playwright/test';
import {browserOptions} from '../../tests/browser-config.mjs';
import assert from 'node:assert/strict';
const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit:chromium).launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:browserOptions);
try{for(const width of [390,768,1440]){
 const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
 const origin=process.env.TEST_ORIGIN||'http://localhost:8091';await page.goto(origin+'/');
 const greeting=page.getByRole('dialog',{name:/Merry Christmas/});await greeting.waitFor();
 assert.match(await greeting.innerText(),/Happy New Year/);assert.ok(await page.getByRole('button',{name:'Close holiday greeting'}).evaluate(e=>e===document.activeElement));
 const box=await greeting.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=width);
 assert.equal(await greeting.evaluate(e=>getComputedStyle(e).animationName),'none');
 if(width===1440)await page.screenshot({path:'previews/corporate/holiday-preview.png'});
 await page.keyboard.press('Escape');await greeting.waitFor({state:'detached'});
 assert.ok(!await page.locator('body').evaluate(e=>e.classList.contains('holiday-open')));
 await page.reload();assert.equal(await page.locator('.holiday-dialog').count(),0);
 await page.goto(origin+'/business-contact/');assert.equal(await page.locator('.holiday-dialog').count(),0);await page.getByRole('link',{name:'Get in touch'}).click();assert.ok(await page.locator('.contact-dialog').isVisible());
 await page.goto(origin+'/');await page.evaluate(()=>sessionStorage.removeItem('vitaflex.holidayGreeting.dismissed'));await page.reload();await page.getByRole('button',{name:'Explore VitaFlex'}).click();await page.locator('.holiday-dialog').waitFor({state:'detached'});
 console.log(`PASS holiday ${width}px: greeting, focus, Escape, dismiss, once per session, reduced motion, contact unaffected.`);await page.close();
}}finally{await browser.close();}
