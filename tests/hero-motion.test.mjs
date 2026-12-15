import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mageActionPose, mageHemPose } from '../src/mage-motion.js';
import { nexusMotion, takeoffSource } from '../src/locomotion.js';
import { cogumelaCapLag } from '../src/cogumela.js';
import { MELEE_CONTACT } from '../src/melee-pose.js';

test('a barra do Mago acompanha a passada e transita para o salto',()=>{
  const idle={phase:0,moving:0,gaitRun:0,gaitAir:false};
  assert.deepEqual(mageHemPose(idle,nexusMotion(idle)),[0,0,0,0]);
  const walking={...idle,moving:1,phase:.82};
  const running={...walking,gaitRun:1};
  const hem=p=>mageHemPose(p,nexusMotion(p));
  assert.ok(hem(running)[0]>hem(walking)[0]); // more trail, no faster feet
  assert.notEqual(hem(walking)[2],hem({...walking,phase:walking.phase+Math.PI})[2]);
  const takeoff={...running,gaitAir:true,gaitAirAge:1/60,vy:6.2,takeoffFrom:takeoffSource(running)};
  assert.ok(Math.abs(hem(takeoff)[0]-hem(running)[0])<.02);
  assert.ok(hem({...takeoff,gaitAirAge:.13})[3]>.05);
});

test('Mago combo step returns from the other side, then drops into the heavier finisher',()=>{
  const moves=[0,1,2].map(i=>mageActionPose('melee',MELEE_CONTACT,i));
  assert.deepEqual(moves.map(m=>Math.sign(m.yaw)),[1,-1,1]);
  assert.deepEqual(moves.map(m=>m.lead),[1,-1,1]);
  assert.ok(moves[2].bob<moves[0].bob&&moves[2].pitch>moves[0].pitch&&moves[2].hit>moves[0].hit);
  for(const combo of [0,1,2]){
    const hit=mageActionPose('melee',MELEE_CONTACT,combo).hit;
    assert.ok(hit>mageActionPose('melee',MELEE_CONTACT-.07,combo).hit);
    assert.ok(hit>mageActionPose('melee',MELEE_CONTACT+.11,combo).hit);
  }
});
test('Mago skills layer distinct gestures and return to locomotion without snap',()=>{
  const plays=['spell','dash','exile','ultimate'];
  const shapes=plays.map(a=>[.23,.46,.64,.77].map(t=>mageActionPose(a,t).pitch));
  assert.equal(new Set(shapes.map(s=>s.join(','))).size,plays.length);
  for(const skill of plays)for(const t of [0,1]){
    const a=mageActionPose(skill,t);
    for(const prop of ['pitch','yaw','roll','bob','plant','step','hit','flare'])assert.ok(a[prop]===0,skill+' '+prop);
  }
});
test('Cogumela cap peaks after footfall, eases into recovery, and Colheita lifts then settles',()=>{
  const neutral={air:0, rise:0,reach:0,ground:0,run:0};
  const at=age=>cogumelaCapLag({landAge:age,phase:0},neutral,null,0);
  assert.equal(at(0).pitch,0);
  assert.ok(at(.085).pitch>.10);
  assert.ok(at(.17).pitch<-.075);
  assert.equal(at(.25).pitch,0);
  const p={phase:0};
  assert.ok(cogumelaCapLag(p,neutral,'melee',.177).lift>.99);
  assert.ok(cogumelaCapLag(p,neutral,'melee',.66).settle>.99);
  assert.equal(cogumelaCapLag(p,neutral,'melee',1).settle,0);
});
test('Cogumela cap uses bounded lag at sprint and at a sharp braking turn',()=>{
  const motion={air:0,rise:0,reach:0,ground:1,run:1};
  for(let i=0;i<=100;i++){
    const p={phase:i*.24,landAge:.18,gaitTurn:.26,pivot:{age:i*.0023,sign:-1}};
    const c=cogumelaCapLag(p,motion,'melee',i/100);
    assert.ok(Number.isFinite(c.pitch)&&Math.abs(c.pitch)<=.26);
    assert.ok(Number.isFinite(c.roll)&&Math.abs(c.roll)<=.26);
  }
  assert.notEqual(cogumelaCapLag({phase:.9},motion,null,0).roll,cogumelaCapLag({phase:2.7},motion,null,0).roll);
});
