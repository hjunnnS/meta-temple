import test from 'node:test';import assert from 'node:assert/strict';
import{hallCeiling,hallCeilingLanterns,ceilingClearHalfWidth}from'../src/hall-ceiling-layout.ts';
test('ceiling lanterns keep the aisle, altar, walls, beams and headroom clear',()=>{
 const slots=hallCeilingLanterns();assert(slots.length>=150&&slots.length<=200);assert.equal(new Set(slots.map(s=>s.id)).size,slots.length);
 assert(hallCeiling.bodyY+hallCeiling.tagBottom-1.69>2.7);assert(hallCeiling.wireY<6.06);assert(hallCeiling.bodyY+hallCeiling.bodyTop<hallCeiling.wireY);
 for(const s of slots){const[x,y,z]=s.position;assert(Math.abs(x)-hallCeiling.radius>=ceilingClearHalfWidth(z));assert(Math.abs(x)+hallCeiling.radius<13.15);assert(z+hallCeiling.radius<43.73);assert(z-hallCeiling.radius>30);assert.equal(y,hallCeiling.bodyY);assert(!s.id.startsWith('sample:'));}
 for(const a of slots)for(const b of slots)if(a!==b)assert(Math.hypot(a.position[0]-b.position[0],a.position[2]-b.position[2])>2*hallCeiling.radius,'lantern silhouettes must not intersect');
 const pink=slots.filter(s=>s.colour===0).length,green=slots.filter(s=>s.colour===1).length;assert(pink>slots.length*.35&&green>slots.length*.35);assert(slots.filter(s=>s.colour===2).length<slots.length*.2);
});
