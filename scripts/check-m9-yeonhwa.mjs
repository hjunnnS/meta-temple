import {verificationToken,verificationUrl} from './m10-mailbox.mjs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';

const origin='http://127.0.0.1:4341';
async function api(path,{body,cookie='',status=200}={}){
 const response=await fetch(origin+'/api/service/'+path,{
  method:body?'POST':'GET',
  headers:{origin,cookie,'Content-Type':'application/json'},
  body:JSON.stringify(body)
 });
 const data=await response.json();
 assert.equal(response.status,status,path+' '+(data.error??''));
 return {data,cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
const cards=(await api('yeonhwa/packages')).data.packages;
assert.deepEqual(cards.map(p=>[p.units,p.amountKrw]),[[7,1000],[21,2800],[49,6300],[108,13000],[216,25000],[432,48000],[1080,115000]]);
assert.equal(cards.at(-1).trialCandidate,true);
const credentials=()=>({email:randomUUID()+'@example.test',password:randomUUID()});
async function register(body){
 const result=await api('auth/email-register',{body});
 const token=verificationToken(await verificationUrl(body.email));
 await api('auth/email-verify',{body:{token}});
 return result;
}
const visitor=credentials();
const {cookie}=await register(visitor);
const other=(await register(credentials())).cookie;
await api('yeonhwa/wallet',{status:401});
await api('trade/yeonhwa-install',{body:{holdId:randomUUID()},status:401});
const charge=(units,requestId=randomUUID())=>({packageId:'yeonhwa-'+units,revision:1,requestId});
await api('yeonhwa/test-charge',{body:charge(1080),status:401});
await api('yeonhwa/test-charge',{cookie,body:{...charge(1080),units:999},status:400});
const large=charge(1080);
const issued=await Promise.all(Array.from({length:3},()=>api('yeonhwa/test-charge',{cookie,body:large})));
assert(issued.every(response=>response.data.balance===1080));
await api('yeonhwa/test-charge',{cookie,body:charge(7,large.requestId),status:409});
assert.equal((await api('yeonhwa/wallet',{cookie:other})).data.balance,0);
const offers=(await api('offers')).data.offers;
const products={lantern:'Z02',votive:'Z07',memorial:'Z06','wish-plaque':'Z08',candle:'Z03'};
for(const kind of Object.keys(products)){
 const terms=offers.filter(offer=>offer.kind===kind);
 assert.deepEqual(terms.map(o=>[o.days,o.priceYeonhwa]),
  [7,21,49,108,365].map((days,i)=>[days,(kind==='wish-plaque'||kind==='candle'?[3,7,15,30,90]:[7,20,45,95,300])[i]]));
 assert(terms.every(offer=>offer.priceKrw===null));
}
const slotsPath=kind=>'temples/sample:sasa/zones/'+products[kind]+'/slots';
async function reservation(kind,days,owner){
 const offer=offers.find(o=>o.kind===kind&&o.days===days);
 const slots=(await api(slotsPath(kind))).data.slots;
 const slotId=slots.filter(s=>s.accepts===kind&&s.status==='free').at(-1).slotId;
 const body={offerId:offer.id,revision:offer.revision,slotId,text:'M9 시험 봉헌'};
 await api('trade/enter',{cookie:owner,body:{...body,revision:999},status:409});
 await api('trade/enter',{cookie:owner,body,status:202});
 await wait(1120);
 const {hold}=(await api('trade/hold',{cookie:owner})).data;
 assert.equal(hold.slotId,slotId);
 assert.equal(hold.priceYeonhwa,offer.priceYeonhwa);
 return {hold,offer,body};
}
const empty=await reservation('lantern',7,other);
const emptyAction={holdId:empty.hold.id};
await api('trade/yeonhwa-install',{cookie:other,body:emptyAction,status:409});
await api('trade/yeonhwa-install',{cookie,body:emptyAction,status:409});
await api('trade/enter',{cookie,body:empty.body,status:409});
await api('trade/cancel',{cookie:other,body:{}});
await api('trade/yeonhwa-install',{cookie:other,body:emptyAction,status:409});
assert.equal((await api('yeonhwa/wallet',{cookie:other})).data.balance,0);

let remaining=1080;
for(const [kind,days] of [['lantern',365],['votive',108],['memorial',49],['wish-plaque',21],['candle',7]]){
 const {hold,offer}=await reservation(kind,days,cookie);
 const body={holdId:hold.id};
 await api('trade/checkout',{cookie,body,status:409});
 await api('trade/yeonhwa-install',{cookie,body:{...body,price:1},status:400});
 const installed=await Promise.all([api('trade/yeonhwa-install',{cookie,body}),api('trade/yeonhwa-install',{cookie,body})]);
 remaining-=offer.priceYeonhwa;
 assert(installed.every(x=>x.data.status==='installed'&&x.data.balance===remaining&&x.data.id===installed[0].data.id));
 const order=installed[0].data.id;
 await api('trade/test-pay',{cookie,body:{orderId:order},status:409});
 const installedSlot=(await api(slotsPath(kind))).data.slots.find(slot=>slot.slotId===hold.slotId);
 assert(installedSlot.installationId);
 assert.equal(installedSlot.status,'occupied');
 const items=(await api('me/offerings',{cookie})).data.items;
 const item=items.find(item=>item.orderId===order);
 assert.equal(item.slotId,hold.slotId);
 assert.equal(item.amountYeonhwa,offer.priceYeonhwa);
 assert.equal(Date.parse(item.endsAt)-Date.parse(item.startsAt),days*86400000);
}
const reopened=(await api('auth/email-signin',{body:visitor})).cookie;
const wallet=(await api('yeonhwa/wallet',{cookie:reopened})).data;
assert.equal(wallet.balance,630);
assert.equal(wallet.entries.filter(e=>e.kind==='test_charge').length,1);
assert.equal(wallet.entries.filter(e=>e.kind==='offering').length,5);
console.log('PASS 7 charge packages, 25 terms, concurrent charge and install idempotency, account isolation, 5 installed offerings, balance 630');
