import test from'node:test';import assert from'node:assert/strict';import{pagodaProgress}from'../src/donation-pagoda-progress.ts';
test('already-built fifth is separate from funding the remaining four milestones',()=>{
 for(const[points,phase,percent]of[[0,0,20],[24999,0,20],[25000,1,40],[49999,1,40],[50000,2,60],[75000,3,80],[99999,3,80],[100000,4,100]]){const p=pagodaProgress(points,100000);assert.equal(p.phase,phase);assert.equal(p.percent,percent);assert.equal(p.complete,phase===4);}
 assert.equal(pagodaProgress(0,100000).nextFunding,25000);assert.equal(pagodaProgress(25000,100000).nextFunding,50000);assert.equal(pagodaProgress(100000,100000).remainingPercent,0);
});
test('bad or out of range progress cannot create phantom completion',()=>{for(const total of[NaN,Infinity,-10])assert.equal(pagodaProgress(total,100000).percent,20);assert.equal(pagodaProgress(200000,100000).percent,100);assert.equal(pagodaProgress(1000,0).percent,20);});
