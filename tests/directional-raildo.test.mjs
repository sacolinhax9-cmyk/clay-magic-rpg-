import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {parseGLB} from '../vale-doom/src/glb.js';
import {createCogumelaClips} from '../vale-doom/src/cogumela-clips.js';
import {createRig,skinMesh} from '../vale-doom/src/cogumela.js';
import {directionData} from '../vale-doom/src/raildo-directions-data.mjs';
import {cameraMoveVector,cameraForwardFacing,classifyDirectionalRun,runFacing} from '../vale-doom/src/corrida-direcional.mjs';
import {directionPose,advanceRpgGait,sampleRpgGround} from '../vale-doom/src/rpg-motion.mjs';
const mp=(m,p)=>[0,1,2].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);
test('original forward/back running and A/D side tracks from four orbit angles',()=>{
 for(let yaw of [0,.5,1.5,3,4.1,6.2]){
  const face=cameraForwardFacing(yaw);
  assert.equal(runFacing(true,1,yaw,99),99);
  assert.equal(runFacing(false,1,yaw,99),99);
  for(const [x,z,n]of [[0,1,'forward'],[0,-1,'back'],[-1,0,'left'],[1,0,'right']]){
   const v=cameraMoveVector(x,z,yaw);
   assert.equal(classifyDirectionalRun(v.x,v.z,face),n);
   const p={gaitRun:1};const state=advanceRpgGait(p,'mage',{dx:v.x*.15,dz:v.z*.15,facingYaw:face,dt:.04,sprint:true});
   assert.equal(state.direction,['left','right'].includes(n)?n:null);assert.ok(state.phase>0&&state.phase<1);
   if(n==='forward'||n==='back')assert.ok(Math.abs(state.phase-.15/(6.2*22/30))<1e-12);
  }
 }
});
test('all sixteen Blender bakes lock toe support, match all native skin joints and loop',async t=>{
 t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
 let max=0, plant=0;
 for(const h of ['mago','maga','nexus','cogumela']){
  const uri=h==='cogumela'?'locomocao/cogumela-v11.glb':h+'-4-0-jogavel.glb';
  const {gltf,readAccessor:R}=await parseGLB(new URL('../vale-doom/assets/'+uri,import.meta.url));
  const sk=gltf.skins[0],clips=createCogumelaClips(gltf,sk,R),rig=createRig(gltf,sk,R(sk.inverseBindMatrices).data);
  const pr=gltf.meshes[0].primitives[0],attr=k=>R(pr.attributes[k]).data,p0=attr('POSITION'),n0=attr('NORMAL'),j0=attr('JOINTS_0'),w0=attr('WEIGHTS_0');
  for(const d of ['forward','back','left','right']){
   const c=directionData[h][d];
   assert.deepEqual(c.samples[0],c.samples.at(-1));assert.ok(c.plantMax<.002);
   assert.ok(c.bones.every(n=>clips.jointNames.includes(n)));
   const old={Left:null,Right:null};
   for(const [frame,side,expected]of c.qa){
    const ph=frame/44, b=clips.sample('run',ph*clips.clips.get('run').duration);
    const m=directionPose(clips,b,{hero:h,direction:d,phase:ph});
    const joint=rig.bones[side+'ToeBase'],v=mp(m[joint],rig.pivots[joint]);
    max=Math.max(max,Math.hypot(v[0]-expected[0],v[1]-expected[2],v[2]-expected[1]));
    // Cancel local toe motion with the exact map displacement for this phase.
    const [x,z]=({forward:[0,1],back:[0,-1],left:[1,0],right:[-1,0]})[d],s=ph*c.stride*directionData[h].height;
    const planted=[v[0]+s*x,v[1],v[2]+s*z];
    if(old[side])plant=Math.max(plant,Math.hypot(...planted.map((a,i)=>a-old[side][i])));else old[side]=planted;
   }
   const m=sampleRpgGround(clips,'run',{rpgGait:{hero:h,direction:d,phase:.23}});
   if(d==='forward'||d==='back')assert.deepEqual(m,clips.sample('run',.23*clips.clips.get('run').duration));
   assert.ok(m.every(m=>m.every(Number.isFinite)));
   const a=new Float32Array(p0.length),b=new Float32Array(n0.length);
   assert.ok(Number.isFinite(skinMesh(p0,n0,j0,w0,m,a,b,.13)));assert.ok(a.every(Number.isFinite));
  }
 }
 console.log({nativePoseMaxError:max,plantedMaxDrift:plant});
 assert.ok(max<.001&&plant<.001);
});
