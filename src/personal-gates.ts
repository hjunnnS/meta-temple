/** One private space, four public entrances; the existing tree gate stays fixed. */
export const personalGates=[
 {id:'tree',x:94,z:40,location:'나만 입장하는 조용한 공간',auxiliary:false,approach:-1},
 {id:'tea',x:74,z:-60,location:'차·커피 쉼터',auxiliary:true,approach:-1},
 {id:'rear',x:24,z:78,location:'명상숲 · 뒤뜰',auxiliary:true,approach:-1},
 {id:'west',x:-32,z:-16,location:'인등전',auxiliary:true,approach:1},
] as const;
export type PersonalGate=typeof personalGates[number];
export const personalGate=personalGates[0];
export const gateArrival=(gate:Pick<PersonalGate,'x'|'z'|'approach'>):readonly[number,number]=>[gate.x+gate.approach*2.5,gate.z];
export function nearestPersonalGate(x:number,z:number){return personalGates.reduce((best,g)=>Math.hypot(g.x-x,g.z-z)<Math.hypot(best.x-x,best.z-z)?g:best,personalGate as PersonalGate);}
export function crossingPersonalGate(gate:Pick<PersonalGate,'x'|'z'>,x:number,z:number){return Math.abs(x-gate.x)<.65&&Math.abs(z-gate.z)<1.1;}
