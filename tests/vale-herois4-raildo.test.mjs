import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {parseGLB} from '../vale-doom/src/glb.js';
import {createCogumelaClips} from '../vale-doom/src/cogumela-clips.js';
import {createRig,skinMesh} from '../vale-doom/src/cogumela.js';
import {sampleRpgGround,sampleRpgJump,advanceRpgGait} from '../vale-doom/src/rpg-motion.mjs';
test('Three new Tripo rigs preserve exact four Cogumela V11 durations and finite skin transforms',async t=>{
 t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
 const source=await parseGLB(new URL('../vale-doom/assets/locomocao/cogumela-v11.glb',import.meta.url));
 const approved=createCogumelaClips(source.gltf,source.gltf.skins[0],source.readAccessor);
 for(const key of ['mago','maga','nexus']){
  const {gltf,readAccessor:R}=await parseGLB(new URL('../vale-doom/assets/'+key+'-4-0-jogavel.glb',import.meta.url));
  const skin=gltf.skins[0],rig=createRig(gltf,skin,R(skin.inverseBindMatrices).data),clips=createCogumelaClips(gltf,skin,R);
  assert.equal(skin.joints.length,65);
  assert.deepEqual([...clips.clips.keys()].sort(),[...approved.clips.keys()].sort());
  const pr=gltf.meshes[0].primitives[0];const attr=k=>R(pr.attributes[k]).data;
  const [p,n,j,w]=['POSITION','NORMAL','JOINTS_0','WEIGHTS_0'].map(attr);
  assert.ok(gltf.materials[0].pbrMetallicRoughness.baseColorTexture);
  for(const name of ['walk','run','jump','look_around']){
   const dur=approved.clips.get(name).duration;
   assert.ok(Math.abs(clips.clips.get(name).duration-dur)<.00001);
   for(let k=0;k<=20;k++){
    const m=clips.sample(name,dur*k/20,{loop:false});assert.ok(m.every(a=>a.every(Number.isFinite)));
    const pos=new Float32Array(p.length),norm=new Float32Array(n.length);
    const floor=skinMesh(p,n,j,w,m,pos,norm,.13);
    assert.ok(pos.every(Number.isFinite)&&Number.isFinite(floor));
   }
  }
  for(const running of [false,true]){
   const p={gaitRun:+running,rot:0};advanceRpgGait(p,key,{dx:0,dz:.3,dt:.05});assert.ok(sampleRpgGround(clips,running?'run':'walk',p).every(m=>m.every(Number.isFinite)));
  }
  assert.ok(sampleRpgJump(clips,{gaitAir:true,vy:0}).every(m=>m.every(Number.isFinite)));
 }
});
