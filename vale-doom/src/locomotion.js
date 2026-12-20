import { clamp, mix, smooth, TAU } from './math.js';

import { ninjaGait } from './ninja-gait-20.js';

const relax = (from, to, rate, dt) => mix(from, to, 1 - Math.exp(-rate * dt));
const cycleDistance = run => mix(1.54, 2.29, run);
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const UPPER_BLEND = .10;

export function updateGait(player, dx, dz, dt, airborne, running, moveMultiplier = 1, runDuration=ninjaGait.run.duration) {
  if (airborne && !player.gaitAir) {
    player.takeoffFrom = takeoffSource(player);
  }
  const distance = Math.hypot(dx, dz);
  const speed = distance / Math.max(dt, 0.0001) / moveMultiplier;
  const turning = wrap(player.rot - (player.gaitYaw ?? player.rot)) / Math.max(dt, .0001);
  player.gaitYaw = player.rot;
  player.gaitTurn = relax(player.gaitTurn || 0, clamp(turning * .063, -.26, .26), 12, dt);
  player.gaitHeading = relax(player.gaitHeading || 0, speed > .12 ?
    clamp(wrap(Math.atan2(dx,dz) - player.rot), -1.4, 1.4) : 0, 15, dt);
  const moveTarget = smooth(0, 2.9, speed);
  player.moving = relax(player.moving, moveTarget, moveTarget > player.moving ? 17 : 12, dt);
  player.gaitRun = relax(player.gaitRun, running ? smooth(2.4, 5.3, speed) : 0, 8, dt);
  const justLanded = player.gaitAir && !airborne;
  if (justLanded) {
    player.landAge = 0;
    player.landImpact = clamp(-(player.gaitLastVy ?? -5) / 6.3, .28, 1.15);
    player.landFrom = landingSource(player,player.gaitLastVy??0);
  } else player.landAge = (player.landAge ?? 1) + dt;
  if (airborne || player.landAge >= .10) player.landFrom = null;
  player.land = Math.max(0, 1 - player.landAge / .24);
  player.gaitAirAge = airborne ? (player.gaitAir ? (player.gaitAirAge || 0) + dt : dt) : 0;
  if (!airborne || player.gaitAirAge >= UPPER_BLEND) player.takeoffFrom = null;
  player.gaitLastVy = player.vy;
  player.gaitAir = airborne;
  if (!airborne) {
    player.phase = (player.phase + distance * TAU / cycleDistance(player.gaitRun)) % TAU;
    if (distance > .01 * dt) {
      // The previous distance-driven phase is retained for procedural poses.
      // Imported loops use the authored seconds per cycle, not movement speed.
      const runWeight = smooth(.10,.86,player.gaitRun);
      const cyclesPerSecond = mix(1/ninjaGait.walk.duration,1/runDuration,runWeight);
      player.importedGaitPhase = ((player.importedGaitPhase ?? 0) + dt * TAU * cyclesPerSecond) % TAU;
    }
  }
}

function upperSource({pitch,yaw,roll,cape,arms}) {
  return {pitch,yaw,roll,cape,arms};
}

export function takeoffSource(player) {
  const grounded = nexusMotion({...player,gaitAir:false,takeoffFrom:null});
  return {left:grounded.left,right:grounded.right,...upperSource(grounded)};
}

// Copy only local visual channels; gameplay and animation timing stay intact.
export function landingSource(player,vy) {
  const last = nexusMotion({...player,gaitAir:true,vy});
  return {left:last.left,right:last.right,...upperSource(last)};
}

export function bodyMotion(p) {
  const run = p.gaitRun || 0;
  const air = p.gaitAir ? 1 : 0;
  const takeoff = air * (1 - smooth(0, .15, p.gaitAirAge ?? .16));
  const rise = air * smooth(-.9, 5.9, p.vy || 0);
  const reach = air * smooth(.7, 5.3, -(p.vy || 0));
  const fall = air - rise;
  const land = p.land || 0;
  const t = p.landAge ?? (1 - land) * .24;
  const squash = land > 0 ? smooth(-.012, .062, t) * (1 - smooth(.062, .205, t)) * (p.landImpact ?? 1) : 0;
  const spring = land > 0 ? smooth(.13, .185, t) * (1 - smooth(.185, .24, t)) : 0;
  const ground = (p.moving || 0) * (1 - air);
  return {run,air,rise,reach,fall,takeoff,land,squash,spring,ground,
    step:Math.sin(p.phase)*ground,crest:Math.cos(p.phase)*ground};
}

const restingTorso = Object.freeze({yaw:0,roll:0,pitch:0,lateral:0,shoulder:0,weight:0});

