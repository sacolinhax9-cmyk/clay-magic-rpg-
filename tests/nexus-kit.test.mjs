import test from 'node:test';
import assert from 'node:assert/strict';
import {createNexus} from '../src/nexus.js';

const p=()=>({x:0,y:0,z:0,rot:0,invuln:0,jump:0});
const e=(x,z)=>({id:1,x,y:0,z,stun:0,hp:250,alive:true,radius:.4});
const ball=(x,z,vz)=>({active:true,x,y:1,z,vx:0,vz,damage:12,r:.24});
function setup(enemies=[],projectiles=[],collide=()=>false){
 const world={collide,groundHeight:()=>0,tracePath:(x,z,ax,az,len)=>{
  let r=0;for(let k=.05;k<len+.001;k+=.05){if(collide(x+ax*k,z+az*k))break;r=k;}
  return {x:x+ax*r,z:z+az*r};
 }};
 const hits=[];const es={enemies,projectiles,applyDamage:(t,n)=>{hits.push([t,n]);t.hp-=n;}};
 const n=createNexus(world,es,{getDerivedStats:()=>({cdMult:1,damageMult:1})},{drawField(){}},()=>{});
 return {n,hits};
}
test('meteor fixes its landing point and damages only once, at impact',()=>{
 const target=e(0,5),other=e(8,8);const {n,hits}=setup([target,other]);const player=p();
 assert.ok(n.cast('spell',player));const f=n.state.fields[0];assert.ok(Math.abs(f.z-5)<.1);
 n.update(1.24,player,true);assert.equal(hits.length,0);
 n.update(.02,player,true);assert.equal(hits.length,1);assert.equal(hits[0][0],target);
 n.update(.9,player,true);assert.equal(hits.length,1);assert.equal(n.state.fields.length,0);
});
test('portal follows the stick, lasts two seconds and has a free return',()=>{
 const {n}=setup();const player=p();
 assert.ok(n.cast('dash',player,{ax:1,az:0}));assert.ok(player.x>3.95&&player.x<4.01);
 assert.equal(player.z,0);assert.ok(player.invuln<=.15);
 n.update(.3,player,true);const cd=n.state.cd.dash;const density=n.state.density;
 assert.ok(n.cast('dash',player));assert.ok(Math.abs(player.x)<.06);
 assert.equal(n.state.cd.dash,cd);assert.equal(n.state.density,density);assert.equal(n.state.portal,null);
});
test('portal stops before a wall and closes on expiration',()=>{
 const {n}=setup([],[],(x)=>x>=1.45);const player=p();
 assert.ok(n.cast('dash',player,{ax:1,az:0}));assert.ok(player.x>1&&player.x<1.45);
 n.update(2.01,player,true);assert.equal(n.state.portal,null);
 assert.equal(n.cast('dash',player),false);
});
test('fold captures an incoming projectile and fires it once using the stick direction',()=>{
 const incoming=ball(0,1.9,-4),outgoing=ball(0,-1.9,-4),target=e(3,0);
 const {n,hits}=setup([target],[incoming,outgoing]);const player=p();
 assert.ok(n.cast('exile',player));assert.equal(incoming.active,false);
 assert.equal(outgoing.active,true);assert.equal(n.state.fold.captured.length,1);
 n.update(.06,player,true);
 const cd=n.state.cd.exile;
 assert.ok(n.cast('exile',player,{ax:1,az:0})); assert.equal(n.state.fold,null);
 assert.equal(n.state.cd.exile,cd);assert.equal(n.state.reflected.length,1);
 for(let i=0;i<40;i++)n.update(1/60,player,true);
 assert.equal(hits.length,1);assert.equal(hits[0][0],target);
 assert.equal(n.state.reflected.length,0);
});
test('fold can be used defensively with no target; switch clears transient spells',()=>{
 const {n}=setup(),player=p();assert.ok(n.cast('exile',player));assert.equal(n.cast('exile',player),false);
 n.update(.1,player,false);assert.equal(n.state.fold,null);
});
test('horizon still pulls and detonates the black hole',()=>{
 const target=e(0,5);const {n,hits}=setup([target]);const player=p();
 assert.ok(n.cast('ultimate',player));
 n.update(.5,player,true);assert.ok(target.z<5);
 n.update(4.1,player,true);assert.equal(hits[0][0],target);
});
test('meteor shockwave expands outward and never hits a victim twice',()=>{
 const center=e(0,5),outer=e(3.85,5),beyond=e(5.1,5);
 const {n,hits}=setup([center,outer,beyond]);const player=p();
 assert.ok(n.cast('spell',player)); n.update(1.25,player,true);
 assert.deepEqual(hits.map(h=>h[0]),[center]);
 n.update(.10,player,true);assert.equal(hits.length,1);
 n.update(.38,player,true);assert.equal(hits.length,2);assert.equal(hits[1][0],outer);
 assert.ok(hits[0][1]>hits[1][1]);
 n.update(.75,player,true);assert.equal(hits.length,2);
});
test('horizon lifts nearby enemies into fast repeated orbits and releases them on impact',()=>{
 const a=e(0,5),boss={...e(-7,0),id:2,isBoss:true},outside={...e(0,11),id:3};
 const {n,hits}=setup([a,boss,outside]);const player=p();
 assert.ok(n.cast('ultimate',player));
 for(let i=0;i<60;i++)n.update(1/60,player,true);
 assert.ok(a.gravityLift>1.7 && boss.gravityLift>1.7);
 assert.equal(outside.gravityHeld,undefined);
 let sum=0,last=Math.atan2(a.z,a.x);
 for(let i=0;i<60;i++){
   n.update(1/60,player,true);
   const next=Math.atan2(a.z,a.x);sum+=Math.atan2(Math.sin(next-last),Math.cos(next-last));last=next;
 }
 assert.ok(sum>Math.PI*2,'over one full turn per second');
 for(let i=0;i<170;i++)n.update(1/60,player,true);
 assert.deepEqual(hits.map(h=>h[0]),[a,boss]);
 assert.equal(a.gravityHeld,false); assert.equal(boss.gravityHeld,false);
 n.update(.6,player,true);assert.equal(a.gravityLift,0);assert.equal(boss.gravityLift,0);
});

