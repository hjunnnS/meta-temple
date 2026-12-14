import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
const origin='http://127.0.0.1:4341';
const username='qa_'+randomBytes(8).toString('hex');
const password=randomBytes(16).toString('hex');
const code=randomBytes(16).toString('hex');
for(let i=0;i<9;i++){
 const res=await fetch(origin+'/api/service/auth/recover',{
  method:'POST',headers:{origin,'Content-Type':'application/json'},
  body:JSON.stringify({username,password,code})
 });
 assert.equal(res.status,i<8?401:429);
 const output=await res.text();
 assert(!output.includes(code)&&!output.includes(password));
}
console.log('PASS recovery throttle and private error responses');
