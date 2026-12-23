import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {parseBosqueTrees,parseBosqueTextureArchive,BOSQUE_TREE_NAMES,loadBosqueTrees} from '../../vale-doom/src/vale-blender-trees.js';
import {makeBosqueTreePositions,isLegacyTree,addTrunkFootprint,newTreeGrassBlocker} from '../../vale-doom/src/vale-bosque-positions.mjs';
import {perspective,look,mul} from '../../vale-doom/src/math.js';
import {cameraSphereVisibility} from '../../vale-doom/src/vale-game-world.js';
import {makeValeForest} from '../../vale-doom/src/vale-forest.js';
import {placeValeProps} from '../../vale-doom/src/vale-placement.js';
import {valeGrade,valeReserved,valeSetpieceReserved,valeIsForest} from '../../vale-doom/src/vale-layout.js';
const base=new URL('../../vale-doom/assets/vale/',import.meta.url);
const packed=readFileSync(new URL('bosque-trees-v12-tripo.bin.gz',base));
const raw=gunzipSync(packed),ab=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
const manifest=JSON.parse(readFileSync(new URL('terrain.json',base)));
let gpuMeshes=0,draws=0,drawnMeshes=[];
const renderer={mesh(data,indices){gpuMeshes++;return {data,indices};},draw(mesh){draws++;drawnMeshes.push(mesh);}};
const mockFetch=async()=>new Response(packed,{status:200});
const current=await(async()=>{const oldFetch=globalThis.fetch;globalThis.fetch=mockFetch;try{return await loadBosqueTrees(renderer,new URL('bosque-trees-v12-tripo.bin.gz',base));}finally{globalThis.fetch=oldFetch;}})();
const forest=makeValeForest(valeGrade,{skipLegacyGrass:true,collectTrees:true});
const placements=placeValeProps(manifest.assets,valeGrade,(x,z)=>valeReserved(x,z)||valeSetpieceReserved(x,z));
const placed=makeBosqueTreePositions(current,forest,placements,valeGrade);

test('All twelve actual source variants use decimated Tripo near geometry and three descending LODs',()=>{
 const packedTextures=readFileSync(new URL('bosque-arvores-v12-tripo-textures.bin',base));
 const textures=parseBosqueTextureArchive(packedTextures.buffer.slice(packedTextures.byteOffset,packedTextures.byteOffset+packedTextures.byteLength));
 const v=parseBosqueTrees(ab),meta=JSON.parse(readFileSync(new URL('bosque-trees-v12-tripo.json',base)));
 assert.equal(v.length,12);assert.deepEqual(v.map(x=>x.name),BOSQUE_TREE_NAMES);
 assert.equal(new Set(meta.map(x=>x.source)).size,12);
 assert.equal(gpuMeshes,12*3*2);
 for(let i=0;i<12;i++){
  const x=v[i],stats=x.detail.map(l=>l.reduce((n,m)=>n+m.indices.length/3,0));
  assert.deepEqual(x.detail.map(l=>l.map(m=>m.indices.length/3)),meta[i].lods);
  assert.ok(stats[0]>=900&&stats[0]<=8100);
  assert.ok(stats[1]<4900&&stats[2]<1121);
  assert.ok(stats[0]>stats[1]&&stats[1]>stats[2]);
  assert.ok(x.radius>.1&&x.radius<2);
  assert.ok(x.trunkRadius>.015&&x.trunkRadius<.65);
  assert.equal(textures[i].byteLength,meta[i].atlasBytes);
  assert.equal(createHash('sha256').update(textures[i]).digest('hex'),meta[i].atlasSha256);
  for(const l of x.detail)for(const {data,indices} of l){
   assert.ok(data.p.length===data.n.length&&data.p.length===data.c.length);
   assert.equal(data.uv.length,data.p.length/3*2);assert.ok(data.p.every(Number.isFinite));assert.ok(data.uv.every(x=>x>=0&&x<=1));
   assert.ok(indices.every(j=>j<data.p.length/3));
  }
 }
});

