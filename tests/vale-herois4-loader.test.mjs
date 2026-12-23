import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadNewHero} from '../vale-doom/src/herois-rig.mjs';

test('each original imported hero loads and uses its own idle, walk and run clips',async()=>{
 const fetchBefore=globalThis.fetch, bitmapBefore=globalThis.createImageBitmap, files=[];
 globalThis.fetch=async(url)=>{
  const u=new URL(url);u.search='';files.push(u.pathname.split('/').at(-1));
  return new Response(await readFile(u));
 };
 globalThis.createImageBitmap=async()=>({close(){}});
 const gl=new Proxy({createTexture:()=>({})},{get:(t,key)=>t[key]??(()=>{})});
 let toonDraws=0;const renderer={gl,U:{uTex:0},mesh:()=>({p:{},n:{}}),draw(m,x,opts){if(opts?.heroToon)toonDraws++;}};
 try{
  for(const id of ['mage','energia','nexus']){
   const r=await loadNewHero(renderer,id);
   assert.equal(r.version,'4.0');
   const p={x:0,y:0,z:0,rot:0,moving:0,gaitRun:0};
   for(const [clip,moving,gaitRun,t] of [['look_around',0,0,0],['walk',1,0,1],['run',1,1,2]]){
    Object.assign(p,{moving,gaitRun});
    const a=r.draw(p,t);
    assert.equal(a.clip,clip);
    const original=a.positions.slice();
    const b=r.draw(p,t+.32);
    assert.ok(b.positions.every(Number.isFinite),id+': '+clip+' invalid pose');
    assert.ok(b.positions.some((x,i)=>Math.abs(x-original[i])>.00002),id+': '+clip+' does not move');
   }
   Object.assign(p,{gaitAir:true, vy:4.5,gaitAirAge:.1,land:0,moving:0,gaitRun:0});
   const jump1=r.draw(p,3);assert.equal(jump1.clip,'jump');
   const before=jump1.positions.slice();p.gaitAirAge=.45;p.vy=0;
   const jump2=r.draw(p,3.35);assert(jump2.positions.every(Number.isFinite));assert(jump2.positions.some((v,i)=>Math.abs(v-before[i])>.00001));
  }
  assert(toonDraws>=12,'Cartoon not activated');
  assert.deepEqual(files,['mago-4-0-jogavel.glb','maga-4-0-jogavel.glb','nexus-4-0-jogavel.glb']);
 }finally{globalThis.fetch=fetchBefore;globalThis.createImageBitmap=bitmapBefore;}
});
