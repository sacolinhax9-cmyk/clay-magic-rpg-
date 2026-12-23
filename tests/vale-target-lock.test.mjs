import test from 'node:test';
import assert from 'node:assert/strict';
import {createTargetLock} from '../vale-doom/src/vale-target-lock.mjs';
const p={x:0,z:0,y:0};
const mob=(id,x,z,extra={})=>({id,x,z,alive:true,...extra});
test('lock chooses visible enemy in front and does not switch when another approaches',()=>{
 const a=mob(1,0,10),b=mob(2,0,-2),c=mob(3,5,5);
 const t=createTargetLock();assert.equal(t.toggle(p,[a,b,c],0,null,1).id,1);
 assert.equal(t.update(p,[a,b,c,mob(4,0,1)],.05).id,1);
 assert.equal(t.toggle(p,[a],0),null);assert.equal(t.id,null);
});
test('does not lock allies, blocked or distant targets, releases dead or out-of-range targets',()=>{
 const t=createTargetLock(),a=mob(1,2,8),ally=mob(2,0,3,{allyTime:1}),far=mob(3,0,30);
 assert.equal(t.toggle(p,[a,ally,far],0,{tracePath:()=>({hitObstacle:true})}),null);
 assert.equal(t.toggle(p,[a,ally,far],0).id,1);
 a.alive=false;assert.equal(t.update(p,[a],.05),null);
});
test('brief occlusion keeps a valid target but sustained obstruction breaks lock',()=>{
 const t=createTargetLock(),a=mob(1,0,5),wall={tracePath:()=>({hitObstacle:true})};
 t.toggle(p,[a],0);assert.equal(t.update(p,[a],.3,wall).id,1);
 assert.equal(t.update(p,[a],1.1,wall),null);assert.equal(t.id,null);
});
