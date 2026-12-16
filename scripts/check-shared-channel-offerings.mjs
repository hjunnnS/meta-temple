import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import pg from 'pg';
import {Client} from 'colyseus.js';
import {CONTRACT} from '../server/colyseus/contract.mjs';
import {launchBrowser} from './browser.mjs';
import {exposeScene} from './trial-helpers.mjs';
import {serviceControl} from './service-ui-controls.mjs';
import {verificationToken,verificationUrl} from './m10-mailbox.mjs';
import {databaseSettings} from '../server/service/runtime-config.mjs';

const origin=process.env.SASA_TEST_ORIGIN??'http://127.0.0.1:4346';
assert.equal(new URL(origin).hostname,'127.0.0.1');
const {connection}=databaseSettings();
assert.equal(connection.database,'temple_channel_qa','Use the isolated channel verification database.');
const browser=await launchBrowser({channel:'chrome'});
const viewers=[],seats=[];
const presenceOrigin=new URL(process.env.SASA_CHANNEL_ORIGIN??'http://127.0.0.1:18849');
assert.equal(presenceOrigin.hostname,'127.0.0.1');
async function api(viewer,path,body,status=200){
 const url=origin+'/api/service/'+path;
 const response=body===undefined?await viewer.page.request.get(url):await viewer.page.request.post(url,{headers:{origin},data:body});
 const data=await response.json();
 assert.equal(response.status(),status,path+' '+(data.error??''));
 return data;
}
async function register(viewer){
 const email=randomUUID()+'@example.test',password=randomUUID();
 await api(viewer,'auth/email-register',{email,password});
 viewer.credentials={email,password};
 const token=verificationToken(await verificationUrl(email));
 await api(viewer,'auth/email-verify',{token});
}
async function openVisitor(mobile,full=false){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile});
 const page=await context.newPage();
 const viewer={context,page,errors:[]};viewers.push(viewer);
 page.on('pageerror',error=>viewer.errors.push(error.message));
 page.setDefaultTimeout(20000);
 await page.addInitScript(()=>window.addEventListener('sasa:population',event=>{
  if(event.detail.count>0)document.documentElement.dataset.testChannel=event.detail.channelId;
 }));
 await register(viewer);
 await page.goto(origin);
 await page.locator('[data-locale=ko]').click();
 await page.locator('.enter-temple').click();
 await page.locator('.entry-overlay').waitFor({state:'detached',timeout:60000});
 if(await page.locator('#guide-free').isVisible())await page.locator('#guide-free').click();
 await page.locator('#online-visitors[data-state='+(full?'full':'online')+']').waitFor();
 return viewer;
}
async function channel(viewer,number){
 const {page}=viewer;
 await page.bringToFront();
 if(!await page.locator('#settings-panel').isVisible())await serviceControl(page,'#settings');
 const picker=page.locator('#settings-panel[open]').getByLabel('방문 채널');
 await picker.locator('option[value="10"]').filter({hasText:/\/50/}).waitFor({state:'attached'});
 assert.equal(await picker.locator('option').count(),10);
 await picker.selectOption(String(number));
 await page.locator('#close-settings').click();
 await page.locator('#online-visitors[data-state=online]').waitFor();
 await page.locator('html[data-test-channel="'+number+'"]').waitFor({state:'attached'});
}
const slots=zone=>'temples/sample:sasa/zones/'+zone+'/slots';
const revision='temples/sample:sasa/slots/revision';
async function state(a,b,zone,id,expected){
 const read=async viewer=>(await api(viewer,slots(zone))).slots.find(slot=>slot.slotId===id);
 const pair=await Promise.all([read(a),read(b)]);
 assert(pair.every(slot=>slot?.status===expected));
 for(const key of ['slotId','position','rotationY','installationId'])assert.deepEqual(pair[0][key],pair[1][key]);
 return pair;
}
async function until(check){
 const end=Date.now()+7000;
 while(!await check()){
  assert(Date.now()<end,'Timed out waiting for an offering state change');
  await wait(110);
 }
}
async function hold(viewer,order){
 await api(viewer,'trade/enter',order,202);
 let active;
 await until(async()=>!!(active=(await api(viewer,'trade/hold')).hold));
 return active;
}
const expirationIds=[];
try{
 const client=new Client(presenceOrigin.origin);
 for(let i=0;i<50;i+=10)await Promise.all(Array.from({length:10},async()=>{
  const session=await fetch(new URL('/presence/session',presenceOrigin),{method:'POST'});
  assert.equal(session.status,201);
  const {token:visitorToken}=await session.json();
  const response=await fetch(new URL('/presence/join',presenceOrigin),{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({position:[0,.245,-65],yaw:0,animation:'idle',channel:1,layoutVersion:CONTRACT.layoutVersion,visitorToken})
  });
  assert.equal(response.status,200);
  const room=await client.consumeSeatReservation(await response.json());
  room.onMessage('snapshot',()=>{});
  seats.push(room);
 }));
 const phone=await openVisitor(true,true);
 await phone.page.locator('#online-visitors summary').click();
 await phone.page.locator('#online-visitors').getByRole('button',{name:'방문 채널'}).click();
 await phone.page.locator('#settings-panel[open] option[value="1"]').filter({hasText:'50/50 · 만석'}).waitFor({state:'attached'});
 await channel(phone,10);
 await Promise.all(seats.map(room=>room.leave()));
 console.log('PASS mobile 51st visitor: full notice and switch to channel 10');
 const desktop=await openVisitor(false);
 await channel(desktop,1);
 for(const {page} of viewers)await exposeScene(page);
 await phone.page.locator('#density').evaluate(select=>{select.value='100';select.dispatchEvent(new Event('change'));});
 // Each browser remains a separate visiting session even though its account uses the same public slot catalogue.
 assert.equal(await desktop.page.locator('#visit-presence-status').getAttribute('data-transport'),'colyseus');
 assert.equal(await phone.page.locator('#visit-presence-status').getAttribute('data-transport'),'colyseus');
 const terms=(await api(desktop,'offers')).offers;
 const zones=[['lantern','Z02'],['votive','Z07'],['wish-plaque','Z08'],['memorial','Z06'],['candle','Z03']];
 const orderFor=async (kind,zone)=>{
  const offer=terms.find(item=>item.kind===kind&&item.days===7);
  const free=(await api(desktop,slots(zone))).slots.filter(item=>item.status==='free');
  const slot=kind==='lantern'?free.at(-1):free[0];
  assert(slot);
  return {offerId:offer.id,revision:offer.revision,slotId:slot.slotId};
 };

 const privateText='비공개 검수 문구';
 const testName='검수이름표';
 const first=await orderFor(...zones[0]);
 const before=(await api(desktop,revision)).revision;
 await Promise.all([api(desktop,'trade/enter',first,202),api(phone,'trade/enter',first,202)]);
 let winners;
 await until(async()=>{
  const status=await Promise.all(viewers.map(viewer=>api(viewer,'trade/hold')));
  if(status.some(item=>item.waiting))return false;
  winners=status.flatMap((item,i)=>item.hold?[viewers[i]]:[]);
  return true;
 });
 assert.equal(winners.length,1);
 await state(desktop,phone,zones[0][1],first.slotId,'reserved');
 await until(async()=>(await api(phone,revision)).revision!==before);
 await api(winners[0],'trade/cancel',{});
 await state(desktop,phone,zones[0][1],first.slotId,'free');

 await api(desktop,'yeonhwa/test-charge',{packageId:'yeonhwa-49',requestId:randomUUID(),revision:1});
 for(const [kind,zone] of zones){
  const order=await orderFor(kind,zone);
  const selected=await hold(desktop,{...order,text:privateText,public:false});
  await state(desktop,phone,zone,order.slotId,'reserved');
  const outcome=await api(desktop,'trade/yeonhwa-install',{holdId:selected.id});
  assert.equal(outcome.status,'installed');
  const [mine,other]=await state(desktop,phone,zone,order.slotId,'occupied');
  assert.equal(mine.owned,true);
  assert.equal(other.owned,false);
  assert.equal(other.text,null);
  assert.equal(other.name,null);
  await api(phone,'shared/'+mine.installationId,undefined,404);
  if(kind==='wish-plaque')assert.equal(mine.text,privateText);
  expirationIds.push({slotId:order.slotId,zone,installationId:mine.installationId});
 }
 const highLantern=expirationIds.find(item=>item.zone==='Z02').slotId;
 assert(Number(highLantern.split(':').at(-1))>=100);
 const flame=expirationIds.find(item=>item.zone==='Z03').slotId;
 async function lanternPosition({page}){
  await page.bringToFront();
  const handle=await page.waitForFunction(id=>{
   for(const mesh of trialScene.meshes){
    if(mesh.metadata?.applicationId===id)return mesh.getAbsolutePosition().asArray();
    const index=mesh.metadata?.applicationIds?.indexOf(id)??-1;
    if(index>=0)return mesh.thinInstanceGetWorldMatrices()[index].getTranslation().asArray();
   }
   return null;
  },highLantern);
  return handle.jsonValue();
 }
 const desktopPosition=await lanternPosition(desktop),phonePosition=await lanternPosition(phone);
 for(let axis=0;axis<3;axis++)assert(Math.abs(desktopPosition[axis]-phonePosition[axis])<.0001);
 for(const {page} of viewers){
  await page.bringToFront();
  await page.waitForFunction(id=>trialScene.meshes.some(mesh=>mesh.name==='offering-flame'&&mesh.metadata?.applicationId===id&&mesh.isEnabled()),flame);
 }
 console.log('PASS shared reservation and installation for all five offerings');
 const balance=await api(desktop,'yeonhwa/wallet');
 assert.equal(balance.balance,22);
 await channel(phone,3);
 for(const {slotId,zone} of expirationIds)await state(desktop,phone,zone,slotId,'occupied');

 const lantern=expirationIds.find(item=>item.zone==='Z02');
 await api(phone,'me/offering-name',{id:lantern.installationId,name:testName,consent:true},404);
 await api(desktop,'me/offering-name',{id:lantern.installationId,name:testName,consent:true});
 assert.equal((await api(phone,'shared/'+lantern.installationId)).name,testName);
 await api(desktop,'me/offering-name',{id:lantern.installationId,name:'',consent:false});
 await api(phone,'shared/'+lantern.installationId,undefined,404);
 assert.equal((await state(desktop,phone,lantern.zone,lantern.slotId,'occupied'))[1].name,null);

 const wish=expirationIds.find(item=>item.zone==='Z08');
 await desktop.page.bringToFront();
 const wishTexture=({slotId,placed})=>{
  const mesh=trialScene.meshes.find(item=>item.metadata?.applicationId===slotId&&item.name==='wooden-wish-tablet');
  return !!mesh&&(mesh.material?.diffuseTexture?.name==='personal-'+slotId)===placed;
 };
 await desktop.page.waitForFunction(wishTexture,{slotId:wish.slotId,placed:true});
 await serviceControl(desktop.page,'#service-account');
 const account=desktop.page.locator('.account-panel[open]');
 await account.locator('[data-logout]').click();
 const login=account.locator('.password-login');
 await login.locator('[name=email]').waitFor();
 const confirmGuest=await state(desktop,phone,wish.zone,wish.slotId,'occupied');
 assert.equal(confirmGuest[0].text,null);
 assert.equal(confirmGuest[0].owned,false);
 await desktop.page.waitForFunction(wishTexture,{slotId:wish.slotId,placed:false});
 await login.locator('[name=email]').fill(phone.credentials.email);
 await login.locator('[name=password]').fill(phone.credentials.password);
 await login.locator('button[type=submit]').click();
 await account.locator('[data-logout]').waitFor();
 assert.equal((await state(desktop,phone,wish.zone,wish.slotId,'occupied'))[0].text,null);
 await desktop.page.waitForFunction(wishTexture,{slotId:wish.slotId,placed:false});
 console.log('PASS five private inscriptions, owner-only name changes, withdrawal, logout and account change');

 const db=new pg.Client(connection);
 await db.connect();
 try{
  const ids=expirationIds.map(item=>item.installationId);
  const update=await db.query("UPDATE installations SET starts_at=now()-interval '2 seconds',ends_at=now()-interval '1 second' WHERE id=ANY($1::uuid[])",[ids]);
  assert.equal(update.rowCount,5);
 }finally{await db.end();}
 for(const {slotId,zone} of expirationIds)await state(desktop,phone,zone,slotId,'free');
 for(const {page} of viewers){
  await page.bringToFront();
  await page.waitForFunction(id=>!trialScene.meshes.some(mesh=>mesh.name==='offering-flame'&&mesh.metadata?.applicationId===id&&mesh.isEnabled()),flame);
 }
 for(const {errors} of viewers)assert.deepEqual(errors,[]);
 console.log('PASS desktop channel 1 and mobile channels 10/3: five identical slots, exclusive reservation, cancellation, installation, ownership and expiry');
}finally{
 await browser.close();
 await Promise.allSettled(seats.filter(room=>room.connection.isOpen).map(room=>room.leave()));
}
