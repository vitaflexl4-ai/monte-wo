// MONTE WO web app (public/app/web/ — the Expo/React Native app exported for the browser): does it actually
// run? Serves public/ from a throwaway static server, loads /app/web/ in Playwright Chromium on a phone-sized
// and a desktop viewport, opens on the athlete-first Home and walks the four primary tabs, checks the
// manifest, waits for the service worker and reloads OFFLINE. No backend is running: account backup must
// remain device-only.
// Needs a Playwright Chromium (`npx playwright install chromium`); CI runs it, the sandbox may not have it.
// Failures are also emitted as GitHub `::error` annotations because job logs are not always reachable.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createReadStream, existsSync, statSync, mkdirSync, readFileSync} from 'node:fs';
import {join, extname, normalize} from 'node:path';

const ROOT=new URL('../public/',import.meta.url).pathname;
const APP_SHELL_ROUTES=new Set(readFileSync(join(ROOT,'_redirects'),'utf8').split(/\r?\n/).map(line=>line.trim().split(/\s+/)).filter(([,destination,status])=>destination==='/app/web/'&&status==='200').map(([source])=>source));
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.ico':'image/x-icon','.txt':'text/plain'};
const server=createServer((req,res)=>{
 let path=decodeURIComponent(new URL(req.url,'http://x').pathname);
 const requestPath=path;
 if(path.endsWith('/'))path+='index.html';
 let file=normalize(join(ROOT,path));
 if(!existsSync(file)&&APP_SHELL_ROUTES.has(requestPath))file=join(ROOT,'app/web/index.html');
 if(!file.startsWith(ROOT)||!existsSync(file)||!statSync(file).isFile()){res.writeHead(404,{'Content-Type':'text/plain'});res.end('not found');return;}
 res.writeHead(200,{'Content-Type':TYPES[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const APP=base+'/app/web/';
mkdirSync(new URL('../test-results/',import.meta.url),{recursive:true});
const shot=name=>new URL('../test-results/webapp-'+name+'.png',import.meta.url).pathname;
const browser=await chromium.launch();
const problems=[];let step='start';
const watch=page=>{page.on('pageerror',e=>problems.push('pageerror: '+e.message));page.on('console',m=>{if(m.type()==='error')problems.push('console: '+m.text())});
 page.on('response',r=>{const u=new URL(r.url());if(u.origin===base&&r.status()>=400&&!u.pathname.startsWith('/api/'))problems.push(`${r.status()} ${u.pathname}`)});};
const settle=()=>new Promise(r=>setTimeout(r,400));
const withTimeout=(promise,ms,what)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error(what+' timed out after '+ms+'ms')),ms))]);
const annotate=(title,text)=>console.log(`::error title=${title}::${String(text).replace(/\r?\n/g,' ').slice(0,900)}`);
try{
 // 1. Phone-sized: the real rebuild app opens directly on the athlete Home, with no onboarding gate.
 step='mobile: load';
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const page=await mobile.newPage();watch(page);
 const res=await page.goto(APP,{waitUntil:'load'});assert.equal(res.status(),200);
 step='mobile: app mounts';
 await page.waitForFunction(()=>document.getElementById('root')?.childElementCount>0,null,{timeout:45000});
 await page.waitForFunction(()=>!document.getElementById('mw-splash'),null,{timeout:10000});
 assert.match(await page.title(),/MONTE WO|Monte Wo|Workout/i);
 step='mobile: athlete home screen';
 await page.getByText('YOUR CLIMB',{exact:true}).waitFor({timeout:20000});
 await page.getByRole('button',{name:/START TRAINING/}).waitFor({timeout:10000});
 const tabs=['Home','Train','Explore','Profile'];
 const tabOf=name=>page.getByRole('tab',{name:new RegExp('^'+name)});
 for(const tab of tabs)await tabOf(tab).waitFor({timeout:20000});
 assert.equal(await tabOf('Home').getAttribute('aria-selected'),'true','Home is the initial tab');
 await page.screenshot({path:shot('home')});
 // 2. Walk every real tab in the rebuilt app; Profile must honestly stay device-only without a backend.
 for(const tab of tabs.slice(1)){step='mobile: tab '+tab;await tabOf(tab).click();await settle();
  assert.equal(await tabOf(tab).getAttribute('aria-selected'),'true',tab+' tab becomes selected');}
 step='mobile: profile account state';
 await page.getByText('Optional cloud backup',{exact:true}).waitFor({timeout:20000});
 // Baked-in config is legitimate: the honest unauthenticated surface is either the device-only
 // tag (no backend configured) or the sign-in form (backend configured, nobody signed in).
 const deviceOnly=page.getByText('DEVICE ONLY',{exact:true});
 const signInEmail=page.getByRole('textbox',{name:'Email',exact:true});
 if(!(await deviceOnly.waitFor({timeout:5000}).then(()=>true,()=>false))) await signInEmail.waitFor({timeout:20000});
 assert.ok((await deviceOnly.count())||(await signInEmail.count()),'Profile shows the device-only tag or the sign-in form');
 await page.screenshot({path:shot('profile')});
 // No backend here: nothing may look signed in or synced.
 const text=await page.evaluate(()=>document.body.innerText);
 // The app may SAY "earn a verified rank" (an invitation) — what it must never do is display one. So look for a
 // represented STATE: a signed-in identity, an awarded badge, an official rank. Ordinary invitations pass.
 const claims=text.match(/Signed in as|RANK AWARDED|Official rank awarded|verified athlete|PROVISIONAL \(SELF/,);
 assert.equal(claims,null,'no fabricated account or rank state (matched: '+JSON.stringify(claims)+')');
 // A rank badge rendered as its own element would read exactly "Verified rank" — that is an award, not an invitation.
 const badge=await page.evaluate(()=>[...document.querySelectorAll('*')]
   .filter(e=>!e.children.length&&/^(Verified|Official) rank$/i.test((e.textContent||'').trim()))
   .map(e=>e.textContent.trim()));
 assert.deepEqual(badge,[],'no rank badge presented as earned (found: '+JSON.stringify(badge)+')');
 // 3. Installability inputs: manifest and icons resolve from the app document.
 step='mobile: manifest';
 const manifest=await page.request.get(APP+'manifest.webmanifest');assert.equal(manifest.status(),200);
 const m=await manifest.json();assert.equal(m.display,'standalone');assert.equal(m.start_url,'./');
 for(const icon of m.icons)assert.equal((await page.request.get(base+icon.src)).status(),200,icon.src);
 const linked=await page.evaluate(()=>document.querySelector('link[rel="manifest"]')?.href);assert.equal(linked,APP+'manifest.webmanifest');
 // 4. Service worker scoped to the app directory becomes active, then the app opens OFFLINE.
 step='mobile: service worker';
 const scope=await withTimeout(page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;return reg.scope}),30000,'navigator.serviceWorker.ready');
 assert.equal(scope,APP,'worker scope = the app directory only');
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:15000}).catch(()=>{});
 step='mobile: offline reload';
 await mobile.setOffline(true);
 const offline=await page.goto(APP,{waitUntil:'load'});assert.ok(offline&&offline.status()===200,'offline navigation served by the app worker');
 await page.waitForFunction(()=>document.getElementById('root')?.childElementCount>0,null,{timeout:45000});
 // After the local-first app has loaded once, an offline reload must still open on a working athlete Home
 // and reach the Train screen — never strand the user at the splash or a blank browser page.
 await page.getByText('YOUR CLIMB',{exact:true}).waitFor({timeout:25000});
 await tabOf('Train').click();
 await page.getByText('Planned Workout',{exact:true}).waitFor({timeout:25000});
 await page.getByRole('button',{name:/Start Empty Workout/}).waitFor({timeout:10000});
 await page.screenshot({path:shot('offline')});
 await mobile.setOffline(false);
 await mobile.close();
 // 5. Desktop viewport: same bundle, still renders.
 step='desktop: load';
 const desktop=await browser.newContext({viewport:{width:1366,height:800}});
 const wide=await desktop.newPage();watch(wide);
 assert.equal((await wide.goto(APP,{waitUntil:'load'})).status(),200);
 await wide.waitForFunction(()=>document.getElementById('root')?.childElementCount>0,null,{timeout:45000});
 await wide.getByText('YOUR CLIMB',{exact:true}).waitFor({timeout:20000});
 await wide.getByRole('tab',{name:/^Profile/}).waitFor({timeout:20000});
 await wide.screenshot({path:shot('desktop')});
 await desktop.close();
 // Offline reloads legitimately log failed fetches for /api/* and out-of-scope icons; anything else is a defect.
 step='defects';
 const defects=problems.filter(p=>!/\/api\/|net::ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(p));
 assert.deepEqual(defects,[],'no page errors, console errors or broken same-origin files');
 console.log('Web app browser smoke test passed: athlete Home + four tabs, device-only Profile, manifest + icons, worker scope '+scope+', offline reload, desktop. Screenshots in test-results/webapp-*.png');
}catch(error){
 annotate('web app browser test failed at step: '+step,error && error.message || error);
 if(problems.length)annotate('web app browser test — page problems',problems.slice(0,12).join(' | '));
 throw error;
}finally{await browser.close();server.close();}
