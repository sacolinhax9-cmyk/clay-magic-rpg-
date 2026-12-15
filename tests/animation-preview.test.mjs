import assert from 'node:assert/strict';
import {test} from 'node:test';
import {previewFrame, ACTION_DURATION, recoilAt} from '../src/animation-preview.js';
import {MELEE_CONTACT} from '../src/melee-pose.js';
import {computeEnemyPoses} from '../src/enemy_anim.js';
import {nexusMotion} from '../src/locomotion.js';

test('preview plays each Mage and Nexus combo beat on the same gameplay contact frame',()=>{
 for(const hero of ['mage','nexus']){
  for(let i=0;i<3;i++){
   const f=previewFrame('melee',i*.72+ACTION_DURATION.melee*MELEE_CONTACT,0,hero);
   assert.equal(f.action,'melee');
   assert.equal(f.pose.visualCombo,i);
   assert.ok(Math.abs(f.progress-MELEE_CONTACT)<1e-9);
  }
  assert.equal(previewFrame('melee',.58,0,hero).action,null);
 }
});
test('skill previews, climb, fall and recovery have distinct phases',()=>{
 for(const key of ['spell','dash','exile','ultimate']){
  const frame=previewFrame(key,ACTION_DURATION[key]*.5,0,'nexus');
  assert.equal(frame.action,key);
  assert.equal(frame.progress,.5);
 }
 assert.ok(previewFrame('jump',.19).pose.vy>0);
 assert.ok(previewFrame('jump',.72).pose.vy<0);
 assert.ok(previewFrame('jump',.97).pose.land>0);
 assert.ok(recoilAt(.045)>.85);assert.equal(recoilAt(.35),0);
});
test('ground sampling changes feet only visually and never anchors a jump',()=>{
 const p=previewFrame('walk',0).pose;
 const flat=nexusMotion({...p,poseGround:()=>0});
 const step=nexusMotion({...p,poseGround:()=>.07});
 assert.ok([flat.left,flat.right].some(x=>x.planted));
 for(const f of ['left','right']) {
  assert.equal(flat[f].forward,step[f].forward);
  assert.ok(Math.abs(step[f].lift-flat[f].lift-(flat[f].planted?.07:0))<1e-9);
 }
 const air=previewFrame('jump',.30).pose;
 assert.deepEqual(nexusMotion(air),nexusMotion({...air,poseGround:()=>.14}));
});
test('Investidor coils lower than a normal brute; recoil settles without changing the enemy state',()=>{
 const state={kind:'errante',phase:1,attackBlend:1,moving:0,strikeBlend:0,hitFlash:.41,stun:0};
 const normal=computeEnemyPoses(state,1), rush=computeEnemyPoses({...state,rusher:true},1);
 assert.ok(rush.torso.dy<normal.torso.dy);
 assert.ok(rush.arm_L.rx>normal.arm_L.rx);
 const settled=computeEnemyPoses({...state,hitFlash:0},1);
 assert.ok(settled.head.rx>normal.head.rx);
 assert.equal(state.hitFlash,.41);
});
