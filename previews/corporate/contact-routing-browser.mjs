import {chromium,webkit} from '@playwright/test';
import {browserOptions} from '../../tests/browser-config.mjs';
import assert from 'node:assert/strict';
const recipients=['business','digital','technology','ventures','inquiries'];
const browser=await (process.env.BROWSER_ENGINE==='webkit'?webkit:chromium).launch(process.env.BROWSER_ENGINE==='webkit'?{headless:true}:browserOptions);
try{for(let i=0;i<recipients.length;i++){
 const page=await browser.newPage({viewport:{width:1180,height:700},reducedMotion:'reduce'});
 await page.goto((process.env.TEST_ORIGIN||'http://localhost:8091')+'/business-contact/');
 assert.equal(await page.locator('main a[href^="mailto:"]').count(),0,'Department addresses should not be listed on the contact landing page');
 await page.getByRole('link',{name:'Get in touch'}).click();await page.locator('.contact-topics label').nth(i).click();
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.getByLabel('What would you like to explore?').fill('Synthetic enquiry: café & growth? <no HTML>');
 await page.getByLabel('Your name',{exact:true}).fill('Synthetic tester');await page.getByLabel('Email address',{exact:true}).fill('test@example.invalid');
 await page.getByRole('button',{name:'Review enquiry'}).click();
 const href=await page.getByRole('link',{name:'Open email app'}).getAttribute('href'),url=new URL(href);
 assert.equal(url.protocol,'mailto:');assert.equal(url.pathname,recipients[i]+'@vitaflexbusinessgroup.com');
 assert.ok(url.searchParams.get('body').includes('café & growth? <no HTML>'));
 assert.equal(await page.locator('#contact-recipient').textContent(),url.pathname);
 assert.ok(!/demo|preview/i.test(await page.locator('.contact-dialog').textContent()));
 console.log('PASS email routing '+url.pathname+' (composed only; no email sent).');await page.close();
}}finally{await browser.close();}