// Torso follows distance-driven stride rather than wall-clock time. Weight
// passes over the supporting hip, then ribs and shoulders follow a beat later.
// This layer never enters the leg solver or changes the world-space root.
export function walkTorso(p) {
  const phase=p.phase??0;
  const landing=p.landFrom?smooth(0,.10,p.landAge??0):1;
  const weight=(p.gaitAir?0:1)*smooth(.03,.74,p.moving??0)*
    (1-smooth(.14,.84,p.gaitRun??0))*(1-(pivotPose(p)?.weight??0))*landing;
  if(weight<1e-5)return restingTorso;
  const transfer=Math.cos(phase-.24);
  const counter=Math.sin(phase-.30);
  return {
    yaw:.155*counter*weight,
    roll:-.077*Math.cos(phase-.50)*weight,
    pitch:(.030*Math.cos(phase*2-.40)+.012*Math.cos(phase-.30))*weight,
    lateral:-.044*transfer*weight,
    shoulder:-.105*Math.sin(phase-.82)*weight,
    weight,
  };
}

// A stance travels backwards at constant speed relative to the body. The
// airborne foot clears the ground, catches up and arrives heel first.
export function groundStep(phase, run, weight = 1) {
  const normalized = phase / TAU + .25;
  const t = normalized - Math.floor(normalized);
  const stride = cycleDistance(run);
  const stance = mix(.58,.48,run);
  const half = stride * stance * .5;
  if (t < stance) return {
    forward:(half-stride*t)*weight,
    lift:0,
    toe: (Math.pow(t/stance,6)*.19-Math.pow(1-t/stance,7)*.17)*weight,
    planted:true
  };
  const s = (t-stance)/(1-stance);
  // Hermite uses the stance velocity at both ends, avoiding a jerk on contact.
  const easing = s*s*(3-2*s);
  const tangent = s*(1-s)*(1-2*s);
  return {
    forward:(mix(-half,half,easing)-stride*(1-stance)*tangent)*weight,
    lift:Math.pow(Math.sin(s*Math.PI),1.35)*mix(.115,.245,run)*weight,
    toe:mix(.19,-.17,s)*weight,
    planted:false
  };
}

export function nexusMotion(p, time = 0) {
  const gait = bodyMotion(p);
  const {run,air,rise,reach,takeoff,squash,spring,ground,step} = gait;
  const pivot = pivotPose(p);
  const turn = (p.gaitTurn || 0)*ground;
  const heading = p.gaitHeading || 0;
  const lead = Math.cos(p.phase) >= 0 ? 1 : -1;
  const landing = !air && p.landFrom && !pivot ? smooth(0,.10,p.landAge??0) : 1;
  // Carry only the pose: the contact state and impact still use the original
  // grounded/airborne flags and authored timing.
  const upperFrom=air?p.takeoffFrom:p.landFrom;
  const upperBlend=air&&upperFrom?smooth(0,UPPER_BLEND,p.gaitAirAge??0):landing;
  const upper=(channel,target)=>upperFrom?.[channel]==null||upperBlend===1
    ?target:mix(upperFrom[channel],target,upperBlend);
  const foot = side => {
    const phase = p.phase + (side > 0 ? Math.PI : 0);
    const walk = groundStep(phase,run,ground);
    const tuck = air*(1-reach);
    const forward = walk.forward*Math.cos(heading) + air*(.075*reach-.02) + side*lead*(.165*rise+.075*tuck);
    const pose = {
      forward, lateral:walk.forward*Math.sin(heading)*.55,
      lift:walk.lift + (.105+.105*rise-.065*takeoff)*tuck + side*lead*.092*rise + .024*reach,
      toe:walk.toe + air*(.20*takeoff+.14*tuck-.13*reach),
      planted:air===0&&walk.planted,
    };
    if(pivot){
      const planted=side===pivot.side;
      const k=pivot.weight;
      pose.forward=mix(pose.forward,planted?pivot.forward:.24*pivot.push-.10,k);
      pose.lateral=mix(pose.lateral,planted?pivot.lateral:side*.08,k);
      pose.lift=mix(pose.lift,planted?0:.14+.07*pivot.strength,k);
      pose.toe=mix(pose.toe,planted?0:-.21,k);
      if(k>.5)pose.planted=planted;
    }
    const takeoffFoot=air&&upperBlend<1&&(side<0?upperFrom.left:upperFrom.right);
    if(takeoffFoot){
      pose.forward=mix(takeoffFoot.forward,pose.forward,upperBlend);
      pose.lateral=mix(takeoffFoot.lateral,pose.lateral,upperBlend);
      pose.lift=mix(takeoffFoot.lift,pose.lift,upperBlend);
      pose.toe=mix(takeoffFoot.toe,pose.toe,upperBlend);
    }
    if(landing<1){
      const from=side<0?p.landFrom.left:p.landFrom.right;
      pose.forward=mix(from.forward,pose.forward,landing);
      pose.lateral=mix(from.lateral,pose.lateral,landing);
      pose.toe=mix(from.toe,pose.toe,landing);
      // Landing must make contact rather than carry airborne lift onto the floor.
      if(!pose.planted)pose.lift*=landing;
    }
    // Sample only the visual boot contact, never the physics or player root.
    if(pose.planted&&p.poseGround){
      const x=side*.15+pose.lateral, z=pose.forward, c=Math.cos(p.rot),s=Math.sin(p.rot);
      const floor=p.poseGround(p.x+x*c+z*s,p.z-x*s+z*c,p.y);
      const relief=clamp(floor-p.y,-.105,.13);
      pose.lift+=relief*Math.max(ground,pivot?.weight||0);
    }
    return pose;
  };
  const double = Math.cos(p.phase*2);
  return {...gait,left:foot(-1),right:foot(1),
    pivot: pivot?.weight || 0,
    bob:-.095*(pivot?.brake||0)+.026*(pivot?.push||0)+ground*(.016+.029*double)*(1+.34*run)-.117*squash+.019*spring+.031*rise,
    pitch:upper('pitch',-.075*(p.motionRecoil||0)-.19*(pivot?.brake||0)+.24*(pivot?.push||0)+ground*(.075+.14*run)-.15*rise+.13*reach+.21*squash),
    yaw:upper('yaw',.095*step+turn*.56),
    roll:upper('roll',.06*(p.motionRecoil||0)+(pivot?.sign||0)*.16*(pivot?.weight||0)+.049*step-turn*.82),
    cape:upper('cape',-.21-.48*run*ground-.30*reach+.18*rise+.076*Math.sin(p.phase-.85)*ground),
    head:-.057*Math.sin(p.phase-.38)*ground+turn*.5+.016*Math.sin(time*2.2),
    arms:upper('arms',Math.sin(p.phase+.17)*ground),
  };
}

