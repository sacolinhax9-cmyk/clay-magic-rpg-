import test from 'node:test';
import assert from 'node:assert/strict';
import {createValeDodge,EVADE} from '../vale-doom/src/vale-dodge.mjs';
const player=()=>({x:0,z:0,y:0,vx:0,vz:0,vy:0,rot:0,gaitAir:false});
const world={groundHeight:()=>0,collide:()=>false};
test('evasion has predictable timing, distance, recovery, and three fair consecutive uses',()=>{
 const d=createValeDodge(),p=player();
 for(let j=0;j<3;j++){
  assert.equal(d.start(p,{ax:1,az:0}),true);assert.equal(d.protected,false);
  d.step(.05,p,world);assert.equal(d.protected,true);
  for(let n=0;n<8;n++)d.step(.05,p,world);
  assert.equal(d.active,false);assert.equal(d.protected,false);
  d.step(.05,p,world);d.step(.05,p,world);
 }
 assert.ok(Math.abs(p.x-EVADE.distance*3)<.01);
 assert.equal(d.start(p,{ax:1,az:0}),false);
 for(let n=0;n<35;n++)d.step(.05,p,world);
 assert.equal(d.ready,true);assert.ok(d.stamina>=EVADE.cost);
});
test('swept dodge never passes through a narrow obstacle, and cannot start midair',()=>{
 const d=createValeDodge(),p=player();
 assert.ok(d.start(p,{ax:1,az:0}));
 for(let n=0;n<10;n++)d.step(.045,p,{...world,collide:x=>x>=.87&&x<=1.1});
 assert.ok(p.x<.87&&p.x>.7);
 const a=createValeDodge();p.gaitAir=true;assert.equal(a.start(p,{ax:1,az:0}),false);
});
test('a steep terrain edge blocks evasive travel but does not teleport',()=>{
 const d=createValeDodge(),p=player();d.start(p,{ax:1,az:0});
 for(let n=0;n<10;n++)d.step(.045,p,{...world,groundHeight:x=>x>=.9?3:0});
 assert.ok(p.x<.9);
});
