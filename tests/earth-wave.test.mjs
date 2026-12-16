import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnemySystem } from '../src/enemies.js';
import { createTitanArenaFX } from '../src/titan-arena-fx.js';

function replay(wall=Infinity) {
  const world={collide:(x,z,r)=>z+r>wall,groundRingMesh:'ring'};
  const system=createEnemySystem(world,{state:{}},{titanRandom:()=>.42});
  const boss=system.spawnArenaGolem();
  boss.attackCD=0;
  const player={x:boss.x,z:boss.z+6,jump:0};
  const hits=[];
  const step=()=>system.update(1/60,player,(amount,x,z)=>hits.push({amount,x,z}));
  step();
  const a=boss.titanMove;
  assert.equal(a.kind,'titan-fissure');
  const draws=[];
  const fx=createTitanArenaFX({mesh:b=>b,draw:(mesh,m)=>draws.push({mesh,m})},world,()=>0);
  function draw(){
    draws.length=0;
    fx.drawGround(system.titanAttacks);
    fx.drawSolid(system.titanAttacks);
    return draws;
  }
  return {system,boss,player,hits,step,a,draw};
}

test('fissure crest and damaging radius arrive together, exactly once',()=>{
  const {step,player,hits,a,draw}=replay();
  for(let i=0;i<128;i++){
    step();
    if(a.phase==='active'){
      const ring=draw().find(d=>d.mesh==='ring');
      assert.ok(Math.abs(ring.m[14]-a.z)<.00001);
      assert.ok(Math.abs(ring.m[0]-a.width)<.00001);
      assert.equal(hits.length,Number(a.z+a.width>=player.z));
    }
  }
  assert.equal(hits.length,1);
  assert.equal(hits[0].amount,22);
  step();
  assert.equal(draw().length,0);
});

test('sidestep, jump, solid obstacles and interruption each prevent a wave hit',()=>{
  for(const escape of ['side','jump','wall','interrupt']){
    const {step,player,hits,a,draw,system,boss}=replay(escape==='wall'?-25:Infinity);
    for(let i=0;i<51;i++)step();
    if(escape==='side')player.x+=a.width+.02;
    if(escape==='jump')player.jump=.82;
    if(escape==='wall')assert.ok(a.toZ+a.width<=-25);
    if(escape==='interrupt'){
      system.interrupt(boss,3);
      assert.equal(draw().length,0);
    }
    for(let i=0;i<80;i++)step();
    assert.equal(hits.length,0,escape);
  }
});
