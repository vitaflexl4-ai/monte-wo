import {chromium} from '@playwright/test';
import {browserOptions} from './browser-config.mjs';
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const base = process.env.TEST_ORIGIN || 'http://localhost:8098';
const out = process.env.NOTEBOOK_SCREENSHOTS || '/tmp/open-notebook-review';
mkdirSync(out, {recursive:true});
const b = await chromium.launch(browserOptions);
const errors = [], report = [];
try {
  for (const [width,height] of [[320,740],[390,844],[600,900],[768,1024],[844,390],[1024,900],[1440,1000],[1920,1080]]) {
    const context = await b.newContext({viewport:{width,height}, reducedMotion:'reduce'});
    const p = await context.newPage();
    p.on('pageerror', e => errors.push(e.message));
    p.on('response', r => { if(r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    assert.equal((await p.goto(base+'/sony/open-notebook/')).status(), 200);
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator('h1').count(),1);
    assert.ok(await p.locator('#notebook-name').isVisible());
    assert.equal(await p.locator('time').count(),0);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.keyboard.press('Tab');
    assert.equal(await p.locator(':focus').getAttribute('class'),'personal-skip');
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => document.activeElement.id),'main');
    if([390,1440].includes(width)) {
      await p.screenshot({path:`${out}/${width}-notebook.png`, fullPage:true});
      await p.goto(base+'/sony/');
      await p.emulateMedia({reducedMotion:'reduce'});
      await p.locator('.continuing-education').scrollIntoViewIfNeeded();
      assert.ok(await p.locator('.continuing-education h4').isVisible());
      await p.screenshot({path:`${out}/${width}-education.png`});
      await p.locator('.notebook-intro').scrollIntoViewIfNeeded();
      await p.screenshot({path:`${out}/${width}-profile-notebook.png`});
      await p.locator('.notebook-intro a').click();
      assert.ok(p.url().endsWith('/sony/open-notebook/'));
    }
    if(process.env.AXE_CORE_PATH) {
      await p.addScriptTag({path:process.env.AXE_CORE_PATH});
      const result = await p.evaluate(() => axe.run(document, {runOnly:{type:'tag', values:['wcag2a','wcag2aa','wcag21aa']}}));
      assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})), [], `Archive accessibility ${width}`);
    }
    // Synthetic renderer content is injected in-memory, never served or saved as a real issue.
    const article = execFileSync('python3', ['-c', "import sys;sys.path[:0]=['scripts','tests'];from test_sony_notebook import fixture;from sony_notebook import validate,render_article;a=validate([fixture(),fixture('test-two','2025-02-01'),fixture('test-three','2025-03-01')]);print(render_article(a[1],a))"], {encoding:'utf8'});
    await p.setContent(article);
    await p.evaluate(() => document.fonts.ready);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await p.locator('h1').count(),1);
    assert.equal(await p.locator('time').getAttribute('datetime'),'2025-02-01');
    await p.locator('a[href="#source-1"]').click();
    assert.ok(await p.locator('#source-1').isVisible());
    assert.equal(await p.locator('.notebook-pagination a').count(),3);
    if(process.env.AXE_CORE_PATH) {
      await p.addScriptTag({path:process.env.AXE_CORE_PATH});
      const result = await p.evaluate(() => axe.run(document, {runOnly:{type:'tag', values:['wcag2a','wcag2aa','wcag21aa']}}));
      assert.deepEqual(result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})), [], `Article accessibility ${width}`);
    }
    report.push({width,height,archive:'pass',articleTemplate:'pass',accessibility:process.env.AXE_CORE_PATH?'pass':'not run'});
    await context.close();
  }
  const context = await b.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
  const p = await context.newPage();
  await p.goto(base+'/sony/open-notebook/');
  assert.ok(await p.locator('#archive').isVisible());
  await p.locator('.notebook-header a[href="/sony/"]').first().click();
  assert.ok(p.url().endsWith('/sony/'));
  assert.ok(await p.locator('.continuing-education').isVisible());
  await context.close();
  assert.deepEqual(errors, []);
  writeFileSync(`${out}/browser-results.json`, JSON.stringify({layouts:report,noJavaScript:'pass',consoleAndHttpErrors:errors}, null, 2)+'\n');
  console.log('PASS: Open Notebook archive and in-memory article template at eight layouts; WCAG checks when configured; keyboard skip, source anchors, article navigation, Sony links and no-JS; no invented public article.');
} finally {await b.close();}
