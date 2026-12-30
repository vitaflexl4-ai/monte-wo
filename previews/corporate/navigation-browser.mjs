process.on('uncaughtException',error=>{console.log('::error title=Navigation verification::'+error.message.replaceAll('\n',' '));process.exit(1);});
import {chromium,webkit} from '@playwright/test';
import {browserOptions} from '../../tests/browser-config.mjs';
import assert from 'node:assert/strict';
const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit:chromium).launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:browserOptions);
try{for(const width of [390,768,1180,1440]){
 const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const response=await page.goto((process.env.TEST_ORIGIN||'http://localhost:8091')+'/');assert.equal(response.status(),200,'Homepage HTTP status');
 const menu=page.locator('.menu'),drawer=page.locator('#site-drawer');await menu.click();await drawer.waitFor({state:'visible'});
 assert.equal(await menu.getAttribute('aria-expanded'),'true');assert.ok(await page.getByRole('button',{name:'Close menu',exact:true}).evaluate(e=>e===document.activeElement));
 assert.equal(await drawer.evaluate(e=>getComputedStyle(e).animationName),'none');
 await page.keyboard.press('Escape');await drawer.waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('.menu')===document.activeElement);
 await page.getByRole('button',{name:'Search VitaFlex',exact:true}).click();const search=page.getByRole('searchbox');assert.ok(await search.evaluate(e=>e===document.activeElement));
 await search.fill('automation');assert.ok(await page.locator('.drawer-results').getByRole('link',{name:'Digital Solutions',exact:true}).isVisible());
 await search.fill('<img src=x>');assert.match(await page.locator('.drawer-results').innerText(),/No matching pages/);assert.equal(await page.locator('.drawer-results img').count(),0);
 await search.fill('');await drawer.getByRole('link',{name:'Contact',exact:true}).click();await drawer.waitFor({state:'hidden'});await page.locator('.contact-dialog').waitFor({state:'visible'});await page.getByRole('button',{name:'Close contact panel'}).click();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);console.log(`PASS navigation ${width}px: drawer, focus, Escape, local safe search, contact handoff, no overflow.`);await page.close();
}}finally{await browser.close();}
