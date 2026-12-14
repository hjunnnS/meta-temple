import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {go} from './trial-helpers.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
try{
 const page=await browser.newPage({locale:'ko-KR',viewport:{width:1440,height:900}});
 page.setDefaultTimeout(15000);
 const click=selector=>page.locator(selector).click();
 await page.goto('http://127.0.0.1:4341');
 await click('[data-locale=ko]');
 await click('.enter-temple');
 await page.locator('.entry-overlay').waitFor({state:'detached',timeout:60000});
 if(await page.locator('#guide-free').isVisible())await click('#guide-free');
 await go(page,'daeung');
 await click('#practice-open');
 const start=page.waitForResponse(r=>r.url().endsWith('/practice/start'));
 await click('#practice-108');
 assert.equal((await start).status(),200);
 await page.waitForFunction(()=>Number(document.querySelector('#bow-count')?.dataset.count)>=1);
 await click('#public-practice-return');
 console.log('PASS guest automatic bows');
 const credentials={username:'qa_'+randomUUID().slice(0,8),password:randomUUID()};
 assert.equal((await browser.newContext().then(c=>c.request.post('http://127.0.0.1:4341/api/service/auth/register',{headers:{origin:'http://127.0.0.1:4341'},data:credentials}))).status(),200);
 for(const gate of ['tree','tea','rear','west']){
  await go(page,gate==='tree'?'private':'private-'+gate);
  const action='#private-gate-action[data-entry='+gate+']';
  await click(action);
  const panel=page.locator('.account-panel[open]');
  await panel.locator('[data-close]').click();
  await click(action);
  for(const [name,value] of Object.entries(credentials))await panel.locator('[name='+name+']').fill(value);
  await panel.locator('[type=submit]').click();
  await page.locator('body.in-private-room #private-room-controls[data-entry='+gate+']').waitFor({state:'attached'});
  await click('#private-menu-open');await click('#private-room-exit');
  await page.locator(action).waitFor();
  await click(action);
  await page.locator('body.in-private-room').waitFor({state:'attached'});
  await click('#private-menu-open');await click('#private-room-exit');
  await page.locator(action).waitFor();
  assert.equal((await page.request.post('http://127.0.0.1:4341/api/service/logout',{headers:{origin:'http://127.0.0.1:4341'},data:{}})).status(),200);
  console.log('PASS cancel, resume, reenter',gate);
 }
}finally{await browser.close();}
