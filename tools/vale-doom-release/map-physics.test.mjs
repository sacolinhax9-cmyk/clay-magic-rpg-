import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadValeWorld,findValePosition} from '../../vale-doom/src/vale-game-world.js';
import {loadBosquePlan,isBosqueGrass,gapTuft} from '../../vale-doom/src/vale-bosque-capim.mjs';
import {newTreeGrassBlocker} from '../../vale-doom/src/vale-bosque-positions.mjs';
import {valeGrade,valeIsForest,VALE_START} from '../../vale-doom/src/vale-layout.js';
import {hullsOverlap,createMapCollisionIndex,pointWithinHull,convexHull,restoreVacatedGrass} from '../../vale-doom/src/vale-map-physics.mjs';
const assets=new URL('../../vale-doom/',import.meta.url);
const savedFetch=globalThis.fetch,savedImage=globalThis.Image;
globalThis.fetch=async(url)=>{
 try{
 const path=url instanceof URL?url:new URL(url,assets);
 return new Response(fs.readFileSync(fileURLToPath(path)),{status:200});
 }catch(e){return new Response('missing',{status:404});}
};
globalThis.Image=class {set src(url){queueMicrotask(()=>this.onload());}};
const fakeGL={createTexture(){return {};},bindTexture(){},texImage2D(){},texParameteri(){},deleteBuffer(){}};
const renderer={gl:fakeGL,mesh(data,indices){return {count:indices?.length??data.p.length/3}},draw(){}};
const start=performance.now();
const world=await loadValeWorld(renderer,()=>{},{stream:true,noGrass:true});
const elapsed=performance.now()-start;
globalThis.fetch=savedFetch;globalThis.Image=savedImage;
const trees=world.obstacles.filter(o=>o.bosqueModel),rocks=world.obstacles.filter(o=>o[3]==='rock');
console.log('world actual boot ms',Math.round(elapsed),'trees',trees.length,'rocks',rocks.length,'placement stats',Object.fromEntries(Object.entries(world.placementStats).filter(([k])=>!k.startsWith('old'))));

test('Real-world boot uses actual rock and root colliders, with no overlapping solid pairs',()=>{
 assert.equal(trees.length,286,'all 278 prior catalogue placements and eight former scenic-tree anchors');
 assert.equal(new Set(trees.map(o=>o.bosqueModel)).size,12);
 assert.equal(rocks.length,189);
 assert.equal(world.placementStats.treeDropped,0);
 assert.equal(world.placementStats.rockDropped,0);
 assert.ok(trees.every(o=>valeIsForest(o[0],o[1])));
 const solids=[...trees,...rocks].map(o=>{const hull=convexHull([...o.hitHull,...(o.plantHull??[])]);return {o,hull,r:Math.max(...hull.map(([x,z])=>Math.hypot(x-o[0],z-o[1])))};});
 for(const [i,a] of solids.entries()){
   assert.ok(a.o.hitHull?.length>=3);
   assert.ok(a.o[2]>0&&Number.isFinite(a.o.hitTop));
   for(let j=0;j<i;j++){
    const b=solids[j],dist=Math.hypot(a.o[0]-b.o[0],a.o[1]-b.o[1]);
    if(dist<a.r+b.r+.16)assert.equal(hullsOverlap(a.hull,b.hull,.04),false,'solid/roots overlap: '+i+'/'+j);
    if(a.o.bosqueModel&&b.o.bosqueModel&&dist<a.o.canopyRadius+b.o.canopyRadius+.16)
     assert.equal(hullsOverlap(a.o.canopyHull,b.o.canopyHull,.03),false,'actual tree silhouettes/crowns clip '+i+'/'+j);
    const tree=a.o.bosqueModel?a.o:b.o.bosqueModel?b.o:null,rock=a.o[3]==='rock'?a.o:b.o[3]==='rock'?b.o:null;
    if(tree&&rock&&rock.hitTop>tree.crownBottom&&rock.hitBottom<tree.crownTop&&dist<tree.canopyRadius+rock[2]+.09)
     assert.equal(hullsOverlap(tree.canopyHull,rock.hitHull,.03),false,'low canopy/rock overlap '+i+'/'+j);
   }
 }
 assert.ok(rocks.every(o=>o[2]>.5*(o.hitTop-o.hitBottom)));
});
test('Rock collisions reach the true mesh outline and allow a jump above the rock',()=>{
 const o=rocks.find(o=>o[2]>(o.hitTop-o.hitBottom)*.69);
 assert.ok(o);
 const [x,z]=o;
 assert.equal(world.collide(x,z,.10,o.hitBottom),o);
 // At the centre of the silhouette, a grounded actor collides, while one
 // whose feet have cleared this rock must not be blocked by that rock.
 assert.notEqual(world.collide(x,z,.10,o.hitTop+.15),o);
 const roof=world.groundHeight(x,z,o.hitTop+.3);
 assert.ok(roof>o.hitBottom+.1&&roof<=o.hitTop+.003);
 assert.notEqual(world.collide(x,z,.10,roof),o);
 assert.ok(world.groundHeight(x,z,o.hitBottom)<roof);
});
test('Spawn never returns a blocked point and finds a nearby safe point from a rock or trunk',()=>{
 for(const o of [rocks[0],rocks[40],trees[0],trees[100]]){
  const p=world.findSpawn(o[0],o[1],.55);assert.ok(!world.collide(p.x,p.z,.55));assert.ok(Math.hypot(p.x-o[0],p.z-o[1])<12);
 }
 const p=world.findSpawn(VALE_START.x,VALE_START.z,.55);assert.equal(world.collide(p.x,p.z,.55),null);
 assert.throws(()=>findValePosition(VALE_START.x,VALE_START.z,()=>true,.55),/Nenhuma posição segura/);
});
test('Compound polygon broad phase, exact edges and destroyed/raised obstacles',()=>{
 const hull=convexHull([[0,-1],[2,-1],[2,1],[0,1]]);
 const a=[1,0,1.5,'rock'];a.hitHull=hull;a.hitTop=1;a.hitBottom=0;a.cutId=7;
 const query=createMapCollisionIndex([a]);
 assert.equal(query(2.15,0,.2),a);assert.equal(query(2.3,0,.2),null);
 assert.equal(query(2,1.3,.2),null);
 assert.equal(query(1,0,.2,1.1),null);assert.equal(query(1,0,.2,0,id=>id===7),null);
 assert.equal(pointWithinHull(1,0,hull),true);assert.equal(pointWithinHull(3,0,hull),false);
 assert.equal(hullsOverlap(hull,convexHull([[3,-1],[5,-1],[5,1],[3,1]])),false);
});

