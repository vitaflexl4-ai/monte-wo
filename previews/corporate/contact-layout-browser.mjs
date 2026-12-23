import {chromium,webkit} from '@playwright/test';
import {browserOptions} from '../../tests/browser-config.mjs';
import assert from 'node:assert/strict';
const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit:chromium).launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:browserOptions);
try{for(const [width,height]of [[390,844],[768,700],[1180,630],[1440,900]]){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference'});
 await page.goto((process.env.TEST_ORIGIN||'http://localhost:8092')+'/divisions/digital-solutions-innovation/');
 const artwork=await page.request.get(new URL('/contact-atmosphere.jpg',page.url()).href);assert.equal(artwork.status(),200,'Contact artwork must be served');assert.match(artwork.headers()['content-type'],/image\//);
 await page.getByRole('link',{name:'Get in touch'}).click();
 const next=page.getByRole('button',{name:'Continue',exact:true});
 await page.waitForTimeout(400);
 const box=await next.boundingBox();assert.ok(box.y>=0&&box.y+box.height<=height,'Continue must fit in the visible panel');
 await page.locator('.contact-topics label').nth(1).click();
 assert.ok(await page.getByRole('radio',{name:'Digital Solutions',exact:true}).isChecked());
 if(width===1180)await page.screenshot({path:'previews/corporate/contact-ipad-preview.png'});
 await next.click();await page.waitForTimeout(350);
 assert.ok(await page.getByLabel('Your name',{exact:true}).isVisible());
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.locator('[data-contact-step="1"]').evaluate(e=>getComputedStyle(e).animationName),'none');
 console.log(`PASS contact composition ${width}x${height}: visible Continue, clickable cards, step animation and reduced-motion fallback.`);
 await page.close();
}}finally{await browser.close();}
