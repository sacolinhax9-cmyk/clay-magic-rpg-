import test from 'node:test';
import assert from 'node:assert/strict';
import {CADENCE,cadenceFor,cue,canDamage,startMobCadence,finishMobCadence} from '../vale-doom/src/combat-cadence.mjs';
import {beginBossCombat,advanceBossCombat,clearBossCombat} from '../vale-doom/src/boss-cadence.mjs';
import {tryFamilyCast,updateFamilyCast} from '../vale-doom/src/family-attacks.js';
import {createEnemySystem,ENEMY_TEMPLATES} from '../vale-doom/src/enemies.js';
import {H} from '../vale-doom/src/world.js?v=abismo116';
import {REGIONS} from '../vale-doom/src/overworld.js?v=pizza02';
const DT=1/60;
const flat={
 collide:()=>false,
 groundHeight:()=>0,
 tracePath:(x,z,a,b,d)=>({x:x+a*d,z:z+b*d,dist:d,hitObstacle:false}),
};
const bosses=['golem','colosso','matriarca','escriba','imperatriz','fornalha','artesao'];
const minor=[['magoTreino','training',false],['magoRachado','rachado',false],['errante','errante',false],['erranteRusher','errante',true],
 ['ourico','errante',true],['xama','rachado',false],['porcelana','errante',true],['gargula','rachado',false],
 ['fundido','errante',false],['brasa','rachado',false],['sombra','rachado',false],['slime','slime',false]];
