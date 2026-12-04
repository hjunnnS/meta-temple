import test from 'node:test';
import assert from 'node:assert/strict';
import {personalGate,personalGates,gateArrival,nearestPersonalGate,crossingPersonalGate} from '../src/personal-gates.ts';
import {insideGround,auxiliaryGateApproaches} from '../src/temple-terrain.ts';
test('four distributed entrances preserve the tree gate and usable return approaches',()=>{
 assert.equal(personalGates.length,4);assert.deepEqual([personalGate.x,personalGate.z],[94,40]);
 for(const route of auxiliaryGateApproaches)for(const [x,z]of route)assert(insideGround(x,z,.325),'spur must remain on dry walkable ground');
 assert.equal(new Set(personalGates.map(g=>g.id)).size,4);
 for(const g of personalGates){
  const [x,z]=gateArrival(g);assert(insideGround(x,z,.325),g.id+' approach');assert(insideGround(g.x,g.z,.325),g.id+' threshold');
  assert.equal(nearestPersonalGate(x,z).id,g.id);assert(crossingPersonalGate(g,g.x,g.z));assert(!crossingPersonalGate(g,x,z),'return must not immediately re-enter');
  assert(!(Math.abs(g.x)<30&&g.z>=-6&&g.z<=23),'keep central court open');
  for(const other of personalGates)if(g!==other)assert(Math.hypot(g.x-other.x,g.z-other.z)>20);
 }
});
