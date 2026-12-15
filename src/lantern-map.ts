import {LANTERN_PALETTE,lanternColourIndex,type Vec3} from './contracts';
import {t} from './locales';
import './lantern-map.css';

export interface MapSlot {slotId:string;position:Vec3;status:'free'|'reserved'|'occupied'}
const statusText={free:'선택 가능',reserved:'예약 중',occupied:'설치됨'};
export function lanternMap(slots:MapSlot[],initial:string|undefined,select:(id:string)=>void,indoor=false){
 const far=indoor?'불단':'대웅전',near=indoor?'대웅전 입구':'천왕문';
 const seatNumber=(id:string)=>indoor?id.split(':').slice(3).join(':'):id.slice(-4);
 const root=document.createElement('section');root.className='lantern-map fixture-seat-map';root.dataset.kind='lantern';
 const rows=new Map<number,MapSlot[]>();
 for(const slot of slots){
  const x=slot.position[0];
  if(!rows.has(x))rows.set(x,[]);
  rows.get(x)!.push(slot);
 }
 const byId=new Map(slots.map(slot=>[slot.slotId,slot]));
 const columns=[...rows.entries()].sort(([a],[b])=>a-b);
 function heading(text:string){const h=document.createElement('h3');h.textContent=text;root.append(h);}
 function label(text:string){const p=document.createElement('p');p.textContent=text;root.append(p);}
 function button(text:string,click:()=>void){
  const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=click;return b;
 }
 function lanternIcon(slot:MapSlot){
  const icon=document.createElement('span');icon.className='fixture-seat-icon lantern-seat-icon';
  icon.setAttribute('aria-hidden','true');
  icon.style.setProperty('--dye',LANTERN_PALETTE[lanternColourIndex(slot.position)]);
  icon.dataset.status=slot.status;
  return icon;
 }
 function overview(returnTo?:number){
  root.replaceChildren();select('');heading(t(indoor?'대웅전 천장 연등 배치도':'연등 배치도'));label(t('줄을 선택하세요'));
  label('▲ '+t(far));
  const plan=document.createElement('div');plan.className='lantern-plan';root.append(plan);
  columns.forEach(([,row],i)=>{
   const free=row.filter(slot=>slot.status==='free').length;
   const b=button('',()=>detail(i));b.className='fixture-group lantern-group';
   const number=document.createElement('strong'),availability=document.createElement('small');
   const preview=document.createElement('span');preview.className='fixture-mini lantern-mini';preview.setAttribute('aria-hidden','true');
   number.textContent=t('줄')+' '+(i+1);
   availability.textContent=free?t('빈자리')+' '+free:t('만석');
   b.dataset.row=String(i);b.disabled=free===0;
   const visible=[...row].sort((a,b)=>b.position[2]-a.position[2]);
   const thumbnails=visible.filter((_,j)=>j%Math.ceil(visible.length/5)===0);
   for(const slot of thumbnails){
    const icon=lanternIcon(slot);icon.dataset.mapSlot=slot.slotId;preview.append(icon);
   }
   b.append(preview,number,availability);
   plan.append(b);if(i===returnTo)b.focus();
  });
  label('▼ '+t(near));
 }
 function detail(index:number,selected=''){
  root.replaceChildren();select(selected);
  root.append(button('‹ '+t('연등 배치도'),()=>overview(index)));
  heading(t('줄')+' '+(index+1)+' · '+t('설치 자리'));
  label(t(far)+' → '+t(near));
  const preview=document.createElement('p');preview.className='lantern-seat-preview';preview.setAttribute('role','status');preview.textContent=selected?t('선택한 자리')+' · '+seatNumber(selected):t('밝은 테두리의 자리를 선택하세요.');root.append(preview);const grid=document.createElement('div');grid.className='lantern-seats fixture-frame';root.append(grid);
  for(const slot of [...columns[index][1]].sort((a,b)=>b.position[2]-a.position[2])){
   const b=button('',()=>{
    const previous=grid.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if(previous){previous.setAttribute('aria-pressed','false');previous.querySelector('small')!.textContent=t(statusText.free);}
    b.setAttribute('aria-pressed','true');b.querySelector('small')!.textContent=t('선택한 자리');select(slot.slotId);preview.textContent=t('선택한 자리')+' · '+t('줄')+' '+(index+1)+' · '+seatNumber(slot.slotId)+' · '+t(far)+' → '+t(near);
   });
   const id=document.createElement('strong');id.textContent=seatNumber(slot.slotId);
   const status=document.createElement('small');status.textContent=t(slot.slotId===selected?'선택한 자리':statusText[slot.status]);
   b.style.setProperty('--dye',LANTERN_PALETTE[lanternColourIndex(slot.position)]);
   b.dataset.slot=slot.slotId;b.disabled=slot.status!=='free';b.setAttribute('aria-pressed',String(slot.slotId===selected));
   b.dataset.status=slot.status;b.append(lanternIcon(slot),id,status);grid.append(b);
  }
  if(!selected)grid.querySelector<HTMLButtonElement>('button:enabled')?.focus({preventScroll:true});
 }
 function update(statuses:Map<string,MapSlot['status']>){
  for(const [id,status] of statuses){const slot=byId.get(id);if(slot)slot.status=status;}
  for(const row of root.querySelectorAll<HTMLButtonElement>('[data-row]')){
   const free=columns[Number(row.dataset.row)][1].filter(slot=>slot.status==='free').length;
   row.disabled=!free;row.querySelector('small')!.textContent=free?t('빈자리')+' '+free:t('만석');
  }
  for(const dot of root.querySelectorAll<HTMLElement>('[data-map-slot]')){const status=byId.get(dot.dataset.mapSlot!)!.status;dot.dataset.status=status;}
  for(const seat of root.querySelectorAll<HTMLButtonElement>('[data-slot]')){
   const status=byId.get(seat.dataset.slot!)!.status;
   seat.dataset.status=status;seat.disabled=status!=='free';seat.querySelector('.fixture-seat-icon')?.setAttribute('data-status',status);
   seat.querySelector('small')!.textContent=t(!seat.disabled&&seat.getAttribute('aria-pressed')==='true'?'선택한 자리':statusText[status]);
   if(seat.disabled&&seat.getAttribute('aria-pressed')==='true'){seat.setAttribute('aria-pressed','false');select('');const preview=root.querySelector('.lantern-seat-preview');if(preview)preview.textContent=t('밝은 테두리의 자리를 선택하세요.');}
  }
 }
 const index=columns.findIndex(([,row])=>row.some(s=>s.slotId===initial));
 if(index>=0)detail(index,columns[index][1].some(s=>s.slotId===initial&&s.status==='free')?initial:undefined);else overview();
 return {root,update};
}
