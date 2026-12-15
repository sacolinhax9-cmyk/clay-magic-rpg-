import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {titanRig,titanMatrices,titanWeights,drawArenaTitan} from '../src/arena-titan.js';
import {titanGrip,TITAN_HEIGHT} from '../src/titan-fingers.js';
const glb=readFileSync(new URL('../assets/titan_arena.glb',import.meta.url));
const groups=readFileSync(new URL('../assets/titan-rigid-arms.bin',import.meta.url));
const len=glb.readUInt32LE(12),meta=JSON.parse(glb.subarray(20,20+len));
function attr(i,n,arr=Float32Array){
 return new arr(glb.buffer,glb.byteOffset+len+28+meta.bufferViews[i].byteOffset,meta.accessors[i].count*n);
}
const p=Float32Array.from(attr(0,3),(v,i)=>v*[1.39,1,1.14][i%3]);
const points=[...groups].map((g,i)=>[...p.subarray(i*3,i*3+3),g]);
const apply=(m,k,[x,y,z])=>[0,1,2].map(i=>m[16*k+i]*x+m[16*k+i+4]*y+m[16*k+i+8]*z+m[16*k+i+12]);
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function observe(e){
 const m=titanMatrices({matrices:new Float32Array(titanRig.length*16)},{},e);
 return points.map(pt=>{
  const {joints,weights}=titanWeights(...pt,true);
  const states=joints.map(j=>apply(m,j,pt));
  return pt.slice(0,3).map((_,ax)=>weights.reduce((a,w,i)=>a+w*states[i][ax],0));
 });
}

test('each visible digit has two active joints on real GLB mesh vertices',()=>{
 const counts=new Array(titanRig.length).fill(0);
 for(const pt of points){
  const {joints,weights}=titanWeights(...pt,true);
  assert.ok(Math.abs(weights.reduce((a,b)=>a+b,0)-1)<1e-8);
  joints.forEach((j,i)=>{if(j>=8&&weights[i]>.28)counts[j]++;});
 }
 assert.equal(titanRig.length,24);
 for(const c of counts.slice(8))assert.ok(c>16);
});

test('closing curls the digits together without stretching the forearm or long armor seams',()=>{
 const pose=observe({attackBlend:1});
 const lower=points.filter(([x,y,z,g])=>g===3&&x>.395&&x<.445&&y>.394&&y<.43&&z>.225);
 const upper=points.filter(([x,y,z,g])=>g===3&&x>.395&&x<.445&&y>.499&&y<.53&&z>.225);
 assert.ok(lower.length&&upper.length);
 const closedfor=pts=>pts.map(pt=>pose[points.indexOf(pt)]);
 const gap=(first,second)=>Math.min(...first.flatMap(a=>second.map(b=>dist(a.slice(0,3),b.slice(0,3)))));
 assert.ok(gap(closedfor(lower),closedfor(upper))<gap(lower,upper)*.7);
 let stretched=0,n=0;
 const idx=attr(3,1,Uint16Array);
 for(let f=0;f<idx.length;f+=3)for(let i=0;i<3;i++){
  const a=idx[f+i],b=idx[f+(i+1)%3],l=dist(points[a].slice(0,3),points[b].slice(0,3));
  if(l>.003&&points[a][3]===points[b][3]&&points[a][3]>=2){
   n++;
   if(dist(pose[a],pose[b])>1.67*l)stretched++;
  }
 }
 assert.ok(stretched/n<.002,'flex is limited to knuckle contours');
});
test('open during purchase of the rock, close on lift, release at throw; height anchors at existing ground',()=>{
 const b={kind:'titan-boulder',windup:1,release:2,duration:2.5};
 assert.ok(titanGrip({titanMove:{...b,t:.33}})<.25);
 assert.ok(titanGrip({titanMove:{...b,t:.75}})>.75);
 assert.ok(titanGrip({titanMove:{...b,t:1.02}})<.25);
 let root;
 const renderer={gl:{activeTexture(){},bindTexture(){}}, draw(_mesh,m){root=m;}};
 drawArenaTitan(renderer,{matrices:new Float32Array(titanRig.length*16)},
  {x:0,z:0,rot:0,scale:2,hopY:0,isBoss:true,phase:0,shellActive:true},0);
 assert.ok(Math.abs(root[5]-2*TITAN_HEIGHT)<1e-6);
 assert.equal(root[0],2);
 assert.equal(root[10],2);
});

import {titanBoulderGrip} from '../src/arena-titan.js';
import {H} from '../src/world.js?v=029';
test('the attached grip reaches actual soil, lifts overhead, then releases forward without a jump',()=>{
 const e={x:0,z:-28.55,rot:0,scale:2.88,moving:0,phase:0,isBoss:true,
  shellActive:true,hopY:.045,attackBlend:.75,
  titanMove:{kind:'titan-boulder',windup:1.55,release:2.44,duration:3.10}};
 function get(f,rot=0){
  const entity={...e,rot,titanMove:{...e.titanMove,t:e.titanMove.windup*f}};
  return titanBoulderGrip(entity);
 }
 const reach=get(.42),hold=get(.8),throwAt=get(1), ground=H(reach.x,reach.z);
 assert.ok(reach.y>ground+.12&&reach.y<ground+.27,'the fingers reach down around a partly buried chunk');
 assert.ok(hold.y>H(e.x,e.z)+e.scale*1.12+.28,'hold above maximum mesh height');
 assert.ok(throwAt.z>hold.z+1.05&&throwAt.y<hold.y-.42,'throw pushes into the lane, not up again');
 assert.ok(Math.abs(throwAt.x-e.x)<.02&&throwAt.left.x<throwAt.x&&throwAt.right.x>throwAt.x);
 const side=get(1,Math.PI/2);
 assert.ok(Math.abs(side.x-e.x-(throwAt.z-e.z))<.01&&Math.abs(side.z-e.z)<.02);
 for(const hz of [30,60]){
  let last=get(.28);
  for(let t=.28*e.titanMove.windup;t<=1.4*e.titanMove.windup;t+=1/hz){
   const at=get(t/e.titanMove.windup);
   assert.ok(Math.hypot(at.x-last.x,at.y-last.y,at.z-last.z)<30/hz,'continuous sampled socket');
   last=at;
  }
 }
});

test('crouching does not drive the real soles through the floor',()=>{
 const e={moving:0,phase:0,isBoss:true,titanMove:{kind:'titan-boulder',t:.42*1.55,windup:1.55,release:2.44,duration:3.10}};
 const pose=observe(e);
 const soles=points.map((p,i)=>{return p[1]<.015&&p[3]===0?pose[i]:null}).filter(Boolean);
 assert.ok(soles.length>150);
 const y=soles.map(p=>p[1]);
 assert.ok(Math.min(...y)>-.015&&Math.max(...y)<.05);
});
