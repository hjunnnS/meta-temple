import policy from '../server/colyseus/channel-policy.json';
import {colyseusEndpoint, presenceUrl} from './colyseus-presence';
import {locale,t} from './locales';

type ChannelStatus={id:number;count:number;full:boolean};

export function visitChannelPicker(dialog:HTMLDialogElement,select:HTMLSelectElement){
 const label=(id:number)=>locale==='ko'?id+'채널':String(id);
 for(let id=1;id<=policy.channels;id++)select.add(new Option(label(id),String(id)));
 let request:AbortController|undefined;
 function render(channels:ChannelStatus[],capacity:number){
  const entries=new Map(channels.map(channel=>[channel.id,channel]));
  for(const option of select.options){
   const id=Number(option.value),entry=entries.get(id);
   option.textContent=label(id)+(entry?' · '+entry.count+'/'+capacity+(entry.full?' · '+t('만석'):''):'');
   option.disabled=!!entry?.full&&option.value!==select.value;
  }
 }
 async function refresh(){
  if(request||!dialog.open||document.hidden)return;
  const controller=new AbortController();
  request=controller;
  try{
   const url=colyseusEndpoint?presenceUrl(colyseusEndpoint,'/presence/channels'):'/api/service/channel/list';
   const response=await fetch(url,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(4000)])});
   if(!response.ok)throw Error();
   const {channels,capacity}=await response.json() as {channels:ChannelStatus[];capacity:number};
   if(!controller.signal.aborted)render(channels,capacity);
  }catch{
   if(!controller.signal.aborted)render([],policy.capacity);
  }finally{
   if(request===controller)request=undefined;
  }
 }
 const observer=new MutationObserver(()=>{if(dialog.open)void refresh();else{request?.abort();request=undefined;}});
 observer.observe(dialog,{attributeFilter:['open']});
 const timer=window.setInterval(refresh,5000);
 return ()=>{observer.disconnect();clearInterval(timer);request?.abort();};
}
