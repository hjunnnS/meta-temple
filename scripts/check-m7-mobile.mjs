import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {serviceControl} from './service-ui-controls.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
try{
 const page=await browser.newPage({locale:'ko-KR',viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(15000);
 const click=id=>page.locator(id).click();
 await page.goto('http://127.0.0.1:4341');
 await click('[data-locale=ko]');await click('.enter-temple');
 await page.locator('.entry-overlay').waitFor({state:'detached',timeout:60000});
 await serviceControl(page,'#guide-open');
 await click('#guide-picker-free');
 await click('#practice-open');await click('#practice-meditate');
 await click('#public-practice-return');
 assert.equal(await page.locator('.account-panel[open]').count(),0);
 console.log('PASS guest guide and meditation');
 await serviceControl(page,'#service-account');
 const username='qa_'+randomUUID().slice(0,8);
 const panel=page.locator('.account-panel[open]');
 let code;
 for(const mode of ['register','recover']){
  await panel.locator('[data-mode='+mode+']').click();
  await panel.locator('[name=username]').fill(username);
  if(code)await panel.locator('[name=code]').fill(code);
  const secret=randomUUID();
  for(const name of ['password','repeat'])await panel.locator('[name='+name+']').fill(secret);
  await panel.locator('[type=submit]').click();
  await panel.locator('code').waitFor();
  const next=await panel.locator('code').innerText();
  assert(next&&next!==code);
  code=next;
  await panel.locator('[data-done]').click();
  await panel.locator('[data-logout]').click();
  await panel.locator('[name=username]').waitFor();
  assert.equal(await panel.locator('code').textContent(),'');
 }
 console.log('PASS mobile registration, recovery, code rotation and logout');
}finally{await browser.close();}
