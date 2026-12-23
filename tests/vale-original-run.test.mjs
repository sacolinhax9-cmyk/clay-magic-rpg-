import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseGLB} from '../vale-doom/src/glb.js';
import {createCogumelaClips} from '../vale-doom/src/cogumela-clips.js';
import {advanceRpgGait,sampleRpgGround} from '../vale-doom/src/rpg-motion.mjs';
import {cameraMoveVector,cameraForwardFacing} from '../vale-doom/src/corrida-direcional.mjs';
import {applyBakedLegCloth} from '../vale-doom/src/hero-leg-cloth-runtime.mjs';
test('approved original run remains exact at 48 phases on every native rig; only side movement invokes new tracks',async t=>{
 t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
 for(const [h,name] of [['mago','mage'],['maga','energia'],['nexus','nexus'],['cogumela','cogumela']]){
  const uri=h==='cogumela'?'locomocao/cogumela-v11.glb':h+'-4-0-jogavel.glb';
  const {gltf,readAccessor:R}=await parseGLB(new URL('../vale-doom/assets/'+uri,import.meta.url));
  const authored=createCogumelaClips(gltf,gltf.skins[0],R);
  const duration=authored.clips.get('run').duration;
  for(const dir of ['forward','back']){
   const p={gaitRun:1};
   for(let i=0;i<48;i++){
    const phase=i/48;
    const result=sampleRpgGround(authored,'run',{rpgGait:{hero:h,phase,direction:dir}});
    assert.deepEqual(result,authored.sample('run',phase*duration));
    const move=cameraMoveVector(0,dir==='forward'?1:-1,.7);
    const s=advanceRpgGait(p,name,{dx:move.x*.13,dz:move.z*.13,dt:.02,sprint:true,facingYaw:cameraForwardFacing(.7)});
    assert.equal(s.direction,null);
    assert.ok(Math.abs(s.phase-((i+1)*.13/(6.2*22/30))%1)<1e-10);
   }
  }
  for(const dir of ['left','right']){
   const phase=.37,original=authored.sample('run',phase*duration);
   assert.notDeepEqual(sampleRpgGround(authored,'run',{rpgGait:{hero:h,phase,direction:dir}}),original);
  }
 }
});
test('preserve visibly approved original fabric correction on normal run and retain walk/lateral fix',()=>{
 const a={clothPose:{key:'run',time:.1},clips:new Map([['run',{duration:.73}],['walk',{duration:.76}]])};
 let calls=0;const cloth=()=>calls++;
 for(const dir of [null,'forward','back'])applyBakedLegCloth(cloth,a,{rpgGait:{direction:dir}},[],[]);assert.equal(calls,0);
 for(const direction of ['left','right'])applyBakedLegCloth(cloth,a,{rpgGait:{direction}},[],[]);assert.equal(calls,2);
 a.clothPose.key='walk';applyBakedLegCloth(cloth,a,{},[],[]);assert.equal(calls,3);
});