function bossActor(key,phase2=false){
 return {id:1,x:0,z:0,hp:phase2?45:100,maxHp:100,alive:true,stun:0,phase:0,moving:0,hopY:0,damage:30,
 meshKey:key==='colosso'?'golem':key,kind:'golem',isBoss:true,biomeBoss:key!=='golem',aggroRange:16,attackRange:3.6,radius:1.2,
 shellActive:true,attackCD:0,bossAttackIndex:0,zone:{x:0,z:0,r:20,tier:'outer'}};
}
function pureContext(e,player){
 const hits=[],bolts=[],impacts=[],telegraphs=[];
 let time=0;
 const ctx={world:flat,H:()=>0,telegraphs,
  damagePlayer:(v,x,z)=>hits.push({v,x,z,time,step:e.comboStep,phase:e.combatPhase,move:e.combatMove}),
  fireProjectile:(...v)=>bolts.push({v,time,phase:e.combatPhase,step:e.comboStep}),
  impact:(x,z,r)=>impacts.push({x,z,r,time,step:e.comboStep,phase:e.combatPhase,move:e.combatMove})};
 return {ctx,hits,bolts,impacts,tick(){
  time+=DT;for(let i=telegraphs.length-1;i>=0;i--){const q=telegraphs[i];q.t+=DT;if(q.t>=q.duration)telegraphs.splice(i,1);}
  advanceBossCombat(e,player,DT,ctx);
 },get time(){return time}};
}
test('all 19 model families plus rusher variant have authored cadence (no generic fallback)',()=>{
 assert.equal(bosses.length+minor.filter(x=>x[0]!=='erranteRusher').length+1,19);
 for(const k of [...bosses,...minor.map(x=>x[0]),'titan']){
  const profile=CADENCE[k];assert.ok(profile,k);assert.ok(profile.wind>=.45&&profile.recover>=.72&&profile.between>=.30,k);
 }
});
for(const key of bosses){
 for(const phase2 of [false,true]){
  test(key+' phase '+(phase2?2:1)+' has committed 2/3-hit choreography, visible warnings and punish gaps',()=>{
   const e=bossActor(key,phase2),p={x:0,z:2.2,jump:0,invuln:0},sim=pureContext(e,p);
   assert.ok(beginBossCombat(e,p,sim.ctx));
   assert.equal(e.comboLength,phase2?3:CADENCE[key].length);assert.equal(e.combatPhase,'windup');
   const expected=e.bossCombat.queue.length,starts=[],recoveries=new Map(),seen=new Set();let lastContact=-Infinity;
   let step=-1,lastPhase=null;
   for(let i=0;i<2000&&e.bossCombat;i++){
    if(e.comboStep!==step){step=e.comboStep;starts.push(sim.time);let next=e.bossCombat.move;assert.ok(sim.time+next.wind-lastContact>=.54,'entire dodge cycle between separate attacks');lastContact=sim.time+Math.max(...next.events.map(v=>v.at),next.wind);assert.ok(sim.ctx.telegraphs.length,'warning '+key);assert.ok(e.bossCombat.move.wind>=.54);}
    if(e.combatPhase==='recovery')recoveries.set(step,(recoveries.get(step)||0)+DT);
    seen.add(e.combatMove);lastPhase=e.combatPhase;
    assert.ok(Number.isFinite(e.combatProgress)&&e.combatProgress>=0&&e.combatProgress<=1);
    sim.tick();
   }
   assert.equal(e.bossCombat,null,key);assert.equal(starts.length,expected,key);
   assert.ok(seen.size>=2,key);assert.equal(e.combatPhase,'idle');
   for(let k=0;k<expected;k++)assert.ok((recoveries.get(k)||0)>=.29,'recovery '+key+' '+k);
   assert.ok((recoveries.get(expected-1)||0)>=.90,'final punish window');
   if(key!=='golem')assert.ok(sim.impacts.length+sim.bolts.length>0,key);
   for(const h of sim.hits)assert.equal(h.phase,'active',key);
   for(const b of sim.bolts)assert.equal(b.phase,'active',key);
   const byStep=new Map();for(const h of sim.hits)byStep.set(h.step,(byStep.get(h.step)||0)+1);
   assert.ok([...byStep.values()].every(n=>n===1),'ground move hits once');
  });
 }
 test(key+' all targeted ground impacts can be dodged or jumped and warnings freeze',()=>{
  const e=bossActor(key,true),p={x:0,z:2.2,jump:0,invuln:0},sim=pureContext(e,p);
  assert.ok(beginBossCombat(e,p,sim.ctx));
  let dodges=0,previousStep=-1,frozen=[];
  for(let i=0;i<2000&&e.bossCombat;i++){
   const b=e.bossCombat,m=b.move;
   if(previousStep!==b.step){previousStep=b.step;frozen=m.events.map(q=>[q.x,q.z,q.at]);}
   assert.deepEqual(frozen,m.events.map(q=>[q.x,q.z,q.at]));
   // Universal evasion's .34 s protection precisely centered at each hit.
   const imminent=m.events.some(q=>!q.done&&q.at-m.t<=.11&&q.at-m.t>=0);
   if(imminent&&p.invuln<=0){p.invuln=.34;dodges++;}
   // Late marker may lie beyond the first roll; jump is also a valid avoidance.
   p.jump=m.kind==='eruption'&&m.t>=m.wind-.04?1.1:0;
   p.invuln=Math.max(0,p.invuln-DT);
   sim.tick();
  }
  assert.equal(sim.hits.length,0,key);assert.ok(dodges>=1);
 });
}
test('interrupt/leash/death/pin removes active combo and all warning work; no delayed hits',()=>{
 for(const reason of ['stun','dead','outside','pin','gravity','explicit']){
  const e=bossActor('fornalha',true),p={x:0,z:2.2,jump:0},sim=pureContext(e,p);
  beginBossCombat(e,p,sim.ctx);for(let i=0;i<15;i++)sim.tick();
  if(reason==='stun')e.stun=1;
  if(reason==='dead')e.alive=false;
  if(reason==='outside')p.x=30;
  if(reason==='pin')e.darkBladePin=true;
  if(reason==='gravity')e.gravityHeld=true;
  if(reason==='explicit')clearBossCombat(e,sim.ctx.telegraphs);
  for(let i=0;i<300;i++)sim.tick();
  assert.equal(e.bossCombat,null,reason);assert.equal(sim.hits.length,0,reason);assert.equal(sim.ctx.telegraphs.length,0,reason);
 }
});
function gameActor(key,kind,rusher){
 const sys=createEnemySystem(flat,{state:{quest:{trainingDefeated:true}}},{});
 const e=sys.spawnTrainingDummy(),tpl=ENEMY_TEMPLATES[kind];
 Object.assign(e,tpl,{kind,meshKey:key==='erranteRusher'?'errante':key,rusher,alive:true,dying:false,
 x:0,z:0,homeX:0,homeZ:0,zone:{x:0,z:0,r:30,tier:'outer'},attackCD:0,aiState:'chase',phase:0,
 moving:0,stun:0,hp:tpl.maxHp,maxHp:tpl.maxHp,slimeWait:0,slimeT:0,slimeHopping:false});
 return {sys,e};
}
for(const [key,kind,rusher] of minor){
 test(key+' actual enemy-system warning + no hit while windup + iframe cancellation',()=>{
  const {sys,e}=gameActor(key,kind,rusher);
  const range=kind==='training'||kind==='rachado'?4.0:1.5;
  const p={x:0,z:range,jump:0,invuln:0,y:H(0,range)};
  let hits=0,seenWind=false,seenActive=false,seenRecovery=false;
  for(let i=0;i<260;i++){
   // Invulnerability during all committed contact frames (even projectile travel).
   p.invuln=2;
   sys.update(DT,p,()=>hits++);
   if(e.combatPhase==='windup'){
    seenWind=true;assert.ok(sys.telegraphs.length>0||e.familyCast?.marks?.length>0,key+' telegraph (or a separate family mark)');
   }
   if(e.combatPhase==='active')seenActive=true;
   if(e.combatPhase==='recovery')seenRecovery=true;
   assert.ok(Number.isFinite(e.combatProgress),key);
  }
  assert.equal(hits,0,key);assert.ok(seenWind&&seenRecovery,key);
  if(kind!=='slime')assert.ok(seenActive,key);
 });
}
test('outer minion visibly chains second strike with recovery and second windup, not a same-frame hit',()=>{
 const e={meshKey:'errante',kind:'errante',zone:{tier:'outer'},mobAttackCount:2};
 const wind=startMobCadence(e,'lunge');assert.ok(wind>=.64);assert.equal(e.comboLength,2);
 finishMobCadence(e,'lunge');assert.ok(e.familyRecovery>=.46);
 assert.equal(e.mobComboPending,1);startMobCadence(e,'lunge');assert.equal(e.comboStep,1);
 finishMobCadence(e,'lunge');assert.equal(e.mobComboPending,0);assert.ok(e.familyRecovery>=.76);
});
test('nearby enemies do not begin two attacks together',()=>{
 const {sys,e}=gameActor('errante','errante',false);
 const other={...e,id:e.id+1,x:2,z:0,homeX:2,homeZ:0,rot:0};
 sys.enemies.push(other);const p={x:1,z:1,jump:0,invuln:0,y:H(1,1)};
 sys.update(DT,p,()=>{});
 assert.equal(sys.enemies.filter(q=>q.aiState==='windup').length,1);
});
test('Titã full combo remains interruptible and avoids damage when dodging',()=>{
 for(const phase2 of [false,true]){
  const sys=createEnemySystem(flat,{state:{}},{titanRandom:()=>0});
  const e=sys.spawnArenaGolem(),p={x:REGIONS.arena.x,z:e.z+2.7,jump:0,invuln:2};
  e.hp=phase2?e.maxHp*.45:e.maxHp;e.attackCD=0;
  let hits=0;sys.update(DT,p,()=>hits++);assert.equal(e.comboLength,phase2?3:2);
  assert.equal(e.combatPhase,'windup');assert.equal(e.combatMove,'titan-boulder');
  const first=e.titanMove;let second=null;
  for(let i=0;i<400;i++){sys.update(DT,p,()=>hits++);if(e.titanMove&&e.titanMove!==first){second=e.titanMove;break;}}
  assert.ok(second&&second.kind!==first.kind);
  assert.equal(e.comboStep,1);assert.equal(hits,0);
  sys.interrupt(e,1.2);assert.equal(e.titanMove,null);assert.equal(e.comboLength,1);
 }
});

