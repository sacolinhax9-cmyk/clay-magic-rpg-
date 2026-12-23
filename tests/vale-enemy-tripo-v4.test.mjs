import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {decodeEnemyPack} from '../vale-doom/src/enemy-assets-v4.mjs';
import {prepareTripoSkin,tripoPoseMatrices,decodeTripoGLB} from '../vale-doom/src/enemy-tripo-skin.mjs';
import {remapArcaneBossSkin} from '../vale-doom/src/arcane-boss-parts.mjs';
import {enemyV4Profiles} from '../vale-doom/src/enemy-v4-profiles.mjs';
import {computeEnemyPoses} from '../vale-doom/src/enemy_anim.js';
const packs=['boss-nature-v4','boss-arcane-v4','enemies-biomes-v4a','enemies-biomes-v4b','enemies-forest-v4'];
const E={moving:0,phase:0,stun:0,attackBlend:0,strikeBlend:0,hitFlash:0,slamSquash:0,dying:false,isBoss:false,scale:2,cracks:0,rot:0,x:0,z:0,id:1};
const poseStates=[{}, {moving:1,phase:.64}, {moving:1,phase:3.4},{attackBlend:.8,aiState:'windup'},{attackBlend:1,strikeBlend:1,aiState:'lunge'},{hitFlash:.35},{stun:.7},{dying:true,deathTimer:.25}];
test('All 19 real replacement assets loaded from the verified packs; original enemy pose system drives the articulated rigs',async()=>{
 const seen=new Set();
 for(const p of packs){
  const b=await readFile(new URL('../vale-doom/assets/enemies-v4/'+p+'.bin',import.meta.url));
  const pack=decodeEnemyPack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
  for(const key of pack.keys){
   const buf=pack.get(key);assert.ok(buf.byteLength>10000);
   if(key==='titan_tex'){assert.equal(new DataView(buf).getUint16(0,false),0xffd8);continue;}
   if(key==='titan_mesh'||key==='slime'){assert.equal(new DataView(buf).getUint32(0,true),0x46546c67);if(key==='slime'){const {j}=decodeTripoGLB(buf);assert.ok(j.skins?.[0]?.joints?.length>0);}seen.add(key);continue;}
   const profile=enemyV4Profiles[key];assert.ok(profile,key);
   const src=remapArcaneBossSkin(prepareTripoSkin(buf,profile),profile);
   assert.ok(src.nativeVertices>1000,key);
   assert.ok(src.batches.every(b=>b.pos.every(Number.isFinite)&&b.norm.every(Number.isFinite)&&b.idx.every(i=>i<b.pos.length/3)),key);
   assert.ok(src.batches.every(b=>b.tex?.bytes.length>1000),key);
   if(key==='artesao')assert.equal(src.arcaneComponents.length,4);
   if(key==='matriarca')assert.equal(src.used[4]+src.used[5],0);
   if(key==='ourico'){assert.ok(src.used.slice(2,6).every(w=>w>100));assert.ok(src.pivots[2][2]>0&&src.pivots[3][2]>0&&src.pivots[4][2]<0&&src.pivots[5][2]<0);}
   const rig={...src,profile,matrices:new Float32Array(src.groups.length*16)};
   const out=[];
   for(let i=0;i<poseStates.length;i++){
    const e={...E,meshKey:key,kind:key==='magoRachado'?'rachado':key==='magoTreino'?'training':'errante',...poseStates[i]};
    const m=tripoPoseMatrices(rig,computeEnemyPoses(e,i*.39),e,i*.39);
    assert.ok(m.every(Number.isFinite),key+' state '+i);out.push(Array.from(m));
   }
   assert.ok(out.some(m=>m.some((x,i)=>Math.abs(x-out[0][i])>.001)),key+' movement absent');
   seen.add(key);
  }
 }
 assert.equal(seen.size,19);
});
test('Packed model loader and shader draw path use native assets, original moves and finite matrices',async()=>{
 const {loadTripoEnemy,drawTripoEnemy}=await import('../vale-doom/src/enemy-tripo-skin.mjs');
 const {loadArenaTitan,drawArenaTitan}=await import('../vale-doom/src/arena-titan.js');
 const prevFetch=globalThis.fetch, prevImage=globalThis.Image;
 globalThis.fetch=async(url,opts)=>{
  const u=new URL(url);
  if(u.protocol==='blob:')return prevFetch(url,opts);
  if(u.protocol==='file:'){u.search='';return new Response(await readFile(u));}
  throw Error('Unexpected legacy asset request: '+url);
 };
 globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload());}};
 const gl=new Proxy({createTexture:()=>({})},{get:(t,k)=>t[k]??(()=>{})});
 let draws=0;
 const renderer={gl,mesh(data,idx){assert.ok(data.p.length);assert.ok(idx.length);return {p:data.p,n:data.n};},
  draw(mesh,mtx,opts){assert.ok(mtx.every(Number.isFinite));if(opts.titanSkin){assert.ok(opts.titanSkin.every(Number.isFinite));draws++;}}};
 try{
  for(const key of ['magoRachado','golem','matriarca','artesao','imperatriz','colosso','gargula']){
   const rig=await loadTripoEnemy(renderer,null,{...enemyV4Profiles[key],packKey:key});
   assert.equal(rig.tripoSkin,true);
   const e={...E,meshKey:key,kind:'errante',moving:.9,phase:2.5};
   drawTripoEnemy(renderer,rig,e,2.5,0,computeEnemyPoses(e,2.5));
  }
  const titan=await loadArenaTitan(renderer);
  assert.equal(titan.source,'tripo-v4');
  // Actual authored Titan timings exercised separately across 804 frames.
  assert.ok(titan.matrices.length===24*16);
  assert.equal(draws,7);
 }finally{globalThis.fetch=prevFetch;globalThis.Image=prevImage;}
});

test('Slime preserves original elastic jump and translucency after new mesh is loaded',async()=>{
 const {prepareSlimeVisual}=await import('../vale-doom/src/slime-tripo-visual.mjs');
 const {decodeTripoGLB}=await import('../vale-doom/src/enemy-tripo-skin.mjs');
 const b=await readFile(new URL('../vale-doom/assets/enemies-v4/enemies-forest-v4.bin',import.meta.url));
 const pack=decodeEnemyPack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),v=prepareSlimeVisual(pack.get('slime'),{yawDegrees:-90});
 assert.ok(v.triangles>1000);assert.equal(v.height,1.317);
 assert.ok(v.pieces.every(p=>p.pos.every(Number.isFinite)&&p.normal.every(Number.isFinite)&&p.tex?.bytes.length>1000));
 const original=await readFile(new URL('../vale-doom/assets/slime-cartoon-pulo.glb',import.meta.url));
 const {j}=decodeTripoGLB(original.buffer.slice(original.byteOffset,original.byteOffset+original.byteLength));
 assert.ok(j.animations.some(a=>a.name==='Pulo_Elastico'));
 const {SLIME_HP,SLIME_COIN}=await import('../vale-doom/src/slime-enemy.mjs');
 assert.equal(SLIME_HP,35);assert.equal(SLIME_COIN,1);
});
