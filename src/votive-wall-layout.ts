import {templePlaces} from './temple-layout.ts';
export interface VotiveWall {id:string;hall:'indeung'|'daeung';surface:'back'|'left'|'right';origin:readonly[number,number,number];yaw:number;width:number;height:number;columns:number;rows:number;scale:number}
const hall=templePlaces.find(p=>p.id==='indeung')!;
const turn=(x:number,y:number,z:number):readonly[number,number,number]=>[hall.x+x*Math.cos(hall.yaw)+z*Math.sin(hall.yaw),y,hall.z-x*Math.sin(hall.yaw)+z*Math.cos(hall.yaw)];
export const votiveWalls:readonly VotiveWall[]=[
 {id:'indeung-back',hall:'indeung',surface:'back',origin:turn(0,1.4025*hall.scale+.18,2.60),yaw:hall.yaw,width:11.3,height:2.03,columns:56,rows:10,scale:.25},
 {id:'daeung-back-left',hall:'daeung',surface:'back',origin:[-10.15,2.02,46.37],yaw:0,width:5.25,height:3.75,columns:12,rows:9,scale:.48},
 {id:'daeung-back-right',hall:'daeung',surface:'back',origin:[10.15,2.02,46.37],yaw:0,width:5.25,height:3.75,columns:12,rows:9,scale:.48},
 {id:'daeung-left',hall:'daeung',surface:'left',origin:[-13.15,2.02,38.2],yaw:-Math.PI/2,width:14.6,height:3.75,columns:36,rows:9,scale:.48},
 {id:'daeung-right',hall:'daeung',surface:'right',origin:[13.15,2.02,38.2],yaw:Math.PI/2,width:14.6,height:3.75,columns:36,rows:9,scale:.48},
];
export function wallCell(w:VotiveWall,col:number,row:number){
 const x=(col-(w.columns-1)/2)*(w.width-.20)/w.columns,y=.13+row*(w.height-.29)/w.rows,z=-.09;
 return {local:[x,y,z] as const,position:[w.origin[0]+x*Math.cos(w.yaw)+z*Math.sin(w.yaw),w.origin[1]+y,w.origin[2]-x*Math.sin(w.yaw)+z*Math.cos(w.yaw)] as const};
}
/** Keep all twelve server-issued identities; only their visual wall anchors change. */
export function personalVotiveAnchor(index:number){const wall=votiveWalls[0],cell=wallCell(wall,25+index%6,Math.floor(index/6));return{...cell,yaw:wall.yaw,scale:wall.scale};}
export function personalVotiveCell(w:VotiveWall,col:number,row:number){return w.id==='indeung-back'&&row<2&&col>=25&&col<31;}
