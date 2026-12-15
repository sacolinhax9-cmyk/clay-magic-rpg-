import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createEnxerto, findRepasseContact} from '../src/enxerto.js';

const foe=(id,z,x=0,y=0)=>({id,x,y,z,alive:true,radius:.4,scale:1,stun:0,hp:110});
const player={x:0,y:0,z:0,rot:0};
function scenario(enemies,wall=Infinity){
 const playerState={...player};
 const notices=[];
 const tracePath=(x,z,ax,az,length,{radius=.29}={})=>{
  const limit=(az>0&&z<wall)?Math.max(0,(wall-z-radius)/az):Infinity;
  const dist=Math.min(length,limit), blocked=dist<length;
  return {x:x+ax*dist,z:z+az*dist,dist,hitObstacle:blocked,hitWall:false};
 };
 const enemySys={enemies,projectiles:[],interrupt(e,t){e.stun=Math.max(e.stun,t)},applyDamage(e,n){e.hp-=Math.round(n)}};
 const graft=createEnxerto({mesh(){return {}},draw(){}},{tracePath},enemySys,{getDerivedStats:()=>({damageMult:1,cdMult:1})},{onNotice:n=>notices.push(n)});
 const go=()=>graft.cast('exile',playerState);
 const step=(count=60)=>{for(let i=0;i<count;i++)graft.update(1/60,playerState)};
 return {graft,go,step,notices};
}
test('Repasse chooses first body contact within the path, not list order or higher ledges',()=>{
 const first=foe(1,1), closer=foe(2,2), farther=foe(3,3), overhead=foe(4,1.5,0,1.5);
 const result=findRepasseContact(first,first,0,1,2,[farther,first,overhead,closer],e=>e.y);
 assert.equal(result.enemy,closer);
 assert.ok(Math.abs(result.at-.28)<1e-9);
 assert.equal(findRepasseContact(first,first,0,1,.2,[closer],e=>e.y),null);
});
test('a single enemy still takes base damage and is thrown, without instantly teleporting',()=>{
 const first=foe(1,1); const {graft,go,step}=scenario([first]);
 assert.ok(go()); assert.equal(first.z,1); assert.equal(first.hp,110);
 step(1); assert.ok(first.z>1&&first.z<3.8);
 step(); assert.ok(Math.abs(first.z-3.8)<1e-9); assert.equal(first.hp,93);
 assert.ok(graft.state.cd.exile>3);
});
test('the first enemy stops and transfers the shove once; a third takes no chain damage',()=>{
 const a=foe(1,1), b=foe(2,2.4), c=foe(3,3.6);
 const {go,step,notices}=scenario([a,c,b]);
 assert.ok(go());step();
 assert.ok(a.z<2.1); assert.ok(b.z>2.4&&b.z<3.6); assert.equal(c.z,3.6);
 assert.deepEqual([a.hp,b.hp,c.hp],[93,101,110]); assert.match(notices.at(-1),/transferido/);
});
test('a wall blocks the relay and preserves the original wall bonus',()=>{
 const a=foe(1,1),b=foe(2,2.6);
 const {go,step,notices}=scenario([a,b],2);
 assert.ok(go());step();
 assert.ok(a.z<2); assert.equal(a.hp,66); assert.equal(b.hp,110);
 assert.equal(notices.length,0);
});
test('charging consumes up to three impulses just once, and resets discard in-flight shoves',()=>{
 const a=foe(1,1),b=foe(2,2.4);
 const {graft,go,step}=scenario([a,b]); graft.state.energy=5;
 assert.ok(go()); assert.equal(graft.state.energy,2);
 step(1);graft.reset();step();assert.equal(a.hp,110);assert.equal(b.hp,110);
});
