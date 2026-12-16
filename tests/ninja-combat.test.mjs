import test from 'node:test';import assert from 'node:assert/strict';
import {NINJA_ATTACKS,NINJA_BUTTONS,NINJA_PREVIEW_MODES,ninjaTarget,takeNinjaContacts} from '../src/ninja-combat.js';
test('one melee action plays the ZIP contact and the three GitHub contacts only once',()=>{
 assert.deepEqual(Object.keys(NINJA_ATTACKS),['ninjaMelee']);
 assert.deepEqual(NINJA_BUTTONS,{melee:'ninjaMelee',spell:'ninjaLineCut',dash:'ninjaDash'});
 assert.deepEqual([...NINJA_PREVIEW_MODES],['idle','walk','run','jump','ninjaMelee']);
 assert.deepEqual(NINJA_ATTACKS.ninjaMelee.hits.map(t=>+t.toFixed(2)),[.43,1.13,1.61,2.46]);
 for(const [id,def] of Object.entries(NINJA_ATTACKS)){
  const a={id,elapsed:0,progress:0,contactIndex:0};
  assert.equal(takeNinjaContacts(a,def.hits[0]-.013).length,0);
  assert.deepEqual(takeNinjaContacts(a,.022),[0]);
  assert.equal(takeNinjaContacts(a,def.duration).length,def.hits.length-1);
  assert.equal(takeNinjaContacts(a,2).length,0);
 }
});
test('no impacts behind a wall, across height, or behind Ninja',()=>{
 const p={x:0,z:0,y:0,rot:0},target={x:0,z:2,alive:true,radius:.35};
 const world={groundHeight:()=>0,collide:()=>false};
 assert.equal(ninjaTarget(world,p,[target],2.5,true),target);
 assert.equal(ninjaTarget({...world,collide:(x,z)=>z>.8&&z<1.2},p,[target],2.5,true),null);
 assert.equal(ninjaTarget({...world,groundHeight:()=>2},p,[target],2.5,true),null);
 assert.equal(ninjaTarget(world,p,[{...target,z:-2}],2.5,true),null);
});

import {ninjaClassicWalk,ninjaHeroPose} from '../src/ninja-hero.js';
import {NINJA_CHAIN} from '../src/ninja-combat.js';

test('the hand passes smoothly into the second clip without a neutral reset',()=>{
 const player={phase:0,moving:0};
 const duration=NINJA_ATTACKS.ninjaMelee.duration;
 const handAt=t=>ninjaHeroPose(player,0,'ninjaMelee',t/duration)[9];
 const idleHand=ninjaHeroPose(player,0,null,0)[9];
 const dist=(a,b)=>Math.hypot(...[12,13,14].map(i=>a[i]-b[i]));
 const {comboStart,blendEnd}=NINJA_CHAIN;
 for(let t=comboStart;t<blendEnd+.01;t+=.001){
  assert.ok(dist(handAt(t),handAt(t+.001))<.03);
  assert.ok(dist(handAt(t),idleHand)>.10);
 }
});
test('classic walk is periodic and moves the hips, arms and both legs',()=>{
 const a=ninjaClassicWalk({phase:0}),b=ninjaClassicWalk({phase:Math.PI}),c=ninjaClassicWalk({phase:Math.PI*2});
 assert.ok(a.every((value,i)=>Math.abs(value-c[i])<1e-7));
 for(const id of [4,7,10,13])assert.ok(a.slice(id*4-1,id*4+3).some((v,i)=>Math.abs(v-b[id*4-1+i])>.01));
 assert.ok(Math.abs(a[0]-b[0])>.02);
});

test('melee steps alternate while the opposite foot stays planted and the hips turn',()=>{
 const def=NINJA_ATTACKS.ninjaMelee;
 const pose=t=>ninjaHeroPose({phase:t*.7,moving:.6,gaitRun:.3},0,'ninjaMelee',t/def.duration);
 const delta=(a,b,id)=>Math.hypot(...[12,13,14].map(k=>a[id][k]-b[id][k]));
 const frames=Array.from({length:220},(_,i)=>pose(.12+i*.015));
 for(const f of frames){
  assert.ok(f.every(m=>m.every(Number.isFinite)));
  assert.equal(f[0][12],0);assert.equal(f[0][14],0);
  assert.ok(Math.min(Math.abs(f[12][13]-.1404731),Math.abs(f[15][13]-.14047346))<.012);
 }
 for(const [a,b,held,moving] of [[.21,.32,15,12],[.52,.64,12,15],[.87,.98,15,12],[1.17,1.29,12,15]]){
  assert.ok(delta(pose(a),pose(b),held)<.012);
  assert.ok(delta(pose(a),pose(b),moving)>.05);
 }
 assert.ok(frames.some(f=>Math.abs(f[1][2]-frames[0][1][2])>.14));
 assert.ok(frames.some(f=>delta(f,frames[0],9)>.8));
});

import {ninjaDashOffset,NINJA_DASH_SECONDS,NINJA_DASH_METRES} from '../src/ninja-combat.js';
test('the grounded dash has bounded travel and comes out at a halt',()=>{
 assert.equal(NINJA_DASH_SECONDS,.52);
 assert.equal(ninjaDashOffset(-1),0);
 assert.equal(ninjaDashOffset(1),NINJA_DASH_METRES);
 assert.equal(ninjaDashOffset(4),NINJA_DASH_METRES);
 assert.ok(ninjaDashOffset(.44)>NINJA_DASH_METRES*.68);
 assert.ok(ninjaDashOffset(1)-ninjaDashOffset(.95)<.02);
});