// Deform reconstructed meshes at the waist while preserving the planted boots.
export const waistShader = `
vec3 waistRotate(vec3 q,vec3 turn) {
  vec3 axis=turn;
  vec3 v=cross(axis,q);
  return q+v+.5*cross(axis,v);
}
vec3 waistPose(vec3 p, vec4 body, float w) {
  return waistRotate(p-vec3(0.,.30,0.),body.xyz*w)+vec3(0.,.30+body.w*w,0.);
}
`;

const PIVOT_TIME=.23;
const BRAKE_TIME=.055;
export function updatePivot(p, x, z, dt, allowed=true, moveMultiplier=1) {
  const intent=Math.hypot(x,z), velocity=Math.hypot(p.vx,p.vz);
  if(!allowed || p.gaitAir || intent<.24) {
    p.pivot=null;
    return null;
  }
  const facing=Math.atan2(x,z);
  const alignment=velocity>0?(p.vx*x+p.vz*z)/(intent*velocity):1;
  if(p.pivot) {
    p.pivot.age+=dt;
    if(p.pivot.age>=PIVOT_TIME || Math.abs(wrap(facing-p.pivot.target))>.85) p.pivot=null;
  } else if(intent>.42 && velocity>1.48*moveMultiplier && alignment<-.78 &&
    Math.cos(facing-p.rot)<-.55) {
    const angle=wrap(facing-p.rot);
    const sign=Math.abs(angle)>3.115 ? (Math.sin(p.phase)>=0?1:-1) : Math.sign(angle);
    const m=nexusMotion(p);
    const side=m.left.planted===m.right.planted ? (m.left.forward>m.right.forward?-1:1) : (m.left.planted?-1:1);
    const foot=side<0?m.left:m.right;
    const fore=clamp(foot.forward+.10,-.20,.35);
    const across=side*.15+foot.lateral;
    const s=Math.sin(p.rot),c=Math.cos(p.rot);
    p.pivot={age:0,side,sign,target:facing,strength:smooth(1.25,5.25,velocity/moveMultiplier),
      x:p.x+across*c+fore*s,z:p.z-across*s+fore*c};
  }
  const pivot=p.pivot;
  if(!pivot)return null;
  const diff=wrap(facing-p.rot);
  // Choose a stable side for the ambiguous 180° rotation.
  const turn=Math.abs(diff)>3.115?Math.abs(diff)*pivot.sign:diff;
  return {
    acceleration:pivot.age<BRAKE_TIME?0:mix(.65,1,smooth(BRAKE_TIME,.125,pivot.age)),
    speedResponse:1-Math.exp(-dt*(pivot.age<BRAKE_TIME?32:18)),
    rotation:turn*(1-Math.exp(-dt*(pivot.age<BRAKE_TIME?3:23))),
  };
}

function pivotPose(p) {
  if(!p.pivot || p.gaitAir)return null;
  const a=p.pivot.age, s=Math.sin(p.rot),c=Math.cos(p.rot);
  const dx=p.pivot.x-p.x, dz=p.pivot.z-p.z;
  return {
    ...p.pivot,
    weight:smooth(0,.045,a)*(1-smooth(.134,PIVOT_TIME,a)),
    brake:smooth(0,.053,a)*(1-smooth(.065,.17,a)),
    push:smooth(.065,.13,a)*(1-smooth(.154,PIVOT_TIME,a)),
    forward:clamp(dx*s+dz*c,-.41,.41),
    lateral:clamp(dx*c-dz*s-p.pivot.side*.15,-.31,.31)
  };
}