test('Vacated-root grass restoration keeps all original tufts and only fills genuine safe gaps',()=>{
 const hull=convexHull([[-1,-1],[1,-1],[1,1],[-1,1]]);
 const original=[{x:0,z:0,radius:.3},{x:.3,z:.3,radius:.22},{x:4,z:4,radius:.3}];
 const gaps=[{x:-.34,z:-.34,radius:.22}];
 const plan={points:(function*(){yield* original})(),gaps:[...gaps],limits:new Uint8Array([30,22,30])};
 const blocked=(x,z)=>x>.45;
 const result=restoreVacatedGrass(plan,[{x:0,z:0,hull,radius:Math.SQRT2}],blocked,()=>true,(x,z,cm)=>({x,z,radius:cm*.01}));
 assert.deepEqual([...plan.points],original);
 assert.ok(result.replanted>0);
 assert.equal(plan.gaps.length,gaps.length+result.replanted);
 for(const q of plan.gaps.slice(1)){
  assert.ok(!blocked(q.x,q.z));
  assert.ok(pointWithinHull(q.x,q.z,hull,.03));
  for(const p of [...original,...gaps])assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=p.radius+.18*.67-1e-6);
 }
});

test('Actual baked grass field retains every base seed and repairs only safe prior-root gaps',async()=>{
 const fetchBefore=globalThis.fetch;
 globalThis.fetch=async(url)=>new Response(fs.readFileSync(fileURLToPath(url)),{status:200});
 let plan;
 try{plan=await loadBosquePlan();}finally{globalThis.fetch=fetchBefore;}
 const baseCount=plan.stat.total,gapCount=plan.gaps?.length??0;
 assert.ok(baseCount>500000&&gapCount>50000);
 const block=newTreeGrassBlocker(world.obstacles);
 const result=restoreVacatedGrass(plan,[...world.placementStats.oldTreeRoots,...world.placementStats.oldRockRoots],block,isBosqueGrass,gapTuft);
 let count=0;for(const _ of plan.points)count++;
 assert.equal(count,baseCount);
 assert.ok(result.replanted>0&&result.replanted<20000);
 assert.equal(plan.gaps.length,gapCount+result.replanted);
 for(const p of plan.gaps.slice(gapCount))assert.ok(isBosqueGrass(p.x,p.z)&&!block(p.x,p.z,p.radius));
 console.log('base grass',baseCount,'previous gaps',gapCount,'repaired vacated-root gaps',result.replanted);
});
