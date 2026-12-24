import assert from 'node:assert/strict';
import test from 'node:test';
import {DUELS} from '../chefes/src/biome-duels.mjs';
import {makeDirector,shots} from '../chefes/src/cine.mjs';
import {createValeDodge} from '../vale-doom/src/vale-dodge.mjs';
import {combatKey} from '../vale-doom/src/combat-cadence.mjs';
globalThis.location=new URL('https://example.invalid/vale-doom/');
const {createEnemySystem}=await import('../vale-doom/src/enemies.js');
const {VALE_AREAS}=await import('../vale-doom/src/vale-layout.js');
const {valeGround}=await import('../vale-doom/src/vale-game-world.js?v=21');
const world={isVale:true,groundHeight:valeGround,collide:()=>false,findSpawn:(x,z)=>({x,z}),
 tracePath:(x,z,dx,dz,d)=>({x:x+d*dx,z:z+d*dz,hitObstacle:false})};
function run(key,opening,film,fps,rage,evading=true){
 const {x,z}=VALE_AREAS[DUELS[key].zone];
 const sys=createEnemySystem(world,{state:{quest:{trainingDefeated:true}}},{opening,duelKey:key,slimeAvailable:()=>false});
 sys.populateForest();
 const e=sys.enemies.find(e=>e.biomeBoss&&combatKey(e)===key);
 assert.ok(e);assert.ok(Math.hypot(e.x-x,e.z-z)<.1);
 assert.equal(sys.enemies.length,1);
 if(rage)e.hp=.3*e.maxHp;
 const p={x,z:z+5.4,y:valeGround(x,z+5.4),vx:0,vz:0,vy:0,jump:0,hp:1000,invuln:0};
 const dodge=createValeDodge(),camera=makeDirector(),dt=1/fps;
 const names=[],hits=[];
 let last=null,maxLift=0,moved=0,rolls=0,dir=1;
 for(let i=0;i<fps*24;i++){
  const m=e.bossCombat?.move;
  if(m&&m!==last){names.push(m.kind);last=m;assert.ok(shots[m.kind]);}
  if(m&&evading&&m.wind-m.t<=.16&&m.t<m.wind&&dodge.ready){
   assert.ok(dodge.start(p,{ax:dir,az:0}));dir=-dir;rolls++;
  }
  const old=p.x;
  dodge.step(dt,p,world);
  if(m)moved+=Math.abs(p.x-old);
  p.invuln=dodge.protected?.001:0;
  sys.update(dt,p,d=>hits.push([i,d]));
  const state=camera(film?e:null,p,dt,fps===15?.51:1.77);
  assert.ok(Object.values(state).every(Number.isFinite));
  maxLift=Math.max(maxLift,state.lift);
  assert.ok([e.x,e.z,e.rot,p.x,p.z].every(Number.isFinite));
  if(last&&!e.bossCombat)break;
 }
 assert.equal(names[0],opening);
 assert.ok(names.length>=2);assert.equal(new Set(names).size,names.length);
 assert.ok(!e.bossCombat);assert.ok(!e.hopY);
 assert.equal(maxLift>.1,film);
 if(evading){assert.equal(rolls,names.length);assert.ok(moved>5)}
 else assert.ok(hits.length>=1);
 return {names,hits,moved,rolls,x:e.x,z:e.z,stamina:dodge.stamina};
}
for(const [key,config] of Object.entries(DUELS))for(const [kind] of config.moves){
 test(key+' / '+kind+' / esquiva real e dano independem da câmera',()=>{
  for(const fps of [15,60,120]){
   const r=run(key,kind,true,fps,fps===120);
   assert.deepEqual(r,run(key,kind,false,fps,fps===120));
  }
  run(key,kind,true,60,false,false);
 });
}