test('Abismo ignores aim stick, ally and preferred farther target; tracks closest hostile until impact',()=>{
 const near=e(1,2), far=e(0,6), ally={...e(0,1),allyTime:3};
 const {n,hits}=setup([far,ally,near]);const player=p();
 assert.ok(n.cast('spell',player,{ax:-1,az:0},far));const field=n.state.fields[0];
 assert.equal(field.target,near);assert.deepEqual([field.x,field.z],[1,2]);
 near.x=2;near.z=3;
 n.update(.7,player,true);assert.deepEqual([field.x,field.z],[2,3]);
 near.x=3;near.z=3.5;
 n.update(.57,player,true);assert.deepEqual([field.x,field.z],[3,3.5]);
 assert.equal(hits[0][0],near);
 near.x=8;n.update(.18,player,true);assert.deepEqual([field.x,field.z],[3,3.5]);
 assert.ok(hits.filter(([e])=>e===near).length===1);
});

test('Abismo does not spend cooldown or density if there is no eligible target',()=>{
 const farther=e(0,12), ally={...e(0,1),allyTime:3}, returning={...e(0,2),titanReturning:true};
 const {n}=setup([farther,ally,returning]);const player=p();
 n.state.density=100;
 assert.equal(n.cast('spell',player,{ax:1,az:0},ally),false);
 assert.equal(n.state.fields.length,0);assert.equal(n.state.cd.spell,0);
 assert.equal(n.state.castCount,0);assert.equal(n.state.density,100);
});

test('Abismo descends over the real Titan even when elevated and fizzles when no hostile remains',()=>{
 const boss={...e(0,3),y:4,isBoss:true,farmGolem:true};
 const {n,hits}=setup([boss]);const player=p();
 assert.ok(n.cast('spell',player));const field=n.state.fields[0];
 assert.equal(field.headY,7.55);
 n.update(1.27,player,true);assert.equal(hits[0][0],boss);
 n.reset();assert.ok(n.cast('spell',player));boss.alive=false;
 n.update(.5,player,true);assert.equal(n.state.fields.length,0);assert.equal(hits.length,1);
});

test('Horizonte creates one finite VFX burst at collapse without repeat damage',()=>{
 const dummy=e(0,3), {n,hits}=setup([dummy]);const player=p();
 assert.ok(n.cast('ultimate',player));
 n.update(4.48,player,true);
 assert.equal(n.state.bursts.length,0);assert.equal(hits.length,0);
 n.update(.03,player,true);
 assert.equal(n.state.fields.length,0);assert.equal(n.state.bursts.length,1);
 assert.equal(n.state.bursts[0].t,0);assert.equal(n.state.bursts[0].radius,9);
 assert.ok(n.state.bursts[0].y>3.5);assert.equal(hits.length,1);
 n.update(.45,player,true);
 assert.equal(n.state.bursts.length,1);assert.equal(hits.length,1);
 n.update(.55,player,true);assert.equal(n.state.bursts.length,0);assert.equal(hits.length,1);
});