for(const key of bosses){
 test(key+' actual Vale enemy update starts full combo, protects timed evade and reaches recovery',()=>{
  const {sys,e}=gameActor(key,'golem',false);
  Object.assign(e,bossActor(key,true),{homeX:0,homeZ:0,speed:1.8,attackCD:0,attackBlend:0,strikeBlend:0,slamSquash:0,clayDrop:0,sightTimer:0,patrolRadius:1});
  const p={x:0,z:2.4,jump:0,invuln:0,y:H(0,2.4)};
  const phases=new Set(),steps=new Set();let hits=0,activeStarted=false,shielded=0;
  for(let i=0;i<1000;i++){
   // Align timed evade with imminent ground event; move/jump to avoid projectiles.
   const m=e.bossCombat?.move;
   p.invuln=Math.max(0,p.invuln-DT);
   if(m&&m.events.some(q=>!q.done&&q.at-m.t<.06&&q.at>=m.t)&&p.invuln===0){p.invuln=.34;shielded++;}
   p.jump=sys.projectiles.some(q=>q.active&&Math.hypot(q.x-p.x,q.z-p.z)<1.5)?1.3:0;
   if(m?.kind==='eruption'&&m.t>=m.wind-.03&&m.t<m.wind+m.active)p.jump=1.2;
   sys.update(DT,p,()=>hits++);
   if(e.bossCombat){activeStarted=true;phases.add(e.combatPhase);steps.add(e.comboStep);}
   else if(activeStarted)break;
  }
  assert.ok(activeStarted,key);assert.deepEqual([...steps],[0,1,2]);
  assert.ok(phases.has('windup')&&phases.has('active')&&phases.has('recovery'),key);
  assert.ok(shielded>0,key);assert.equal(hits,0,key);
 });
}

