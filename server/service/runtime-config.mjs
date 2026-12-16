import {isAbsolute,resolve} from 'node:path';
import {userInfo} from 'node:os';

export function port(value){
 if(!/^\d+$/.test(String(value))||Number(value)<1||Number(value)>65535)throw Error('Invalid port');
 return Number(value);
}

export function databaseSettings(env=process.env){
 const state=resolve(env.SASA_STATE_DIR??resolve('.m3-local',env.SASA_LOCAL_INTEGRATION==='1'?'qa':'.'));
 const host=env.SASA_DB_HOST??resolve(state,'socket');
 if(!isAbsolute(host)&&!['localhost','127.0.0.1','::1'].includes(host))throw Error('Candidate database must be local');
 const database=env.SASA_DB_NAME??'temple_test';
 if(!/^[a-z_][a-z0-9_]{0,62}$/.test(database))throw Error('Invalid candidate database name');
 return {state,connection:{host,port:port(env.SASA_DB_PORT??54839),database,user:env.SASA_DB_USER??userInfo().username}};
}

export function serviceRuntime(env=process.env){
 const mode=env.SASA_SERVICE_MODE??'local';
 if(!['local','production'].includes(mode))throw Error('Invalid SASA_SERVICE_MODE');
 if(mode==='local')return {production:false};
 for(const name of ['SASA_LOCAL_INTEGRATION','SASA_LOCAL_TEST_LOGIN','SASA_YEONHWA_TEST','SASA_LEGACY_TEST_REGISTRATION']){
  if(env[name]==='1')throw Error(name+' is unavailable in production');
 }
 const publicUrl=new URL(env.SASA_PUBLIC_ORIGIN??'');
 if(publicUrl.protocol!=='https:'||publicUrl.origin!==env.SASA_PUBLIC_ORIGIN)
  throw Error('SASA_PUBLIC_ORIGIN must be an HTTPS origin');
 if(env.SASA_VERIFICATION_ORIGIN&&env.SASA_VERIFICATION_ORIGIN!==publicUrl.origin)
  throw Error('Verification links must use SASA_PUBLIC_ORIGIN');
 if(!env.SASA_STATE_DIR||!isAbsolute(env.SASA_STATE_DIR)||!env.SASA_DB_NAME||/^(?:postgres|template[01]|temple_(?:test|candidate)|.*_qa)$/.test(env.SASA_DB_NAME))
  throw Error('Set a dedicated production state directory and database name');
 return {production:true,origin:publicUrl.origin,host:publicUrl.host};
}
