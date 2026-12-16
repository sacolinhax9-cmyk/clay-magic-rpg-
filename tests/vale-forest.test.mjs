import assert from 'node:assert/strict';
import test from 'node:test';
import {makeValeForest} from '../src/vale-forest.js';
import {valeGrade,valeRegionId,valeIsForest,valeRoadDistance,valeLakeRadius,VALE_AREAS,VALE_CAMP,VALE_LAKE,VALE_START} from '../src/vale-layout.js';

test('woodland, camp and lake frame the paths without blocking them',()=>{
 const world=makeValeForest(valeGrade);
 assert.ok(world.pineCount>300);
 assert.ok(world.chunks.some(q=>q.kind==='water'));
 assert.ok(world.chunks.some(q=>q.kind==='camp'));
 assert.ok(valeGrade(VALE_LAKE.x,VALE_LAKE.z)<VALE_LAKE.y-1);
 assert.ok(Math.hypot(VALE_CAMP.x-VALE_START.x,VALE_CAMP.z-VALE_START.z)<17);
 assert.equal(valeGrade(VALE_START.x,VALE_START.z),VALE_AREAS.core.y);
 assert.equal(valeRegionId(VALE_START.x,VALE_START.z),'core');
 for(const id of ['ruins','desert','swamp','porcelain','furnace','abyss']){
  const {x,z}=VALE_AREAS[id];
  assert.equal(valeRegionId(x,z),id);
  assert.equal(valeIsForest(x,z),false);
 }
 for(const [x,z,r,type] of world.obstacles){
  if(type!=='pine')continue;
  assert.ok(valeIsForest(x,z));
  assert.ok(valeRoadDistance(x,z)-r>5);
  assert.ok(valeLakeRadius(x,z)>1.3);
 }
 for(const q of world.chunks)assert.ok(q.data.p.every(Number.isFinite));
});

test('each travel gate arrives on the road inside its own biome',async()=>{
 globalThis.location={search:''};
 try{
  const {getAllKilns}=await import('../src/biomes.js?vale-gate-test');
  const entries=getAllKilns();
  assert.ok(entries.some(e=>e.id==='ruins'));
  for(const e of entries){
   assert.equal(valeRegionId(e.spawnX,e.spawnZ),e.id,e.name);
   if(e.id!=='core')assert.ok(valeRoadDistance(e.spawnX,e.spawnZ)<.001,e.name);
  }
 }finally{delete globalThis.location;}
});
