import test from 'node:test';
import assert from 'node:assert/strict';
import {identity,perspective,look,mul} from '../src/math.js';
import {screenCut,project,cutHits,planeNear} from '../src/ninja-line-cut.js';
const rect={left:0,top:0,width:400,height:800};
test('short touches cancel and a straight draw hits only its finite segment',()=>{
 const p={x:0,z:0};
 assert.equal(screenCut(identity,rect,[250,200],[256,205]),null);
 const cut=screenCut(identity,rect,[90,400],[310,400]);
 const model={y:-.5,z:0,r:.11,height:1};
 assert.equal(cutHits(cut,p,{x:0,...model}),true);
 assert.equal(cutHits(cut,p,{x:.91,...model}),false);
 assert.equal(cutHits(cut,p,{x:0,...model,y:.7}),false);
 assert.equal(cutHits(cut,p,{x:0,...model,z:29}),false);
});
test('blade plane has the same perspective slope as the pixels drawn',()=>{
 const vp=mul(perspective(Math.PI/3,.5,.1,90),look([0,2,5],[0,1,0]));
 const a=[28,287],b=[350,487],cut=screenCut(vp,rect,a,b);
 for(const point of [[0,1,0],[1,2,-3],[-1,2,-8]]){
  const {point:hit,normal}=planeNear(cut.plane,point),q=project(vp,rect,...hit);
  assert.ok(Math.abs((q[0]-a[0])*cut.dy-(q[1]-a[1])*cut.dx)<1e-4);
  assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-8);
 }
});

import {launchCut,cutSection,advanceCut,CUT_SECONDS} from '../src/ninja-line-cut.js';
test('the projected sword front follows cast rays through the world',()=>{
 const eye=[2,3,6],vp=mul(perspective(Math.PI/3,.5,.1,80),look(eye,[0,1,0]));
 const a=[55,289],b=[344,512],c=launchCut(screenCut(vp,rect,a,b),eye,{x:0,z:0,y:0});
 for(const d of [c.start,c.start+12,c.start+42]){
  const section=cutSection(c,d);
  for(let i=0;i<2;i++){
   const p=project(vp,rect,...section[i]);
   const expected=[a,b][i];
   assert.ok(Math.hypot(p[0]-expected[0],p[1]-expected[1],p[2]-d)<1e-4);
  }
 }
});
test('objects at different depths get cut in separate frames even if the screen traces overlap',()=>{
 const eye=[0,1,5],vp=mul(perspective(Math.PI/3,.5,.1,100),look(eye,[0,1,0]));
 const c=launchCut(screenCut(vp,rect,[120,400],[280,400]),eye,{x:0,z:0,y:0});
 const near={id:'near',x:0,y:0,z:-3,height:2,r:.2},far={...near,id:'far',z:-23},off={...far,id:'off',x:14};
 assert.deepEqual(advanceCut(c,.04,[far,near]).map(t=>t.id),[]);
 assert.deepEqual(advanceCut(c,.13,[far,near]).map(t=>t.id),['near']);
 assert.deepEqual(advanceCut(c,.65,[off,far,near]).map(t=>t.id),['far']);
 assert.deepEqual(advanceCut(c,CUT_SECONDS,[far,near]).map(t=>t.id),[]);
});

import {sceneryCut} from '../src/ninja-line-cut.js';
test('scenery clipping includes only the swept finite stroke and expands with the front',()=>{
 const eye=[0,1,5],vp=mul(perspective(Math.PI/3,.5,.1,100),look(eye,[0,1,0]));
 const c=launchCut(screenCut(vp,rect,[120,400],[280,400]),eye,{x:0,z:0,y:0});
 const sign=(p,x)=>p[0]*x[0]+p[1]*x[1]+p[2]*x[2]+p[3];
 let s=sceneryCut(c);
 assert.deepEqual(s.range,[c.start,c.start]);
 advanceCut(c,.5,[]);
 s=sceneryCut(c,.8);
 assert.ok(s.range[1]>s.range[0]);
 const [left,right]=cutSection(c,c.depth-1);
 const p=left.map((x,i)=>(x+right[i])/2);
 const outside=left.map((x,i)=>x-.2*(right[i]-x));
 assert.ok(Math.abs(sign(s.plane,p))<1e-6);
 assert.ok(sign(s.sideA,p)>0&&sign(s.sideB,p)>0);
 assert.ok(sign(s.sideA,outside)<0);
 assert.ok(sign(s.depthPlane,p)<s.range[1]);
 assert.ok(s.width>0);
});

test('the air slash reaches and expires at exactly five seconds',()=>{
 const eye=[0,1,5],vp=mul(perspective(Math.PI/3,.5,.1,100),look(eye,[0,1,0]));
 const c=launchCut(screenCut(vp,rect,[120,400],[280,400]),eye,{x:0,z:0,y:0});
 assert.equal(CUT_SECONDS,5);
 advanceCut(c,4.99,[]);
 assert.ok(c.age<5&&c.depth<c.start+54);
 advanceCut(c,.02,[]);
 assert.equal(c.age,5);
 assert.equal(c.depth,c.start+54);
});

import {propCutWindow} from '../src/ninja-line-cut.js';
test('props use the blade plane, its finite ends, and the moving reach as broad phase',()=>{
 const eye=[0,1,5],vp=mul(perspective(Math.PI/3,.5,.1,100),look(eye,[0,1,0]));
 const c=launchCut(screenCut(vp,rect,[120,400],[280,400]),eye,{x:0,z:0,y:0}), prev=c.depth;
 const prop={id:1,x:0,y:0,z:-3,r:.4,height:2};
 advanceCut(c,.25,[]);
 const hits=propCutWindow(c,prev,[prop,{...prop,id:2,x:8},{...prop,id:3,z:-45}]);
 assert.deepEqual(hits.map(x=>x.id),[1]);
 assert.equal(hits[0].plane.range[1],c.depth);
 assert.ok(hits[0].plane.sideA.every(Number.isFinite));
});
