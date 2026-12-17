import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ENCOUNTER_SIGNATURES,signatureFor} from '../src/encounter-signatures.js';
import {tryFamilyCast,updateFamilyCast,createFamilyFX} from '../src/family-attacks.js';
import {clayDetailFor} from '../src/enemy-clay-detail.js';
import {createEnemySystem} from '../src/enemies.js';
const flat={tracePath:()=>({hitObstacle:false}),groundHeight:()=>0};
const bossKinds=['matriarca','escriba','imperatriz','fornalha','artesao','colossus','storyGolem'];
const actor=key=>({
  x:0,z:0,zone:{x:0,z:0,r:10,territoryRadius:20},meshKey:
    key==='colossus'||key==='storyGolem'?'golem':key==='erranteRusher'?'errante':key,
  kind:key==='training'?'training':bossKinds.includes(key)?'golem':'errante',
  rusher:key==='erranteRusher',isBoss:bossKinds.includes(key),
  biomeBoss:bossKinds.includes(key)&&key!=='storyGolem',
  familyTurn:bossKinds.includes(key)?3:key==='training'?4:2,
  alive:true,attackCD:0,attackRange:6,aggroRange:16,damage:40,phase:0,hopY:0,
});
for(const key of Object.keys(ENCOUNTER_SIGNATURES)){
  test(key+': warning is fixed before damage, evasion works and recovery follows',()=>{
    const e=actor(key),p={x:0,z:3,jump:0};
    assert.equal(signatureFor(e).id,key);
    assert.ok(tryFamilyCast(e,p,flat));
    const cast=e.familyCast, first=cast.marks[0].at, marks=cast.marks.map(({x,z})=>[x,z]);
    assert.ok(first>=.89);
    assert.ok(e.attackCD>cast.end);
    assert.equal(updateFamilyCast(e,first-.01,p,()=>assert.fail('early hit'),flat),true);
    p.x=7;p.z=0;
    updateFamilyCast(e,.025,p,()=>assert.fail('attack followed target'),flat);
    assert.deepEqual(cast.marks.map(({x,z})=>[x,z]),marks);
    p.x=0;p.z=3;p.jump=1;
    updateFamilyCast(e,cast.end,p,()=>assert.fail('late hit during a jump'),flat);
    assert.equal(e.familyCast,null);
    assert.ok(e.familyRecovery>0);
  });
  test(key+': mesh detail is finite, opaque, and cached',()=>{
    let uploads=0;
    const r={mesh(b){uploads++;assert.ok(b.p.length>0&&b.p.every(Number.isFinite));return {};},draw(){}};
    const e=actor(key);
    assert.ok(clayDetailFor(r,e)?.mesh);
    assert.equal(clayDetailFor(r,e),clayDetailFor(r,e));
    assert.equal(uploads,1);
  });
}
test('all six biome boss patterns have distinct footprints',()=>{
  const plans=bossKinds.slice(0,6).map(k=>JSON.stringify(ENCOUNTER_SIGNATURES[k].points));
  assert.equal(new Set(plans).size,6);
});
test('the arena Titan keeps its own controller, model and attacks',()=>{
  const e={...actor('colossus'),farmGolem:true};
  assert.equal(signatureFor(e),null);
  assert.equal(tryFamilyCast(e,{x:0,z:3},flat),false);
});
test('no warnings outside the boss domain, no late damage after retreat',()=>{
  let e=actor('fornalha'),p={x:0,z:9.98};
  assert.ok(tryFamilyCast(e,p,flat));
  assert.ok(e.familyCast.marks.every(m=>Math.hypot(m.x,m.z)<=e.zone.r));
  p.z=10.1;
  updateFamilyCast(e,10,p,()=>assert.fail('retreat hit'),flat);
  assert.equal(e.familyCast,null);
});
test('low VFX still displays warned perimeters, no detail uploads',()=>{
  const e=actor('escriba'),p={x:0,z:3}, seen=[];
  assert.ok(tryFamilyCast(e,p,flat));
  createFamilyFX({mesh(){assert.fail('allocated decoration in low VFX');},draw(m){seen.push(m);}},
    {groundRingMesh:'ring',dangerDiscMesh:'disc'},()=>0)([e],false);
  assert.equal(seen.filter(x=>x==='ring').length,e.familyCast.marks.length);
});
