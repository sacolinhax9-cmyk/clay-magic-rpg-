import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRig,skinMesh} from '../vale-doom/src/cogumela.js';
import {mat,mul} from '../vale-doom/src/math.js';
import {staffMatrix} from '../vale-doom/src/cajado-importado.mjs';
import {sampleHeroEvade,heroEvading,EVADE_CLIP_INFO} from '../vale-doom/src/vale-dodge-pose.mjs';
import {createValeDodge,EVADE} from '../vale-doom/src/vale-dodge.mjs';
const base=new URL('../vale-doom/assets/',import.meta.url);
function read(path){
 const src=fs.readFileSync(new URL(path,base)),len=src.readUInt32LE(12),gltf=JSON.parse(src.toString('utf8',20,20+len)),bin=28+len;
 const TYPES={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
 const DIMS={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 const readAccessor=i=>{
  const a=gltf.accessors[i],v=gltf.bufferViews[a.bufferView],T=TYPES[a.componentType],n=DIMS[a.type],s=T.BYTES_PER_ELEMENT,base=bin+(v.byteOffset||0)+(a.byteOffset||0),stride=v.byteStride||s*n;
  let data;if(stride===s*n&&((src.byteOffset+base)%s===0))data=new T(src.buffer,src.byteOffset+base,a.count*n);
  else{data=new T(a.count*n);for(let k=0;k<a.count;k++)for(let l=0;l<n;l++){const bytes=src.subarray(base+k*stride+l*s,base+k*stride+(l+1)*s);data[k*n+l]=new T(Uint8Array.from(bytes).buffer)[0]}}
  return {data,num:n};
 }
 return {gltf,readAccessor};
}
const staff=read('cajado-importado-jogo.glb'),wpos=staff.readAccessor(staff.gltf.meshes[0].primitives[0].attributes.POSITION).data;
test('actual Blender clips selected only for universal evade, ignored by menu and ordinary magic dash',()=>{
 assert.equal(EVADE_CLIP_INFO.frames,27);assert.equal(EVADE_CLIP_INFO.bones,22);assert.equal(EVADE_CLIP_INFO.duration,EVADE.duration);
 assert.equal(EVADE_CLIP_INFO.heroes.length,4);
 assert.equal(heroEvading({evadeProgress:.2},null),true);
 assert.equal(heroEvading({evadeProgress:.2},'dash',true),false);
 assert.equal(heroEvading({evadeProgress:0},'dash'),false);
 assert.equal(heroEvading({evadeProgress:0},'evade'),true);
});
for(const [hero,path,height] of [['mage','mago-4-0-jogavel.glb',1.72],['energia','maga-4-0-jogavel.glb',1.72],['nexus','nexus-4-0-jogavel.glb',1.62],['cogumela','locomocao/cogumela-v11.glb',1.7]]){
 test(hero+' dodge keys on exact skinned game mesh compress and recover without floor clipping or losing attached staff',()=>{
  const {gltf,readAccessor}=read(path),sk=gltf.skins[0],mesh=gltf.meshes[0].primitives[0],A=k=>readAccessor(mesh.attributes[k]).data;
  const p=A('POSITION'),n=A('NORMAL'),j=A('JOINTS_0'),w=A('WEIGHTS_0'),rig=createRig(gltf,sk,readAccessor(sk.inverseBindMatrices).data);
  const bounds=gltf.accessors[mesh.attributes.POSITION],scale=height/(bounds.max[1]-bounds.min[1]);const lim=bounds.min[1]+(bounds.max[1]-bounds.min[1])*(hero==='cogumela'?.11:.13);
  const positions=new Float32Array(p.length),normals=new Float32Array(p.length);
  let startH=null,minH=Infinity,maxStep=0,prior=null,finalH=0;
  for(let f=0;f<=26;f++){
   const palette=sampleHeroEvade(rig,hero,f/26);
   assert.equal(palette.length,sk.joints.length);
   assert.ok(palette.every(m=>m?.length===16&&[...m].every(Number.isFinite)));
   const floor=skinMesh(p,n,j,w,palette,positions,normals,lim);
   let lo=Infinity,hi=-Infinity;
   for(let i=0;i<positions.length;i+=3){assert.ok(Number.isFinite(positions[i+1]));lo=Math.min(lo,positions[i+1]);hi=Math.max(hi,positions[i+1]);}
   const h=(hi-lo)*scale;if(f===0)startH=h;minH=Math.min(minH,h);finalH=h;
   assert.ok((floor-lo)*scale<.012,hero+' floor '+f);
   if(prior){for(let k=0;k<positions.length;k+=3)maxStep=Math.max(maxStep,Math.hypot(positions[k]-prior[k],positions[k+1]-prior[k+1],positions[k+2]-prior[k+2])*scale);}
   prior=positions.slice();
   const model=mat(0,-floor*scale,0,0,scale);
   const bone=name=>{const i=rig.bones[name];return mul(model,mul(palette[i],mat(...rig.pivots[i])));};
   const lf=bone('LeftFoot'),rf=bone('RightFoot');
   assert.ok(Math.hypot(lf[12]-rf[12],lf[13]-rf[13],lf[14]-rf[14])>.04,'feet remain distinct');
   if(hero!=='energia'){
    const m=staffMatrix(bone('LeftHand'),bone('LeftHandMiddle1'),hero);let min=Infinity;
    for(let i=0;i<wpos.length;i+=3)min=Math.min(min,m[1]*wpos[i]+m[5]*wpos[i+1]+m[9]*wpos[i+2]+m[13]);
    assert.ok(min>.30,hero+' attached staff ground clearance '+f);
   }
  }
  assert.ok(minH<startH*.86,hero+' crouch is visibly different from running');
  assert.ok(Math.abs(finalH-startH)<.05,hero+' recovers upright');
  assert.ok(maxStep<.28,'bounded authored vertex travel');
 });
}
test('authored progress stays aligned with physical .44s dodge and .34s protected window',()=>{
 const d=createValeDodge(),p={x:0,y:0,z:0,rot:0,vx:0,vz:0,vy:0,gaitAir:false},world={groundHeight:()=>0,collide:()=>false};
 assert.ok(d.start(p,{ax:1,az:0}));
 let elapsed=0,prev=0,protection=0;
 while(d.active){
  const dt=1/120;d.step(dt,p,world);elapsed+=dt;if(d.protected)protection+=dt;
  if(d.active){assert.ok(d.progress>=prev);prev=d.progress;}
 }
 assert.ok(Math.abs(elapsed-EVADE.duration)<.01);assert.ok(Math.abs(protection-.34)<.018);
 assert.ok(Math.abs(p.x-EVADE.distance)<.01);
});
