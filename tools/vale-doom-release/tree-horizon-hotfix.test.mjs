import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadValeWorld,cameraSphereVisibility} from '../../vale-doom/src/vale-game-world.js';
import {perspective,look,mul} from '../../vale-doom/src/math.js';
const root=new URL('../../vale-doom/',import.meta.url);
globalThis.fetch=async url=>{try{return new Response(fs.readFileSync(fileURLToPath(url instanceof URL?url:new URL(url,root))));}catch{return new Response('missing',{status:404});}};
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload());}};
const gl=new Proxy({createTexture(){return {};},bindTexture(){},texImage2D(){},texParameteri(){},deleteBuffer(){}},{get:(o,k)=>o[k]??(()=>{})});
let submitted=0,batches=0;
const renderer={gl,U:{},mesh(data,indices){return {count:indices?.length??data.p.length/3,data,indices}},meshLOD(m,indices){return {...m,indices,count:indices.length}},draw(){},drawTreeBatch(mesh,m,instances){submitted+=instances.length/8;batches++;return true;}};
const world=await loadValeWorld(renderer,()=>{},{stream:true,noGrass:true});
test('Entire forest remains present before/after movement even when viewed outside the CPU frustum',()=>{
 assert.equal(world.obstacles.filter(o=>o.bosqueModel).length,286);
 const allViews=[];
 for(const [eye,target] of [[[0,170,-510],[0,0,0]],[[0,170,-510],[0,170,-850]],[[220,12,-95],[-120,8,120]],[[-140,15,130],[-140,20,500]],[[650,80,650],[900,80,900]]]){
  const vp=mul(perspective(Math.PI/2,1.65,.15,820),look(eye,target));
  submitted=batches=0;
  world.overworld.draw(eye[0],eye[2],null,0,{vp,eye});
  const s=world.treeStats;
  assert.equal(s.records,286);assert.equal(s.drawn,286);assert.equal(submitted,572);
  assert.ok(s.drawCalls<=48);assert.ok((s.drawn-s.far)>=s.inFrustum);assert.equal((s.drawn-s.far)+s.far,286);
  assert.ok(Math.abs(s.triangles-((s.drawn-s.far)*8000+s.far*340))<1000);
  allViews.push(s.inFrustum);
  console.log('eye',eye,'CPU visible',s.inFrustum,'full-detail',(s.drawn-s.far),'submitted',s.drawn,'triangles',s.triangles,'batches',batches);
 }
 assert.ok(allViews.some(x=>x===0));assert.ok(allViews.some(x=>x>260));
 assert.equal(world.treeStats.far,286);
});

