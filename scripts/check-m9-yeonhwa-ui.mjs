import {registerAndVerify} from './m10-mailbox.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {serviceControl} from './service-ui-controls.mjs';

const origin=process.env.SASA_TEST_ORIGIN??'http://127.0.0.1:4341';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
try {
 for(const mobile of [false,true]){
  const context=await browser.newContext({locale:'ko-KR',viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
  try{
   const page=await context.newPage();
   page.setDefaultTimeout(20000);
   await page.goto(origin);
   await page.locator('[data-locale=ko]').click();
   await page.locator('.enter-temple').click();
   await page.locator('.entry-overlay').waitFor({state:'detached',timeout:60000});
   if(await page.locator('#guide-free').isVisible())await page.locator('#guide-free').click();
   await serviceControl(page,'#offering-open');
   const drawer=page.locator('#offering-drawer');
   await drawer.getByRole('button',{name:/^봉헌초 ·/}).click();
   await drawer.locator('.fixture-group:enabled').first().click();
   await drawer.locator('.fixture-seat-map [data-slot]:enabled').first().click();
   const slot=await drawer.locator('select[name=slot]').inputValue();
   assert(slot);
   await drawer.locator('textarea').fill('M9 시험 화면 검수');
   await drawer.getByRole('button',{name:'신청 내용 확인'}).click();
   await drawer.getByText('3 연화',{exact:true}).waitFor();
   await drawer.getByRole('button',{name:'이 자리에 예약'}).click();
   const login=page.locator('.account-panel[open] .password-login');
   await page.getByRole('heading',{name:'봉헌 예약을 위한 로그인'}).waitFor();
   await registerAndVerify(page,login,randomUUID()+'@example.test',randomUUID());
   const confirm=drawer.getByRole('button',{name:'연화로 봉헌하기'});
   const charge=drawer.getByRole('button',{name:/부족한.*채우기/});
   await charge.waitFor();
   assert(await confirm.isHidden());
   await charge.click();
   assert.equal(await drawer.locator('.yeonhwa-charge select').inputValue(),'yeonhwa-7');
   const via=(endpoint)=>page.waitForResponse(response=>response.url().endsWith(endpoint));
   const credit=via('/yeonhwa/test-charge');
   await drawer.getByRole('button',{name:'시험 충전하기'}).click();
   assert.equal((await (await credit).json()).balance,7);
   await drawer.getByText(/사용 후 잔액.*4 연화/).waitFor();
   const installation=via('/trade/yeonhwa-install');
   await confirm.click();
   assert.equal((await (await installation).json()).balance,4);
   await drawer.getByText(/연화 차감 및 봉헌 설치 완료/).waitFor();
   const items=(await (await page.request.get(origin+'/api/service/me/offerings')).json()).items;
   assert(items.some(item=>item.slotId===slot&&item.status==='installed'&&item.amountYeonhwa===3));
   await page.locator('#offering-close').click();
   await serviceControl(page,'#service-account');
   await page.locator('.account-panel[open]').getByRole('heading',{name:/보유 연화.*4 연화/}).waitFor();
   console.log('PASS browser '+(mobile?'390px touch':'1440px desktop')+' signup → same reservation → trial credit → installation → wallet');
  }finally{await context.close();}
 }
}finally{await browser.close();}
