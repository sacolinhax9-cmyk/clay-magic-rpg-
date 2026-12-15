import test from 'node:test';
import assert from 'node:assert/strict';
import { createNexus } from '../src/nexus.js';
import { createWorld, H } from '../src/world.js';

const world=createWorld({mesh(){return {count:0};}});
const player=(x,z,y=H(x,z))=>({x,z,y,rot:0});
const enemy=(x,z,y=H(x,z))=>({x,z,y,id:'enemy',alive:true,hp:110});
function scenario(p,targets){
 const enemies={enemies:targets,applyDamage(e,n){e.hp-=n;}};
 const nexus=createNexus(world,enemies,{getDerivedStats:()=>({damageMult:1,cdMult:1})},{},()=>{});
 const lock=nexus.meleeTarget(p);
 assert.equal(nexus.cast('melee',p),true,'the attack still animates on a miss');
 assert.equal(nexus.state.cd.melee,.38);
 assert.equal(nexus.cast('melee',p),false,'does not bypass recovery');
 assert.equal(nexus.state.castCount,1);
 return {lock,density:nexus.state.density};
}

test('Nexus staff cannot hit across actual boss pillar',()=>{
 const pillar=world.obstacles.find(o=>o[3]==='pillar');
 const p=player(pillar[0]-.90,pillar[1]);
 const e=enemy(pillar[0]+.90,pillar[1]);
 const {lock,density}=scenario(p,[e]);
 assert.equal(lock,undefined);
 assert.equal(e.hp,110);
 assert.equal(density,0);
});

test('Nexus staff cannot hit a target four units below him',()=>{
 const e=enemy(.4,-1);
 const p=player(.4,-.4,e.y+4);
 assert.equal(scenario(p,[e]).lock,undefined);
 assert.equal(e.hp,110);
});

test('Nexus staff rejects a target at the foot of the actual high stepping pillar',()=>{
 const pl=world.platforms.find(p=>p.topY===1.96);
 const p=player(pl.x,pl.z,pl.topY);
 const e=enemy(pl.x+1.60,pl.z);
 assert.equal(scenario(p,[e]).lock,undefined);
 assert.equal(e.hp,110);
});

test('Nexus still awards exactly 15 damage and 8 density on normal terrain and real hills',()=>{
 const examples=[[player(0,-.55),enemy(0,1.2)],[player(2,24),enemy(2,25.75)]];
 assert.ok(Math.abs(examples[1][1].y-examples[1][0].y)>.1,'second pair is on rising terrain');
 for(const [p,e] of examples){
  const {lock,density}=scenario(p,[e]);
  assert.equal(lock,e);
  assert.equal(e.hp,95);
  assert.equal(density,8);
 }
});

test('nearest blocked target does not steal the strike from a reachable target',()=>{
 const pillar=world.obstacles.find(o=>o[3]==='pillar');
 const p=player(pillar[0]-.82,pillar[1]);
 const blocked=enemy(pillar[0]+.82,pillar[1]);
 const reachable=enemy(p.x,p.z-1.89);
 assert.equal(scenario(p,[blocked,reachable]).lock,reachable);
 assert.equal(blocked.hp,110);
 assert.equal(reachable.hp,95);
});

test('horizontal range and Repasse ally immunity still hold',()=>{
 const p=player(0,-.25), tooFar=enemy(0,p.z+2.101), ally={...enemy(0,p.z+.3),allyTime:6};
 assert.equal(scenario(p,[ally,tooFar]).lock,undefined);
 assert.equal(ally.hp,110);
 assert.equal(tooFar.hp,110);
});
