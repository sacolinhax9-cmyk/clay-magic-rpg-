import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tryFamilyCast, updateFamilyCast, createFamilyFX } from '../src/family-attacks.js';

const clear = { tracePath:()=>({hitObstacle:false}) };
const wall = { tracePath:()=>({hitObstacle:true}) };
const bosses=['matriarca','escriba','imperatriz','fornalha','artesao'];
function actor(meshKey) {
  const biomeBoss=bosses.includes(meshKey);
  return {x:0,z:0,alive:true,zone:{tier:'outer'},biomeBoss,meshKey,
    damage:40,attackCD:0,attackRange:5,phase:0,hopY:0};
}

for (const key of [...bosses,'ourico','xama','porcelana','gargula','fundido','brasa','sombra']) {
  test(key+' keeps the original attacks and spends one hit per supplemental cast',()=>{
    const e=actor(key), p={x:0,z:3};
    for(let i=0;i<(e.biomeBoss?3:2);i++) assert.equal(tryFamilyCast(e,p,clear),false);
    assert.ok(tryFamilyCast(e,p,clear));
    const c=e.familyCast;
    let hits=0;
    const tick=dt=>updateFamilyCast(e,dt,p,()=>hits++,clear);
    tick(c.family.wind-.01);
    assert.equal(hits,0);
    tick(.02);
    assert.equal(hits,1);
    for(const mark of c.marks.slice(1)) {
      Object.assign(p,{x:mark.x,z:mark.z});
      tick(c.family.gap);
    }
    assert.equal(hits,1);
    tick(.5);
    assert.equal(e.familyCast,null);
    assert.equal(e.aiState,'chase');
    assert.equal(tryFamilyCast(e,p,clear),false);
    assert.ok(e.attackCD>c.end);
  });
}

test('casts respect the Titan exclusion, cover, stun, death, alliance, jumps and movement',()=>{
  for (const mode of ['titan','cover','stun','death','ally','jump','move','newWall']) {
    const e=actor('imperatriz'),p={x:0,z:2};
    e.familyTurn=3;
    e.farmGolem=mode==='titan';
    if(e.farmGolem || mode==='cover') {
      assert.equal(tryFamilyCast(e,p,mode==='cover'?wall:clear),false);
      continue;
    }
    assert.ok(tryFamilyCast(e,p,clear));
    if(mode==='stun') e.stun=2;
    if(mode==='death') e.alive=false;
    if(mode==='ally') e.allyTime=2;
    if(mode==='jump') p.jump=1;
    if(mode==='move') p.x=6;
    updateFamilyCast(e,3,p,()=>assert.fail(mode),mode==='newWall'?wall:clear);
    assert.equal(e.familyCast,null);
  }
});

test('five families share reusable VFX, with a fixed perimeter from frame one',()=>{
  let uploads=0,rings=0;
  const drawFX=createFamilyFX({
    mesh(b){assert.ok(b.p.every(Number.isFinite));return ++uploads;},
    draw(mesh,m){assert.ok(m.every(Number.isFinite));if(mesh==='ring') rings++;},
  },{groundRingMesh:'ring',dangerDiscMesh:'disc'},()=>0);
  for(const key of bosses) {
    const e=actor(key);
    e.familyTurn=3;
    tryFamilyCast(e,{x:1,z:1},clear);
    rings=0;
    drawFX([e]);
    assert.equal(rings,e.familyCast.marks.length);
    e.familyCast.t=e.familyCast.family.wind+.12;
    drawFX([e]);
  }
  assert.equal(uploads,5);
});
