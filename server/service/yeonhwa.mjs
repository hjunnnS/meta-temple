import {pool,transaction} from './database.mjs';

export const chargePackages = [
 [7,1000],[21,2800],[49,6300],[108,13000],[216,25000],[432,48000],[1080,115000]
].map(([units,amountKrw])=>({id:'yeonhwa-'+units,revision:1,units,amountKrw,trialCandidate:units===1080}));

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function lockWallet(db,account) {
 const result=await db.query('SELECT 1 FROM accounts WHERE id=$1 AND deletion_requested_at IS NULL AND erased_at IS NULL FOR UPDATE',[account]);
 return result.rowCount===1;
}

export async function balance(db,account) {
 const {rows:[wallet]}=await db.query(
  'SELECT COALESCE(SUM(delta),0)::float8 AS balance FROM yeonhwa_entries WHERE account_id=$1',[account]
 );
 return wallet.balance;
}

export async function readWallet(account) {
 const {rows:[wallet]}=await pool.query(`
  SELECT (
   SELECT COALESCE(SUM(delta),0)::float8 FROM yeonhwa_entries WHERE account_id=$1
  ) AS balance, COALESCE((
   SELECT json_agg(entry ORDER BY "createdAt" DESC) FROM (
    SELECT kind,delta,package_id AS "packageId",amount_krw AS "amountKrw",created_at AS "createdAt"
    FROM yeonhwa_entries WHERE account_id=$1 ORDER BY created_at DESC,reference_id DESC LIMIT 20
   ) entry
  ),'[]') AS entries`,[account]);
 return {testOnly:true,...wallet};
}

export async function trialCharge(account,input) {
 if(typeof input.requestId!=='string'||!uuid.test(input.requestId)||
    Object.keys(input).some(key=>!['requestId','packageId','revision'].includes(key))){
  return [400,{error:'invalid_charge'}];
 }
 const pack=chargePackages.find(item=>item.id===input.packageId&&item.revision===input.revision);
 if(!pack)return [409,{error:'charge_package_changed'}];
 return transaction(async db=>{
  if(!await lockWallet(db,account))return [409,{error:'deletion_requested'}];
  const {rows:[prior]}=await db.query(
   "SELECT package_id FROM yeonhwa_entries WHERE account_id=$1 AND kind='test_charge' AND reference_id=$2",
   [account,input.requestId]
  );
  if(prior&&prior.package_id!==pack.id)return [409,{error:'charge_request_conflict'}];
  if(!prior)await db.query(`
   INSERT INTO yeonhwa_entries(account_id,reference_id,kind,delta,package_id,amount_krw)
   VALUES($1,$2,'test_charge',$3,$4,$5)`,[account,input.requestId,pack.units,pack.id,pack.amountKrw]);
  return [200,{testOnly:true,balance:await balance(db,account),credited:pack.units}];
 });
}
