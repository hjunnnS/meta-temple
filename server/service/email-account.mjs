import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {allow,encode,matches} from './password-account.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
const token=()=>randomBytes(32).toString('hex');
const invalid=[401,{error:'invalid_credentials'}];
const limited=[429,{error:'try_later'}];

export function verificationMailer(env,root){
 if(env.SASA_LOCAL_INTEGRATION==='1'||env.SASA_LOCAL_TEST_LOGIN==='1'){
  return async (email,url)=>{
   const directory=join(root,'mail');
   await mkdir(directory,{recursive:true,mode:0o700});
   await writeFile(join(directory,randomUUID()+'.txt'),email+'\n'+url+'\n',{mode:0o600,flag:'wx'});
  };
 }
 if(!env.SASA_VERIFICATION_MAIL_URL||!env.SASA_VERIFICATION_MAIL_TOKEN)return null;
 const relay=new URL(env.SASA_VERIFICATION_MAIL_URL);
 if(relay.protocol!=='https:')return null;
 return async (email,url)=>{
  const response=await fetch(relay,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
   headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.SASA_VERIFICATION_MAIL_TOKEN},
   body:JSON.stringify({to:email,subject:'사사 이메일 인증',text:'사사 이메일을 인증하려면 링크를 열어 주세요.\n'+url})});
  if(!response.ok)throw Error('verification_mail_unavailable');
 };
}

export async function emailAccount({pool,transaction,action,input,address,startSession,cookieHash,origin,mail}){
 if(!await allow(pool,'email:address:'+address,100))return limited;
 await pool.query('DELETE FROM auth_attempts WHERE expires_at<=now()');
 if(action==='verify'){
  if(typeof input.token!=='string'||!/^[a-f0-9]{64}$/.test(input.token))return [400,{error:'invalid_verification'}];
  return transaction(async db=>{
   const key=hash(input.token);
   const locked=await db.query(`SELECT a.id FROM accounts a JOIN email_verifications v ON a.id=v.account_id
    WHERE v.digest=$1 FOR UPDATE OF a`,[key]);
   if(!locked.rowCount)return [409,{error:'invalid_verification'}];
   const found=await db.query(`
    UPDATE accounts a SET email_verified_at=now()
    FROM email_verifications v WHERE a.id=v.account_id AND v.digest=$1 AND v.expires_at>now()
      AND a.erased_at IS NULL AND a.email_verified_at IS NULL
    RETURNING a.id`,[key]);
   if(!found.rowCount)return [409,{error:'invalid_verification'}];
   await db.query('DELETE FROM email_verifications WHERE account_id=$1',[found.rows[0].id]);
   return [200,{verified:true}];
  });
 }

 async function schedule(db,id,email,force=false){
  if(!mail)return null;
  const raw=token();
  const result=await db.query(`
   INSERT INTO email_verifications(account_id,digest,expires_at) VALUES($1,$2,now()+interval '30 minutes')
   ON CONFLICT(account_id) DO UPDATE SET digest=excluded.digest,expires_at=excluded.expires_at,sent_at=now()
   WHERE $3 OR email_verifications.sent_at<=now()-interval '60 seconds'`,[id,hash(raw),force]);
  return result.rowCount?{email,raw}:null;
 }
 async function deliver(message){
  if(!message)return;
  try{await mail(message.email,origin+'/auth.html#verify-email='+message.raw);}
  catch{
   // Allow an immediate retry when the relay has failed.
   await pool.query('DELETE FROM email_verifications WHERE digest=$1',[hash(message.raw)]);
   throw Error('verification_mail_unavailable');
  }
 }
 if(action==='resend'){
  if(!mail)return [503,{error:'mail_unavailable'}];
  const result=await transaction(async db=>{
   const {rows:[account]}=await db.query(`SELECT a.id,a.login_email FROM accounts a JOIN sessions s ON s.account_id=a.id
    WHERE s.digest=$1 AND s.expires_at>now() AND a.email_verified_at IS NULL AND a.login_email IS NOT NULL FOR UPDATE OF a`,[cookieHash]);
   if(!account)return {status:401};
   const delivery=await schedule(db,account.id,account.login_email);
   return {status:delivery?200:429,delivery};
  });
  await deliver(result.delivery);
  return [result.status,result.status===200?{sent:true}:{error:result.status===429?'try_later':'login_required'}];
 }

 const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
 const password=input.password;
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||
  typeof password!=='string'||password.length<10||password.length>128||!password.trim()){
  return [400,{error:'invalid_format'}];
 }
 if(!await allow(pool,'email:'+action+':'+email,8))return limited;
 const create=action==='register',link=action==='link',reset=action==='recover';
 if((create||link)&&!mail)return [503,{error:'mail_unavailable'}];
 const code=typeof input.code==='string'?input.code.replace(/[-\s]/g,'').toLowerCase():'';
 if(reset&&!/^[a-f0-9]{32}$/.test(code))return invalid;
 const recovery=create||reset?randomBytes(16).toString('hex'):null;
 const credentials=recovery?await Promise.all([encode(password),encode(recovery)]):[];
 const result=await transaction(async db=>{
  if(create||link){
   // Serialize claims to the same address without blocking unrelated accounts.
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[email]);
   const exists=await db.query('SELECT 1 FROM accounts WHERE login_email=$1 OR email=$1',[email]);
   if(exists.rowCount)return {status:409,error:'email_taken'};
  }
  let account;
  if(create){
   account=(await db.query(`INSERT INTO accounts(username,login_email,password_hash,recovery_hash)
    VALUES($1,$2,$3,$4) RETURNING id,login_email,email_verified_at`,['email_'+randomBytes(12).toString('hex'),email,...credentials])).rows[0];
  }else{
   const name=link&&typeof input.username==='string'?input.username.trim().toLowerCase():'';
   const column=link?'username':'login_email';
   account=(await db.query(`SELECT id,login_email,email_verified_at,password_hash,recovery_hash
    FROM accounts WHERE ${column}=$1 AND erased_at IS NULL AND deletion_requested_at IS NULL FOR UPDATE`,
    [link?name:email])).rows[0];
   const valid=await matches(reset?code:password,reset?account?.recovery_hash:account?.password_hash);
   if(!valid||!account||!account.password_hash||(link&&account.login_email)||(reset&&!account.email_verified_at)){
    return {status:401,error:'invalid_credentials'};
   }
   if(link){
    await db.query('UPDATE accounts SET login_email=$2 WHERE id=$1',[account.id,email]);
    await db.query('DELETE FROM sessions WHERE account_id=$1',[account.id]);
    account.login_email=email;
   }
   if(reset){
    await db.query('UPDATE accounts SET password_hash=$2,recovery_hash=$3 WHERE id=$1',[account.id,...credentials]);
    await db.query('DELETE FROM sessions WHERE account_id=$1',[account.id]);
   }
  }
  await startSession(db,account.id);
  const pending=!account.email_verified_at;
  return {status:200,pending,delivery:pending?await schedule(db,account.id,email,create||link):null};
 });
 if(result.error)return [result.status,{error:result.error}];
 let sent=!!result.delivery;
 try{await deliver(result.delivery);}catch{sent=false;}
 return [200,{signedIn:!result.pending,verificationRequired:result.pending,sent,recoveryCode:recovery?.match(/.{4}/g).join('-')}];
}