test('Only the approved replacement trees appear at every existing valid forest placement',()=>{
 assert.equal(placed.length,278);
 assert.equal(new Set(placed.map(q=>q.variant)).size,12);
 assert.ok(placed.every(q=>valeIsForest(q.x,q.z)));
 assert.ok(placements.filter(isLegacyTree).length>0);
 assert.equal(forest.chunks.filter(x=>x.kind==='canopy').reduce((n,x)=>n+x.data.p.length,0),0);
 const snapshot=placed.map(q=>[q.x,q.z,q.h,q.yaw]);
 assert.equal(new Set(snapshot.map(q=>q.slice(0,2).join('/'))).size,placed.length);
 const second=makeBosqueTreePositions(current,makeValeForest(valeGrade,{skipLegacyGrass:true,collectTrees:true}),placements,valeGrade);
 assert.deepEqual(second.map(q=>[q.x,q.z,q.h,q.yaw]),snapshot);
 const counts=Array.from({length:12},(_,i)=>placed.filter(q=>q.variant===i).length);
 assert.ok(counts.every(n=>n>=23&&n<=24));
});

test('All replacement models stay cuttable and preserve correctly sized trunk colliders and grass exclusions',()=>{
 const obstacles=[];
 for(const q of placed){
  const o=addTrunkFootprint(q,current,[q.x,q.z,q.radius,q.kind??'tree']);
  o.bosqueModel=current.variants[q.variant].name;
  assert.ok(o[2]>=q.radius);assert.ok(o.plantHull.length>=3);obstacles.push(o);
 }
 const block=newTreeGrassBlocker(obstacles);
 for(const o of obstacles)assert.equal(block(o[0],o[1],.05),true);
 assert.equal(block(170,-180,.15),false);
 for(let i=0;i<12;i++){
  const q=placed.find(q=>q.variant===i);
  const {data,indices}=current.cutData(q);
  assert.ok(indices.length>1000&&data.p.every(Number.isFinite));
  assert.equal(data.materials.length,indices.length/3);
  assert.ok(indices.every(i=>i<data.p.length/3));
 }
 let worst=0,visibleWorst=0;
 for(const q of placed.filter((_,i)=>i%10===0)){
  for(const t of placed){t.lodInitialized=false;t.level=2;t.lodFade=null;}
  current.draw(placed,q.x,q.z,()=>true);
  worst=Math.max(worst,current.stats.triangles);
  assert.equal(current.stats.drawn,placed.length);
  for(let a=0;a<Math.PI*2-.01;a+=Math.PI/4){
   for(const t of placed){t.lodInitialized=false;t.level=2;t.lodFade=null;}
   const fx=Math.cos(a),fz=Math.sin(a);
   current.draw(placed,q.x,q.z,(x,z,r)=>{const dx=x-q.x,dz=z-q.z,d=dx*fx+dz*fz;return d>=-r&&Math.abs(dx*fz-dz*fx)<=r*1.8+Math.max(0,d)*.8});
   visibleWorst=Math.max(visibleWorst,current.stats.triangles);
  }
 }
 console.log('worst sampled triangles all/full field',worst,'camera-view',visibleWorst);
 assert.ok(worst===placed.reduce((n,q)=>n+current.variants[q.variant].detail[0].reduce((a,b)=>a+b.indices.length/3,0),0)&&visibleWorst<=worst);
});

test('A tree uses the exact same textured full mesh at 20m and 200m',()=>{
 const q=placed[42],v=current.variants[q.variant],center=[q.x,q.y+q.h*.5,q.z];
 for(const distance of [20,200]){
  const eye=[center[0],center[1],center[2]-distance],vp=mul(perspective(Math.PI/3,1.5,.15,820),look(eye,center));
  drawnMeshes=[];
  current.draw([q],eye[0],eye[2],cameraSphereVisibility(vp),null,eye);
  assert.equal(current.stats.drawn-current.stats.far,1);assert.equal(current.stats.far,0);
  assert.equal(q.level,0);assert.deepEqual(drawnMeshes,v.detail[0].map(part=>part.mesh));
 }
});
