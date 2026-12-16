import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile,access } from 'node:fs/promises';
import { valeGround, loadValeWorld, parseValeProp } from '../src/vale-game-world.js';
import { VALE_AREAS,VALE_ROADS,VALE_START,valeBase,valeGrade,valeRoadDistance,placeValeBiome,valeAtlasSample } from '../src/vale-layout.js';
import { BIOME_DEFS } from '../src/biomes.js';
import { stepValeGround } from '../src/vale-movement.js';
const savedLocation=globalThis.location;
globalThis.location={search:''};
const {createEnemySystem}=await import('../src/enemies.js?valeGameplayTest');
const {regionAt}=await import('../src/overworld.js?valeGameplayTest');
if(savedLocation===undefined)delete globalThis.location;else globalThis.location=savedLocation;
const cwd = new URL('../',import.meta.url);
const source = (path)=>new URL(path,cwd);
const meta=JSON.parse(await readFile(source('assets/vale/terrain.json'),'utf8'));
test('Vale retains its laboratory height samples outside designed areas',async()=>{
 const lab=await readFile(source('assets/vale/h193.bin'));
 for(const [i,j] of [[0,0],[192,192],[96,96],[39,116],[87,45],[149,17]]){
   const x=-250+i*500/192,z=-250+j*500/192;
   assert.ok(Math.abs(valeBase(x,z)-90*lab.readUInt16LE(2*(193*j+i))/65535)<1e-8);
   if(i===0||i===192)assert.ok(Math.abs(valeGround(x,z)-valeBase(x,z))<1e-8);
 }
});
test('all 68 real models retain indexed meshes, UVs, materials and clay files',async()=>{
 for(const a of meta.assets){
   const p='assets/vale/assets/'+a.name;
   const gltf=JSON.parse(await readFile(source(p+'.gltf'),'utf8'));
   const buf=await readFile(source(p+'.bin'));
   const parsed=parseValeProp(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),gltf);
   assert.ok(parsed.length>0,a.name);
   for(const m of parsed){
     const n=m.data.p.length/3;
     assert.ok(n>0&&m.data.uv.length===n*2&&m.indices.length>0&&m.indices.every(i=>i<n),a.name);
     assert.ok(m.data.p.every(Number.isFinite),a.name);
     await access(source('assets/vale/massa-'+m.material+'.webp'));
     if(m.texture)await access(source('assets/vale/assets/'+m.texture));
   }
 }
 assert.equal(meta.assets.length,68);
});
test('new world entry draws Vale meshes and keeps old bosses and monsters, without old scenery',async()=>{
 const f=globalThis.fetch, I=globalThis.Image;
 const seeded=new Set();let models=0;
 try{
   globalThis.fetch=async path=>new Response(await readFile(source(path)));
   globalThis.Image=class {set src(p){access(source(p)).then(()=>this.onload(),()=>this.onerror());}};
   const gl=new Proxy({}, {get:(_o,k)=>k==='createTexture'?()=>({}):()=>{}});
   const renderer={gl,mesh:(d,i)=>({count:i?.length??d.p.length/3}),draw(m,_t,o){if(o.clay){models++;seeded.add(o.texture);assert.ok(m.count>0);}}};
   const w=await loadValeWorld(renderer);
   assert.equal(w.propStats.models,68);
   assert.ok(w.propStats.objects>=885);
   assert.equal(w.sceneMesh,undefined);
   assert.equal(w.platforms.length,0);
   w.overworld.draw(VALE_START.x,VALE_START.z);
   assert.ok(models>=8&&seeded.size>=3,'real props and materials visible at entry');
   const enemies=createEnemySystem(w,{state:{quest:{trainingDefeated:false}},addClay(){}},{onEnemyDefeated(){}});
   enemies.populateForest();
   const golem=enemies.spawnBoss(),titan=enemies.spawnArenaGolem();
   assert.equal(enemies.enemies.length,67);
   assert.equal(enemies.enemies.filter(e=>e.biomeBoss).length,6);
   for (const boss of enemies.enemies.filter(e=>e.biomeBoss)){
     const area=VALE_AREAS[boss.zone.id];
     assert.deepEqual([boss.x,boss.z],[area.x,area.z],boss.name);
   }
   for(const road of VALE_ROADS)for(let i=1;i<road.length;i++){
     const [x,z]=road[i-1],[bx,bz]=road[i];
     for(let t=0;t<=1;t+=.1)assert.equal(w.collide(x+(bx-x)*t,z+(bz-z)*t,.35),null);
   }
   assert.notEqual(golem,titan);
   for(const e of enemies.enemies) assert.ok(!w.collide(e.x,e.z,.5),e.name);
 } finally{globalThis.fetch=f;globalThis.Image=I;}
});
test('slow scenery and one missing mesh do not block gameplay startup',async()=>{
 const f=globalThis.fetch,I=globalThis.Image,warn=console.warn;
 let unlock,started=0;
 const gate=new Promise(resolve=>unlock=resolve);
 try{
   console.warn=()=>{};
   globalThis.fetch=async path=>{
     if(path.includes('/vale/assets/')){
       started++;
       await gate;
       if(path.endsWith(meta.assets[0].name+'.bin')) return new Response(null,{status:404});
     }
     return new Response(await readFile(source(path)));
   };
   globalThis.Image=class {set src(p){access(source(p)).then(()=>this.onload(),()=>this.onerror());}};
   const gl=new Proxy({}, {get:(_o,k)=>k==='createTexture'?()=>({}):()=>{}});
   const w=await loadValeWorld({gl,mesh:(d,i)=>({count:i?.length??d.p.length/3}),draw(){}},undefined,{stream:true});
   assert.equal(started,0);
   assert.ok(w.propStats.objects>=885);
   const streaming=w.streamProps();
   assert.ok(started>0);
   w.overworld.draw(VALE_START.x,VALE_START.z);
   assert.equal(w.propStats.models,0);
   unlock(); await streaming;
   assert.equal(w.propStats.models,67);
   w.overworld.draw(VALE_START.x,VALE_START.z);
   assert.ok(w.propStats.rendered>0);
 } finally{unlock(); globalThis.fetch=f;globalThis.Image=I;console.warn=warn;}
});

