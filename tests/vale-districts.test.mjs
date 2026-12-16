import assert from 'node:assert/strict';
import {test} from 'node:test';
import {VALE_AREAS,VALE_DISTRICTS,VALE_ROADS,valeGrade,valeRegionId,valeIsForest,valePaint} from '../src/vale-layout.js';

test('large peripheral districts surround green middle without moving snow off the summit',()=>{
 for(const [id, min] of Object.entries({ruins:4500,desert:13000,swamp:12000,furnace:15000,abyss:12000})){
  const a=VALE_AREAS[id];
  assert.equal(valeRegionId(a.x,a.z),id);
  assert.ok(Math.max(Math.abs(a.x),Math.abs(a.z))>=140,id);
  let coverage=0;
  for(let z=-230;z<=230;z+=5)for(let x=-230;x<=230;x+=5)
   if(valeRegionId(x,z)===id)coverage+=25;
  assert.ok(coverage>=min,[id,coverage]);
 }
 for(const [x,z] of [[0,0],[-60,0],[0,75],[75,-50]])assert.ok(valeIsForest(x,z));
 const peak=VALE_AREAS.porcelain;
 assert.equal(valeRegionId(peak.x,peak.z),'porcelain');
 assert.equal(valeGrade(peak.x,peak.z),peak.y);
 assert.ok(Object.keys(VALE_DISTRICTS).every(id=>VALE_AREAS[id].y<peak.y));
});
test('the wide biome edges visibly differ from central forest, and outer trails connect neighboring regions',()=>{
 const base=[.5,.5,.5];
 const sample=(x,z)=>valePaint(x,z,base);
 const green=sample(-53,0),sand=sample(205,20),lava=sample(12,-195);
 assert.ok(green[1]>green[0]*1.3);
 assert.ok(sand[0]>sand[1]+.1);
 assert.ok(lava[0]>lava[1]);
 for(const [i,a,b] of [[8,'swamp','furnace'],[9,'furnace','desert'],[10,'desert','abyss']]){
  const road=VALE_ROADS[i];
  assert.equal(valeRegionId(...road[0]),a);
  const reached=new Set(road.map(p=>valeRegionId(...p)));
  if(i===8){
    // The west connector joins the existing furnace approach halfway up.
    assert.ok(VALE_ROADS[3].some(p=>p[0]===road.at(-1)[0]&&p[1]===road.at(-1)[1]));
    assert.equal(valeRegionId(...VALE_ROADS[3].at(-1)),b);
  }else assert.ok(reached.has(b));
 }
});

import {VALE_HABITAT_RADIUS} from '../src/vale-encounters.js';
test('a family cannot patrol into the central forest while inside its existing leash',()=>{
 for(const [id,r] of Object.entries(VALE_HABITAT_RADIUS)){
  const a=VALE_AREAS[id];
  for(let d=0;d<r;d+=2)for(let i=0;i<48;i++){
   const t=i*Math.PI/24;
   assert.equal(valeRegionId(a.x+Math.cos(t)*d,a.z+Math.sin(t)*d),id);
  }
 }
});
