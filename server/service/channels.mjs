import {validTemplePose} from '../../src/prayer-halls.ts';
import {validFace} from '../../src/face-types.ts';
import {randomUUID} from 'node:crypto';
import policy from '../colyseus/channel-policy.json' with {type:'json'};
import {zones,layoutDraft} from '../../src/contracts.ts';

function zoneAt([x,,z]){
 return zones.findLast(zone=>Math.abs(x-zone.center[0])<=zone.size[0]/2&&Math.abs(z-zone.center[2])<=zone.size[1]/2)?.id??'grounds';
}
export function channels(clock=Date.now){
 const members=new Map();
 function expire(now){
  for(const [id,v] of members)if(now-v.seen>20000)members.delete(id);
 }
 function directory(){
  expire(clock());
  const counts=new Map();
  for(const {channel} of members.values())counts.set(channel,(counts.get(channel)??0)+1);
  return {capacity:policy.capacity,channels:Array.from({length:policy.channels},(_,index)=>{
   const id=index+1,count=counts.get(id)??0;
   return {id,count,full:count>=policy.capacity};
  })};
 }
 function presence(account,session,action,input){
  const now=clock();
  expire(now);
  let v=members.get(account);
  if(action==='logout'){if(v?.session===session)members.delete(account);return [200,{}];}
  if(action==='join'){
   if(!Number.isInteger(input.channel)||input.channel<1||input.channel>policy.channels)return [400,{}];
   const count=[...members.values()].filter(m=>m!==v&&m.channel===input.channel).length;
   if(count>=policy.capacity)return [409,{error:'full',suggestedChannel:directory().channels.find(item=>!item.full)?.id??null}];
   if(!v||v.session!==session||v.channel!==input.channel){
    v={session,channel:input.channel,id:randomUUID(),seen:now,moved:now,sequence:0,position:[0,.245,-65],yaw:0,animation:'idle',face:"human",wearingRobe:false};members.set(account,v);
   }
  }else{
   if(!v||v.session!==session||input.self!==v.id)return [410,{}];
   if(action==='leave'){members.delete(account);return [200,{}];}
   const {sequence,position,yaw,animation}=input;
   if(action!=='move'||(input.meditating!==undefined&&typeof input.meditating!=='boolean')||(input.bellProgress!==undefined&&(!Number.isFinite(input.bellProgress)||input.bellProgress<0||input.bellProgress>1))||(input.bellHit!==undefined&&(!Number.isSafeInteger(input.bellHit)||input.bellHit<0))||(input.drinkLift!==undefined&&(!Number.isFinite(input.drinkLift)||input.drinkLift<0||input.drinkLift>1))||(input.beverage!==undefined&&!['tea','coffee'].includes(input.beverage))||(input.bowProgress!==undefined&&(!Number.isFinite(input.bowProgress)||input.bowProgress<0||input.bowProgress>1))||(input.face!==undefined&&!validFace(input.face))||(input.wearingRobe!==undefined&&typeof input.wearingRobe!=='boolean')||!Number.isSafeInteger(sequence)||sequence<1||!validTemplePose(position)||!Number.isFinite(yaw)||!['idle','walk','worship','sit','bell'].includes(animation))return [400,{}];
   if(sequence>v.sequence){
    if(v.sequence&&Math.hypot(...position.map((n,i)=>n-v.position[i]))>1+9*(now-v.moved)/1000)return [422,{}];
    Object.assign(v,{sequence,position,yaw,animation,bellProgress:input.bellProgress,bellHit:input.bellHit??v.bellHit??0,drinkLift:input.drinkLift??0,beverage:input.beverage??'tea',meditating:input.meditating??false,bowProgress:input.bowProgress,face:input.face??v.face,wearingRobe:input.wearingRobe??v.wearingRobe,moved:now});
   }
  }
  v.seen=now;
  const peers=[...members.values()].filter(m=>m.channel===v.channel);
  const participants=peers.filter(m=>m!==v&&zoneAt(m.position)===zoneAt(v.position)).map(m=>({sessionId:m.id,position:m.position,yaw:m.yaw,animation:m.animation,bellProgress:m.bellProgress,bellHit:m.bellHit,drinkLift:m.drinkLift,beverage:m.beverage,meditating:m.meditating??false,bowProgress:m.bowProgress,face:m.face,wearingRobe:m.wearingRobe,sequence:m.sequence}));
  return [200,{schemaVersion:1,layoutVersion:layoutDraft.version,channelId:String(v.channel),self:v.id,count:peers.length,participants}];
 }
 return Object.assign(presence,{directory});
}