test('the edge-of-valley clearing and all encounter platforms are level and connected',()=>{
 assert.equal(valeGrade(VALE_START.x,VALE_START.z),VALE_AREAS.core.y);
 assert.ok(VALE_START.x < -100 && VALE_START.z > 100);
 const prev=globalThis.location; globalThis.location={search:''};
 try {assert.equal(regionAt(VALE_START.x,VALE_START.z).id,'core');}
 finally {if(prev===undefined)delete globalThis.location;else globalThis.location=prev;}
 const ends=VALE_ROADS.map(r=>r.at(-1).join(','));
 for(const [id,a] of Object.entries(VALE_AREAS)){
   for(let j=0;j<360;j+=5){
     const t=j*Math.PI/180;
     assert.ok(Math.abs(valeGrade(a.x+Math.cos(t)*(a.r-3.1),a.z+Math.sin(t)*(a.r-3.1))-a.y)<.02,id);
   }
   if(!['arena','core'].includes(id))assert.ok(ends.includes([a.x,a.z].join(',')),id);
 }
 assert.ok(VALE_ROADS.some(r=>r.some(([x,z])=>x===VALE_AREAS.arena.x&&z===VALE_AREAS.arena.z)));
 for(const r of VALE_ROADS)for(const p of r)assert.equal(valeRoadDistance(...p),0);
 const ice=VALE_AREAS.porcelain;
 for(let z=-200;z<=200;z+=5)for(let x=-200;x<=200;x+=5)assert.ok(ice.y+.05>=valeGrade(x,z));
 assert.ok(placeValeBiome(BIOME_DEFS.find(b=>b.id==='porcelain')).encounters.find(e=>e.isBiomeBoss).name.includes('Porcelana'));
});
test('walking down a full mountain stretch never becomes a fall; jumping still does',()=>{
 const road=VALE_ROADS[1].slice().reverse();
 const p={y:valeGrade(...road[0]),vy:0};
 let drop=0;
 for(let i=1;i<road.length;i++){
   const [x,z]=road[i-1],[bx,bz]=road[i];
   const n=Math.ceil(Math.hypot(bx-x,bz-z)/.18);
   for(let j=1;j<=n;j++){
     const h=valeGrade(x+(bx-x)*j/n,z+(bz-z)*j/n),before=p.y;
     drop+=Math.max(0,before-h);
     assert.equal(stepValeGround(p,h,1/60,{wasGrounded:true}),false);
     assert.equal(p.y,h);
     assert.equal(p.vy,0);
   }
 }
 assert.ok(drop>14);
 const ground=p.y;
 p.vy=6.35;
 assert.equal(stepValeGround(p,ground,1/60,{wasGrounded:true}),true);
 assert.ok(p.y>ground&&p.vy>0);
 for(let i=0;i<90;i++)stepValeGround(p,ground,1/60,{wasGrounded:false});
 assert.equal(p.y,ground);assert.equal(p.vy,0);
});

test('every remodeled region uses distinct measured Codex terrain and pigments',()=>{
 const signatures=new Set();
 for(const id of Object.keys(VALE_AREAS)){
  const hs=[[-.6,.2],[.7,.35],[0,-.3],[.65,-.55]].map(p=>valeAtlasSample(id,...p));
  const color=[1,2,3].map(k=>valeAtlasSample(id,.6,.1,k));
  assert.ok(hs.every(Number.isFinite)&&Math.max(...hs)-Math.min(...hs)>.1,id);
  assert.ok(color.every(c=>c>0&&c<=1),id);
  signatures.add(color.join(','));
 }
 assert.equal(signatures.size,10);
});
test('the last approach climbs to the snow boss on a wide continuous switchback',()=>{
 const snow=VALE_ROADS[1], start=snow.findIndex(([x,z])=>x>=47&&z>90);
 assert.ok(start>0);
 let gain=0,max=0,descending=0;
 for(let i=start+1;i<snow.length;i++){
  const [x,z]=snow[i-1],[u,v]=snow[i],d=Math.hypot(u-x,v-z),dy=valeGround(u,v)-valeGround(x,z);
  gain+=dy; max=Math.max(max,Math.abs(dy/d));descending+=Math.max(0,-dy);
  for(const k of [-2.1,2.1]){
   const off=valeGround(u+k*(v-z)/d,v-k*(u-x)/d);
   assert.ok(Math.abs(off-valeGround(u,v))<1.35,[u,v,k,off]);
  }
 }
 assert.ok(gain>39);assert.ok(max<.52,max);assert.ok(descending<2,descending);
 assert.deepEqual(snow.at(-1),[VALE_AREAS.porcelain.x,VALE_AREAS.porcelain.z]);
});
