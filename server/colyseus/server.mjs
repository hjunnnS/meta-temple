import{communityStore}from'./community.mjs';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {isIP,SocketAddress} from 'node:net';
import {resolve} from 'node:path';
import express from 'express';
import sirv from 'sirv';
import {matchMaker} from '@colyseus/core';
import {WebSocketTransport} from '@colyseus/ws-transport';
import {TempleRoom} from './temple-room.mjs';
import {CONTRACT,motion} from './contract.mjs';
const port=Number(process.env.PORT??18831),host=process.env.HOST??'127.0.0.1';
const origins=new Set((process.env.SASA_ALLOWED_ORIGINS??'http://127.0.0.1:4355,http://localhost:4355').split(',').filter(Boolean));
const allowed=origin=>!origin||origins.has(origin);
const app=express(),channels=new Map(),rate=new Map(),issuance=new Map(),sessions=new Map();
const tunnel=process.env.SASA_CLOUDFLARE_TUNNEL==='1';
const proxies=(process.env.SASA_TRUSTED_PROXIES??'').split(',').map(value=>value.trim()).filter(Boolean);
if(tunnel&&host!=='127.0.0.1')throw Error('Cloudflare Tunnel requires the loopback listener');
if(proxies.length)app.set('trust proxy',proxies);
const loopback=address=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(address);
const local=process.env.SASA_LOCAL_PRESENCE_TEST==='1'&&!tunnel&&!proxies.length&&host==='127.0.0.1';
const metrics={admitted:0,limited:0,full:0,snapshotsLimited:0,joined:0,left:0};
const minute=60000,sessionLifetime=30*minute;
function addressKey(request){
 const reported=request.get('CF-Connecting-IP');
 const tunneled=tunnel&&loopback(request.socket.remoteAddress)&&isIP(reported??'');
 const ip=(tunneled?reported:request.ip)??'unknown';
 if(ip.startsWith('::ffff:')&&isIP(ip.slice(7))===4)return ip.slice(7);
 if(isIP(ip)!==6)return ip;
 // Group IPv6 addresses by /64 so a browser on a privacy address keeps the same limit.
 const canonical=new SocketAddress({address:ip,family:'ipv6'}).address;
 const [start,end]=canonical.split('::');
 const prefix=start?start.split(':'):[];
 if(end!==undefined){
  const suffix=end?end.split(':'):[];
  prefix.push(...Array(8-prefix.length-suffix.length).fill('0'),...suffix);
 }
 return prefix.slice(0,4).join(':');
}
function allow(map,key,limit,now){
 let entry=map.get(key);
 if(!entry||entry.until<=now){entry={count:0,until:now+minute};map.set(key,entry);}
 return ++entry.count<=limit;
}
function limit(res){
 metrics.limited++;
 return res.set('Retry-After','60').status(429).json({error:'try_later'});
}
function channelDirectory(){
 return [...channels].map(([id,roomId])=>{
  const room=matchMaker.getLocalRoomById(roomId);
  return {id,count:room?.members.size??0,full:!room||room.hasReachedMaxClients()};
 });
}
app.disable('x-powered-by');
app.use((req,res,next)=>{const origin=req.get('origin');res.set('Cache-Control','no-store');if(!allowed(origin))return res.sendStatus(403);if(origin){res.set('Access-Control-Allow-Origin',origin);res.vary('Origin');res.set('Access-Control-Allow-Headers','Content-Type');res.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');}if(req.method==='OPTIONS')return res.sendStatus(204);next();});
app.get('/healthz',(_req,res)=>res.json({service:'sasa-colyseus',transport:'Colyseus 0.16 / WebSocket',layoutVersion:CONTRACT.layoutVersion,channels:CONTRACT.channels,capacity:CONTRACT.capacity}));
app.get('/presence/channels',(_req,res)=>res.json({capacity:CONTRACT.capacity,channels:channelDirectory()}));
app.use(express.json({limit:'4kb'}));
const community=communityStore(resolve(process.env.SASA_COMMUNITY_FILE??'.local/community.json')),pledgeRate=new Map();
app.get('/community/project',(_req,res)=>res.json(community.snapshot()));
app.post('/community/pledge',(req,res)=>{const now=Date.now(),ip=req.ip;let r=pledgeRate.get(ip);if(!r||r.until<now){r={until:now+60000,count:0};pledgeRate.set(ip,r);}if(++r.count>30)return res.status(429).json({error:'try_later'});try{res.json(community.pledge(req.body));}catch(e){res.status(e.message==='invalid_pledge'?400:409).json({error:e.message});}});
app.post('/presence/session',(req,res)=>{
 if(!req.get('origin')&&!local)return res.sendStatus(403);
 const now=Date.now(),address=addressKey(req);
 if(!allow(issuance,address,local?1000:45,now))return limit(res);
 const token=randomBytes(24).toString('base64url');
 sessions.set(token,{expiresAt:now+sessionLifetime,joins:new Map()});
 res.status(201).json({token});
});
app.post('/presence/join',async(req,res)=>{
 const address=addressKey(req),now=Date.now();
 if(!req.get('origin')&&!local)return res.sendStatus(403);
 if(!allow(rate,address,local?1000:150,now))return limit(res);
 const token=req.body?.visitorToken,session=typeof token==='string'&&sessions.get(token);
 if(!session||session.expiresAt<=now)return res.status(401).json({error:'visitor_session_required'});
 if(!allow(session.joins,'join',12,now))return limit(res);
 const channel=req.body?.channel;if(!Number.isInteger(channel)||!channels.has(channel))return res.status(400).json({error:'invalid_channel'});
 if(req.body.layoutVersion!==CONTRACT.layoutVersion)return res.status(409).json({error:'layout_mismatch'});
 const pose=motion(req.body);if(!pose)return res.status(400).json({error:'invalid_motion'});
 try{const seat=await matchMaker.joinById(channels.get(channel),{...pose,channel,layoutVersion:CONTRACT.layoutVersion});const {name,roomId,processId}=seat.room;metrics.admitted++;res.json({sessionId:seat.sessionId,room:{name,roomId,processId}});}catch{
  const directory=channelDirectory();
  if(!directory.find(item=>item.id===channel)?.full)return res.status(503).json({error:'channel_unavailable'});
  metrics.full++;
  res.status(409).json({error:'channel_full',suggestedChannel:directory.find(item=>!item.full)?.id??null});
 }
});
// Keep account, purchase and private-room APIs out of this anonymous presence server.
app.use(['/api','/matchmake','/presence','/community'],(_req,res)=>res.status(404).json({error:'not_found'}));
if(process.env.SASA_STATIC_DIR)app.use(sirv(resolve(process.env.SASA_STATIC_DIR),{single:true,etag:true,dev:true}));
app.use((_req,res)=>res.sendStatus(404));
app.use((error,_req,res,_next)=>res.status(error.status===413?413:400).json({error:'invalid_request'}));
const server=createServer(app);server.once('error',error=>{console.error('HTTP server failed:',error.code);process.exit(1);});const transport=new WebSocketTransport({server,maxPayload:4096,pingInterval:3000,pingMaxRetries:2,verifyClient:info=>info.origin?allowed(info.origin):local});
await matchMaker.setup();matchMaker.defineRoomType('temple',TempleRoom,{metrics});await matchMaker.accept();
for(let channel=1;channel<=CONTRACT.channels;channel++){const room=await matchMaker.createRoom('temple',{channel});channels.set(channel,room.roomId);}
transport.listen(port,host,()=>console.log('Sasa Colyseus listening on '+host+':'+port));
const cleanup=setInterval(()=>{
 const now=Date.now();
 for(const map of [rate,issuance,pledgeRate])for(const [key,value]of map)if(value.until<=now)map.delete(key);
 for(const [token,session] of sessions)if(session.expiresAt<=now)sessions.delete(token);
 if(Object.values(metrics).some(Boolean)){
  console.info('Presence counters',JSON.stringify(metrics));
  for(const key of Object.keys(metrics))metrics[key]=0;
 }
},minute);cleanup.unref();
for(const event of ['SIGINT','SIGTERM'])process.once(event,async()=>{clearInterval(cleanup);await matchMaker.gracefullyShutdown();transport.shutdown();process.exit(0);});
