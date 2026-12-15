import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {verificationUrl,verificationToken} from './m10-mailbox.mjs';

const origin='http://127.0.0.1:4341';
async function api(path,body,cookie='',status=200){
 const r=await fetch(origin+'/api/service/'+path,{
  method:body?'POST':'GET',headers:{origin,cookie,'Content-Type':'application/json'},
  body:body?JSON.stringify(body):undefined
 });
 const data=await r.json();
 assert.equal(r.status,status,path+' '+(data.error??''));
 return {data,cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
async function register(){
 const account={email:randomUUID()+'@example.test',password:randomUUID()};
 const start=await api('auth/email-register',account);
 assert.equal(start.data.verificationRequired,true);
 assert.equal(start.data.signedIn,false);
 assert.equal(start.data.sent,true);
 await api('me',null,start.cookie,401);
 await api('yeonhwa/test-charge',{},start.cookie,401);
 await api('private-room/enter',{},start.cookie,401);
 await api('auth/email-resend',{},start.cookie,429);
 const token=verificationToken(await verificationUrl(account.email));
 await api('auth/email-verify',{token});
 await api('auth/email-verify',{token},'',409);
 assert.equal((await api('me',null,start.cookie)).data.email,account.email);
 return {...start,account};
}
const owner=await register(),other=await register();
const {cookie}=owner;
const duplicate={...owner.account,email:owner.account.email.toUpperCase()};
await api('auth/email-register',duplicate,'',409);
const signed=await api('auth/email-signin',owner.account);
assert.equal(signed.data.signedIn,true);
assert.equal((await api('me',null,signed.cookie)).data.email,owner.account.email);
await api('yeonhwa/test-charge',{requestId:randomUUID(),packageId:'yeonhwa-21',revision:1},cookie);
let expected=21;
for(const [zone,kind,price] of [['Z09','lantern',7],['Z10','votive',7]]){
 const endpoint='temples/sample:sasa/zones/'+zone+'/slots';
 const offer=(await api('offers')).data.offers.find(p=>p.kind===kind&&p.days===7);
 const slot=(await api(endpoint)).data.slots.find(p=>p.status==='free');
 assert(slot.slotId.startsWith('sample:'+zone+':'));
 const draft={offerId:offer.id,revision:offer.revision,slotId:slot.slotId,text:'비공개 시험 문구'};
 await api('trade/enter',{...draft,name:'소유 전 이름',tag:true,public:true},cookie,400);
 await api('trade/enter',draft,cookie,202);
 await wait(1130);
 const {hold}=(await api('trade/hold',null,cookie)).data;
 assert.equal(hold.slotId,slot.slotId);
 const result=await api('trade/yeonhwa-install',{holdId:hold.id},cookie);
 expected-=price;
 assert.equal(result.data.balance,expected);
 const installed=(await api(endpoint)).data.slots.find(p=>p.slotId===slot.slotId);
 assert.equal(installed.name,null);
 assert(installed.installationId);
 const tag={id:installed.installationId,name:'시험 봉헌',consent:true};
 await api('me/offering-name',tag,'',401);
 await api('me/offering-name',tag,other.cookie,404);
 await api('me/offering-name',{...tag,consent:false},cookie,400);
 await api('me/offering-name',tag,cookie);
 const published=(await api(endpoint)).data.slots.find(p=>p.slotId===slot.slotId);
 assert.equal(published.name,tag.name);
 assert.equal(published.text,null);
 await api('me/offering-name',{...tag,name:''},cookie);
 assert.equal((await api(endpoint)).data.slots.find(p=>p.slotId===slot.slotId).name,null);
}
assert.equal((await api('yeonhwa/wallet',null,cookie)).data.balance,7);
const recovered=await api('auth/email-recover',{email:owner.account.email,password:randomUUID(),code:owner.data.recoveryCode});
assert.equal(recovered.data.signedIn,true);
assert.notEqual(recovered.data.recoveryCode,owner.data.recoveryCode);
await api('me',null,cookie,401);
assert.equal((await api('yeonhwa/wallet',null,recovered.cookie)).data.balance,7);
console.log('PASS email signup and verification controls, same-account login, hall lantern and votive instalments, owner-only names and private text');
