import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {parseGLB} from '../vale-doom/src/glb.js';
import {createCogumelaClips} from '../vale-doom/src/cogumela-clips.js?v=raildo17';
import {attachLocomotion,locomotionKey,motionTime,mantle} from '../vale-doom/src/raildo-v11.js';

test('Vale: quatro esqueletos com Raildo e repouso Sophia',async t=>{
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile(url)));
  for(const key of ['mago','maga','nexus','cogumela']){
    const original=key==='cogumela';
    const file=original?'locomocao/cogumela-v11.glb':key+'-3-0-jogavel.glb';
    const raw=await parseGLB(new URL('../vale-doom/assets/'+file,import.meta.url));
    const {gltf,readAccessor}=raw;
    const adapter=createCogumelaClips(gltf,gltf.skins[0],readAccessor);
    await attachLocomotion(raw,adapter,original);
    for(const [clip,seconds] of Object.entries({look_around:2,walk:23/30,run:22/30,jump:1.4})){
      assert.ok(Math.abs(adapter.clips.get(clip).duration-seconds)<1e-5);
      for(let k=0;k<15;k++){
        const pose=adapter.sample(clip,k*seconds/15);
        assert.equal(pose.length,gltf.skins[0].joints.length);
        assert.ok(pose.every(m=>m.every(Number.isFinite)));
      }
    }
    if(original){
      const base=readAccessor(gltf.meshes[0].primitives[0].attributes.POSITION).data;
      const cloth=mantle(raw,base);
      for(const clip of ['walk','run','jump']){
        const moved=cloth(clip,.3,1);
        assert.ok(moved.every(Number.isFinite));
        assert.ok(moved.some((x,i)=>Math.abs(x-base[i])>.001));
      }
      assert.deepEqual(cloth('look_around',.2,1),base);
    }
  }
});
test('Vale: salto segue a física e ações interrompem a locomoção',()=>{
  assert.equal(locomotionKey({},null),'look_around');
  assert.equal(locomotionKey({moving:1},null),'walk');
  assert.equal(locomotionKey({moving:1,gaitRun:1},null),'run');
  assert.equal(locomotionKey({gaitAir:true},null),'jump');
  assert.equal(locomotionKey({land:1,landAge:.06},null),'land');
  assert.ok(motionTime({vy:6.35},'jump',0)<motionTime({vy:-6.35},'jump',0));
  for(const action of ['melee','spell','exile','ultimate','Estocada','dash'])
    assert.equal(locomotionKey({moving:1},action),null);
});
