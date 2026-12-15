import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {exposeScene} from './trial-helpers.mjs';
import {serviceControl} from './service-ui-controls.mjs';
import {verificationUrl} from './m10-mailbox.mjs';
const origin=process.env.SASA_TEST_ORIGIN??'http://127.0.0.1:4341';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
try{
 for(const mobile of (process.env.SASA_TOUCH_ONLY==='1'?[true]:[false,true])){
  const context=await browser.newContext({locale:'ko-KR',viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
  try{
   const page=await context.newPage();
   page.setDefaultTimeout(20000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin);
   await page.locator('[data-locale=ko]').click();
   await page.locator('.enter-temple').click();
   await page.locator('.entry-overlay').waitFor({state:'detached',timeout:60000});
   if(await page.locator('#guide-free').isVisible())await page.locator('#guide-free').click();
   await serviceControl(page,'#offering-open');
   await page.locator('#offering-close').click();
   await exposeScene(page);
   const props=await page.evaluate(()=>[...new Set(trialScene.meshes.map(m=>m.metadata?.receptionProduct).filter(Boolean))]);
   assert.deepEqual(props.sort(),['candle','lantern','memorial','plaque','votive']);
   const pose=await page.evaluate(()=>{
    return {relocated:Math.abs(trialScene.getTransformNodeByName('visitor').position.x)>15};
   });
   assert(pose.relocated);
   await page.locator('#place').evaluate(select=>{select.value='wide';select.dispatchEvent(new Event('change'));});
   await page.evaluate(()=>{
    const scene=trialScene,mesh=scene.getMeshByName('office-display-lantern'),camera=scene.activeCamera;
    const target=mesh.getAbsolutePosition().clone(),Vec=target.constructor;
    camera.setTarget(target);
    camera.setPosition(target.add(new Vec(0,.45,3)));
   });
   if(!mobile&&process.env.SASA_OFFICE_SCREENSHOT){
    await page.evaluate(()=>{
     const scene=trialScene,position=scene.getMeshByName('office-display-plaque').position.clone();
     const camera=scene.activeCamera,target=position.clone();target.y=1.15;
     camera.setTarget(target);position.y=1.85;position.z+=4.6;camera.setPosition(position);
    });
    await page.waitForTimeout(400);
    await page.screenshot({path:process.env.SASA_OFFICE_SCREENSHOT});
    await page.evaluate(()=>{
     const scene=trialScene,camera=scene.activeCamera,target=scene.getMeshByName('office-display-lantern').getAbsolutePosition().clone();
     camera.setTarget(target);const eye=target.clone();eye.y+=.45;eye.z+=3;camera.setPosition(eye);
    });
   }
   await page.waitForTimeout(500);
   const point=await page.evaluate(()=>{
    const scene=trialScene,camera=scene.activeCamera,mesh=scene.getMeshByName('office-display-lantern');
    const target=mesh.getAbsolutePosition(),Vec=target.constructor;
    const engine=scene.getEngine(),rect=document.querySelector('#world').getBoundingClientRect();
    const screen=Vec.Project(target,camera.getWorldMatrix().constructor.Identity(),scene.getTransformMatrix(),camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight()));
    const x=screen.x*rect.width/engine.getRenderWidth(),y=screen.y*rect.height/engine.getRenderHeight();
    const pick=scene.pick(x,y,m=>m.isEnabled()&&m.isVisible&&m.isPickable);
    return {x:rect.x+x,y:rect.y+y,kind:pick?.pickedMesh?.metadata?.receptionProduct,hit:pick?.pickedMesh?.name};
   });
   assert.equal(point.kind,'lantern',JSON.stringify(point));
   if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
   const drawer=page.locator('#offering-drawer');
   await drawer.getByRole('heading',{name:/연등 · 시험 상품/}).waitFor();
   const pickRow=()=>drawer.locator('.lantern-plan button:enabled').first().click();
   const pickSeat=async()=>{
    const seat=drawer.locator('.lantern-seats button:enabled').first();
    const id=await seat.getAttribute('data-slot');
    await seat.click();
    return id;
   };
   // The unrelated votive request must not lock either lantern map.
   await page.route('**/zones/Z10/slots',route=>route.fulfill({status:503,body:'{}'}));
   await page.waitForTimeout(2600);
   await pickRow();
   assert.match(await pickSeat(),/^sample:Z02:/);
   await drawer.locator('select[name=offering-place]').selectOption('Z09');
   await drawer.getByRole('heading',{name:'대웅전 천장 연등 배치도'}).waitFor();
   await page.waitForTimeout(2600);
   await pickRow();
   const position=await pickSeat();
   assert.match(position,/^sample:Z09:/);
   await drawer.locator('.offer-selection .lantern-seat-icon').waitFor();
   if(!mobile&&process.env.SASA_MAP_SCREENSHOT){
    await drawer.getByRole('button',{name:'자리 바꾸기'}).click();
    await drawer.locator('.lantern-seats button[aria-pressed=true]').scrollIntoViewIfNeeded();
    await page.screenshot({path:process.env.SASA_MAP_SCREENSHOT});
   }
   await drawer.locator('textarea').fill('시험 봉헌');
   await drawer.getByRole('button',{name:'신청 내용 확인'}).click();
   await drawer.getByRole('button',{name:'이 자리에 예약'}).click();
   const login=page.locator('.account-panel[open] .password-login');
   await login.locator('[data-mode=register]').click();
   const email=randomUUID()+'@example.test',password=randomUUID();
   await login.locator('[name=email]').fill(email);
   await login.locator('[name=password]').fill(password);
   await login.locator('[name=repeat]').fill(password);
   await login.locator('[type=submit]').click();
   await login.locator('[data-done]').click();
   await login.locator('[data-email-confirm]').waitFor();
   const mailTab=await context.newPage();
   await mailTab.goto((await verificationUrl(email)).href);
   const verified=mailTab.waitForResponse(r=>r.url().endsWith('/auth/email-verify'));
   await mailTab.getByRole('button',{name:'이메일 인증'}).click();
   assert((await verified).ok());
   await mailTab.close();
   if(await login.locator('[data-email-confirm]').isVisible())await login.locator('[data-email-confirm]').click();
   await drawer.getByRole('button',{name:/부족한.*채우기/}).click();
   await drawer.getByRole('button',{name:'시험 충전하기'}).click();
   const confirm=drawer.getByRole('button',{name:'연화로 봉헌하기'});
   await confirm.click();
   await drawer.getByText('연화 차감 및 봉헌 설치 완료',{exact:false}).waitFor();
   const items=(await (await page.request.get(origin+'/api/service/me/offerings')).json()).items;
   assert(items.some(i=>i.slotId===position&&i.status==='installed'));
   await page.locator('#offering-close').click();
   await serviceControl(page,'#service-account');
   const account=page.locator('.account-panel[open]');
   await account.locator('summary').first().click();
   await account.locator('[name=displayName]').fill('검수 이름');
   await account.getByLabel('이름표 공개에 동의').check();
   const save=page.waitForResponse(r=>r.url().endsWith('/me/offering-name'));
   await account.getByRole('button',{name:'이름표 저장'}).click();
   assert((await save).ok());
   assert.deepEqual(errors,[]);
   console.log('PASS '+(mobile?'mobile touch':'desktop click')+' office showcase → email verification → hall installation → owner name');
  }finally{await context.close();}
 }
}finally{await browser.close();}
