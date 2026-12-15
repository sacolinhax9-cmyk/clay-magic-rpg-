import assert from 'node:assert/strict';
import { test } from 'node:test';
import { updateGait, updatePivot, bodyMotion, nexusMotion, groundStep } from '../src/locomotion.js';
import { createNexus } from '../src/nexus.js';
const player = () => ({phase:0, moving:0, gaitRun:0,gaitAir:false,land:0,vy:0,x:0,y:0,z:0,rot:0});
const dt=1/60;

test('preview gait follows actual displacement and stops at a wall',()=>{
 const p=player();
 for(let i=0;i<19;i++)updateGait(p,0,3.25*dt,dt,false,false);
 assert.ok(p.moving>.90);assert.equal(p.gaitRun,0);
 const phase=p.phase;
 for(let i=0;i<35;i++)updateGait(p,0,0,dt,false,true);
 assert.equal(p.phase,phase);assert.ok(p.moving<.002);assert.equal(p.gaitRun,0);
});

test('sprint, rising, falling and landing use distinct poses',()=>{
 const p=player();
 for(let i=0;i<30;i++)updateGait(p,5.8*dt,0,dt,false,true);
 assert.ok(bodyMotion(p).run>.95);
 p.vy=6;updateGait(p,.09,0,dt,true,true);
 assert.equal(bodyMotion(p).ground,0);assert.equal(bodyMotion(p).rise,1);
 p.vy=-4;updateGait(p,.09,0,dt,true,true);
 assert.equal(bodyMotion(p).fall,1);
 p.vy=0;updateGait(p,.09,0,dt,false,true);
 assert.equal(bodyMotion(p).land,1);
 for(let i=0;i<16;i++)updateGait(p,0,0,dt,false,false);
 assert.equal(bodyMotion(p).land,0);
});

function setup(enemies=[]){
 const world={collide:()=>false,tracePath:(x,z,ax,az,len)=>({x:x+ax*len,z:z+az*len})};
 const es={enemies,applyDamage:(e,n)=>{e.hp-=n;if(e.hp<=0)e.alive=false;}};
 const progression={getDerivedStats:()=>({cdMult:1,damageMult:1})};
 return createNexus(world,es,progression,{drawField(){}},()=>{});
}
test('Massa does not consume critical density without a valid target',()=>{
 const n=setup();n.state.density=100;
 assert.equal(n.cast('exile',player()),false);
 assert.equal(n.state.density,100);assert.equal(n.state.cd.exile,0);
});
test('Abismo pulls over substeps; applies damage and respects cooldown',()=>{
 const e={id:1,x:1,z:4,y:0,alive:true,hp:200,stun:0,radius:.3};
 const n=setup([e]),p=player();
 assert.equal(n.cast('spell',p),true);
 assert.equal(n.cast('spell',p),false);
 e.x+=2;
 const x=e.x;
 for(let i=0;i<75;i++)n.update(dt,p,true);
 assert.ok(e.x<x);assert.ok(e.hp<200);
 for(let i=0;i<200;i++)n.update(dt,p,true);
 assert.equal(n.state.fields.length,0);
});
test('Órbita follows input and reset removes fields and cooldown',()=>{
 const n=setup(),p=player();
 assert.equal(n.cast('dash',p,{ax:1,az:0}),true);
 for(let i=0;i<25;i++)n.update(dt,p,true);
 assert.ok(p.x>4);assert.equal(p.z,0);
 n.reset();
 assert.equal(n.state.cd.dash,0);assert.equal(n.state.density,0);
});

test('a shared half-cycle swaps the feet and running extends the stride',()=>{
 const p=player(); p.moving=1; p.phase=Math.PI/2;
 const walk=nexusMotion(p);
 p.phase+=Math.PI; const reverse=nexusMotion(p);
 assert.ok(Math.abs(walk.left.forward-reverse.right.forward)<1e-9);
 p.gaitRun=1; const run=nexusMotion(p);
 assert.ok(Math.abs(run.left.forward)>Math.abs(reverse.left.forward));
 p.gaitAir=true;p.vy=6;const jump=nexusMotion(p);
 assert.ok(jump.left.lift>0&&jump.right.lift>0);
});

