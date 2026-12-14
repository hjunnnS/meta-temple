import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';

const state=resolve('.m3-local/qa-yeonhwa');
process.env.SASA_LOCAL_INTEGRATION='1';
process.env.SASA_STATE_DIR=state;
process.env.SASA_DB_HOST=resolve(state,'socket');
process.env.SASA_DB_PORT='54841';
process.env.SASA_DB_NAME='temple_test';
const {pool}=await import('../server/service/database.mjs');
const {trade}=await import('../server/service/trade.mjs');
const {trialCharge,balance}=await import('../server/service/yeonhwa.mjs');

const account=randomUUID();
try{
 const {rows:[slot]}=await pool.query(`
  SELECT id FROM slots s WHERE kind='candle'
  AND NOT EXISTS(SELECT 1 FROM reservations r WHERE r.slot_id=s.id AND released_at IS NULL)
  AND NOT EXISTS(SELECT 1 FROM installations i WHERE i.slot_id=s.id AND removed_at IS NULL) LIMIT 1`);
 assert(slot);
 await pool.query('INSERT INTO accounts(id) VALUES($1)',[account]);
 const [chargeStatus]=await trialCharge(account,{packageId:'yeonhwa-7',revision:1,requestId:randomUUID()});
 assert.equal(chargeStatus,200);
 const {rows:[priorHold]}=await pool.query(`
  INSERT INTO reservations(account_id,slot_id,kind,expires_at,released_at)
  VALUES($1,$2,'candle',now(),now()) RETURNING id`,[account,slot.id]);
 const {rows:[priorOrder]}=await pool.query(`
  INSERT INTO orders(reservation_id,account_id,slot_id,amount_krw,term_days,status)
  VALUES($1,$2,$3,3000,7,'installed') RETURNING id`,[priorHold.id,account,slot.id]);
 await pool.query(`
  INSERT INTO installations(order_id,account_id,slot_id,starts_at,ends_at)
  VALUES($1,$2,$3,now(),now()+interval '1 day')`,[priorOrder.id,account,slot.id]);

 // Simulate a slot changing after the reservation was granted.
 const {rows:[hold]}=await pool.query(`
  INSERT INTO reservations(account_id,slot_id,kind,offer_id,expires_at,quoted_days,quoted_yeonhwa,inscription)
  VALUES($1,$2,'candle','candle-yeonhwa-7',now()+interval '5 minutes',7,3,'{}') RETURNING id`,[account,slot.id]);
 const attempt=()=>trade('yeonhwa-install','POST',{holdId:hold.id},account,{yeonhwaTrial:true});
 await assert.rejects(attempt,{code:'23505',constraint:'installed_slot'});
 assert.equal(await balance(pool,account),7);
 assert.equal((await pool.query('SELECT 1 FROM orders WHERE reservation_id=$1',[hold.id])).rowCount,0);
 const [,pending]=await trade('hold','GET',{},account,{yeonhwaTrial:true});
 assert.equal(pending.hold.id,hold.id);

 await pool.query('UPDATE installations SET removed_at=now() WHERE order_id=$1',[priorOrder.id]);
 const [status,installed]=await attempt();
 assert.equal(status,200);
 assert.equal(installed.status,'installed');
 assert.equal(installed.balance,4);
 console.log('PASS installation conflict rolls back spend and order, hold retained, retry installs exactly once');
}finally{
 for(const table of ['events','yeonhwa_entries','installations','orders','reservations']){
  await pool.query('DELETE FROM '+table+' WHERE account_id=$1',[account]);
 }
 await pool.query('DELETE FROM accounts WHERE id=$1',[account]);
 await pool.end();
}