test('tutorial accepts explicit universal evade protection in a warning circle',()=>{
 let success=0,damage=0;
 const sys=createEnemySystem(flat,{state:{}},{trainingActive:()=>true,trainingDodgeProtected:()=>true,onTrainingDodge:()=>success++});
 const e=sys.spawnTrainingDummy();Object.assign(e,{x:0,z:0,homeX:0,homeZ:0,attackCD:0,aiState:'chase'});
 const p={x:0,z:3,jump:0,invuln:0,y:H(0,3)};
 for(let i=0;i<80;i++)sys.update(DT,p,()=>damage++);
 assert.equal(success,1);assert.equal(damage,0);
});

test('projectile uses swept contact to avoid low FPS tunneling and respects the real dodge iframe',()=>{
 for(const shield of [0,.001]){
  const sys=createEnemySystem(flat,{state:{}},{});
  const pr=sys.projectiles[0];Object.assign(pr,{active:true,x:0,z:0,y:1.5,vx:0,vz:30,r:.25,life:0,maxLife:4,damage:7});
  let hits=0;sys.update(.10,{x:0,z:1.5,jump:0,invuln:shield},()=>hits++);
  assert.equal(hits,shield?0:1);assert.equal(pr.active,false);
 }
});

test('shell break cancels committed boss windup, preserving punish window and preventing stale slam',()=>{
 for(const key of ['fornalha','golem']){
  const {sys,e}=gameActor(key,'golem',false);Object.assign(e,bossActor(key),{homeX:0,homeZ:0,speed:1.8,attackCD:0,attackBlend:0,strikeBlend:0,slamSquash:0});
  const p={x:0,z:2.2,jump:0,invuln:0};
  let hits=0;sys.update(DT,p,()=>hits++);assert.ok(e.bossCombat);
  assert.ok(sys.breakBossShell(e,'teste'));
  assert.equal(e.bossCombat,null);assert.equal(e.shellActive,false);assert.ok(e.stun>=2.2);assert.equal(sys.telegraphs.length,0);
  for(let i=0;i<100;i++)sys.update(DT,p,()=>hits++);
  assert.equal(hits,0,key);
 }
});

test('direct Titan stun or gravity hold cancels its prepared move, not resume after release',()=>{
 for(const mode of ['stun','gravityHeld']){
  const sys=createEnemySystem(flat,{state:{}},{titanRandom:()=>0});
  const e=sys.spawnArenaGolem(),p={x:REGIONS.arena.x,z:e.z+2.7,jump:0};
  e.attackCD=0;let hits=0;sys.update(DT,p,()=>hits++);assert.ok(e.titanMove);
  e[mode]=mode==='stun'?1.0:true;sys.update(DT,p,()=>hits++);
  assert.equal(e.titanMove,null,mode);
  assert.equal(sys.titanAttacks.length,0,mode);
  assert.equal(sys.telegraphs.length,0,mode);
  assert.equal(hits,0,mode);
 }
});

for(const fps of [30,60,120]){
 test('Esquiva lateral • segunda investida comprometida e abertura final a '+fps+' fps',()=>{
  const {sys,e}=gameActor('errante','errante',false);
  const p={x:0,z:1.65,jump:0,invuln:0,y:H(0,1.65)};
  let first,second,locked,hits=0;
  for(let frame=0;frame<fps*5;frame++){
   const now=frame/fps;
   if(first!=null&&now-first>.49&&second==null){
    p.x=1.45;p.z=1.1;p.invuln=Math.max(0,.83-(now-first));
    assert.ok(Math.abs(e.lungeDirX)<.01);
   }
   sys.update(1/fps,p,()=>hits++);
   if(e.combatPhase==='windup'&&first==null){first=now;assert.equal(e.comboLength,2);}
   if(e.comboStep===1&&e.combatPhase==='windup'){
    if(second==null){
     second=now;locked=e.lungeDirX;assert.ok(locked>.4);
     assert.ok(e.windupDuration<.5);
     p.x=-1.45;
    }
    assert.equal(e.lungeDirX,locked);
   }
   if(second!=null&&e.combatPhase==='recovery'){
    assert.ok(e.recoveryDuration>=.85);break;
   }
  }
  assert.ok(second>first&&second-first<1.9);assert.equal(e.mobComboPending,0);
  assert.equal(e.combatPhase,'recovery');assert.equal(hits,0);
 });
}
