import {Room} from '@colyseus/core';
import {CONTRACT,motion} from './contract.mjs';

export class TempleRoom extends Room {
 onCreate({channel,metrics}){
  this.channel=channel;
  this.metrics=metrics;
  this.maxClients=CONTRACT.capacity;
  this.autoDispose=false;
  this.members=new Map();
  this.dirty=false;
  this.setSeatReservationTime(8);
  this.onMessage('move',(client,input)=>{
   const previous=this.members.get(client.sessionId),now=performance.now();
   if(!previous||!Number.isSafeInteger(input?.sequence)||input.sequence<=previous.sequence||now-client.userData.received<50)return;
   client.userData.received=now;
   const pose=motion(input);
   if(!pose)return;
   const distance=Math.hypot(pose.position[0]-previous.position[0],pose.position[2]-previous.position[2]);
   if(distance>1.5+8*(now-client.userData.moved)/1000)return;
   const signature=JSON.stringify(pose);
   if(signature===client.userData.signature)previous.sequence=input.sequence;
   else{
    this.members.set(client.sessionId,{...pose,sequence:input.sequence,sessionId:client.sessionId});
    client.userData.signature=signature;
    this.dirty=true;
   }
   client.userData.moved=now;
  });
  this.onMessage('snapshot',client=>{
   const now=performance.now();
   if(now-client.userData.snapshotAt<1000){this.metrics.snapshotsLimited++;return;}
   client.userData.snapshotAt=now;
   this.sendSnapshot(client,[...this.members.values()]);
  });
  this.setSimulationInterval(()=>{
   if(!this.dirty)return;
   this.dirty=false;
   const participants=[...this.members.values()];
   for(const client of this.clients)this.sendSnapshot(client,participants);
  },100);
 }
 onAuth(_client,options){return options.layoutVersion===CONTRACT.layoutVersion&&options.channel===this.channel&&!!motion(options);}
 onJoin(client,options){
  const now=performance.now(),pose=motion(options);
  client.userData={received:-Infinity,snapshotAt:-Infinity,moved:now,signature:JSON.stringify(pose)};
  this.metrics.joined++;
  this.members.set(client.sessionId,{...pose,sequence:0,sessionId:client.sessionId});
  this.dirty=true;
 }
 onLeave(client){
  if(this.members.delete(client.sessionId)){this.metrics.left++;this.dirty=true;}
 }
 sendSnapshot(client,participants){
  if(!this.members.has(client.sessionId))return;
  client.send('snapshot',{schemaVersion:CONTRACT.schemaVersion,layoutVersion:CONTRACT.layoutVersion,channelId:String(this.channel),self:client.sessionId,count:participants.length,participants:participants.filter(peer=>peer.sessionId!==client.sessionId)});
 }
}
