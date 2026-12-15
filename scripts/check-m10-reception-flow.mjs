import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {exposeScene,go} from './trial-helpers.mjs';
import {serviceControl} from './service-ui-controls.mjs';
import {registerAndVerify} from './m10-mailbox.mjs';

const {chromium,devices,webkit}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const safari=process.env.SASA_WEBKIT==='1';
const browser=await (safari?webkit.launch():chromium.launch({channel:'chrome',args:['--enable-gpu']}));
const origin=process.env.SASA_TEST_ORIGIN??'http://127.0.0.1:4341';
try{
 for(const mobile of (safari?[true]:process.env.SASA_DESKTOP_ONLY==='1'?[false]:[false,true])){
  const context=await browser.newContext({...(safari?devices['iPhone 14 Pro']:{}),locale:'ko-KR',viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
  try{
   const page=await context.newPage();
   page.setDefaultTimeout(18000);
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   let reservationRequests=0;
   page.on('request',req=>{if(req.url().endsWith('/trade/enter'))reservationRequests++;});
   await page.route('**/community/project',route=>route.fulfill({json:{id:'test',trial:true,title:'칠층석탑 건립',goal:100000,total:50000,stage:'building',participants:2,donors:[]}}));
   await page.goto(origin);
   await page.locator('[data-locale=ko]').click();
   await page.locator('.enter-temple').click();
   await page.locator('.entry-overlay').waitFor({state:'detached',timeout:60000});
   const welcome=page.locator('#guide-welcome');
   await welcome.waitFor();
   const started=Date.now();
   if(mobile){
    await page.locator('#guide-with-monk').focus();
    await page.waitForTimeout(5300);
    assert(await welcome.isVisible());
    await page.locator('#world').focus();
   }
   await welcome.waitFor({state:'hidden',timeout:10000});
   assert(Date.now()-started>4000);
   const firstHall=page.locator('#first-hall-shortcut');
   await firstHall.waitFor();
   await firstHall.getByRole('button',{name:/대웅전/}).click();
   await firstHall.waitFor({state:'hidden'});
   const presence=page.locator('#online-visitors');
   await page.locator('#online-visitors[data-state=online]').waitFor();
   await context.setOffline(true);
   await page.locator('#online-visitors[data-state=connecting]').waitFor();
   await page.locator('#online-visitors[data-state=waiting]').waitFor({timeout:12000});
   assert.equal(await presence.locator('summary span').innerText(),'공동 방문');
   await presence.locator('summary').click();
   await presence.getByText(/사찰 탐방과 수행은 계속/).waitFor();
   await presence.locator('summary').click();
   await context.setOffline(false);
   await page.locator('#online-visitors[data-state=online]').waitFor();
   await serviceControl(page,'#guide-open');
   const guide=page.locator('#guide-picker[open]');
   await guide.waitFor();
   if(!mobile)await page.waitForTimeout(5300);
   assert(await guide.isVisible());
   await guide.locator('#guide-picker-free').click();

   await serviceControl(page,'#offering-open');
   const drawer=page.locator('#offering-drawer');
   for(const [kind,zone] of [['연등','Z02'],['인등','Z07'],['소원패','Z08'],['추모등','Z06'],['봉헌초','Z03']]){
    await drawer.getByRole('button',{name:new RegExp('^'+kind+' ·')}).click();
    const map=drawer.locator('.offering-slot-map');
    await map.waitFor();
    assert.equal(await map.getAttribute('data-zone'),zone);
    const group=map.locator('[data-row]:enabled').first();
    if(await map.locator('[data-row]').count())await group.click();
    const seat=map.locator('[data-slot]:enabled').first();
    const slot=await seat.getAttribute('data-slot');
    assert.match(slot,new RegExp('^sample:'+zone+':'));
    assert(await seat.locator('.fixture-seat-icon').isVisible());
    await seat.click();
    assert.equal(await map.locator('[data-slot][aria-pressed=true]').count(),1);
    assert.equal(await map.locator('[data-slot][aria-pressed=true] small').innerText(),'선택한 자리');
    await drawer.locator('.offer-selection .fixture-seat-icon').waitFor();
    await drawer.getByRole('button',{name:'자리 바꾸기'}).click();
    const selected=map.locator('[data-slot][aria-pressed=true]');
    await selected.waitFor();
    assert.equal(await selected.getAttribute('data-slot'),slot);
    await selected.click();
    await drawer.locator('textarea').fill('돌아가도 남는 문구');
    await drawer.getByLabel('문구 공개에 동의').check();
    await drawer.getByRole('button',{name:'신청 내용 확인'}).click();
    await drawer.locator('.offer-summary').waitFor();
    if(mobile)await page.goBack();
    else await drawer.locator('.offering-heading .service-back').click();
    assert.equal(await drawer.locator('textarea').inputValue(),'돌아가도 남는 문구');
    assert(await drawer.getByLabel('문구 공개에 동의').isChecked());
    assert.equal(await drawer.locator('select[name=slot]').inputValue(),slot);
    await drawer.locator('.offering-heading .service-back').click();
    await drawer.getByRole('button',{name:new RegExp('^'+kind+' ·')}).waitFor();
   }
   assert.equal(reservationRequests,0);
   await drawer.locator('#offering-close').click();
   await drawer.waitFor({state:'hidden'});
   console.log('PASS '+(mobile?'mobile browser back and paused guide timer':'desktop back and guide timer')+' plus five illustrated offering maps');

   await go(page,'community');
   await exposeScene(page);
   const sign=await page.evaluate(()=>{
    const scene=trialScene,stand=scene.getTransformNodeByName('community-sign-stand');
    const footings=scene.meshes.filter(m=>m.name==='community-sign-footing');
    return {footingY:footings.map(m=>{m.computeWorldMatrix(true);return m.getBoundingInfo().boundingBox.minimumWorld.y;}),
     belongs:scene.getMeshByName('community-project-board').parent===stand};
   });
   if(!mobile&&process.env.SASA_BOARD_SCREENSHOT){
    await page.locator('#place').evaluate(select=>{select.value='wide';select.dispatchEvent(new Event('change'));});
    await page.evaluate(()=>{
     const scene=trialScene,board=scene.getMeshByName('community-project-board'),camera=scene.activeCamera;
     const target=board.getAbsolutePosition().clone(),eye=target.clone();
     eye.x+=2.4;eye.y+=1.15;eye.z-=5;
     camera.setTarget(target);camera.setPosition(eye);
    });
    await page.waitForTimeout(500);
    await page.screenshot({path:process.env.SASA_BOARD_SCREENSHOT});
    await go(page,'community');
   }
   assert(sign.belongs);
   assert(sign.footingY.length===2&&sign.footingY.every(y=>y>=0&&y<.05));
   await page.locator('#community-open').click();
   await page.locator('#community-dialog[open] #community-build-status').filter({hasText:'60%'}).waitFor();
   await page.locator('#community-dialog[open]').getByRole('button',{name:'닫기',exact:true}).click();

   await go(page,'tea');
   await page.locator('#tea-break[data-phase=idle] #tea-order-open').waitFor();
   assert(await page.locator('#tea-stand').isHidden());
   const chair=await page.evaluate(()=>{
    const scene=trialScene,engine=scene.getEngine(),camera=scene.activeCamera;
    const canvas=document.querySelector('#world'),rect=canvas.getBoundingClientRect();
    const viewport=camera.viewport.toGlobal(engine.getRenderWidth(),engine.getRenderHeight());
    const chairs=scene.meshes.filter(mesh=>Number.isInteger(mesh.metadata?.teaSeatIndex));
    for(const mesh of chairs){
     const position=mesh.position;
     const occupied=scene.transformNodes.some(node=>node.isEnabled()&&(node.metadata?.presencePeer||node.metadata?.ambientVisitor)&&Math.hypot(node.position.x-position.x,node.position.z-position.z)<.45);
     if(occupied)continue;
     const Vector=position.constructor,Matrix=mesh.getWorldMatrix().constructor;
     for(const offset of [[0,.25,0],[0,.36,0],[.25,.25,0],[-.25,.25,0],[0,.06,0]]){
      const point=Vector.Project(position.add(new Vector(...offset)),Matrix.Identity(),scene.getTransformMatrix(),viewport);
      const x=point.x*rect.width/engine.getRenderWidth(),y=point.y*rect.height/engine.getRenderHeight();
      if(document.elementFromPoint(rect.x+x,rect.y+y)!==canvas)continue;
      const pick=scene.pick(x,y,m=>m.isEnabled()&&(m.isVisible||Number.isInteger(m.metadata?.teaSeatIndex))&&m.isPickable);
      if(pick.pickedMesh===mesh)return {x:rect.x+x,y:rect.y+y};
     }
    }
    return null;
   });
   assert(chair,'An available chair should be visible and tappable at the map arrival');
   if(mobile)await page.touchscreen.tap(chair.x,chair.y);else await page.mouse.click(chair.x,chair.y);
   await page.locator('#tea-break[data-phase=seated]').waitFor();
   assert(await page.locator('#tea-order-dialog').isHidden());
   await page.locator('#tea-stand').click();
   await page.locator('#tea-break[data-phase=idle]').waitFor();
   await page.locator('#tea-order-open').click();
   await page.locator('#tea-order-dialog[open]').waitFor();
   await page.locator('#tea-order-close').click();
   await page.locator('#spaces-open').click();
   const map=page.locator('#spaces-panel');
   await map.locator('[data-map-group=facilities]').click();
   const entries=map.locator('.map-room-entries');
   if(await entries.getAttribute('open')===null)await entries.locator('summary').click();
   const nearest=entries.locator('button').first();
   assert.match(await nearest.innerText(),/가장 가까운 입구/);
   await nearest.click();
   if(mobile){
    const layout=await map.locator('.service-place-detail>button').evaluate(button=>({bottom:button.getBoundingClientRect().bottom,height:innerHeight,scrolling:!!button.closest('.service-map-layout')}));
    assert(layout.bottom<=layout.height&&!layout.scrolling);
    await page.setViewportSize({width:844,height:390});
    await page.waitForFunction(()=>{const button=document.querySelector('#spaces-panel .service-place-detail>button');return button.getBoundingClientRect().bottom<=innerHeight&&!button.closest('.service-map-layout');});
    await page.setViewportSize({width:390,height:844});
   }
   await page.keyboard.press('Escape');
   await go(page,'private');
   const gate=page.locator('#private-gate-action');
   await gate.filter({hasText:'시간과 공간의 소원방 입장'}).waitFor();
   await gate.click();
   const login=page.locator('.account-panel[open] .password-login');
   await page.getByRole('heading',{name:'소원방 입장을 위한 로그인'}).waitFor();
   await registerAndVerify(page,login,randomUUID()+'@example.test',randomUUID());
   await page.locator('#private-room-controls strong').filter({hasText:'시간과 공간의 소원방'}).waitFor();
   const overflow=await gate.evaluate(el=>el.scrollWidth>el.clientWidth);
   assert(!overflow);
   await page.locator('#private-menu-open').click();
   await page.locator('#private-room-menu[open]').getByRole('heading',{name:'시간과 공간의 소원방'}).waitFor();
   await page.keyboard.press('Escape');
   await page.locator('#private-room-quick-exit').click();
   await gate.waitFor();
   if(!mobile){
    for(const [place,entry] of [['private-tea','tea'],['private-rear','rear'],['private-west','west']]){
     await go(page,place);
     const sameGate=gate.filter({hasText:'시간과 공간의 소원방 입장'});
     await sameGate.click();
     await page.locator('#private-room-controls[data-entry='+entry+'] strong').filter({hasText:'시간과 공간의 소원방'}).waitFor();
     await page.locator('#private-menu-open').click();
     await page.locator('#private-room-exit').click();
     await page.locator('#private-gate-action[data-entry='+entry+']').waitFor();
    }
   }
   const sdkDiagnostics=safari?errors.filter(error=>error==="Wrong protocol for WebSocket '[object Object]'"):[];
   assert.deepEqual(errors.filter(error=>!sdkDiagnostics.includes(error)),[]);
   if(sdkDiagnostics.length)console.log('WebKit Colyseus SDK diagnostics:',sdkDiagnostics.length);
   console.log('PASS grounded sign, progress dialog, map CTA and nearest entry, walk-in tea, room login and quick return');
  }finally{await context.close();}
 }
}finally{await browser.close();}
