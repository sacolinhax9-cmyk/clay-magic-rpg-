import {test} from 'node:test';
import assert from 'node:assert/strict';
import {titanRig,titanWeights,titanMatrices} from '../src/arena-titan.js';
import {computeEnemyPoses} from '../src/enemy_anim.js';
const at=(m,k,[x,y,z])=>[0,1,2].map(i=>m[16*k+i]*x+m[16*k+i+4]*y+m[16*k+i+8]*z+m[16*k+i+12]);
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('each gauntlet follows its own forearm, not its neighboring leg',()=>{
 for(const sign of [-1,1]){
  const {weights,joints}=titanWeights(sign*.38,.415,.12,sign<0?2:3);
  assert.equal(joints[1],sign<0?6:7);
  assert.ok(weights[1]>.99);
  assert.equal(weights[2],0);
 }
});
test('windup keeps shoulder and elbow attached without scaling forearms',()=>{
 const e={isBoss:true,moving:1,phase:1.3,attackBlend:1,shellActive:true};
 const m=titanMatrices({matrices:new Float32Array(128)},computeEnemyPoses(e,1),e);
 for(const k of [2,3,6,7]){
  const [,p,bind]=titanRig[k];
  assert.ok(distance(at(m,k,bind),at(m,p,bind))<1e-6);
  const a=[.39,.53,.05],b=[.43,.39,.13];
  assert.ok(Math.abs(distance(at(m,k,a),at(m,k,b))-distance(a,b))<1e-6);
 }
});

import fs from 'node:fs';
import {splitTitanSurface} from '../src/titan-seams.js';
test('the real Titã armor cannot stretch across to the torso or legs',()=>{
 const b=fs.readFileSync(new URL('../assets/titan_arena.glb',import.meta.url));
 const jsonSize=b.readUInt32LE(12), j=JSON.parse(b.subarray(20,20+jsonSize)), st=b.byteOffset+jsonSize+28;
 const attr=(i,count,arr=Float32Array)=>new arr(b.buffer,st+j.bufferViews[i].byteOffset,j.accessors[i].count*count);
 const p=Float32Array.from(attr(0,3),(v,i)=>v*[1.39,1,1.14][i%3]);
 const groups=fs.readFileSync(new URL('../assets/titan-rigid-arms.bin',import.meta.url));
 const s=splitTitanSurface(p,attr(1,3),attr(2,2),attr(3,1,Uint16Array),groups);
 for(let i=0;i<s.idx.length;i+=3){
  const a=s.pieces[s.idx[i]];
  assert.equal(s.pieces[s.idx[i+1]],a);assert.equal(s.pieces[s.idx[i+2]],a);
 }
 let worst=0;
 for(const e of [{moving:1,phase:1.57},{attackBlend:1},{slamSquash:.42,strikeBlend:1},{strikeBlend:1}]){
  Object.assign(e,{isBoss:true,shellActive:true,moving:e.moving??0});
  const m=titanMatrices({matrices:new Float32Array(128)},computeEnemyPoses(e,0),e);
  const coords=i=>Array.from(s.p.subarray(i*3,i*3+3));
  const posed=Array.from(s.pieces,(g,i)=>{
   const p=coords(i),{joints,weights}=titanWeights(...p,g);
   return p.map((_,axis)=>joints.reduce((total,k,ind)=>total+weights[ind]*at(m,k,p)[axis],0));
  });
  for(let i=0;i<s.idx.length;i+=3){
   if(!s.pieces[s.idx[i]])continue;
   for(let k=0;k<3;k++){
    const a=s.idx[i+k],b=s.idx[i+(k+1)%3],l=distance(coords(a),coords(b));
    if(l>.001)worst=Math.max(worst,distance(posed[a],posed[b])/l);
   }
  }
 }
 assert.ok(worst<1.45,'arm edge ratio: '+worst.toFixed(3));
});

import {createEnemySystem} from '../src/enemies.js';
test('real arena gauntlets reach the ground on the damage frame in both phases at 30 and 60 Hz',()=>{
 const b=fs.readFileSync(new URL('../assets/titan_arena.glb',import.meta.url));
 const jsonSize=b.readUInt32LE(12), j=JSON.parse(b.subarray(20,20+jsonSize)), st=b.byteOffset+jsonSize+28;
 const coords=new Float32Array(b.buffer,st+j.bufferViews[0].byteOffset,j.accessors[0].count*3);
 const groups=fs.readFileSync(new URL('../assets/titan-rigid-arms.bin',import.meta.url));
 const fists=[2,3].map(g=>Array.from(groups.keys()).filter(i=>groups[i]===g && coords[i*3+1]<.45 && coords[i*3+1]>.25).map(i=>{
  const p=[coords[i*3]*1.39,coords[i*3+1],coords[i*3+2]*1.14];
  return {p,...titanWeights(...p,g)};
 }));
 assert.ok(fists.every(f=>f.length>100));
 const flat={collide:()=>false,tracePath:(x,z,a,b,d)=>({x:x+a*d,z:z+b*d,dist:d})};
 for(const hz of [30,60])for(const enraged of [false,true]){
  const sys=createEnemySystem(flat,{state:{}},{titanRandom:()=>.999});
  const e=sys.spawnArenaGolem();
  const player={x:e.x,z:e.z+1.6,jump:0};
  e.phase=0;e.attackCD=0;
  if(enraged)e.hp=e.maxHp*.4;
  const t={matrices:new Float32Array(128)};
  const lowestGlove=time=>{
   const m=titanMatrices(t,computeEnemyPoses(e,time),e);
   return fists.map(f=>Math.min(...f.map(({p,joints,weights})=>
    weights.reduce((sum,w,i)=>sum+w*at(m,joints[i],p)[1],0)*e.scale+e.hopY)));
  };
  let damage=0,windup;
  const hit=amount=>{damage+=amount;};
  for(let i=0;i<=2*hz;i++){
   sys.update(1/hz,player,hit);
   if(i===Math.round(hz*.42))windup=lowestGlove(i/hz);
   if(!damage)continue;
   const target=enraged?.82:1.05;
   assert.ok(Math.abs(i/hz-target)<=1/hz+1e-8);
   const contact=lowestGlove(i/hz);
   assert.ok(windup.every(y=>y>1.60),'hands are visibly raised before the descent');
   assert.ok(contact.every(y=>y>=-.015&&y<.27),`glove clearance ${contact}`);
   break;
  }
  assert.equal(damage,enraged?30:24);
 }
});
