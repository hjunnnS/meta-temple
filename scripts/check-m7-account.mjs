import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const origin='http://127.0.0.1:4341';
async function call(path,body,cookie=''){
 const res=await fetch(origin+'/api/service/'+path,{method:body?'POST':'GET',headers:{origin,cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await res.json();
 return {status:res.status,data,cookie:res.headers.get('set-cookie')?.split(';')[0]};
}
const credentials={username:'qa_'+randomBytes(8).toString('hex'),password:randomBytes(16).toString('hex')};
for(const route of ['trade/enter','private-room/enter','private-room/display'])assert.equal((await call(route,{})).status,401);
const a=await call('practice/start',{}),b=await call('practice/start',{});
assert.equal(a.status,200);
assert.equal((await call('practice/cancel',{id:a.data.id},b.cookie)).status,409);
await new Promise(resolve=>setTimeout(resolve,1050));
assert.equal((await call('practice/bow',{id:a.data.id,count:1},a.cookie)).data.count,1);
const register=()=>call('auth/register',credentials);
const sign=()=>call('auth/signin',credentials);
const pair=await Promise.all([register(),register()]);
assert.deepEqual(pair.map(x=>x.status).sort(),[200,409]);
const first=pair.find(x=>x.status===200);
const second=await sign();
assert.equal(second.status,200);
assert(!second.data.recoveryCode);
for(const session of [first,second]){
 assert.equal((await call('me',undefined,session.cookie)).data.username,credentials.username);
 assert.equal((await call('private-room/enter',{},session.cookie)).status,200);
}
const replacement={...credentials,code:first.data.recoveryCode,password:randomBytes(16).toString('hex')};
const recover=()=>call('auth/recover',replacement);
const resets=await Promise.all([recover(),recover()]);
assert.deepEqual(resets.map(x=>x.status).sort(),[200,401]);
assert(resets.find(x=>x.status===200).data.recoveryCode!==replacement.code);
for(const session of [first,second])assert.equal((await call('me',undefined,session.cookie)).status,401);
assert.equal((await sign()).status,401);
credentials.password=replacement.password;
const fresh=await sign();
assert.equal(fresh.status,200);
assert.equal((await call('logout',{},fresh.cookie)).status,200);
assert.equal((await call('private-room/enter',{},fresh.cookie)).status,401);
credentials.password+='x';
for(let i=0;i<8;i++)assert.equal((await sign()).status,401);
assert.equal((await sign()).status,429);
console.log('PASS guest isolation, access checks, concurrent registration and recovery, session revocation, logout, throttling');
