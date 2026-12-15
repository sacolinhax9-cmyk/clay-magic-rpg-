import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nexusCastPose, nexusSupportFoot, solveNexusKnee } from '../src/nexus-pose.js';

test('Nexus spells each have a distinct readable silhouette and neutral boundaries',()=>{
 for(const id of ['spell','dash','exile','ultimate']){
  for(const t of [0,1]){
   const k=nexusCastPose(id,t);
   for(const a of ['coil','accent','plant','pitch','roll','bob','capePitch','staffPitch','offPitch','glow'])assert.ok(Math.abs(k[a])<1e-9,id+': '+a);
  }
 }
 const reach=nexusCastPose('spell',.21), pull=nexusCastPose('spell',.50);
 assert.ok(reach.staffPitch<-.6 && pull.staffPitch>.6);
 assert.ok(nexusCastPose('dash',.13).bob<-.19);
 assert.ok(nexusCastPose('exile',.54).offPitch<-1.9);
 const f=nexusCastPose('ultimate',.63);
 assert.ok(f.plant>.95 && f.footSpread>.1 && f.staffLateral>.8 && f.offLateral>.8);
 assert.ok(Math.abs(pull.capePitch)<Math.abs(nexusCastPose('spell',.70).capePitch));
});
test('the supported foot reduces swing without anchoring aerial feet',()=>{
 const cast=nexusCastPose('ultimate',.55);
 const foot={forward:.3,lateral:0,lift:.2,toe:.24}, strike={weight:0,step:0};
 const planted=nexusSupportFoot(foot,1,cast,strike,0);
 assert.ok(planted.lift<.025);
 assert.ok(planted.lateral>.1);
 assert.deepEqual(nexusSupportFoot(foot,-1,cast,strike,1),foot);
});
test('analytic knee points forward without changing segment lengths in range',()=>{
 const hip=[.14,.46,0], ankle=[.15,.12,.21];
 const knee=solveNexusKnee(hip,ankle,1);
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 assert.ok(knee[2]>ankle[2]);
 assert.ok(Math.abs(distance(knee,hip)-.275)<1e-8);
 assert.ok(Math.abs(distance(knee,ankle)-.282)<1e-8);
 for(const target of [hip,[.15,.11,.65],[.14,.46,1]]){
  assert.ok(solveNexusKnee(hip,target,1).every(Number.isFinite));
 }
});
