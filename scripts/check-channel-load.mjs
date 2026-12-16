import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {Client} from 'colyseus.js';
import {CONTRACT} from '../server/colyseus/contract.mjs';

const endpoint=new URL(process.env.SASA_CHANNEL_ORIGIN??'http://127.0.0.1:18849');
assert.equal(endpoint.hostname,'127.0.0.1','Use an isolated local Colyseus server.');
const client=new Client(endpoint.origin);
const pose={position:[0,.245,-65],yaw:0,animation:'walk'};
const duration=Number(process.env.SASA_LOAD_SECONDS??30)*1000;
assert(Number.isFinite(duration)&&duration>=5000);
const all=[];
async function reserve(channel){
 const session=await fetch(new URL('/presence/session',endpoint),{method:'POST'});
 assert.equal(session.status,201);
 const {token:visitorToken}=await session.json();
 return fetch(new URL('/presence/join',endpoint),{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({...pose,channel,layoutVersion:CONTRACT.layoutVersion,visitorToken})
 });
}
async function connect(channel){
 const response=await reserve(channel);
 assert.equal(response.status,200);
 const room=await client.consumeSeatReservation(await response.json());
 const visitor={room,channel,snapshot:null,joinedAt:performance.now()};
 all.push(visitor);
 room.onMessage('snapshot',snapshot=>{visitor.snapshot=snapshot;visitor.observe?.(snapshot);});
 room.send('snapshot');
 return visitor;
}
async function until(condition,timeout=5000){
 const start=performance.now();
 while(!condition()){
  assert(performance.now()-start<timeout,'Timed out waiting for current room snapshots');
  await wait(30);
 }
}
const health=await (await fetch(new URL('/healthz',endpoint))).json();
assert.equal(health.channels,CONTRACT.channels);
assert.equal(health.capacity,CONTRACT.capacity);
try{
 const start=performance.now();
 for(let id=1;id<=CONTRACT.channels;id++){
  for(let count=0;count<CONTRACT.capacity;count+=10){
   await Promise.all(Array.from({length:Math.min(10,CONTRACT.capacity-count)},()=>connect(id)));
  }
 }
 const joinedMs=Math.round(performance.now()-start);
 await until(()=>all.every(({snapshot,channel})=>snapshot?.count===CONTRACT.capacity&&Number(snapshot.channelId)===channel));
 const directory=await (await fetch(new URL('/presence/channels',endpoint))).json();
 assert(directory.channels.length===10&&directory.channels.every(row=>row.count===50&&row.full));
 assert.equal(new Set(all.map(({room})=>room.roomId)).size,CONTRACT.channels);
 assert.deepEqual(await (await reserve(1)).json(),{error:'channel_full',suggestedChannel:null});
 const baselines=new Map();
 const sent=new Map(),lags=[];
 let samples=0,sequence=0;
 for(let id=1;id<=CONTRACT.channels;id++){
  const members=all.filter(visitor=>visitor.channel===id);
  baselines.set(id,new Set(members.map(({room})=>room.sessionId)));
  members[1].observe=snapshot=>{
   const update=snapshot.participants.find(peer=>peer.sessionId===members[0].room.sessionId);
   const key=id+':'+update?.sequence;
   if(sent.has(key)){lags.push(performance.now()-sent.get(key));sent.delete(key);}
  };
 }
 const activeSince=performance.now();
 while(performance.now()-activeSince<duration){
  sequence++;
  const time=performance.now();
  for(let id=1;id<=CONTRACT.channels;id++)sent.set(id+':'+sequence,time);
  samples+=CONTRACT.channels;
  const position=[Math.sin(sequence/10),.245,-65];
  for(const {room} of all)room.send('move',{...pose,position,sequence});
  await wait(Math.max(0,200-(performance.now()-time)));
 }
 await wait(500);
 for(const {snapshot,room,channel} of all){
  assert.equal(snapshot.count,50);
  assert.equal(snapshot.participants.length,49);
  assert(snapshot.participants.every(peer=>baselines.get(channel).has(peer.sessionId)&&peer.sessionId!==room.sessionId));
 }
 const departed=all.find(visitor=>visitor.channel===10);
 await departed.room.leave();
 const observer=all.find(visitor=>visitor.channel===10&&visitor!==departed);
 await until(()=>observer.snapshot?.count===49);
 const replacement=await connect(10);
 await until(()=>replacement.snapshot?.count===50&&observer.snapshot?.count===50);
 const sorted=lags.sort((a,b)=>a-b);
 const p95=Math.round(sorted[Math.ceil(sorted.length*.95)-1]);
 assert(lags.length>=samples*.90,'At least 90% of sampled movement updates should arrive');
 assert(p95<=500,'95% of measured movement updates should arrive within 500ms under local load');
 console.log(JSON.stringify({channels:10,capacity:50,connected:500,joinedMs,seconds:duration/1000,sentTicks:sequence,observed:lags.length,samples,p95Ms:p95,reconnect:true}));
}finally{
 await Promise.allSettled(all.filter(({room})=>room.connection.isOpen).map(({room})=>room.leave()));
}
