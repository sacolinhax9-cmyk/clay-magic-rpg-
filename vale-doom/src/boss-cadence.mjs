import {DUELS,lockPattern,containsStrike} from '../../chefes/src/biome-duels.mjs?v=21';
import {travelAt} from '../../chefes/src/spline.mjs';
import {faceWarning,cadenceFor,combatKey,cue,idleCue,canDamage,cap,resetCombatCadence} from './combat-cadence.mjs?v=duelo3';
import {signatureFor,ENCOUNTER_THEMES} from './encounter-signatures.js?v=vale-vivo2';
const TAU=2*Math.PI;
const len=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function inside(e,p){
 const z=e.zone, r=z?.r;
 return !Number.isFinite(r)||!Number.isFinite(z.x)||len(p,z)<=r+4.5;
}
function lineOfSight(e,p,world,x=e.x,z=e.z){
 const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
 if(d<.25||!world.tracePath)return true;
 return !world.tracePath(x,z,dx/d,dz/d,d-.12,{radius:.12}).hitObstacle;
}
function closeToHeight(a,b,world){
 return !world.groundHeight||Math.abs(world.groundHeight(a.x,a.z)-world.groundHeight(b.x,b.z))<1.8;
}
export function bossCombatValid(e,p){return e.alive&&!e.stun&&!e.allyTime&&!e.gravityHeld&&!e.doomHeld&&!e.darkBladePin&&inside(e,p)&&len(e,p)<Math.max(16,(e.aggroRange||16)+3);}
function warn(ctx,e,entry){
 const mark={owner:e,t:0,duration:entry.at,...entry};delete mark.at;
 ctx.telegraphs.push(mark);
}
export function clearBossCombat(e,telegraphs){
 e.hopY=0;e.bossCombat=null;e.familyRecovery=0;e.attackBlend=0;e.strikeBlend=0;
 resetCombatCadence(e);
 for(let i=telegraphs.length-1;i>=0;i--)if(telegraphs[i].owner===e)telegraphs.splice(i,1);
 if(e.aiState==='windup'||e.aiState==='lunge')e.aiState='chase';
}
export function beginBossCombat(e,p,ctx){
 if(!bossCombatValid(e,p)||e.farmGolem||e.bossCombat||e.attackCD>0)return false;
 const cfg=cadenceFor(e), enraged=e.hp<=e.maxHp*.5;
 // Learnable rotation, no repeated opening or surprise phase-two instahit.
 const cursor=e.bossAttackIndex||0;
 const length=enraged?3:cfg.length;
 let order=cfg.order;
 const near=len(e,p)<4.0;
 if(!e.biomeBoss&&near&&order[cursor%order.length]==='eruption')order=['slam','volley','eruption'];
 const queue=Array.from({length},(_,i)=>order[(cursor+i)%order.length]);
 const pair=e.biomeBoss&&DUELS[combatKey(e)]?.moves;
 if(pair){
  const turn=e.duelTurn??Math.max(0,pair.findIndex(([k])=>k===ctx.opening));
  for(let i=0;i<length;i++)queue[i]=pair[(turn+i)%pair.length][0];
  e.duelTurn=(turn+length)%pair.length;
 }
 e.bossAttackIndex=cursor+length+(length===order.length?1:0);
 e.bossCombat={queue,step:0,enraged,phase:'windup',timer:0};
 startMove(e,p,ctx);
 return true;
}
function startMove(e,p,ctx){
 const b=e.bossCombat,cfg=cadenceFor(e),late=b.enraged;
 let move=b.queue[b.step];
 // A close slam is never launched pointlessly from across the arena.
 if(move==='slam'&&len(e,p)>5.5)move=e.biomeBoss&&b.step%2===0?'eruption':'volley';
 const dx=p.x-e.x,dz=p.z-e.z,angle=Math.atan2(dx,dz);
 // Fast readable anticipation. Commitment is locked before contact;
 // follow-ups shorten modestly without turning into zero-warning hits.
 const follow=b.step>0;
 const duel=e.biomeBoss&&DUELS[combatKey(e)];
 const skill=duel?.moves?.find(([id])=>id===move);
 const wind=skill?skill[3]-(follow?.085:0)-(late?.045:0):Math.max(.54,cfg.wind*.88+(move==='volley'?-.045:move==='slam'?.065:0)-(late?.04:0)-(follow?(b.step===1?.13:.045):0));
 const count=late?3:cfg.burst;
 const radius=move==='slam'?(e.biomeBoss?(late?4.65:4.05):(late?3.95:3.35)):(late?2.20:1.95);
 const burstGap=cfg.burstGap-(late?.015:0);
 const active=move==='eruption'?burstGap*(count-1)+.18:move==='slam'?.17:.14;
 const chained=b.step+1<b.queue.length;
 // Last impact + recovery + next cue leaves a dodge cycle.
 const recover=chained?(skill?.55:.30):cfg.recover+.14+(move==='slam'?.10:0);
 const m=b.move={kind:move,wind,active,burstGap,
  recover:recover,
  turnFrom:e.rot??angle,angle,x:e.x,z:e.z,radius,t:0,events:[],hit:false};
 b.phase='windup';b.timer=0;e.aiState='windup';e.rot=m.turnFrom;e.moving=0;e.familyRecovery=0;
 if(skill){
  m.target={x:p.x,z:p.z};
  m.stride=Math.max(.55,Math.min(1.44,len(e,p)/3.8));
  m.skill={name:skill[1],hint:skill[2],color:duel.color,key:combatKey(e)};
  m.events=lockPattern(m,p,late);
  m.active=Math.max(...m.events.map(q=>q.at))-wind+.24;
  for(const q of m.events)warn(ctx,e,{...q,duel:true});
 }else if(move==='eruption'){
  // Freeze the snapshots before revealing danger. No moving tracking circles.
  const theme=signatureFor(e);
  const forward=theme?.mode==='drive'?1:0;
  for(let i=0;i<count;i++){
   const side=i===1?1:-1;
   const radialAngle=angle+(forward?0:side*(1.40+(i===2?.35:0)));
   const spread=i===0?0:forward?i*2.75:3.45+.35*(i-1);
   const q={x:p.x+Math.sin(radialAngle)*spread,z:p.z+Math.cos(radialAngle)*spread,at:wind+i*burstGap,r:radius};
   if(!inside(e,q)||!closeToHeight(p,q,ctx.world))continue;
   m.events.push(q);warn(ctx,e,q);
  }
  if(!m.events.length){m.events.push({x:e.x,z:e.z,r:radius,at:wind});warn(ctx,e,m.events[0]);}
 }else if(move==='slam'){
  warn(ctx,e,{x:m.x,z:m.z,r:radius,at:wind});m.events.push({x:m.x,z:m.z,r:radius,at:wind});
 }else{
  const n=late?(cfg.radial?10:7):(cfg.radial?8:5),radial=cfg.radial;
  m.bolts=n;m.radial=radial;
  // Radial cast displays its origin, directional cast draws three representative lanes.
  if(radial){warn(ctx,e,{x:e.x,z:e.z,r:Math.max(1.5,e.radius*1.6),at:wind,arcane:true});}
  else for(const a of [angle-.45,angle,angle+.45]){
   const reach=Math.min(9,e.aggroRange||9);
   const tx=e.x+Math.sin(a)*reach,tz=e.z+Math.cos(a)*reach;
   warn(ctx,e,{x:(tx+e.x)*.5,z:(tz+e.z)*.5,r:.38,length:reach,angle:a,at:wind,arcane:true});
  }
  m.events.push({x:e.x,z:e.z,r:0,at:wind});
 }
 e.attackCD=wind+m.active+m.recover+.10;
 cue(e,move,'windup',0,b.step,b.queue.length);
}
function effect(e,p,m,event,ctx){
 const {kind}=m,b=e.bossCombat,late=b.enraged,theme=signatureFor(e)?.theme;
 const col=ENCOUNTER_THEMES[theme]?.tint||[1,.56,.22];
 if(m.skill){
  // One damage allowance per skill, even where several cuts overlap.
  // The drawn strip/ring is also the hit test. No lingering area damage.
  if(!m.released){
   ctx.impact?.(event.x,event.z,event.r,.23,false);
   m.released=true;
  }
  if(!m.hit&&canDamage(p,.84)&&containsStrike(event,p)&&closeToHeight(m,p,ctx.world)&&lineOfSight(m,p,ctx.world)){
   m.hit=true;
   ctx.damagePlayer(Math.round(e.damage*(late?1.05:.92)),m.x,m.z);
  }
  return;
 }
 if(kind==='volley'){
  const gap=m.radial?TAU/m.bolts:.28;
  for(let i=0;i<m.bolts;i++){
   const a=m.angle+(m.radial?i*gap:(i-(m.bolts-1)/2)*gap);
   ctx.fireProjectile(e.x,ctx.H(e.x,e.z)+1.65,e.z,Math.sin(a),Math.cos(a),late?7.1:6.2,e.damage*.75,col,.32,e);
  }
  ctx.onRelease?.(e,m.angle);ctx.impact?.(event.x,event.z,0,.16,false);return;
 }
 const {x,z,r}=event;
 ctx.impact?.(x,z,r,kind==='slam'?.37:.22,true);
 if(kind==='slam'){
  e.slamSquash=.45;e.hopY=0;
  // Original elemental ring retained for biome bosses. Gaps are deliberate.
  if(e.biomeBoss){
   const n=late?7:5;
   for(let k=0;k<n;k++){
    const a=m.angle+(k+.5)*TAU/n;
    ctx.fireProjectile(x,ctx.H(x,z)+1.20,z,Math.sin(a),Math.cos(a),5.9,e.damage*.65,col,.29,e);
   }
  }
 }
 // At most one ground impact per move. Jump or dash iframe valid at impact;
 // no hidden damage or hit consumption from an invisible pre-impact overlap.
 if(!m.hit&&canDamage(p,kind==='slam'?.88:.85)&&len(p,event)<=r&&closeToHeight(p,event,ctx.world)&&
   lineOfSight(e,p,ctx.world,x,z)){
  m.hit=true;
  ctx.damagePlayer(kind==='slam'?(late?e.damage+6:e.damage):late?e.damage+5:e.damage*.90,x,z);
 }
}
export function advanceBossCombat(e,p,dt,ctx){
 const b=e.bossCombat;if(!b)return false;
 if(!bossCombatValid(e,p)){clearBossCombat(e,ctx.telegraphs);e.attackCD=Math.max(e.attackCD||0,.65);return false;}
 // A delayed rendering frame must not swallow warning and impact together.
 dt=Math.min(Math.max(dt,0),.1);
 const m=b.move,prev=m.t;m.t+=dt;
 e.moving=0;e.phase+=dt*(b.phase==='windup'?5:3);
 const activeEnd=m.wind+m.active;
 const end=activeEnd+m.recover;
 const phase=m.t<m.wind?'windup':m.t<activeEnd?'active':'recovery';
 const progress=phase==='windup'?m.t/m.wind:phase==='active'?(m.t-m.wind)/m.active:(m.t-activeEnd)/m.recover;
 e.rot=faceWarning(m.turnFrom,m.angle,phase==='windup'?progress:1);
 b.phase=phase;
 e.aiState=phase==='windup'?'windup':phase==='active'?'lunge':'chase';
 cue(e,m.kind,phase,progress,b.step,b.queue.length);
 e.attackBlend=phase==='windup'?cap(progress*2):phase==='active'?Math.max(0,.4-.4*progress):0;
 e.strikeBlend=phase==='active'?1:phase==='recovery'?Math.max(0,.3-progress):0;
 e.hopY=phase==='windup'&&m.kind==='slam'?(.24*Math.sin(Math.PI*cap((progress-.22)/.78))**2):Math.max(0,e.hopY-dt*2.8);
 const travel=m.skill&&travelAt(m.kind,phase,progress);
 if(travel){
  const [side,height,forward,turn]=travel,c=Math.cos(m.angle),s=Math.sin(m.angle);
  e.rot+=turn;e.hopY=Math.max(0,height);
  // Bound each collision query, even on a slow frame or a fast spin.
  const dx=m.x+c*side+s*forward*m.stride-e.x,dz=m.z-s*side+c*forward*m.stride-e.z;
  const steps=Math.ceil(Math.hypot(dx,dz)/.15);
  for(let j=0;j<steps;j++)if(!ctx.tryStep?.(e,dx/steps,dz/steps))break;
 }
 e.familyRecovery=phase==='recovery'?Math.max(0,end-m.t):0;
 for(const event of m.events)if(!event.done&&prev<event.at&&m.t>=event.at){
  event.done=true;effect(e,p,m,event,ctx);
 }
 if(m.t>=end){
  if(++b.step<b.queue.length&&len(e,p)<Math.min(13,e.aggroRange||13)){
   startMove(e,p,ctx);
  }else{
   e.hopY=0;e.bossCombat=null;e.familyRecovery=0;e.attackBlend=e.strikeBlend=0;
   e.aiState='chase';e.attackCD=Math.max(.22,e.attackCD);idleCue(e);
  }
 }
 return true;
}
