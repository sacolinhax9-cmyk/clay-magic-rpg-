import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCogumela} from '../../vale-doom/src/cogumela.js';
import {cogumelaClipFor,createCogumelaClips} from '../../vale-doom/src/cogumela-clips.js';
import {applyHeroStaffClip} from '../../vale-doom/src/hero-staff-transfer.js';

test('Cogumela 3.0: arquivo, albedo, deformação dos ciclos e altura',async t=>{
  const url = new URL('../../vale-doom/assets/cogumella-3-0-anim.glb',import.meta.url);
  const glb = await readFile(url);
  const len=glb.readUInt32LE(12), info=JSON.parse(glb.toString('utf8',20,20+len));
  assert.equal(info.skins[0].joints.length,65);
  const read=i=>{
    const a=info.accessors[i], v=info.bufferViews[a.bufferView], n={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[a.type];
    const part=glb.subarray(28+len+(v.byteOffset??0)+(a.byteOffset??0),28+len+(v.byteOffset??0)+(a.byteOffset??0)+a.count*n*4);
    const data=Float32Array.from({length:a.count*n},(_,i)=>part.readFloatLE(i*4));
    return {data,num:n};
  };
  const clips=createCogumelaClips(info,info.skins[0],read);
  assert.deepEqual([...clips.clips.keys()],['run','walk','look_around']);
  for(const [name, duration] of [['run',1.25],['walk',2.333333],['look_around',15.583333]]) {
    assert.ok(Math.abs(clips.clips.get(name).duration-duration)<1e-5);
    const palette=clips.sample(name,0);
    assert.ok(palette.every(m=>m.every(Number.isFinite)));
    const loop=clips.sample(name,clips.clips.get(name).duration);
    assert.deepEqual(loop,palette);
    if(name!=='look_around'){
      const h=info.skins[0].joints.findIndex(i=>info.nodes[i].name.endsWith(':Hips'));
      const root=clips.sample(name,duration*.95)[h];
      assert.ok(Math.abs(root[14])<.3,'movimento no mapa fica com o jogador');
    }
  }
  const prim=info.meshes[0].primitives[0];
  const tex=info.materials[prim.material].pbrMetallicRoughness.baseColorTexture.index;
  const img=info.images[info.textures[tex].source];
  const view=info.bufferViews[img.bufferView], offset=28+len+(view.byteOffset??0);
  const albedo=glb.subarray(offset,offset+view.byteLength);
  let src, base, currentBuffer, posed, draws=[];
  const fetch0=globalThis.fetch, image0=globalThis.Image, url0=URL.createObjectURL, revoke0=URL.revokeObjectURL;
  t.after(()=>{globalThis.fetch=fetch0;globalThis.Image=image0;URL.createObjectURL=url0;URL.revokeObjectURL=revoke0;});
  globalThis.fetch=async path=>{
    assert.equal(path,'./assets/cogumella-3-0-anim.glb');
    return new Response(glb);
  };
  URL.createObjectURL=blob=>{src=blob;return 'mock-albedo';};
  URL.revokeObjectURL=()=>{};
  globalThis.Image=class {width=1024;height=1024;async decode(){assert.deepEqual(Buffer.from(await src.arrayBuffer()),albedo);}};
  const gl=new Proxy({bindBuffer(_target,b){currentBuffer=b;}, bufferData(_target,data){if(currentBuffer==='position')posed=Array.from(data);}},{
    get:(target,key)=>target[key]??(/^([A-Z_]+|TEXTURE[012])$/.test(key)?key:()=>({})),
  });
  const model=await loadCogumela({gl,U:{},mesh({p}){base=p;return {p:'position',n:'normal'};},draw(_m,m){draws.push(m);}});
  assert.equal(model.version,'3.0');
  assert.equal(base.length,12389*3);
  const samples={walk:[],run:[],look_around:[]};
  for(const [kind, poses] of Object.entries(samples)) {
    const idle=kind==='look_around';
    for(let i=0;i<24;i++){
      const elapsed=i/24*clips.clips.get(kind).duration,t=draws.length*.09;
      const move={x:0,y:0,z:0,rot:0,moving:idle?0:1,phase:i/24*2*Math.PI,gaitRun:kind==='run'?1:0};
      const p=applyHeroStaffClip(move,t,idle?null:kind,0,'cogumela');
      assert.equal(model.draw(p,t,'portrait',0,{motion:idle?'idle':kind,elapsed}),kind);
      assert.ok(posed.every(Number.isFinite));assert.ok(draws.at(-1).every(Number.isFinite));
      const sole=Math.min(...posed.filter((_,k)=>k%3===1&&base[k]<.9814*.11));
      assert.ok(Math.abs(draws.at(-1)[13]+sole*draws.at(-1)[0])<1e-5,'apoio no chão');
      assert.ok(posed.every(v=>Math.abs(v)<1.35),'sem deslocar o modelo pelo mapa ou esticar');
      poses.push(posed);
    }
    assert.ok(poses[2].some((v,i)=>Math.abs(v-poses[9][i])>.02));
  }
  assert.ok(samples.walk[8].some((v,i)=>Math.abs(v-samples.run[8][i])>.04));
  assert.equal(model.draw({x:0,y:0,z:0,rot:0,moving:0},4),'look_around');
  assert.equal(model.draw({x:0,y:0,z:0,rot:0,moving:0,gaitAir:true},4.1),null);
  assert.equal(model.draw({x:0,y:0,z:0,rot:0,moving:0},4.2,'melee',.4),null);
  assert.equal(cogumelaClipFor({moving:1,gaitRun:.4},null),'walk');
  assert.equal(cogumelaClipFor({moving:1,gaitRun:.9},null),'run');
  assert.equal(cogumelaClipFor({moving:0,gaitRun:.9},null),'look_around');
});
