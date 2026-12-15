import test from 'node:test';
import assert from 'node:assert/strict';
import { createEnemySystem } from '../src/enemies.js';
import { createWorld } from '../src/world.js';
import { REGIONS } from '../src/overworld.js?v=029';
import { TITAN_LEASH } from '../src/arena-titan-ai.js';
const arena=REGIONS.arena;
const flat={collide:()=>false,tracePath:(x,z,a,b,d)=>({x:x+a*d,z:z+b*d,dist:d})};
const setup=(random,offset=2.7,world=flat)=>{
 const hits=[];
 const sys=createEnemySystem(world,{state:{}},{titanRandom:random});
 const e=sys.spawnArenaGolem();
 const p={x:arena.x,z:e.z+offset,jump:0};
 const steps=(n,fn)=>{for(let i=0;i<n;i++){fn?.(i);sys.update(1/60,p,(v,x,z)=>hits.push({v,x,z}));}};
 return {sys,e,p,steps,hits};
};

test('the arena no longer cages Titã, crossing the leash cancels attacks and walks home',()=>{
 const {sys,e,p,steps,hits}=setup(()=>0,9.65,createWorld({mesh(){return {count:0};}}));
 e.attackCD=99;
 steps(400);
 assert.ok(Math.hypot(e.x-arena.x,e.z-arena.z)>arena.r,'Titã can physically approach on the real level past the old wall');
 const outsideHp=e.hp-50; e.hp=outsideHp;
 p.z=arena.z+TITAN_LEASH.player+.5;
 const prev=[e.x,e.z];
 steps(1);
 assert.equal(e.titanReturning,true);
 assert.ok(Math.hypot(e.x-prev[0],e.z-prev[1])<.1,'no hard teleport');
 assert.equal(sys.applyDamage(e,1000),0,'retreat prevents last-hit farming from outside');
 steps(500);
 assert.equal(e.titanReturning,false);
 assert.equal(e.titanEngaged,false);
 assert.ok(Math.hypot(e.x-e.homeX,e.z-e.homeZ)<=.18);
 assert.equal(e.hp,e.maxHp);
 assert.equal(hits.length,0);
 p.x=arena.x;p.z=arena.z;
 assert.equal(sys.spawnArenaGolem(),e,'same living encounter on reentry');
 steps(10);
 assert.equal(e.titanEngaged,true);
});

test('boulder marker follows, locks before flight, and can be escaped',()=>{
 const {sys,e,p,steps,hits}=setup(()=>0);
 e.attackCD=0;steps(1);
 const a=e.titanMove;
 assert.equal(a.kind,'titan-boulder');
 p.x=2.6;steps(25);
 assert.equal(a.x,2.6);
 assert.equal(a.locked,false);
 steps(56);
 assert.equal(a.locked,true);
 const target=[a.x,a.z];p.x=-1.2;
 steps(20);
 assert.deepEqual([a.x,a.z],target);
 assert.ok(a.projectile&&a.projectile.y>1.4);
 steps(100);
 assert.equal(sys.titanAttacks.length,0);
 assert.equal(hits.length,0,'player can leave the locked area');
 assert.equal(sys.projectiles.filter(pr=>pr.active).length,0,'no lingering old orbs');
});

test('an unavoided boulder hits once, an interrupted or leashed boulder cannot hit',()=>{
 for(const cancel of ['', 'leash','interrupt']){
  const {sys,e,p,steps,hits}=setup(()=>0);
  e.attackCD=0;steps(99);
  assert.ok(e.titanMove.projectile);
  if(cancel==='leash')p.z=arena.z+TITAN_LEASH.player+1;
  if(cancel==='interrupt')sys.interrupt(e,4);
  steps(60);
  assert.equal(hits.length,cancel?0:1);
  if(!cancel)assert.equal(hits[0].v,30);
  assert.equal(e.titanMove?.projectile??null,null);
 }
});

test('different random draws choose the three new attacks, with matching range and single damage',()=>{
 for(const [source,kind,dmg] of [[.25,'titan-sweep',20],[.45,'titan-fissure',22],[.65,'titan-charge',24]]){
  const {e,steps,hits}=setup(()=>source);
  e.attackCD=0;steps(1);
  assert.equal(e.titanMove.kind,kind);
  const last=e.titanMove.kind;
  steps(145);
  assert.equal(hits.length,1);
  assert.equal(hits[0].v,dmg);
  e.attackCD=0;steps(1);
  if(e.titanMove)assert.notEqual(e.titanMove.kind,last,'no immediate repeat when there are alternatives');
 }
});

test('boulder leaves the real grip, not the boss center',()=>{
 const world=flat;
 const samples=[];
 const sys=createEnemySystem(world,{state:{}},{titanRandom:()=>0,titanBoulderGrip(snap){
  const f=snap.titanMove.t/snap.titanMove.windup;
  samples.push(f);
  return {x:snap.x+1.05,y:f===1?4.7:.2,z:snap.z+1.3};
 }});
 const e=sys.spawnArenaGolem(), p={x:e.x,z:e.z+3,jump:0};
 e.attackCD=0;
 for(let i=0;i<95;i++)sys.update(1/60,p,()=>{});
 const a=e.titanMove;
 assert.deepEqual(samples,[.42,1]);
 assert.equal(a.dig.x,e.x+1.05);
 assert.deepEqual(a.launch,{x:e.x+1.05,y:4.7,z:e.z+1.3});
 assert.ok(Math.abs(a.projectile.x-a.launch.x)<.08);
 assert.ok(Math.abs(a.projectile.y-a.launch.y)<.40);
});
