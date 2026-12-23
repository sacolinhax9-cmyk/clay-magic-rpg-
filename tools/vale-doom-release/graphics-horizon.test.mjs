import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadValeWorld,cameraSphereVisibility,buildValeTerrain} from '../../vale-doom/src/vale-game-world.js';
import {perspective,look,mul} from '../../vale-doom/src/math.js';
const assetRoot=new URL('../../vale-doom/',import.meta.url);
globalThis.fetch=async(url)=>{try{return new Response(fs.readFileSync(fileURLToPath(url instanceof URL?url:new URL(url,assetRoot))));}catch{return new Response('missing',{status:404});}};
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload());}};
const gl=new Proxy({createTexture(){return {};},bindTexture(){},texImage2D(){},texParameteri(){},deleteBuffer(){}},{get:(o,k)=>o[k]??(()=>{})});
let submitted=0,batches=0;
const renderer={gl,U:{},mesh(data,indices){return {count:indices?.length??data.p.length/3,data,indices}},meshLOD(mesh,indices){return {...mesh,indices,count:indices.length}},draw(){},drawTreeBatch(mesh,m,instances){submitted+=instances.length/8;batches++;for(let i=0;i<instances.length;i+=8)assert.ok(instances[i+3]>=7.1&&instances[i+3]<=15.01);return true;}};
const world=await loadValeWorld(renderer,()=>{},{stream:true,noGrass:true});
const trees=world.obstacles.filter(o=>o.bosqueModel);
test('All 286 enlarged trees stay in world and submit real LOD meshes from arbitrary distant player positions',()=>{
 assert.equal(trees.length,286);
 for(const o of trees)assert.ok(o.hitTop-o.hitBottom>=7.07&&o.hitTop-o.hitBottom<=15.01);
 for(const [x,z] of [[0,0],[220,-220],[-250,250],[650,650]]){
  submitted=batches=0;
  world.overworld.draw(x,z);
  assert.equal(world.treeStats.records,286);assert.equal(world.treeStats.drawn,286);assert.equal(submitted,572);assert.ok(batches<=72);
 }
 assert.equal(world.treeStats.drawn-world.treeStats.far,286);assert.equal(world.treeStats.far,0);assert.ok(Math.abs(world.treeStats.triangles-286*8000)<1000);
 console.log('all full-detail trees triangles',world.treeStats.triangles,'batch draws',batches);
});
test('Actual world submits every intact tree even from far projections',()=>{
 const eye=[0,170,-510],vp=mul(perspective(Math.PI/2,1.65,.15,820),look(eye,[0,0,0]));
 let expected=0;
 const visible=cameraSphereVisibility(vp);
 for(const t of trees)if(visible(t[0],t[1],Math.hypot(t.canopyRadius,(t.hitTop-t.hitBottom)*.57)+.5,t.hitBottom+(t.hitTop-t.hitBottom)*.48))expected++;
 submitted=batches=0;world.overworld.draw(200,200,null,0,{vp,eye});
 assert.ok(expected>=270);assert.equal(world.treeStats.inFrustum,expected);assert.equal(world.treeStats.drawn,286);assert.ok(world.treeStats.drawn-world.treeStats.far>=expected);
 assert.equal(visible(0,-650,1,170),false);assert.equal(visible(0,0,10,0),true);assert.equal(visible(0,600,1,0),false);
 console.log('distant projection submitted',world.treeStats.drawn,'LOD batch draws',batches);
});
test('Far terrain retains every seam/shore vertex and actual triangle geometry',()=>{
 const tiles=buildValeTerrain(renderer);let high=0,low=0;
 for(const t of tiles){
  const a=new Set(t.mesh.indices),b=new Set(t.meshFar.indices);
  for(const k of a)if(k%17===0||k%17===16||k<17||k>=272)assert.ok(b.has(k),'seam vertex '+k);
  high+=t.mesh.count/3;low+=t.meshFar.count/3;
  assert.ok(t.meshFar.count<=t.mesh.count);
 }
 console.log('terrain triangles high/far',high,low);assert.ok(low<high*.65);
});
