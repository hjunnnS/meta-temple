import {hallOfferingZones} from '../../src/hall-offering-slots.ts';
import {inscriptionError} from '../../src/inscription.ts';
import {emailAccount,verificationMailer} from './email-account.mjs';
import {chargePackages,readWallet,trialCharge} from './yeonhwa.mjs';
import {passwordAccount} from './password-account.mjs';
import {authConfig,firebaseVerifier,verifiedIdentity} from './external-auth.mjs';
import {maintainPrivacy} from './operations.mjs';
import {staff} from './staff.mjs';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {localRoot,pool,transaction,migrate} from './database.mjs';
import {trade} from './trade.mjs';
import {serviceRuntime} from './runtime-config.mjs';
import {layoutDraft,offeringZones} from '../../src/contracts.ts';

const token=()=>randomBytes(32).toString('hex');
const digest=value=>createHash('sha256').update(value).digest('hex');
import {bowPractice} from './bows.mjs';
import {channels} from './channels.mjs';
import {localPreviewEmail} from './local-preview-login.mjs';
import {privateDisplay} from './private-display.mjs';
import {privateAccess,ownsPrivateRoom} from './private-access.mjs';
import {privatePresence} from './private-presence.mjs';
async function issueSession(db,id,raw,previous){
 await db.query('DELETE FROM sessions WHERE digest=$1 OR expires_at<=now()',[previous]);
 await db.query("INSERT INTO sessions VALUES ($1,$2,now()+interval '1 day')",[digest(raw),id]);
 await db.query("INSERT INTO events(kind,account_id) VALUES ('login',$1)",[id]);
}
export async function serviceApi(env=process.env,allowedHosts){
 const runtime=serviceRuntime(env);
 const cookieFlags='; HttpOnly; SameSite=Strict'+(runtime.production?'; Secure':'');
 const sessionCookie=(raw,maxAge=86400)=>'sasa_session='+raw+'; Path=/api/service'+cookieFlags+'; Max-Age='+maxAge;
 const hosts=runtime.production?[runtime.host]:allowedHosts??['127.0.0.1:4330','localhost:4330','127.0.0.1:4340','localhost:4340',...(env.SASA_LOCAL_INTEGRATION==='1'?['127.0.0.1:4341']:[])];
 const yeonhwaTrial=env.SASA_LOCAL_INTEGRATION==='1'&&env.SASA_YEONHWA_TEST==='1';
 const external=env.SASA_LOCAL_INTEGRATION==='1'?null:authConfig(env);
 const verify=external&&firebaseVerifier(external);
 const mail=verificationMailer(env,localRoot);
 const temporaryEmail=localPreviewEmail(env,external);
 await migrate();
 const presence=channels(),practice=bowPractice(),privateSpaces=privatePresence();
 let slotRevision,revisionUntil=0,revisionPending;
 function readSlotRevision(){
  if(Date.now()<revisionUntil)return Promise.resolve(slotRevision);
  if(!revisionPending)revisionPending=pool.query(`
   SELECT md5(COALESCE(string_agg(change, '|' ORDER BY change), '')) AS revision FROM (
    SELECT 'i:'||i.id||':'||i.xmin::text||':'||o.xmin::text AS change
    FROM installations i JOIN orders o ON o.id=i.order_id
    WHERE i.removed_at IS NULL AND i.starts_at<=now() AND i.ends_at>now()
    UNION ALL
    SELECT 'r:'||id||':'||xmin::text FROM reservations
    WHERE released_at IS NULL AND (payment_lock OR expires_at>now())
   ) active`).then(({rows:[row]})=>{
    slotRevision=layoutDraft.version+':'+row.revision;
    revisionUntil=Date.now()+750;
    return slotRevision;
   }).finally(()=>{revisionPending=undefined;});
  return revisionPending;
 }

 return async(req,res,next)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(!path.startsWith('/api/service/'))return next();
  const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
  if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||!hosts.includes(req.headers.host))return send(403,{error:'local_only'});
  if(runtime.production&&req.headers['x-forwarded-proto']!=='https')return send(403,{error:'https_required'});
  const requestOrigin=runtime.origin??'http://'+req.headers.host;
  if(req.method!=='GET'&&req.headers.origin!==requestOrigin)return send(403,{error:'origin'});
  const cookie=(req.headers.cookie??'').split(';').map(c=>c.trim()).find(c=>c.startsWith('sasa_session='))?.slice(13)??'';
  const cookieHash=digest(cookie);
  const guest=(req.headers.cookie??'').split(';').map(value=>value.trim()).find(value=>/^sasa_guest=[a-f0-9]{64}$/.test(value))?.slice(11);
  try{
   let input={};
   if(req.method==='POST'){
    let data='';for await(const chunk of req){data+=chunk;if(data.length>(path==='/api/service/auth/finish'?18000:2048))return send(413,{error:'size'});}
    try{input=JSON.parse(data||'{}');}catch{return send(400,{error:'invalid_json'});}
    if(!input||typeof input!=='object')return send(400,{error:'invalid_input'});
   }
   const emailAction=path.match(/^\/api\/service\/auth\/email-(register|signin|link|verify|resend|recover)$/)?.[1];
   if(emailAction&&req.method==='POST'){
    const raw=token();
    let sessionIssued=false;
    const [status,body]=await emailAccount({pool,transaction,action:emailAction,input,address:req.socket.remoteAddress,
     cookieHash,origin:env.SASA_VERIFICATION_ORIGIN??requestOrigin,mail,
     startSession:async(db,id)=>{await issueSession(db,id,raw,cookieHash);sessionIssued=true;}
    });
    if(status===200&&sessionIssued){
     privateSpaces.leave(cookieHash);
     if(guest)presence('guest:'+digest(guest),digest(guest),'logout',{});
     res.setHeader('Set-Cookie',sessionCookie(raw));
    }
    return send(status,body);
   }
   const credentials = path.match(/^\/api\/service\/auth\/(register|signin|recover)$/);
   if(credentials && req.method==='POST'){
    if(credentials[1]==='register'&&env.SASA_LEGACY_TEST_REGISTRATION!=='1')return send(404,{error:'unavailable'});
    const raw=token();
    const [status,body]=await passwordAccount({
     pool,transaction,action:credentials[1],input,address:req.socket.remoteAddress,
     startSession:(db,id)=>issueSession(db,id,raw,cookieHash)
    });
    if(status===200){
     privateSpaces.leave(cookieHash);
     if(guest)presence('guest:'+digest(guest),digest(guest),'logout',{});
     res.setHeader('Set-Cookie',sessionCookie(raw));
    }
    return send(status,body);
   }
   if(path==='/api/service/time'&&req.method==='GET')return send(200,{time:Date.now()});
   if(path==='/api/service/auth/methods'&&req.method==='GET')return send(200,{external:!!external,temporaryEmail,methods:external?.methods??[],client:external?.client});
   if(path==='/api/service/auth/local-preview'&&req.method==='POST'){
    if(!temporaryEmail)return send(404,{error:'unavailable'});
    if(input.email!==temporaryEmail)return send(400,{error:'invalid_test_account'});
    const raw=token();
    await transaction(async db=>{
     const {rows:[account]}=await db.query('INSERT INTO accounts(email) VALUES ($1) ON CONFLICT(email) DO UPDATE SET email=EXCLUDED.email RETURNING id',[temporaryEmail]);
     await issueSession(db,account.id,raw,cookieHash);
    });
    privateSpaces.leave(cookieHash);
    if(guest)presence('guest:'+digest(guest),digest(guest),'logout',{});
    res.setHeader('Set-Cookie',sessionCookie(raw));return send(200,{signedIn:true,temporary:true});
   }
   if(path==='/api/service/auth/finish'&&req.method==='POST'&&external){
    const identity=await verifiedIdentity(external,input.idToken,verify);
    if(!identity)return send(401,{error:'invalid_login'});
    const raw=token();
    await transaction(async db=>{
     const {rows:[a]}=await db.query('INSERT INTO accounts(auth_identity) VALUES ($1) ON CONFLICT(auth_identity) DO UPDATE SET auth_identity=EXCLUDED.auth_identity RETURNING id',[identity]);
     await issueSession(db,a.id,raw,cookieHash);
    });
    if(guest)presence('guest:'+digest(guest),digest(guest),'logout',{});
    res.setHeader('Set-Cookie',sessionCookie(raw));
    return send(200,{signedIn:true});
   }
   if(!runtime.production&&!external&&path==='/api/service/login-link'&&req.method==='POST'){
    const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
    if(!/^[a-z0-9][a-z0-9._+-]{0,63}@example\.test$/.test(email))return send(400,{error:'test_email_required'});
    const raw=token();
    await transaction(async db=>{
     const {rows:[a]}=await db.query('INSERT INTO accounts(email) VALUES ($1) ON CONFLICT(email) DO UPDATE SET email=EXCLUDED.email RETURNING id',[email]);
     await db.query('DELETE FROM login_links WHERE account_id=$1 OR expires_at<=now()',[a.id]);
     await db.query("INSERT INTO login_links VALUES ($1,$2,now()+interval '10 minutes')",[digest(raw),a.id]);
     await writeFile(join(localRoot,'mail',randomUUID()+'.txt'),email+'\nhttp://'+req.headers.host+'/#login='+raw+'\n',{mode:0o600,flag:'wx'});
    });
    return send(202,{sent:true});
   }
   if(!runtime.production&&!external&&path==='/api/service/login'&&req.method==='POST'){
    if(typeof input.token!=='string'||!/^[a-f0-9]{64}$/.test(input.token))return send(400,{error:'invalid_link'});
    const raw=token();
    const ok=await transaction(async db=>{
     const {rows:[link]}=await db.query('DELETE FROM login_links WHERE digest=$1 AND expires_at>now() RETURNING account_id',[digest(input.token)]);
     if(!link)return false;
     await issueSession(db,link.account_id,raw,cookieHash);return true;
    });
    if(!ok)return send(401,{error:'invalid_link'});
    if(guest)presence('guest:'+digest(guest),digest(guest),'logout',{});
    res.setHeader('Set-Cookie',sessionCookie(raw));
    return send(200,{signedIn:true});
   }
   if(path==='/api/service/logout'&&req.method==='POST'){
    privateSpaces.leave(cookieHash);
    const {rows:[signedOut]}=await pool.query('DELETE FROM sessions WHERE digest=$1 RETURNING account_id',[cookieHash]);
    if(signedOut)presence(signedOut.account_id,cookieHash,'logout',{});
    res.setHeader('Set-Cookie',sessionCookie('',0));return send(200,{signedOut:true});
   }
   if(path==='/api/service/yeonhwa/packages'&&req.method==='GET'){
    return yeonhwaTrial?send(200,{testOnly:true,packages:chargePackages}):send(404,{error:'unavailable'});
   }
   if(path==='/api/service/offers'&&req.method==='GET'){
    if(runtime.production)return send(200,{offers:[]});
    const {rows}=await pool.query('SELECT id,revision,kind,days,CASE WHEN price_yeonhwa IS NULL THEN price_krw END AS "priceKrw",price_yeonhwa AS "priceYeonhwa" FROM offers WHERE enabled AND (price_yeonhwa IS NOT NULL)=$1 ORDER BY kind,days',[yeonhwaTrial]);
    return send(200,{testOnly:true,offers:rows});
   }
   if(path==='/api/service/quote'&&req.method==='POST'){
    if(runtime.production)return send(404,{error:'unavailable'});
    if(typeof input.offerId!=='string'||Object.keys(input).some(k=>k!=='offerId'))return send(400,{error:'invalid_offer'});
    const {rows:[offer]}=await pool.query('SELECT id,revision,kind,days,CASE WHEN price_yeonhwa IS NULL THEN price_krw END AS "priceKrw",price_yeonhwa AS "priceYeonhwa" FROM offers WHERE id=$1 AND enabled AND (price_yeonhwa IS NOT NULL)=$2',[input.offerId,yeonhwaTrial]);
    if(!offer)return send(409,{error:'not_available'});
    return send(200,{testOnly:true,offer});
   }
   const shared=path.match(/^\/api\/service\/shared\/([0-9a-f-]{36})$/)?.[1];
   if(req.method==='GET'&&shared){
    const {rows:[item]}=await pool.query('SELECT kind,name,text FROM public_offerings WHERE id::text=$1',[shared]);
    return item?send(200,item):send(404,{error:'unavailable'});
   }
   if(req.method==='GET'&&path==='/api/service/temples/sample:sasa/slots/revision')return send(200,{revision:await readSlotRevision()});
   const zone=path.match(/^\/api\/service\/temples\/sample:sasa\/zones\/(Z\d+)\/slots$/)?.[1];
   if(req.method==='GET'&&[...offeringZones,...hallOfferingZones].includes(zone)){
    const {rows}=await pool.query(`SELECT s.id AS "slotId",ARRAY[s.x,s.y,s.z] AS position,s.rotation_y AS "rotationY",s.kind AS accepts,i.id AS "installationId",COALESCE(i.account_id=(SELECT ss.account_id FROM sessions ss JOIN accounts a ON a.id=ss.account_id WHERE ss.digest=$2 AND ss.expires_at>now() AND (a.login_email IS NULL OR a.email_verified_at IS NOT NULL)),false) AS owned,
     pub.name,
     CASE WHEN s.kind='wish-plaque' AND NOT i.text_deleted AND i.account_id=(SELECT ss.account_id FROM sessions ss JOIN accounts a ON a.id=ss.account_id WHERE ss.digest=$2 AND ss.expires_at>now() AND (a.login_email IS NULL OR a.email_verified_at IS NOT NULL)) THEN o.inscription->>'text' ELSE pub.text END AS text,(i.id IS NOT NULL) AS installed,CASE WHEN i.id IS NOT NULL THEN 'occupied' WHEN EXISTS(SELECT 1 FROM reservations r WHERE r.slot_id=s.id AND r.released_at IS NULL AND (r.payment_lock OR r.expires_at>now())) THEN 'reserved' ELSE 'free' END AS status FROM slots s LEFT JOIN installations i ON i.slot_id=s.id AND i.removed_at IS NULL AND i.starts_at<=now() AND i.ends_at>now() LEFT JOIN orders o ON o.id=i.order_id LEFT JOIN public_offerings pub ON pub.id=i.id WHERE s.zone_id=$1 ORDER BY s.id`,[zone,cookieHash]);
    return send(200,{schemaVersion:1,layoutVersion:layoutDraft.version,templeId:'sample:sasa',zoneId:zone,coordinateSystem:{units:'metre',up:'+Y',north:'+Z',rotation:'radian'},slots:rows});
   }
   const {rows:[account]}=await pool.query('SELECT a.id,COALESCE(a.login_email,a.email) AS email,CASE WHEN a.login_email IS NULL THEN a.username END AS username,(a.deletion_requested_at IS NOT NULL) AS "deletionPending" FROM accounts a JOIN sessions s ON a.id=s.account_id WHERE s.digest=$1 AND s.expires_at>now() AND (a.login_email IS NULL OR a.email_verified_at IS NOT NULL)',[cookieHash]);
   if(req.method==='GET'&&path==='/api/service/channel/list')return send(200,presence.directory());
   if(req.method==='POST'&&path.startsWith('/api/service/channel/')){
    if(privateSpaces.blocked(cookieHash)&&!path.endsWith('/leave'))return send(409,{error:'private_space_active'});
    const action=path.split('/').pop();
    let visitor=account?.id,session=cookieHash;
    if(!visitor){
     if(!guest&&action!=='join')return send(410,{});
     const key=guest??token();
     if(!guest)res.setHeader('Set-Cookie','sasa_guest='+key+'; Path=/api/service'+cookieFlags);
     session=digest(key);visitor='guest:'+session;
    }
    const [code,result]=presence(visitor,session,action,input);return send(code,result);
   }
   if(req.method==='POST'&&path.startsWith('/api/service/practice/')){
    const current=/(?:^|;\s*)sasa_practice=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie??'')?.[1];
    const key=current??token();
    if(!current)res.setHeader('Set-Cookie','sasa_practice='+key+'; Path=/api/service/practice'+cookieFlags);
    const [code,result]=practice(digest(key),path.split('/').pop(),input);return send(code,result);
   }
   if(!account)return send(401,{error:'login_required'});
   if(path==='/api/service/yeonhwa/wallet'&&req.method==='GET'){
    return yeonhwaTrial?send(200,await readWallet(account.id)):send(404,{error:'unavailable'});
   }
   if(path==='/api/service/yeonhwa/test-charge'&&req.method==='POST'){
    if(!yeonhwaTrial)return send(404,{error:'unavailable'});
    const [code,data]=await trialCharge(account.id,input);
    return send(code,data);
   }
   if(path==='/api/service/private-room/access'){
    if(runtime.production)return send(404,{error:'unavailable'});
    const [code,data]=await transaction(db=>privateAccess(db,account.id,req.method,input));return send(code,data);
   }
   if(path==='/api/service/private-room/enter'&&req.method==='POST'){
    if(account.deletionPending)return send(409,{error:'account_deletion_pending'});
    if(!await ownsPrivateRoom(pool,account.id))return send(403,{error:'private_room_access_required',testOnly:true});
    const {rows:[room]}=await pool.query('INSERT INTO private_rooms(account_id) VALUES ($1) ON CONFLICT(account_id) DO UPDATE SET account_id=EXCLUDED.account_id RETURNING id',[account.id]);
    privateSpaces.enter(cookieHash,room.id);presence(account.id,cookieHash,'logout',{});
    return send(200,{roomId:room.id,access:'local-preview'});
   }
   if(path==='/api/service/private-room/display'){
    const payload=req.method==='GET'?{roomId:new URL(req.url,'http://localhost').searchParams.get('roomId')}:input;
    if(account.deletionPending||!await ownsPrivateRoom(pool,account.id)||!privateSpaces.heartbeat(cookieHash,payload.roomId))return send(409,{error:'private_session_ended'});
    const [code,data]=await transaction(db=>privateDisplay(db,account.id,req.method,payload));return send(code,data);
   }
   if(path==='/api/service/private-room/heartbeat'&&req.method==='POST'){
    if(account.deletionPending||!await ownsPrivateRoom(pool,account.id)||!privateSpaces.heartbeat(cookieHash,input.roomId))return send(409,{error:'private_session_ended'});
    return send(200,{active:true});
   }
   if(path==='/api/service/private-room/leave'&&req.method==='POST'){
    privateSpaces.leave(cookieHash);return send(200,{left:true});
   }
   if(path==='/api/service/me/delete'&&req.method==='POST'&&input.confirm===true)return send(200,await maintainPrivacy(account.id));
   if(path==='/api/service/report'&&req.method==='POST'){
    if(!['privacy','harm','other'].includes(input.category)||typeof input.id!=='string')return send(400,{error:'invalid_report'});
    const found=await pool.query('WITH visible AS (SELECT id FROM public_offerings WHERE id::text=$1), submitted AS (INSERT INTO content_reports(installation_id,reporter,category) SELECT id,$2,$3 FROM visible ON CONFLICT DO NOTHING) SELECT id FROM visible',[input.id,account.id,input.category]);
    return found.rowCount?send(200,{reported:true}):send(404,{error:'unavailable'});
   }
   if(path.startsWith('/api/service/staff/')){
    const criteria=req.method==='GET'?Object.fromEntries(new URL(req.url,'http://localhost').searchParams):input;
    const [code,body]=await staff(account.id,path.split('/').pop(),req.method,criteria);
    return send(code,body);
   }
   if(path==='/api/service/me/offering-name'&&req.method==='POST'){
    if(typeof input.id!=='string'||typeof input.name!=='string'||inscriptionError(input.name,'name')||
       (input.name.trim()&&input.consent!==true))return send(400,{error:'invalid_name'});
    const name=input.name.trim();
    const changed=await pool.query(`
     UPDATE orders o SET inscription=o.inscription || $3::jsonb
     FROM installations i, slots s
     WHERE i.order_id=o.id AND s.id=i.slot_id AND s.kind IN ('lantern','votive')
       AND i.id::text=$1 AND i.account_id=$2 AND i.removed_at IS NULL
       AND i.starts_at<=now() AND i.ends_at>now() AND NOT i.text_deleted AND o.status='installed'`,
     [input.id,account.id,JSON.stringify({name,tag:!!name,nameConsent:!!name})]);
    return changed.rowCount?send(200,{saved:true}):send(404,{error:'unavailable'});
   }
   if(path==='/api/service/hide'&&req.method==='POST'){
    const result=await pool.query('UPDATE installations SET hidden=true WHERE id::text=$1 AND account_id=$2',[input.id,account.id]);
    return result.rowCount?send(200,{hidden:true}):send(404,{error:'unavailable'});
   }
   if(path.startsWith('/api/service/trade/')){
    if(runtime.production&&!['GET','HEAD'].includes(req.method))return send(404,{error:'unavailable'});
    const [status,result]=await trade(path.slice('/api/service/trade/'.length),req.method,input,account.id,{yeonhwaTrial});
    return send(status,result);
   }
   if(req.method==='GET'&&path==='/api/service/me')return send(200,{email:account.email,username:account.username,deletionPending:account.deletionPending});
   if(req.method==='POST'&&path==='/api/service/me/order-inquiry'){
    const found=await transaction(async db=>{
     const {rows:[order]}=await db.query('SELECT id FROM orders WHERE id::text=$1 AND account_id=$2 FOR UPDATE',[input.id,account.id]);
     if(!order)return false;
     await db.query(`INSERT INTO events(kind,account_id,order_id) SELECT 'order_inquiry',$1,$2 WHERE NOT EXISTS(SELECT 1 FROM events WHERE order_id=$2 AND kind='order_inquiry')`,[account.id,order.id]);
     return true;
    });
    return found?send(200,{received:true}):send(404,{error:'unavailable'});
   }
   if(req.method==='GET'&&path==='/api/service/me/offerings'){
    const {rows}=await pool.query(`SELECT o.id AS "orderId",EXISTS(SELECT 1 FROM events e WHERE e.order_id=o.id AND e.kind='order_inquiry') AS inquired,o.slot_id AS "slotId", s.kind,i.id AS "installationId",i.starts_at AS "startsAt",i.ends_at AS "endsAt",i.removed_at AS "removedAt",o.inscription->>'name' AS "displayName",EXISTS(SELECT 1 FROM public_offerings pub WHERE pub.id=i.id) AS shareable,o.status,o.amount_krw AS "amountKrw",o.amount_yeonhwa AS "amountYeonhwa",s.zone_id AS "zoneId" FROM orders o JOIN slots s ON s.id=o.slot_id LEFT JOIN installations i ON i.order_id=o.id WHERE o.account_id=$1 ORDER BY o.created_at DESC`,[account.id]);
    return send(200,{items:rows});
   }
   return send(404,{error:'unknown_resource'});
  }catch{return send(503,{error:'service_unavailable'});}
 };
}
