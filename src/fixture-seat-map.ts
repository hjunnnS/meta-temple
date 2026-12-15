import {plaqueSlot} from './contracts';
import {t} from './locales';
import type {MapSlot} from './lantern-map';
import type {Offering} from './reception';

type FixtureKind=Exclude<Offering,'lantern'>;
type SlotPosition={group:string;row:number;column:number};
const plaques=new Map<string,SlotPosition>();
for(let rack=0;rack<3;rack++)for(let row=0;row<2;row++)for(let column=0;column<9;column++){
 plaques.set(plaqueSlot(rack,row,column).id,{group:String(rack+1),row,column});
}
const wallLabels:Record<string,string>={
 'daeung-back-left':'불상 왼쪽 벽','daeung-back-right':'불상 오른쪽 벽',
 'daeung-left':'왼쪽 측벽','daeung-right':'오른쪽 측벽'
};
function layout(kind:FixtureKind,slot:MapSlot):SlotPosition {
 if(kind==='plaque')return plaques.get(slot.slotId)!;
 const id=slot.slotId.split(':').at(-1)!;
 if(kind==='candle'){
  const [caseNumber,position]=id.split('-').map(Number);
  return {group:String(caseNumber),row:0,column:position};
 }
 if(kind==='votive'&&id.startsWith('daeung-')){
  const fields=id.split('-');
  return {group:fields.slice(0,-2).join('-'),row:-Number(fields.at(-2)),column:Number(fields.at(-1))};
 }
 const index=Number(id)-1;
 return {group:'1',row:kind==='votive'? -Math.floor(index/6):0,column:kind==='votive'?index%6:index};
}
const heading={votive:'인등 벽면 배치도',memorial:'추모등 진열대 배치도',plaque:'소원패 걸이대 배치도',candle:'봉헌초 촛불함 배치도'};
const fixture={votive:'인등 벽면',memorial:'추모등 진열대',plaque:'소원패 걸이대',candle:'촛불함'};
const names={free:'빈자리',reserved:'예약 중',occupied:'설치됨'};

export function fixtureSeatMap(kind:FixtureKind,slots:MapSlot[],preferred:string|undefined,select:(id:string)=>void){
 const root=document.createElement('section');
 root.className='offering-slot-map fixture-seat-map';
 root.dataset.kind=kind;
 const groups=new Map<string,MapSlot[]>();
 for(const slot of slots){
  const {group}=layout(kind,slot);
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group)!.push({...slot});
 }
 let current:string|undefined,selected=preferred??'';
 const groupName=(id:string)=>t(wallLabels[id]??fixture[kind])+(wallLabels[id]?'':' '+id);
 const silhouette=()=>{
  const icon=document.createElement('span');
  icon.className='fixture-seat-icon';icon.setAttribute('aria-hidden','true');return icon;
 };
 function button(label:string,run:()=>void){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=run;return b;
 }
 function draw(){
  const focus=(document.activeElement as HTMLElement|null)?.dataset.slot;
  root.replaceChildren();
  const h=document.createElement('h3');h.textContent=t(heading[kind]);root.append(h);
  if(!current){
   const grid=document.createElement('div');grid.className='fixture-overview';
   for(const [id,list] of groups){
    const free=list.filter(slot=>slot.status==='free').length;
    const tile=button(groupName(id),()=>{current=id;selected='';select('');draw();root.querySelector<HTMLButtonElement>('[data-slot]:enabled')?.focus({preventScroll:true});});
    tile.className='fixture-group';tile.dataset.row=id;tile.disabled=free===0;
    const preview=document.createElement('span');preview.className='fixture-mini';preview.setAttribute('aria-hidden','true');
    for(const slot of list.slice(0,9)){const icon=silhouette();icon.dataset.status=slot.status;preview.append(icon);}
    tile.prepend(preview);
    const state=document.createElement('small');state.textContent=free?t('빈자리')+' '+free:t('만석');tile.append(state);grid.append(tile);
   }
   root.append(grid);return;
  }
  if(groups.size>1)root.append(button('‹ '+t('배치도 전체 보기'),()=>{
   const previous=current;current=undefined;selected='';select('');draw();
   [...root.querySelectorAll<HTMLButtonElement>('[data-row]')].find(b=>b.dataset.row===previous)?.focus({preventScroll:true});
  }));
  const section=document.createElement('p');section.textContent=groupName(current)+' · '+t('설치 자리');root.append(section);
  const list=groups.get(current)??[];
  const rows=new Map<number,MapSlot[]>();
  for(const slot of list){
   const row=layout(kind,slot).row;
   if(!rows.has(row))rows.set(row,[]);
   rows.get(row)!.push(slot);
  }
  const frame=document.createElement('div');frame.className='fixture-frame';
  for(const [,row] of [...rows].sort(([a],[b])=>a-b)){
   const line=document.createElement('div');line.className='fixture-row';
   line.style.setProperty('--fixture-columns',String(row.length));
   for(const slot of row.sort((a,b)=>layout(kind,a).column-layout(kind,b).column)){
    const id=slot.slotId.split(':').at(-1)!;
    const b=button('',()=>{selected=slot.slotId;select(selected);draw();});
    b.dataset.slot=slot.slotId;b.dataset.status=slot.status;b.disabled=slot.status!=='free';
    b.setAttribute('aria-pressed',String(selected===slot.slotId));
    const number=document.createElement('strong');number.textContent=id.startsWith('daeung-')?id.split('-').slice(-2).join('-'):id;
    const state=document.createElement('small');state.textContent=t(selected===slot.slotId?'선택한 자리':names[slot.status]);
    const icon=silhouette();icon.dataset.status=slot.status;b.append(icon,number,state);line.append(b);
   }
   frame.append(line);
  }
  root.append(frame);
  if(focus)for(const b of root.querySelectorAll<HTMLButtonElement>('button[data-slot]'))if(b.dataset.slot===focus&&!b.disabled)b.focus({preventScroll:true});
 }
 current=[...groups].find(([,list])=>list.some(slot=>slot.slotId===preferred&&slot.status==='free'))?.[0];
 if(!current){selected='';if(groups.size===1)current=groups.keys().next().value;}
 draw();select(selected);
 return {root,update(statuses:Map<string,MapSlot['status']>){
  for(const list of groups.values())for(const slot of list){
   const status=statuses.get(slot.slotId);if(status)slot.status=status;
   if(selected===slot.slotId&&slot.status!=='free'){selected='';select('');}
  }
  if(!current){draw();return;}
  const seats=new Map((groups.get(current)??[]).map(slot=>[slot.slotId,slot]));
  for(const button of root.querySelectorAll<HTMLButtonElement>('[data-slot]')){
   const slot=seats.get(button.dataset.slot!);if(!slot)continue;
   button.disabled=slot.status!=='free';button.dataset.status=slot.status;
   button.setAttribute('aria-pressed',String(selected===slot.slotId));
   button.querySelector('small')!.textContent=t(selected===slot.slotId?'선택한 자리':names[slot.status]);
   button.querySelector('.fixture-seat-icon')?.setAttribute('data-status',slot.status);
  }
 }};
}
