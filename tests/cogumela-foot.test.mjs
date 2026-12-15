import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRig,fixAccessories,pose,skinMesh} from '../src/cogumela.js';
import {applyCogumelaSteps,cogumelaStep} from '../src/cogumela-step.js';
import {nexusMotion} from '../src/locomotion.js';

const b=readFileSync(new URL('../assets/cogumello.glb',import.meta.url));
const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),start=b.byteOffset+n+28;
const M={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}, widths={SCALAR:1,VEC3:3,VEC4:4,MAT4:16};
const read=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView];return new M[a.componentType](b.buffer,start+(v.byteOffset??0)+(a.byteOffset??0),a.count*widths[a.type]).slice();};
const pr=j.meshes[0].primitives[0],attr=s=>read(pr.attributes[s]);
const rig=createRig(j,j.skins[0],read(j.skins[0].inverseBindMatrices));
const p=attr('POSITION'),norm=attr('NORMAL'),joints=attr('JOINTS_0'),weights=attr('WEIGHTS_0'),idx=read(pr.indices);
fixAccessories(p,idx,joints,weights,rig.bones);
const sides=[[],[]];
for(let i=0;i<p.length;i+=3)if(p[i+1]<.025&&Math.abs(p[i])>.015&&Math.abs(p[i])<.253){
 const side=p[i]>=0?0:1;const prefix=side===0?'Left':'Right';
 const tags=['Leg','Foot','ToeBase','Toe_End'].map(k=>rig.bones[prefix+k]);
 if(tags.includes(joints[i/3*4]))sides[side].push(i);
}
const range=arr=>Math.max(...arr)-Math.min(...arr);
test('both real boot meshes visibly swing and return to ground',()=>{
 for(const run of [0,1]){
 const sol=[[],[]], old=[[],[]];
 for(let frame=0;frame<48;frame++){
  const f={phase:frame*Math.PI/24,moving:1,gaitRun:run,landAge:1,vy:0};
  const motion=nexusMotion(f,0);
  for(const fixed of [false,true]){
   const out=new Float32Array(p.length),pal=rig.animate(pose(rig.bones,f,0,null,0));
   if(fixed)applyCogumelaSteps(pal,rig,motion,1);
   const floor=skinMesh(p,norm,joints,weights,pal,out,new Float32Array(p.length));
   sides.forEach((verts,i)=>{
    const min=Math.min(...verts.map(k=>out[k+1]))-floor;
    const z=verts.reduce((v,k)=>v+out[k+2],0)/verts.length;
    (fixed?sol:old)[i].push([min,z]);
   });
  }
 }
 for(let i=0;i<2;i++){
  const v=sol[i],o=old[i], y=v.map(a=>a[0]),z=v.map(a=>a[1]);
  console.log('foot',run,i, 'before',range(o.map(a=>a[0])).toFixed(3),range(o.map(a=>a[1])).toFixed(3),'after',range(y).toFixed(3),range(z).toFixed(3));
  assert.ok(Math.min(...y)<.012);
  assert.ok(range(y)>.029);
  assert.ok(range(z)>.083);
 }
 }
});
test('the knee bends without changing the lengths of the thigh and shin',()=>{
 for (const side of ['Left','Right']){
  const [h,k,a]=['UpLeg','Leg','Foot'].map(n=>rig.pivots[rig.bones[side+n]]);
  const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  for(const forward of [-.47,0,.47]){const step=cogumelaStep(h,k,a,{lift:.09,lateral:0,toe:.1,forward});
   assert.ok(Math.abs(dist(h,k)-dist(h,step.knee))<1e-9);
   assert.ok(Math.abs(dist(k,a)-dist(step.knee,step.ankle))<1e-9);
  }
 }
});