test('support foot compensates for root travel, and swing clears the floor',()=>{
 for(const run of [0,.4,1]){
  const a=groundStep(-.8,run), b=groundStep(-.6,run);
  const delta=(1.54+(2.29-1.54)*run)*.2/(2*Math.PI);
  assert.equal(a.lift,0);assert.equal(b.lift,0);
  assert.ok(Math.abs(a.forward-b.forward-delta)<1e-8);
  assert.ok(groundStep(Math.PI,run).lift>.10);
  const boundary=(.58+(.48-.58)*run-.25)*2*Math.PI;
  const before=groundStep(boundary-.0001,run),after=groundStep(boundary+.0001,run);
  assert.ok(Math.abs(before.forward-after.forward)<.00008);
  assert.ok(after.lift<.001);
 }
});
test('landing at speed preserves the airborne pose at contact, then resumes the stride',()=>{
 const p=Object.assign(player(),{phase:Math.PI/2,moving:.92,gaitRun:.8,
  gaitAir:true,gaitAirAge:.6,vy:-6,gaitLastVy:-6});
 const air=nexusMotion(p);
 p.vy=0;
 updateGait(p,0,.065,dt,false,true);
 const contact=nexusMotion(p);
 for(const side of ['left','right']){
  assert.equal(contact[side].forward,air[side].forward);
  assert.equal(contact[side].toe,air[side].toe);
  assert.equal(contact[side].lift,0);
 }
 assert.equal(contact.pitch,air.pitch);
 assert.ok(contact.left.planted||contact.right.planted);
 let prior=contact;
 for(let i=0;i<8;i++){
  updateGait(p,0,.065,dt,false,true);
  const current=nexusMotion(p);
  for(const side of ['left','right']){
   assert.ok(Math.abs(current[side].forward-prior[side].forward)<.25);
  }
  prior=current;
 }
 assert.equal(p.landFrom,null);
 assert.deepEqual(nexusMotion(p),nexusMotion({...p,landFrom:undefined}));
});
test('turn lean eases back; landing compresses and rebounds in a short envelope',()=>{
 const p=player();
 for(let i=0;i<12;i++) {p.rot+=.10;updateGait(p,.03,.03,dt,false,true);}
 assert.ok(nexusMotion(p).roll<0);
 for(let i=0;i<40;i++)updateGait(p,0,0,dt,false,false);
 assert.ok(Math.abs(nexusMotion(p).roll)<.001);
 p.vy=-6.3;updateGait(p,0,0,dt,true,false);
 p.vy=0;updateGait(p,0,0,dt,false,false);
 for(let i=0;i<4;i++)updateGait(p,0,0,dt,false,false);
 assert.ok(nexusMotion(p).bob<-.095);
 for(let i=0;i<7;i++)updateGait(p,0,0,dt,false,false);
 assert.ok(nexusMotion(p).bob>0);
 for(let i=0;i<10;i++)updateGait(p,0,0,dt,false,false);
 assert.ok(Math.abs(nexusMotion(p).bob)<1e-5);
});

test('only sharp grounded reversals engage a short braking and push-off step',()=>{
 const p=Object.assign(player(), {vx:0,vz:4,moving:1,gaitRun:.8});
 assert.equal(updatePivot(p,1,0,dt),null);
 assert.equal(updatePivot({...p,gaitAir:true},0,-1,dt),null);
 assert.equal(updatePivot(p,0,-.20,dt),null);
 assert.equal(updatePivot(p,0,-1,dt,false),null);
 const first=updatePivot(p,0,-1,dt);
 assert.equal(first.acceleration,0);
 let maxPlant=0;
 for(let i=0;i<12;i++){
   const d=updatePivot(p,0,-1,dt);
   p.rot+=d.rotation;
   p.vz+=(-4*d.acceleration-p.vz)*d.speedResponse;
   p.z+=p.vz*dt;
   const pose=nexusMotion(p);
   maxPlant=Math.max(maxPlant,pose.pivot);
   if(pose.pivot>.95)assert.equal(pose[p.pivot.side<0?'left':'right'].planted,true);
 }
 assert.ok(maxPlant>.97);
 assert.ok(p.vz<-3 && Math.abs(p.rot)>2.98);
 assert.equal(updatePivot(p,0,0,dt),null);
 assert.equal(p.pivot,null);
});

test('Nexus can complete a visible melee whiff without gaining density',()=>{
 const n=setup();
 assert.equal(n.cast('melee',player()),true);
 assert.equal(n.state.density,0);
 assert.ok(n.state.cd.melee>0);
 assert.equal(n.cast('melee',player()),false);
});
