import {chromium} from '@playwright/test';
import {browserOptions} from '../../tests/browser-config.mjs';
import assert from 'node:assert/strict';
const origin=process.env.TEST_ORIGIN||'http://localhost:8090';
const browser=await chromium.launch(browserOptions);
try{for(const width of [390,768,1440]){
 const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'}),errors=[],outbound=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.method()!=='GET')outbound.push(r.url());});
 await p.goto(origin+'/divisions/digital-solutions-innovation/');
 const trigger=p.getByRole('link',{name:'Get in touch'});await trigger.click();
 const dialog=p.getByRole('dialog');await dialog.waitFor();assert.ok(await p.getByRole('radio',{name:'Digital Solutions',exact:true}).isChecked());
 await p.getByRole('button',{name:'Continue',exact:true}).click();await p.getByRole('button',{name:'Review enquiry'}).click();assert.ok(await p.locator('#contact-error').textContent());
 await p.getByLabel('What would you like to explore?').fill('Synthetic test only: <img src=x onerror=alert(1)>');await p.getByLabel('Your name',{exact:true}).fill('Synthetic tester');await p.getByLabel('Email address',{exact:true}).fill('test@example.invalid');
 await p.getByRole('button',{name:'Review enquiry'}).click();assert.equal(await p.locator('#contact-review img').count(),0);assert.match(await p.locator('#contact-review').textContent(),/Synthetic test/);
 await p.getByRole('button',{name:'Edit details'}).click();assert.match(await p.getByLabel('What would you like to explore?').inputValue(),/Synthetic test/);
 await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.ok(await trigger.evaluate(e=>document.activeElement===e));
 await trigger.click();assert.match(await p.getByLabel('What would you like to explore?').inputValue(),/Synthetic test/);
 await p.getByRole('button',{name:'Review enquiry'}).click();const compose=p.getByRole('link',{name:'Open email app'});const emailUrl=new URL(await compose.getAttribute('href'));assert.equal(emailUrl.pathname,'digital@vitaflexbusinessgroup.com');assert.match(emailUrl.searchParams.get('body'),/Synthetic test/);assert.ok(!/demo|preview only|not been sent/i.test(await dialog.textContent()));
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);assert.deepEqual(outbound,[]);
 await p.getByRole('button',{name:'Close contact panel'}).click();await p.reload();await trigger.click();await p.getByRole('button',{name:'Continue',exact:true}).click();assert.equal(await p.getByLabel('Your name',{exact:true}).inputValue(),'');
 console.log('PASS contact '+width+'px: contextual topic, validation, safe review, back, Escape/focus, draft reopen, department email composition, no POST, reload clears data, no overflow/errors.');await p.close();
}}finally{await browser.close();}
