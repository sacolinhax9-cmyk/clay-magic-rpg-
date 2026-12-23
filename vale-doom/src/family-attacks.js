import { blank, crystal, ellipsoid } from './gl.js';
import { mat, TAU } from './math.js';

import { ENCOUNTER_THEMES, signatureFor } from './encounter-signatures.js?v=vale-vivo1';
import { cue,idleCue,canDamage } from './combat-cadence.mjs?v=vale-vivo1';

// Every warning uses the same center and radius as the damage check.
function insideTerritory(e,x,z) {
  const zone=e.zone;
  const limit=e.biomeBoss?zone?.r:zone?.territoryRadius;
  return !Number.isFinite(limit) || !Number.isFinite(zone.x) ||
    Math.hypot(x-zone.x,z-zone.z)<=limit;
}

function clear(world,e,target) {
  const dx=target.x-e.x, dz=target.z-e.z, d=Math.hypot(dx,dz);
  return d<.2 || !world.tracePath(e.x,e.z,dx/d,dz/d,d-.1,{radius:.1}).hitObstacle;
}

export function tryFamilyCast(e, player, world) {
  const family=signatureFor(e);
  if(!family || e.attackCD>0 || e.blocked || e.familyCast ||e.bossCombat||e.darkBladePin||e.doomHeld||
      e.allyTime>0 || e.stun>0 || !e.alive || e.gravityHeld) return false;
  // Preserve the story/tutorial opening, Titan's independent AI, and existing
  // regular attacks. Keep specials in bounds even when the boss sees farther.
  const boss=e.biomeBoss||e.isBoss;
  const dx=player.x-e.x, dz=player.z-e.z, d=Math.hypot(dx,dz);
  if(d>(boss?Math.min(13,e.aggroRange??13):e.attackRange) ||
     !insideTerritory(e,player.x,player.z)) return false;
  e.familyTurn=(e.familyTurn||0)+1;
  if(e.familyTurn%(boss?4:e.kind==='training'?5:3)!==0 || !clear(world,e,player)) return false;
  const angle=Math.atan2(dx,dz),sin=Math.sin(angle),cos=Math.cos(angle);
  const size=boss?1:.81;
  const marks=[];
  for(const [side,forward] of family.points){
    const point={x:player.x+(cos*side+sin*forward)*size,
      z:player.z+(cos*forward-sin*side)*size};
    if(!insideTerritory(e,point.x,point.z) || !clear(world,e,point)) continue;
    if(world.groundHeight && Math.abs(world.groundHeight(point.x,point.z)-
      world.groundHeight(player.x,player.z))>1.9)continue;
    marks.push({...point,at:family.wind+marks.length*family.gap});
  }
  if(!marks.length)return false;
  const end=marks.at(-1).at+.38;
  e.familyCast={family,marks,r:family.r*size,t:0,end,hit:false,boss};
  e.aiState='windup';
  e.rot=angle;
  e.attackCD=end+family.recover;
  cue(e,'family:'+family.id,'windup',0,0,Math.min(3,marks.length));
  return true;
}

export function updateFamilyCast(e,dt,player,damagePlayer,world) {
  const cast=e.familyCast;
  if (!cast) return false;
  if (e.stun>0 || e.allyTime>0 || !e.alive || e.gravityHeld || e.doomHeld || e.darkBladePin || !insideTerritory(e,player.x,player.z) || e.aiState!=='windup') {
    e.familyCast=null;
    e.attackBlend=0;idleCue(e);
    if (e.aiState==='windup') e.aiState='chase';
    return false;
  }
  cast.t+=dt;
  e.moving=0;
  const first=cast.marks[0].at,last=cast.marks.at(-1).at;
  const idx=cast.marks.findLastIndex(m=>cast.t>=m.at);
  const phase=cast.t<first?'windup':cast.t<last+.22?'active':'recovery';
  const progress=phase==='windup'?cast.t/first:phase==='active'?(cast.t-cast.marks[Math.max(0,idx)].at)/Math.max(.18,cast.family.gap):(cast.t-last-.22)/.16;
  cue(e,'family:'+cast.family.id,phase,progress,Math.max(0,Math.min(2,idx)),Math.min(3,cast.marks.length));
  e.attackBlend=phase==='windup'?Math.min(1,cast.t/.28):phase==='active'?.22:0;
  e.hopY*=Math.max(0,1-10*dt);
  e.phase+=dt*3;
  for (const m of cast.marks) {
    if (m.done || cast.t<m.at) continue;
    m.done=true;
    {
      e.strikeBlend=1;
      if(cast.family.mode==='drop' || cast.family.mode==='drive')e.slamSquash=.32;
    }
    if (!cast.hit && (!world.groundHeight || Math.abs(
        world.groundHeight(player.x,player.z)-world.groundHeight(m.x,m.z))<1.6) &&
        canDamage(player,.85) && Math.hypot(player.x-m.x,player.z-m.z)<=cast.r &&
        clear(world,e,player)) {
      cast.hit=true;
      damagePlayer(e.damage*(cast.boss ? .84:.68),m.x,m.z);
    }
  }
  if (cast.t>=cast.end) {
    e.familyCast=null;
    e.attackBlend=0;
    e.familyRecovery=cast.family.recover;
    e.recoveryDuration=e.familyRecovery;
    cue(e,'family:'+cast.family.id,'recovery',0);
    e.aiState='chase';
  }
  return true;
}

// A single small reusable 3D wreath per family. Never cull the hit perimeter.
export function createFamilyFX(renderer,world,H) {
  const cache=new Map();
  function wreath(theme) {
    if (cache.has(theme)) return cache.get(theme);
    const b=blank(), tint=ENCOUNTER_THEMES[theme].tint;
    for (let j=0;j<6;j++) {
      const a=TAU*j/6, x=.88*Math.sin(a), z=.88*Math.cos(a);
      if (theme==='ice' || theme==='ember') {
        crystal(b,x,0,z,theme==='ice' ? .15:.11,tint);
      } else {
        const width=theme==='stone' ? .21:.1;
        ellipsoid(b,x,.09,z,width,theme==='void' ? .19:.09,.09,tint,a,7,4);
      }
    }
    const mesh=renderer.mesh(b);
    cache.set(theme,mesh);
    return mesh;
  }
  return (enemies,detail=true)=>{
    for (const e of enemies) {
      const cast=e.familyCast;
      if (!cast || !e.alive || e.stun>0 || e.allyTime>0) continue;
      const {family,r,t}=cast, {tint}=ENCOUNTER_THEMES[family.theme];
      for (const {x,z,at} of cast.marks) {
        const age=t-at;
        if (age>.33) continue;
        const y=H(x,z)+.09, fade=1-Math.max(0,age)/.33;
        const f=Math.min(1,t/at);
        const warning=family.theme==='stone'||family.theme==='ice'?[.53,.12,.15]:[1,.56,.28];
        renderer.draw(world.groundRingMesh,mat(x,y,z,0,r,1,r),
          {tint:warning,tintAmt:1,alpha:.96*fade,glow:age<0?.10:.31});
        renderer.draw(world.dangerDiscMesh,mat(x,y-.015,z,0,r*f,1,r*f),
          {tint:tint,tintAmt:1,alpha:.35*fade,glow:.23});
        if (!detail) continue;
        const lift=age<0 ? .08*f:.08+.43*Math.sin(fade*Math.PI);
        renderer.draw(wreath(family.theme),mat(x,y+lift,z,t*(family.mode==='arc'?1.35:.48),r,age<0 ? .5:1.7,r),
          {alpha:.84*fade,glow:.22});
      }
    }
  };
}
