import type {Slot} from './contracts.ts';
import {hallCeilingLanterns} from './hall-ceiling-layout.ts';
import {votiveWalls,wallCell} from './votive-wall-layout.ts';

export const hallOfferingZones=['Z09','Z10'] as const;

export function ceilingOfferingSlots():Slot[]{
 return hallCeilingLanterns().filter(lamp=>lamp.row<3&&Math.abs(lamp.position[0])<6).map(lamp=>({
  id:lamp.id.replace('common:daeung-ceiling:', 'sample:Z09:lantern:'),
  zoneId:'Z09',accepts:'lantern',rotationY:0,position:lamp.position
 }));
}

export function wallOfferingCells(){
 return votiveWalls.filter(wall=>wall.hall==='daeung').flatMap(wall=>
  Array.from({length:6},(_,i)=>{
   const col=Math.floor(wall.columns/2)-1+i%3,row=1+Math.floor(i/3);
   const cell=wallCell(wall,col,row);
   const slot:Slot={id:'sample:Z10:votive:'+wall.id+'-'+row+'-'+col,zoneId:'Z10',
    accepts:'votive',position:cell.position,rotationY:wall.yaw};
   return {wall,col,row,slot};
  }));
}

export const hallOfferingSlots=()=>[...ceilingOfferingSlots(),...wallOfferingCells().map(cell=>cell.slot)];
