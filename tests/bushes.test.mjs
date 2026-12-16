import test from 'node:test';
import assert from 'node:assert/strict';
import {updateBushContact,createBushes} from '../src/bushes.js';
import {createCuttablePillars} from '../src/cuttable-pillars.js';
const bush=()=>({x:0,y:0,z:0,r:1,k:1,inside:false,age:2});
test('brush on entry, moving contact and exit; no chatter when standing still',()=>{
 const b=bush();
 assert.equal(updateBushContact(b,{x:-1.4,z:0,y:0,vx:2},.02),false);
 assert.equal(updateBushContact(b,{x:-.8,z:0,y:0,vx:2},.02),true);
 assert.equal(b.age,0);assert.equal(b.leanX,1);
 for(let i=0;i<90;i++)assert.equal(updateBushContact(b,{x:-.8,z:0,y:0,vx:0},1/60),false);
 assert.ok(b.age>=1.12);assert.equal(b.inside,true);
 assert.equal(updateBushContact(b,{x:-1.08,z:0,y:0,vx:0},.02),false);
 assert.equal(updateBushContact(b,{x:-1.2,z:0,y:0,vx:-1},.02),true);
 assert.equal(b.leanX,-1);
});
test('jumping clear of the bush does not brush it',()=>{
 const b=bush();assert.equal(updateBushContact(b,{x:0,z:0,y:1.35,vx:2},.02),false);
});
test('only visible bushes generate draws, and repeated variants share two meshes',()=>{
 const models=[],draws=[];
 const r={mesh:(g)=>{models.push(g);assert.ok(g.p.every(Number.isFinite));return g;},draw:(m,t)=>draws.push(t)};
 const sys=createBushes(r,()=>0);
 sys.add(0,0,1);sys.add(2,0,1);sys.add(40,0,1);
 sys.draw(0,(x)=>x<20,0,0);
 assert.equal(draws.length,4); assert.equal(models.length,4);
 sys.draw(0,(x)=>x<20,0,0);
 assert.equal(models.length,4);
 sys.update({x:0,z:0,y:0,vx:.8},.045);
 assert.equal(sys.events,1);
});

test('each current and future shrub registers once without uploading any geometry',()=>{
 const targets=[],r={mesh(){assert.fail('registering a shrub must not upload a mesh');},draw(){}};
 const sys=createBushes(r,()=>0);
 const registry={add(...params){return targets.push(params)-1;},active(){return false;}};
 for(let i=0;i<399;i++)sys.add(i*.4,i*.5,1+(i%3)*.3);
 sys.attachCutRegistry(registry);
 sys.attachCutRegistry(registry);
 assert.equal(targets.length,399);
 const later=sys.add(3.61,-8.3,.91,'swamp');
 assert.equal(targets.length,400);
 assert.equal(later.cutId,399);
 assert.equal(sys.spots[0].cutId,0);
 assert.deepEqual(targets[399].slice(0,3),[later.x,later.y,later.z]);
 assert.ok(targets.every(t=>t[3]>0&&t[4]>0&&typeof t[5]==='function'&&t[6]===true));
});

test('cut source carries all authored stems/leaves at the drawn rest transform',()=>{
 const targets=[],gpu=[],draw=[];
 const sys=createBushes({mesh(g){gpu.push(g);return g;},draw(g,t){draw.push([g,t]);}},()=>1.5);
 const b=sys.add(4.2,-9.3,1.71,'porcelain');
 sys.attachCutRegistry({add(...a){return targets.push(a)-1;},active(){return false;}});
 const target=targets[0], {data}=target[5]();
 assert.equal(gpu.length,0,'the first cut produces only CPU geometry');
 assert.equal(data.scenery,true);assert.equal(data.openCutMesh,true);
 sys.draw(0,()=>true,200,200); // Far enough to take out wind; mock still draws.
 const same=(a,b)=>assert.ok(Math.abs(a-b)<3e-6,`${a} != ${b}`);
 let off=0;
 for(const [g,t] of draw){
   for(let i=0;i<g.p.length;i+=3){
     const j=off+i,x=g.p[i],y=g.p[i+1],z=g.p[i+2];
     for(let k=0;k<3;k++){
       same(data.p[j+k],t[k]*x+t[k+4]*y+t[k+8]*z+t[k+12]);
       assert.equal(g.c[i+k],data.c[j+k]);
     }
     const normal=data.n.slice(j,j+3);
     const dx=data.p[j]-b.x,dz=data.p[j+2]-b.z;
     same(Math.hypot(...normal),1);
     assert.ok(Math.hypot(dx,dz)<=target[3]&&data.p[j+1]-b.y<=target[4]);
   }
   assert.deepEqual(data.uv.slice(off/3*2,off/3*2+g.uv.length),g.uv);
   off+=g.p.length;
 }
 assert.equal(draw.length,2);
 assert.equal(data.p.length,off);
 assert.notEqual(target[5]().data.p,data.p,'cuts do not share transformed mutable buffers');
});

test('a cut shrub immediately stops drawing and brushing, while other shrubs remain unchanged',()=>{
 const targets=[],cut=new Set(),draw=[];
 const sys=createBushes({mesh:d=>d,draw:(g,t)=>draw.push(t[12])},()=>0);
 const a=sys.add(0,0,1), b=sys.add(8,0,1);
 sys.attachCutRegistry({add(...args){return targets.push(args)-1;},active:id=>cut.has(id)});
 sys.update({x:0,y:0,z:0,vx:2},.04);
 assert.equal(a.age,0);assert.equal(sys.events,1);
 cut.add(a.cutId);
 assert.equal(sys.active,0);
 for(let i=0;i<50;i++)sys.update({x:0,y:0,z:0,vx:2},.04);
 assert.equal(a.age,0);
 assert.equal(sys.events,1);
 sys.update({x:8,y:0,z:0,vx:2},.04);
 assert.equal(b.age,0);assert.equal(sys.events,2);
 sys.draw(4,()=>true,0,0);
 assert.deepEqual(draw,[8,8]);
});


test('real scenery registry keeps both shrub pieces drawn after settling and reentering view',()=>{
 const drawn=[],gpu=[];
 const renderer={mesh(data){gpu.push(data);return data;},draw(data,m){drawn.push([data,m]);}};
 const bush=createBushes(renderer,()=>0), registry=createCuttablePillars(renderer,()=>0);
 const b=bush.add(0,0,1.18,'desert');
 bush.attachCutRegistry(registry);
 assert.equal(registry.cut(b.cutId,{point:[0,.46,0],normal:[.7,.71,.08]},2),true);
 assert.equal(registry.cut(b.cutId,{point:[0,.46,0],normal:[.7,.71,.08]},3),false);
 assert.equal(registry.active(b.cutId),true);
 bush.draw(2,()=>true,0,0);
 assert.equal(drawn.length,0,'sliced shrub no longer draws intact');
 registry.draw(2.15,()=>true);
 assert.equal(drawn.length,2,'both original geometry fragments draw');
 const ids=drawn.map(r=>r[0]);
 drawn.length=0;
 registry.draw(4.3,()=>false);
 assert.equal(drawn.length,0);
 assert.equal(registry.fallenCount,1);
 registry.draw(8,()=>true);
 assert.equal(drawn.length,2);
 assert.equal(drawn[0][0],ids[0]);assert.equal(drawn[1][0],ids[1]);
 assert.equal(gpu.length,2,'no duplicates after settling or camera travel');
});
