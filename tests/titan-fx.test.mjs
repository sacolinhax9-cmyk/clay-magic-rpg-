import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTitanArenaFX} from '../src/titan-arena-fx.js';
function harness(gripAt){
  const draws=[];
  const renderer={mesh:b=>b,draw:(mesh,m,o)=>draws.push({mesh,m,o})};
  return {draws,fx:createTitanArenaFX(renderer,{dangerDiscMesh:'disc',groundRingMesh:'ring'},(x,z)=>x*.10+z*.06,gripAt)};
}
test('Titan target ring renders at the simulation target and uses the exact damaging radius',()=>{
  const {fx,draws}=harness();
  const a={kind:'titan-boulder',phase:'windup',owner:{x:0,z:0,rot:0},x:3,z:2,r:2.1,progress:.4,locked:false};
  fx.drawGround([a],0);
  const full=draws.find(d=>d.mesh==='ring');
  assert.equal(full.m[12],3);
  assert.equal(full.m[14],2);
  assert.ok(Math.abs(full.m[0]-2.1)<.001);
  a.x=8;a.z=-3;a.locked=true;
  draws.length=0;
  fx.drawGround([a],1);
  assert.equal(draws.find(d=>d.mesh==='ring').m[12],8);
  assert.notDeepEqual(draws.find(d=>d.mesh==='ring').o.tint,full.o.tint);
});
test('Titan attacks use fixed simulation corridor and live projectile position',()=>{
  const {fx,draws}=harness();
  fx.drawGround([{kind:'titan-fissure',phase:'active',fromX:0,fromZ:0,toX:0,toZ:8,width:.8,progress:.45}],0);
  assert.ok(draws.length>=12);
  assert.ok(draws.every(d=>d.m[14]>0&&d.m[14]<8));
  assert.ok(draws.at(-1).m[13]>draws[0].m[13],'follows sloping ground');
  draws.length=0;
  fx.drawSolid([{kind:'titan-boulder',phase:'active',projectile:{x:1,y:5,z:2}}]);
  assert.equal(draws.length,1);
  assert.deepEqual(Array.from(draws[0].m.slice(12,15)),[1,5,2]);
});
test('boulder stays buried until grasp, rides both hands and continues into flight',()=>{
  const {draws,fx}=harness(()=>({x:2,y:5,z:-4}));
  const a={kind:'titan-boulder',phase:'windup',owner:{x:0,z:0,rot:0},dig:{x:0,y:.04,z:1,rot:0},progress:.32};
  fx.drawSolid([a]);
  assert.equal(draws[0].m[12],0); assert.equal(draws[0].m[14],1);
  assert.ok(Math.abs(draws[0].m[13]-.14)<.0001);
  draws.length=0; a.progress=.80; fx.drawSolid([a]);
  assert.deepEqual(Array.from(draws[0].m.slice(12,15)),[2,5,-4]);
  draws.length=0; a.phase='active';a.projectile={x:2,y:5,z:-4};fx.drawSolid([a]);
  assert.deepEqual(Array.from(draws[0].m.slice(12,15)),[2,5,-4]);
});
