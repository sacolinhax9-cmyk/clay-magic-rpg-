// Arena boss only. Story Golem stays on its original behavior.
import { H } from './world.js?v=vale-vivo2-fix1';
import { REGIONS } from './overworld.js?v=vale-vivo2-fix1';
import { mix } from './math.js';
import { sfx } from './audio.js';
import {cue,idleCue,canDamage} from './combat-cadence.mjs?v=vale-vivo2';

export const TITAN_LEASH = Object.freeze({player:12,boss:11.35,reenter:4.65});
const arena=REGIONS.arena;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const cap=x=>Math.max(0,Math.min(1,x));
const rotate=(e,x,z,dt)=>{
 const a=Math.atan2(x-e.x,z-e.z);
 e.rot+=Math.atan2(Math.sin(a-e.rot),Math.cos(a-e.rot))*Math.min(1,dt*10);
};
const defs={
  'titan-boulder': {windup:1.16,release:1.94,duration:2.50,r:2.2,range:[0,14],damage:30,jump:1.25},
  'titan-sweep': {windup:.65,release:.92,duration:1.43,r:4.25,range:[0,4.6],damage:20,jump:.61},
  'titan-fissure': {windup:.66,release:1.28,duration:1.80,r:1.04,range:[0,12],damage:22,jump:.81},
  'titan-charge': {windup:.70,release:1.32,duration:1.82,r:1.22,range:[2.6,10.5],damage:24,jump:.96},
  'slam': {range:[0,3.9]},
};
function overshoot(from,toward,length){
 const d=dist(from,toward)||1;
 return {x:from.x+(toward.x-from.x)/d*length,z:from.z+(toward.z-from.z)/d*length};
}
function segmentDistance(x,z,ax,az,bx,bz){
 const vx=bx-ax,vz=bz-az,len=vx*vx+vz*vz;
 const t=len?cap(((x-ax)*vx+(z-az)*vz)/len):0;
 return Math.hypot(x-(ax+t*vx),z-(az+t*vz));
}
export function createArenaTitanAI(world,{walk,tryStep,telegraphs,callbacks}){
 const attacks=[];
 const rng=callbacks.titanRandom??Math.random;
 function clear(e){
  for(let i=attacks.length-1;i>=0;i--)if(attacks[i].owner===e)attacks.splice(i,1);
  for(let i=telegraphs.length-1;i>=0;i--)if(telegraphs[i].owner===e)telegraphs.splice(i,1);
  e.titanMove=null;
  e.titanRecovery=0;e.titanRecoveryDuration=0;e.titanComboRemaining=0;
  idleCue(e);
  e.farmSlamRemaining=null;
  e.farmSlamImpact=0;
 }
 function effect(x,z,r,shake=.22){
  sfx.bossSlam();
  callbacks.onShake?.(shake);
  callbacks.onBossSlamFX?.(x,z,r);
 }
 function valid(e,player){return e.alive&&!e.titanReturning&&dist(player,arena)<=TITAN_LEASH.player&&dist(e,arena)<=TITAN_LEASH.boss;}
 function prepare(e,player){
  const d=dist(e,player);
  let choices=Object.keys(defs).filter(k=>d>=defs[k].range[0]&&d<=defs[k].range[1]);
  if(choices.length>1)choices=choices.filter(k=>k!==e.titanLastMove);
  if(!choices.length)return;
  const opening=callbacks.titanOpening?.(choices);
  const kind=choices.includes(opening)?opening:choices[Math.min(choices.length-1,Math.floor(cap(rng())*choices.length))];
  e.titanLastMove=kind;
  const enraged=e.hp<=e.maxHp*.5;
  const follow=(e.titanComboRemaining||0)>0;
  const comboLength=follow?e.comboLength:enraged?3:2;
  const comboStep=follow?e.comboStep+1:0;
  e.titanComboRemaining=follow?e.titanComboRemaining-1:comboLength-1;
  cue(e,kind,'windup',0,comboStep,comboLength);
  e.aiState='windup';
  if(kind==='slam'){
   const x=e.x,z=e.z,r=enraged?4.1:3.35,duration=enraged?.64:.79;
   e.aiTimer=duration;e.attackCD=duration+(e.titanComboRemaining?.46:.96);e.farmSlamRemaining=duration;
   telegraphs.push({owner:e,arenaSlam:true,x,z,r,t:0,duration,onTrigger:(damagePlayer)=>{
    if(!valid(e,player))return;
    e.slamSquash=.45;e.farmSlamImpact=.40;e.aiState='chase';cue(e,'slam','active',0);
    e.titanRecoveryDuration=e.titanRecovery=e.titanComboRemaining?.40:.90;
    effect(x,z,r,.35);
    if(Math.hypot(player.x-x,player.z-z)<=r&&canDamage(player,.85))damagePlayer(enraged?e.damage+6:e.damage,x,z);
   }});
   return;
  }
  const def=defs[kind];
  const trim=kind==='titan-boulder'?(enraged?.08:0)+(follow?.035:0):(enraged?.05:0)+(follow?.035:0);
  const a={owner:e,kind,t:0,phase:'windup',progress:0,locked:kind!=='titan-boulder',
   fromX:e.x,fromZ:e.z,toX:e.x,toZ:e.z,x:e.x,z:e.z,width:def.r,projectile:null,stuck:false,hit:false,
   windup:def.windup-trim,release:def.release-trim,duration:def.duration-trim,r:def.r,damage:def.damage+(enraged?4:0),jump:def.jump};
  if(kind==='titan-boulder') {
   a.toX=a.x=player.x;a.toZ=a.z=player.z;
  } else if(kind==='titan-charge'||kind==='titan-fissure'){
   const target=overshoot(e,player,kind==='titan-charge'?Math.min(8.1,d+1.2):Math.min(9.6,d+1.85));
   const dx=target.x-e.x,dz=target.z-e.z,dd=Math.hypot(dx,dz);
   // Predict the same solid route we use to resolve the active attack.
   let lastX=e.x,lastZ=e.z;
   for(let along=.12;along<=dd+.12;along+=.12){
    const f=dd?Math.min(1,along/dd):0;
    const x=e.x+dx*f,z=e.z+dz*f;
    if(dist({x,z},arena)>TITAN_LEASH.boss-.06 ||
       world.collide(x,z,kind==='titan-charge'?e.radius*.6:a.width,H(x,z)))break;
    lastX=x;lastZ=z;
   }
   a.toX=lastX;a.toZ=lastZ;
   a.x=lastX;a.z=lastZ;
   if(kind==='titan-fissure'){
    // Project the midpoint of the grounded fists onto the clipped route.
    const socket=callbacks.titanBoulderGrip?.({...e,rot:Math.atan2(dx,dz),hopY:0,
      farmSlamImpact:.4,titanMove:{...a,t:a.windup}});
    const length=Math.hypot(lastX-e.x,lastZ-e.z);
    const advance=Math.min(length*.65,d, socket?dist(socket,e):1.34);
    if(dd>0){a.fromX+=advance*dx/dd;a.fromZ+=advance*dz/dd;}
    a.blocked=length<.09;
   }
  }
  e.titanMove=a;attacks.push(a);
  e.attackCD=a.duration+(e.titanComboRemaining?.44:.94);
 }
 function hit(a,player,damagePlayer,amount=a.damage){
  if(a.hit||(player.jump||0)>=a.jump)return;
  a.hit=true;if(canDamage(player,a.jump))damagePlayer(amount,a.x,a.z);
 }
 function positionAtGrip(e,a,f){
  const snapshot={...e,titanMove:{...a,t:f*a.windup}};
  return callbacks.titanBoulderGrip?.(snapshot)??{
   x:e.x+Math.sin(e.rot)*1.25,y:H(e.x,e.z)+2.6,z:e.z+Math.cos(e.rot)*1.25,
  };
 }
 function stepAttack(e,player,dt,damagePlayer){
  const a=e.titanMove,prev=a.t;
  a.t=Math.min(a.duration,a.t+dt);
  if(a.kind==='titan-fissure'){
   // Reuse the real two-fist contact pose without launching a second slam.
   e.farmSlamRemaining=a.t<a.windup?a.windup-a.t:null;
   if(prev<a.windup&&a.t>=a.windup)e.farmSlamImpact=.40;
  }
  if(a.kind==='titan-boulder'&&!a.locked){
   a.toX=a.x=player.x;a.toZ=a.z=player.z;
   if(a.t>=a.windup-.55)a.locked=true;
  }
  e.aiState=a.t<a.windup?'windup':a.t<a.release?'lunge':'chase';
  a.phase=a.t<a.windup?'windup':a.t<a.release?'active':'recovery';
  const p=a.progress=a.phase==='windup'?cap(a.t/a.windup):a.phase==='active'?cap((a.t-a.windup)/(a.release-a.windup)):cap((a.t-a.release)/(a.duration-a.release));
  cue(e,a.kind,a.phase,p);
  const active=a.t>=a.windup&&prev<a.release;
  const crossedImpact=prev<a.release&&a.t>=a.release;
  const crossedWindup=prev<a.windup&&a.t>=a.windup;
  if(a.phase==='windup'&&(a.kind!=='titan-boulder'||p<.18||p>.46))
   rotate(e,a.kind==='titan-sweep'?player.x:a.toX,a.kind==='titan-sweep'?player.z:a.toZ,dt);
  e.moving=mix(e.moving,0,Math.min(1,dt*9));
  e.hopY=mix(e.hopY,0,Math.min(1,dt*10));
  e.phase+=dt*(a.phase==='windup'?5:8);
  if(a.kind==='titan-boulder'){
   if(!a.dig && a.t>=a.windup*.18){
    const g=positionAtGrip(e,a,.42);
    a.dig={x:g.x,y:H(g.x,g.z),z:g.z,rot:e.rot};
   }
   if(crossedWindup){
    const g=positionAtGrip(e,a,1);
    a.launch={x:g.x,y:g.y,z:g.z};
   }
   // Windup/dig and ground shockwaves are not free projectiles. Only the
   // detached rock can be swept by Dobra, even on the final landing frame.
   if(active&&!a.boulderStopped){
    const src=a.launch, u=cap((a.t-a.windup)/(a.release-a.windup));
    const old=a.projectile??src;
    const x=mix(src.x,a.toX,u), z=mix(src.z,a.toZ,u);
    const y=mix(src.y,H(a.toX,a.toZ)+.46,u)+Math.sin(Math.PI*u)*2.55;
    const lr=Math.max(1,Math.ceil(Math.hypot(x-old.x,z-old.z)/.12));
    for(let i=1;i<=lr;i++){
      const q=i/lr;
      if(world.collide(mix(old.x,x,q),mix(old.z,z,q),.44,mix(old.y,y,q))){
        a.boulderStopped='wall';a.projectile=null;break;
      }
    }
    if(!a.boulderStopped){
      const rock={active:true,kind:'titan-boulder',owner:e,x,y,z,previousY:old.y,
        r:.78,damage:a.damage,color:[.74,.42,.24],vx:(a.toX-src.x),vz:(a.toZ-src.z),rotation:u*5.6};
      if(callbacks.onProjectileFlight?.(rock,player,old.x,old.z)){
        a.boulderStopped='captured';a.projectile=null;
      } else a.projectile=crossedImpact?null:rock;
    }
   }
   if(crossedImpact&&!a.boulderStopped){
    effect(a.toX,a.toZ,a.r,.36);
    if(Math.hypot(player.x-a.toX,player.z-a.toZ)<=a.r)hit(a,player,damagePlayer);
   }
  } else if(a.kind==='titan-sweep'){
   if(crossedWindup){
    effect(a.fromX,a.fromZ,a.r,.19);
    if(Math.hypot(player.x-a.fromX,player.z-a.fromZ)<=a.r)hit(a,player,damagePlayer);
   }
  } else if(active){
   const q=cap((a.t-a.windup)/(a.release-a.windup)),old=cap((prev-a.windup)/(a.release-a.windup));
   if(a.kind==='titan-fissure'){
    a.x=mix(a.fromX,a.toX,q);a.z=mix(a.fromZ,a.toZ,q);
    if(crossedWindup)effect(a.fromX,a.fromZ,1.1,.18);
    if(!a.blocked&&segmentDistance(player.x,player.z,mix(a.fromX,a.toX,old),mix(a.fromZ,a.toZ,old),a.x,a.z)<=a.width)hit(a,player,damagePlayer);
   } else{
    const bx=e.x,bz=e.z;
    const xx=mix(a.fromX,a.toX,q),zz=mix(a.fromZ,a.toZ,q);
    if(!a.stuck && !tryStep(e,xx-bx,zz-bz))a.stuck=true;
    a.x=e.x;a.z=e.z;
    e.rot=Math.atan2(a.toX-a.fromX,a.toZ-a.fromZ);
    e.moving=a.stuck?0:.95;
    if(!a.stuck&&segmentDistance(player.x,player.z,bx,bz,e.x,e.z)<=a.width)hit(a,player,damagePlayer);
    if(crossedImpact)effect(e.x,e.z,1.35,.20);
   }
  }
  if(a.t>=a.duration) {
   if(attacks.includes(a))attacks.splice(attacks.indexOf(a),1);
   e.titanMove=null;
   e.titanRecoveryDuration=e.titanRecovery=e.titanComboRemaining?.40:.90;
   cue(e,a.kind,'recovery',0);
  }
 }
 function update(e,player,dt,damagePlayer){
  if(e.titanEngaged&&!e.titanReturning&&!valid(e,player)){
   clear(e);e.titanReturning=true;e.aiState='return';
   callbacks.onNotice?.('O Titã está voltando para seu domínio.');
  }
  if(e.titanReturning){
   const d=Math.hypot(e.x-e.homeX,e.z-e.homeZ);
   rotate(e,e.homeX,e.homeZ,dt);
   const returned=d<=.18;
   if(returned){
    e.titanReturning=false;e.titanEngaged=false;e.aiState='patrol';
    e.hp=e.maxHp;e.cracks=0;e.hitFlash=0;e.shellActive=true;e.attackCD=1.35;
   }
   e.moving=mix(e.moving,!returned&&walk(e,e.homeX-e.x,e.homeZ-e.z,Math.min(d,dt*e.speed*1.54))?.92:0,Math.min(1,dt*8));
   e.hopY=mix(e.hopY,.1*e.moving*Math.abs(Math.sin(e.phase)),Math.min(1,dt*9));
   e.phase+=dt*7.5;
   return;
  }
  if(!e.titanEngaged){
   if(dist(player,arena)<TITAN_LEASH.reenter)e.titanEngaged=true;
   else{ e.moving=mix(e.moving,0,Math.min(1,dt*8));e.phase+=dt*2;return; }
  }
  if(e.titanMove){stepAttack(e,player,dt,damagePlayer);return;}
  if(e.titanRecovery>0&&e.attackCD>0){
    e.titanRecovery=Math.max(0,e.titanRecovery-dt);
    cue(e,e.combatMove,'recovery',1-e.titanRecovery/(e.titanRecoveryDuration||1));
    e.moving=mix(e.moving,0,Math.min(1,dt*12));
    e.hopY=mix(e.hopY,0,Math.min(1,dt*10));
    return;
  }
  e.titanRecovery=0;
  const d=dist(e,player);
  if(e.aiState==='windup'&&e.farmSlamRemaining!=null){
   cue(e,'slam','windup',1-e.farmSlamRemaining/(e.aiTimer||1));
   rotate(e,player.x,player.z,dt);
   e.moving=.25;e.phase+=dt*13;
   e.hopY=mix(e.hopY,.35,Math.min(1,dt*4));
   return;
  }
  if(e.aiState==='windup'){
   e.hopY=0;e.aiState='chase';
   return;
  }
  if(e.attackCD<=0&&(callbacks.titanCanAttack?.(e,player)??true)){prepare(e,player);if(e.aiState==='windup')return;}
  if(!e.titanComboRemaining)idleCue(e);else cue(e,e.combatMove,'idle',0,e.comboStep,e.comboLength);
  rotate(e,player.x,player.z,dt);
  const moved=d>2.6&&walk(e,player.x-e.x,player.z-e.z,dt*e.speed*(e.hp<=e.maxHp*.5?1.25:1));
  e.moving=mix(e.moving,moved?.9:0,Math.min(1,dt*8));
  e.hopY=mix(e.hopY,.11*e.moving*Math.abs(Math.sin(e.phase)),Math.min(1,dt*9));
  e.phase+=dt*(moved?7.5:2.4);
 }
 return { attacks, clear, update, valid };
}
