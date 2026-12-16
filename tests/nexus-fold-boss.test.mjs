import test from 'node:test';
import assert from 'node:assert/strict';
import {createEnemySystem} from '../src/enemies.js';
import {createNexus} from '../src/nexus.js';
import {createNexusKitFX} from '../src/nexus-kit-vfx.js';
import {H} from '../src/world.js?v=029';
import {REGIONS} from '../src/overworld.js?v=029';
const warm=[.8,.48,.26],arena=REGIONS.arena;
const magic={state:{},getDerivedStats:()=>({cdMult:1,damageMult:1})};
function fixture(collide=()=>false,titanRandom=()=>0){
 const w={collide,groundHeight:H,tracePath:(x,z,a,b,d)=>({x:x+a*d,z:z+b*d,dist:d}),groundRingMesh:{tag:'ring'}};
 const enemyHits=[],impacts=[],playerHits=[];
 let nexus;
 const sys=createEnemySystem(w,magic,{titanRandom,onProjectileFlight:(pr,p,x,z)=>nexus.capture(pr,p,x,z),onBossSlamFX:(...args)=>impacts.push(args)});
 nexus=createNexus(w,sys,magic,{drawField(){}},()=>{},(...args)=>enemyHits.push(args));
 const e=sys.spawnArenaGolem(); e.attackCD=0;
 const p={x:arena.x,y:H(arena.x,e.z+3),z:e.z+3,jump:0,rot:0};
 const step=(seconds,dt=1/60)=>{for(let i=0;i<Math.round(seconds/dt);i++){
  sys.update(dt,p,(...args)=>playerHits.push(args));
  nexus.update(dt,p,true);
 }};
 return {nexus,sys,e,p,step,w,enemyHits,impacts,playerHits};
}
test('actual Titã airborne boulder is captured; ground splash canceled; manual return hits once',()=>{
 const f=fixture();const {nexus,e,p,step,impacts,playerHits,enemyHits}=f;
 step(1.68); assert.ok(e.titanMove.projectile,'rock is detached and flying');
 assert.ok(nexus.cast('exile',p));
 step(.96);
 assert.equal(e.titanMove.boulderStopped,'captured');
 assert.equal(e.titanMove.projectile,null);assert.equal(playerHits.length,0);assert.equal(impacts.length,0);
 assert.equal(nexus.state.fold.captured[0].kind,'titan-boulder');assert.equal(nexus.state.fold.captured[0].damage,30);
 const h=e.hp, cd=nexus.state.cd.exile;
 assert.ok(nexus.cast('exile',p,{ax:0,az:-1}));assert.equal(nexus.state.cd.exile,cd);
 assert.equal(nexus.state.fold,null);assert.equal(nexus.state.reflected[0].r,.78);
 step(.66);assert.ok(e.hp<h);assert.equal(enemyHits.length,1);
});
test('large and small payloads stay in orbit without time limit or capacity loss',()=>{
 const {nexus,p}=fixture();
 nexus.cast('exile',p);
 for(let i=0;i<13;i++){
  const pr={active:true,x:p.x,y:p.y+1,z:p.z+1.8,vx:0,vz:-7,r:i===1?.78:.3,damage:13,color:warm,kind:i===1?'titan-boulder':undefined};
  assert.equal(nexus.capture(pr,p),true);assert.equal(pr.active,false);
 }
 nexus.update(12,p,true);assert.equal(nexus.state.fold.captured.length,13);assert.equal(nexus.state.reflected.length,0);
 const first=nexus.state.fold.captured[1].x;nexus.update(.09,p,true);
 assert.notEqual(nexus.state.fold.captured[1].x,first);
 assert.ok(nexus.cast('exile',p,{ax:1,az:0}));
 assert.equal(nexus.state.reflected.length,13);
 nexus.update(.1,p,true);assert.equal(nexus.state.reflected.length,13);
});
test('swept family projectile cannot go through a wall into Dobra',()=>{
 const {sys,nexus,e,p}=fixture((x,z)=>Math.abs(z+25.72)<.08);
 const pr=sys.projectiles[0];Object.assign(pr,{active:true,x:p.x,y:p.y+1,z:-27,vx:0,vz:12,r:.28,life:0,maxLife:3.4,damage:15,color:warm});
 nexus.cast('exile',p);assert.equal(nexus.state.fold.captured.length,0);
 e.attackCD=99;sys.update(.18,p,()=>assert.fail('wall must stop family shot'));
 assert.equal(pr.active,false);assert.equal(nexus.state.fold.captured.length,0);
});
test('Dobra does not catch Titan ground sweep',()=>{
 const {nexus,p,step,playerHits}=fixture(()=>false,()=>.25);
 nexus.cast('exile',p);step(.95);
 assert.equal(nexus.state.fold.captured.length,0);
 assert.equal(playerHits.length,1);
});
test('VFX renders the actual Titan rock in orbit and after return beyond empty-window life',()=>{
 const {nexus,p,w}=fixture();
 const renderer={mesh(m){return {verts:m.p.length}},draw(m,matrix,opts){if(opts.spec===.38&&matrix[12]!==undefined)this.rocks=(this.rocks||0)+1;}};
 const vfx=createNexusKitFX(renderer,H,w),pr={active:true,kind:'titan-boulder',x:p.x,y:p.y+1,z:p.z+1,r:.78,vz:-5,damage:30};
 nexus.cast('exile',p);assert.ok(nexus.capture(pr,p));nexus.update(9,p,true);
 vfx(nexus.state,9,p);assert.equal(renderer.rocks,1);
 nexus.cast('exile',p,{ax:1,az:0});vfx(nexus.state,9.1,p);assert.equal(renderer.rocks,2);
});
test('releasing a boulder face-to-wall cannot spawn it on the far side',()=>{
 const fixedWall=(x,z)=>Math.abs(x-.24)<.06;
 const {nexus,p}=fixture(fixedWall);
 nexus.cast('exile',p);
 assert.ok(nexus.capture({active:true,kind:'titan-boulder',x:p.x,y:p.y+1,z:p.z+1,r:.78,vz:-4,damage:30},p));
 nexus.cast('exile',p,{ax:1,az:0});
 assert.ok(nexus.state.reflected[0].x<.2,'spawn offset is clipped to near side');
 nexus.update(.2,p,true);
 assert.equal(nexus.state.reflected.length,0,'returned rock collides before crossing');
});
