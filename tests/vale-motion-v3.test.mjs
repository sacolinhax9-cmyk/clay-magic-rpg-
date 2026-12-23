import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BLENDER_MOTION_V3 as data} from '../vale-doom/src/blender-motion-v3-data.mjs';
import {drawArticulatedEnemy,computeEnemyPoses} from '../vale-doom/src/enemy_anim.js';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const baseline=process.env.CLAY_PREVIOUS_SOURCE;
const oldPose=baseline?(await import(pathToFileURL(resolve(baseline,'enemy_anim.js')).href)).computeEnemyPoses:null;
import {loadTripoEnemy,tripoPoseMatrices} from '../vale-doom/src/enemy-tripo-skin.mjs';
import {enemyV4Profiles} from '../vale-doom/src/enemy-v4-profiles.mjs';
import {loadArenaTitan,drawArenaTitan,titanBoulderGrip,titanMatrices} from '../vale-doom/src/arena-titan.js';
const oldTitan=baseline?await import(pathToFileURL(resolve(baseline,'arena-titan.js')).href):null;
import {drawSlime,loadSlime,sampleSlimePose,SLIME_LAUNCH,SLIME_LAND,SLIME_HOP} from '../vale-doom/src/slime-enemy.mjs';
import {slimeChoreography} from '../vale-doom/src/slime-choreography.mjs';
import {loadSlimeVisual} from '../vale-doom/src/slime-tripo-visual.mjs';
import {combatClock} from '../vale-doom/src/enemy-choreography.mjs';
const E={moving:0,phase:0,stun:0,attackBlend:0,strikeBlend:0,hitFlash:0,slamSquash:0,dying:false,isBoss:false,scale:2,cracks:0,rot:0,x:-108,z:172,id:1,visualTravel:0,gaitForward:1,gaitSide:0};
const diff=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
test('All real authored actions are packed, with correct sample layouts',()=>{
 assert.equal(Object.keys(data).length,19);let attacks=0,gaits=0;
 for(const [key,d] of Object.entries(data)){
 for(const v of Object.values(d.attack)){assert.equal(atob(v).length, key==='slime'?65*6*2:51*d.groups.length*18);attacks++}
 for(const v of Object.values(d.gait)){assert.equal(atob(v).length,33*d.groups.length*18);gaits++}
 }
 assert.equal(attacks,53);assert.equal(gaits,73);
});
test('Main draw entry points feed distinct V3 GPU matrices for actual 17 native packed rigs; dedicated Titan/Slime also rendered',async()=>{
 const oldFetch=globalThis.fetch,oldImage=globalThis.Image;let last;
 globalThis.fetch=async(url,opts)=>{const u=new URL(url, new URL('../',import.meta.url));if(u.protocol==='blob:')return oldFetch(url,opts);if(u.protocol==='file:'){u.search='';return new Response(await readFile(u));}throw Error(url)};
 globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload());}};
 const gl=new Proxy({createTexture:()=>({}),isEnabled:()=>false},{get:(t,k)=>t[k]??(()=>{})});
 const renderer={gl,mesh(d,i){return {p:d.p,n:d.n}},draw(mesh,m,opts){assert.ok(m.every(Number.isFinite));if(opts.titanSkin){assert.ok(opts.titanSkin.every(Number.isFinite));last=Array.from(opts.titanSkin)} else last=Array.from(m)}};
 try{
 const results={};
 for(const key of Object.keys(data).filter(k=>k!=='slime'&&k!=='titan')){
 const rig=await loadTripoEnemy(renderer,null,{...enemyV4Profiles[key],packKey:key});
 const e={...E,meshKey:key,kind:key==='magoRachado'?'rachado':key==='magoTreino'?'training':'errante',moving:.85,aiState:'chase'};
 let previous, gaitChange=0, attackChange=0,beforeAfter=0;
 for(const distance of [0,.15,.30,.45,.60,.75,1,1.2]){
  e.visualTravel=distance;
  const q=computeEnemyPoses(e,2);assert.ok(q.fromBlenderGait,key);
  drawArticulatedEnemy(renderer,rig,e,2);if(previous)gaitChange=Math.max(gaitChange,diff(last,previous));previous=last;
 }
 for(const move of Object.keys(data[key].attack)){
  previous=null;
  for(const phase of ['windup','active','recovery'])for(const p of [.15,.45,.7,.9]){
   Object.assign(e,{moving:0,combatMove:move,combatPhase:phase,combatProgress:p});
   const q=computeEnemyPoses(e,2);assert.ok(q.fromBlender&&q.fromV3,key+' '+move);
   drawArticulatedEnemy(renderer,rig,e,2);
   if(oldPose){const old=Array.from(tripoPoseMatrices(rig,oldPose(e,2),e,2));beforeAfter=Math.max(beforeAfter,diff(last,old));}
   if(previous)attackChange=Math.max(attackChange,diff(last,previous));previous=last;
  }
 }
 assert.ok(gaitChange>.015,key+' gait');assert.ok(attackChange>.05,key+' attack');if(oldPose)assert.ok(beforeAfter>.04,key+' old vs V3');
 results[key]={gaitChange,attackChange,beforeAfter};
 }
 if(oldTitan)await oldTitan.loadArenaTitan(renderer);const titan=await loadArenaTitan(renderer),e={...E,meshKey:'golem',farmGolem:true,scale:5};
 assert.ok(computeEnemyPoses({...e,moving:.7,aiState:'chase'},2).fromBlenderGait);
 let gripDrift=0,titanChanges=0;
 for(const kind of ['titan-boulder','titan-fissure','titan-charge','titan-sweep']){
  for(let i=0;i<=80;i++){
   e.titanMove={kind,t:i/40,windup:.7,release:1.3,duration:2};
   drawArenaTitan(renderer,titan,e,1);
   if(kind==='titan-boulder'||kind==='titan-fissure'){
    const a=titanBoulderGrip(e,1);assert.ok(['x','y','z'].every(k=>Number.isFinite(a[k])));if(oldTitan){const b=oldTitan.titanBoulderGrip(e,1);for(const k of ['x','y','z'])gripDrift=Math.max(gripDrift,Math.abs(a[k]-b[k]));}
   }else{
    assert.ok(last.every(Number.isFinite));if(i===0)globalThis.__t0=last;else titanChanges=Math.max(titanChanges,diff(last,globalThis.__t0));
   }
  }
 }
 assert.ok(gripDrift<1e-6,gripDrift);assert.ok(titanChanges>.05);
 // Native slime translation and launch/land unchanged.
 const slime=await loadSlime(renderer,new URL('../vale-doom/assets/slime-cartoon-pulo.glb',import.meta.url).href);
 slime.tripoVisual=await loadSlimeVisual(renderer,null,{yawDegrees:-90,packKey:'slime'});slime.ensureVisual=undefined;
 const se={...E,kind:'slime',slimeHopping:true,slimeAttack:true};let slimeChange=0;
 for(let i=0;i<=80;i++){
  se.slimeT=i/80*SLIME_HOP;const native=sampleSlimePose(slime,se.slimeT),a=slimeChoreography(native,se,SLIME_LAUNCH,SLIME_LAND,SLIME_HOP);
  assert.deepEqual(a.t,native.t);slimeChange=Math.max(slimeChange,diff(a.s,native.s));drawSlime(renderer,slime,se,0);
 }
 assert.ok(slimeChange>.02);
 for(const t of [SLIME_LAUNCH,SLIME_LAND]){se.slimeT=t;const native=sampleSlimePose(slime,t);assert.deepEqual(slimeChoreography(native,se,SLIME_LAUNCH,SLIME_LAND,SLIME_HOP),native);}
 console.log(JSON.stringify({results,gripDrift,titanChanges,slimeChange},null,2));
 }finally{globalThis.fetch=oldFetch;globalThis.Image=oldImage;}
});
test('Visual cast active occupies printable recovery without affecting AI clocks; gait stops with no movement',()=>{
 let e={...E,combatPhase:'recovery',combatMove:'cast',recoveryDuration:.6,familyRecovery:.54};
 let c=combatClock(e);assert.equal(c.phase,'active');assert.ok(c.p>.1&&c.p<1);
 e.familyRecovery=.2;assert.equal(combatClock(e).phase,'recovery');
 e={...E,meshKey:'golem',moving:0,visualTravel:100};const a=computeEnemyPoses(e,1);
 e.visualTravel=200;assert.deepEqual(computeEnemyPoses(e,1),a);
});
