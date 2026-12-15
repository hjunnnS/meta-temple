import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {verificationToken,verificationUrl} from './m10-mailbox.mjs';

const root=resolve('.m3-local/qa-yeonhwa');
process.env.SASA_LOCAL_INTEGRATION='1';
process.env.SASA_STATE_DIR=root;
process.env.SASA_DB_HOST=resolve(root,'socket');
process.env.SASA_DB_PORT='54841';
process.env.SASA_DB_NAME='temple_test';
const {pool}=await import('../server/service/database.mjs');
const {encode}=await import('../server/service/password-account.mjs');
const {trialCharge}=await import('../server/service/yeonhwa.mjs');
const origin='http://127.0.0.1:4341';
const id=randomUUID(),username='qa_'+id.slice(0,8),email=id+'@example.test',password=randomUUID();
async function call(action,body,cookie='',status=200){
 const res=await fetch(origin+'/api/service/'+action,{
  method:body?'POST':'GET',headers:{origin,cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined
 });
 const data=await res.json();
 assert.equal(res.status,status,action+' '+(data.error??''));
 return {data,cookie:res.headers.get('set-cookie')?.split(';')[0]};
}
try{
 await pool.query('INSERT INTO accounts(id,username,password_hash,recovery_hash) VALUES($1,$2,$3,$4)',
  [id,username,await encode(password),await encode(randomUUID())]);
 await trialCharge(id,{packageId:'yeonhwa-21',revision:1,requestId:randomUUID()});
 const linked=await call('auth/email-link',{username,email,password});
 assert(linked.data.verificationRequired);
 await call('me',null,linked.cookie,401);
 const old=verificationToken(await verificationUrl(email));
 await pool.query("UPDATE email_verifications SET expires_at=now()-interval '1 second',sent_at=now()-interval '61 seconds' WHERE account_id=$1",[id]);
 await call('auth/email-verify',{token:old},'',409);
 await call('auth/email-resend',{},linked.cookie);
 const {rows:[fresh]}=await pool.query('SELECT login_email FROM accounts WHERE id=$1',[id]);
 assert.equal(fresh.login_email,email);
 const newToken=verificationToken(await verificationUrl(email,old));
 assert.notEqual(newToken,old);
 await call('auth/email-verify',{token:old},'',409);
 const races=await Promise.all([1,2].map(()=>fetch(origin+'/api/service/auth/email-verify',{
  method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({token:newToken})
 })));
 assert.deepEqual(races.map(r=>r.status).sort(),[200,409]);
 const reopened=await call('auth/email-signin',{email,password});
 const {data}=await call('yeonhwa/wallet',null,reopened.cookie);
 assert.equal(data.balance,21);
 console.log('PASS existing account keeps identity and balance, expired link rejected, resend replaces token, one concurrent verification wins');
}finally{
 for(const table of ['email_verifications','yeonhwa_entries','events','sessions']){
  await pool.query('DELETE FROM '+table+' WHERE account_id=$1',[id]);
 }
 await pool.query('DELETE FROM accounts WHERE id=$1',[id]);
 await pool.end();
}
