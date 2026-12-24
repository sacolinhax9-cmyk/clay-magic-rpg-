import test from 'node:test';
import assert from 'node:assert/strict';
import {createDuelFX} from "../vale-doom/src/biome-duel-fx.mjs";
import {DUELS as OLD_DUELS,containsStrike} from '../vale-doom/src/biome-duels.mjs';
import {DUELS} from '../chefes/src/biome-duels.mjs';
import {beginBossCombat,advanceBossCombat} from '../vale-doom/src/boss-cadence.mjs';
import {choreographEnemy} from '../vale-doom/src/enemy-choreography.mjs';
import {BIOME_ACTIONS} from '../vale-doom/src/biome-actions.mjs';
import {BLENDER_MOTION_V3} from '../vale-doom/src/blender-motion-v3-data.mjs';
function run(key,turn,late=false){
 const e={kind:'golem',meshKey:key==='colosso'?'golem':key,isBoss:true,biomeBoss:true,
  alive:true,stun:0,hp:late?45:99,maxHp:100,x:0,z:0,radius:1.2,phase:0,moving:0,hopY:0,attackCD:0,duelTurn:turn,damage:40};
 const p={x:3,z:4,invuln:0,jump:0},hits=[];
 const ctx={world:{},H:()=>0,telegraphs:[],damagePlayer:d=>hits.push(d),fireProjectile(){}};
 assert.ok(beginBossCombat(e,p,ctx));
 const m=e.bossCombat.move;
 return {e,p,m,hits,ctx,tick:dt=>advanceBossCombat(e,p,dt,ctx)};
}
for(const [key,duel] of Object.entries(DUELS)){
 test(key+' • rotação normal e fase de fúria',()=>{
  for(const turn of [0,1]){
   const {e}=run(key,turn,true);
   assert.equal(e.bossCombat.queue[0],duel.moves[turn][0]);
   assert.equal(e.bossCombat.queue.at(-1),duel.moves[(turn+e.comboLength-1)%duel.moves.length][0]);
   assert.equal(e.comboLength,3);
  }
 });
 for(const [legacyTurn,[kind]] of OLD_DUELS[key].moves.entries()){
  const turn=duel.moves.findIndex(m=>m[0]===kind);
  assert.ok(turn>=0);
  test(kind+' • ação do Blender, contato e continuidade',()=>{
   const {e,m,ctx}=run(key,turn);
   assert.equal(m.kind,kind);
   const groups=BLENDER_MOTION_V3[key].groups;
   assert.equal(atob(BIOME_ACTIONS[key][kind]).length,51*18*groups.length);
   assert.equal(m.events.length,ctx.telegraphs.length);
   for(const [i,q] of m.events.entries()){
    const warn=ctx.telegraphs[i];
    assert.equal(warn.duration,q.at);
    assert.ok(warn.duel&&q.at>=.6);
    for(const c of ['x','z','angle','r','inner','half'])assert.equal(q[c],warn[c]);
   }
   const values=(phase,p)=>{
    const pose=choreographEnemy({...e,combatPhase:phase,combatProgress:p},1.5);
    assert.ok(pose.biomeAction);
    const nums=groups.flatMap(g=>Object.values(pose[g]));
    assert.ok(nums.every(Number.isFinite));
    return nums;
   };
   assert.deepEqual(values('windup',1),values('active',0));
   assert.deepEqual(values('active',1),values('recovery',0));
   assert.notDeepEqual(values('windup',.67),values('active',0));
  });
  test(kind+' • alcance real, trava de mira, imunidade, obstáculos e cancelamento',()=>{
   for(const fps of [15,60,120])for(const mode of ['hit','jump','dodge','wall','leave','interrupt']){
    const {e,m,p,hits,ctx,tick}=run(key,turn);
    const locked=JSON.stringify(m.events);
    // Move into a marked area, away from the initial aim point.
    const q=m.events[0];
    p.x=q.x+(q.half?0:(q.inner+q.r)*.5);p.z=q.z;
    assert.ok(containsStrike(q,p));
    if(mode==='dodge')p.invuln=.4;
    if(mode==='jump')p.jump=1;
    if(mode==='wall')ctx.world.tracePath=()=>({hitObstacle:true});
    if(mode==='leave')p.z=55;
    if(mode==='interrupt')e.stun=.5;
    for(let frame=0;frame<fps*3&&e.bossCombat&&m.t<m.wind+m.active;frame++){
     tick(1/fps);
     if(m.t<m.wind){assert.equal(JSON.stringify(m.events),locked);assert.equal(hits.length,0);}
    }
    assert.equal(hits.length,mode==='hit'?1:0,mode);
    if(['leave','interrupt'].includes(mode)){
     assert.equal(e.bossCombat,null);assert.equal(ctx.telegraphs.length,0);
    }
   }
  });
 }
}
test('o centro de um anel e o lado de fora de um corte inclinado ficam seguros',()=>{
 const q={x:0,z:0,inner:2,r:4};
 assert.ok(!containsStrike(q,{x:1,z:0}));
 assert.ok(containsStrike(q,{x:3,z:0}));
 const s={x:0,z:0,angle:Math.PI/4,r:.4,half:4};
 assert.ok(containsStrike(s,{x:2,z:2}));
 assert.ok(!containsStrike(s,{x:2,z:1}));
});
test('os seis combos de fúria ligam as duas assinaturas e terminam com uma brecha',()=>{
 for(const key of Object.keys(DUELS))for(const fps of [15,60,120]){
  const {e,tick,p,hits}=run(key,0,true);
  p.invuln=20;
  const queue=e.bossCombat.queue,phases=new Set();
  let gap=0;
  for(let i=0;e.bossCombat&&i<fps*12;i++){
   assert.equal(e.combatMove,queue[e.comboStep]);
   phases.add(e.comboStep+':'+e.combatPhase);
   if(e.comboStep===2&&e.combatPhase==='recovery')gap+=1/fps;
   tick(1/fps);
  }
  assert.equal(phases.size,9);
  assert.ok(gap>=1&&gap<=1.3);
  assert.equal(e.bossCombat,null);
  assert.equal(e.combatPhase,'idle');
  assert.equal(hits.length,0);
 }
});
test('rastros e impactos reutilizam as malhas e somem ao cancelar',()=>{
 let meshes=0,draws=0;
 const drawDuel=createDuelFX({
  mesh(b){
   assert.ok(b.p.length>0&&b.p.every(Number.isFinite)&&b.n.every(Number.isFinite));
   return ++meshes;
  },
  draw(id,mat,opts){
   assert.ok(id&&mat.every(Number.isFinite));
   assert.ok(opts.alpha>=0&&opts.alpha<=1);
   draws++;
  }
 },()=>0);
 const cycle=()=>{
  for(const key of Object.keys(DUELS))for(const turn of [4,5]){
   const {e,m}=run(key,turn,true);
   const start=draws;
   for(m.t=0;m.t<m.wind+m.active;m.t+=1/30)drawDuel(e);
   assert.ok(draws>start);
   const end=draws;
   e.bossCombat=null;drawDuel(e);assert.equal(draws,end);
  }
 };
 cycle();
 const allocated=meshes;
 cycle();assert.equal(meshes,allocated);
});
