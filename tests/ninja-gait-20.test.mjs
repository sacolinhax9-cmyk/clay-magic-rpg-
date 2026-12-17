import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {ninjaGait} from '../src/ninja-gait-20.js';
import {ninjaLiveFrame} from '../src/ninja-hero.js';
import {applyHeroStaffClip} from '../src/hero-staff-transfer.js';
import {locomotion} from '../src/ninja-hero-data.js';

const norm=q=>{const n=Math.hypot(...q);return q.map(v=>v/n);};
test('the uploaded full rig supplies two seamless in-place locomotion cycles',()=>{
 const b=readFileSync(new URL('../assets/ninja-movimentacao-20.glb',import.meta.url)),n=b.readUInt32LE(12);
 const g=JSON.parse(b.toString('utf8',20,20+n));
 assert.equal(g.skins[0].joints.length,65);
 assert.deepEqual(g.animations.map(x=>x.name).sort(),['run','walk']);
 for(const mode of ['walk','run']){
  const {frames,joints}=ninjaGait[mode];
  assert.deepEqual(joints,locomotion.walk.joints);
  for(let k=0;k<frames[0].length;k++)assert.ok(Math.abs(frames[0][k]-frames.at(-1)[k])<.000003);
  for(const f of frames){
   assert.equal(f[2],0);
   assert.ok(f.every(Number.isFinite));
   for(let k=3;k<f.length;k+=4)assert.ok(Math.abs(Math.hypot(...f.slice(k,k+4))-1)<.000002);
  }
 }
});
test('all four playable heroes share the same pelvis rotation through walk, run, and the blend',()=>{
 const heroes=['mage','cogumela','nexus'];
 for(const gaitRun of [0,.44,1])for(const phase of [0,.2,1.4,Math.PI,5.4,6.23]){
  const p={x:12,y:2,z:-5,rot:.4,phase,gaitRun,moving:1};
  const f=ninjaLiveFrame(p),[x,y,z,w]=norm(f.slice(3,7));
  const expected=[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,0,0,0,1];
  for(const hero of heroes){
   const result=applyHeroStaffClip(p,0,null,0,hero),actual=result.ninja.rotations.Hips;
   actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-7,`${hero} ${i}`));
   assert.deepEqual([result.x,result.y,result.z],[12,2,-5]);
   assert.ok(Number.isFinite(result.ninja.motion.left.forward));
  }
 }
});
test('new ground animations do not replace jump or staff casting',()=>{
 const p={rot:0,phase:.8,moving:1,gaitRun:1,gaitAir:true,gaitAirAge:.5,vy:-2};
 for(const hero of ['mage','cogumela','nexus']){
  assert.equal(applyHeroStaffClip(p,0,null,0,hero).ninja.clip,'jump');
  assert.equal(applyHeroStaffClip(p,0,'spell',.4,hero).ninja.isStaff,true);
 }
 assert.notDeepEqual(ninjaLiveFrame(p),ninjaLiveFrame({...p,gaitAir:false}));
});
