import test from 'node:test';
import assert from 'node:assert/strict';
import {votiveWalls,wallCell,personalVotiveAnchor,personalVotiveCell} from '../src/votive-wall-layout.ts';
import {hallLampSlots} from '../src/contracts.ts';
test('main hall uses three interior surfaces and clears the shrine and entrance',()=>{
 const main=votiveWalls.filter(w=>w.hall==='daeung');assert.deepEqual([...new Set(main.map(w=>w.surface))].sort(),['back','left','right']);
 for(const w of main){
  assert(w.origin[1]+w.height<6.06,'stay below the ceiling');
  if(w.surface==='back')assert(Math.abs(w.origin[0])-w.width/2>7.15,'clear altar and aureoles');
  else{assert(Math.abs(w.origin[0])<13.25,'stay inside side walls');assert(w.origin[2]-w.width/2>30,'clear front doors');assert(w.origin[2]+w.width/2<46.35);}
 }
});
test('wall cells fit without overlap and retain twelve personal identities in reserved cells',()=>{
 const personal=hallLampSlots('votive');assert.equal(personal.length,12);const positions=new Set<string>();
 for(let i=0;i<personal.length;i++){const a=personalVotiveAnchor(i);assert(a.position.every(Number.isFinite));positions.add(a.position.join(','));}assert.equal(positions.size,12);
 for(const w of votiveWalls){
  const dx=(w.width-.20)/w.columns,dy=(w.height-.29)/w.rows;
  assert(.498*w.scale<dx,'ceramic diameter must fit column spacing');assert((.512+.15)*w.scale<dy,'lamp and hanging label must fit row spacing');
  let reserved=0;
  for(let r=0;r<w.rows;r++)for(let c=0;c<w.columns;c++){
   const {local}=wallCell(w,c,r);assert(Math.abs(local[0])+.249*w.scale<w.width/2);assert(local[1]+.512*w.scale<w.height);if(personalVotiveCell(w,c,r))reserved++;
  }
  assert.equal(reserved,w.hall==='indeung'?12:0);
 }
});
