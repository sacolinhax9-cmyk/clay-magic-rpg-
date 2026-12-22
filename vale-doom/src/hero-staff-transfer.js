import {sampleRpgGround} from './rpg-motion.mjs?v=locomocao63-raildo4';
// Retargeted from private staff lab 696ee1f, with gameplay phase adapter.
import {staffPose,timing} from './hero-staff-motion.js';
import {locomotion} from './hero-staff-gait-data.js';
import {ninjaGait} from './ninja-gait-20.js';
import { dualStaffClip, sampleDualStaff } from './bastao-duplo-retarget.mjs';
import { mat, mul, smooth, clamp } from './math.js';
 const packs={...locomotion,...ninjaGait};
 function locomotionAt(mode,elapsed){
  if(!packs||!['walk','run','jump'].includes(mode))return null;
  function playback(pack,t){
   const f=Math.max(0,Math.min(1,t/pack.duration))*(pack.frames.length-1),a=Math.floor(f),u=f-a,b=Math.min(a+1,pack.frames.length-1);
   const A=pack.frames[a],B=pack.frames[b];
   return combineLocomotion({joints:pack.joints,frame:A,ground:pack.ground[a]},{joints:pack.joints,frame:B,ground:pack.ground[b]},u);
  }
  if(mode!=='jump'){
   const p=packs[mode], loop=(elapsed/p.duration%1+1)%1;
   return playback(p,loop*p.duration);
  }
  const t=Math.max(0,elapsed),S=(a,b)=>smooth(a,b,t);
  const take=playback(packs.takeoff,Math.min(.58,t));
  const air=playback(packs.air,.22+Math.max(0,Math.min(.54,t-.42))*.98);
  const land=playback(packs.land,Math.max(0,t-.75));
  let out=combineLocomotion(take,air,S(.43,.60));
  out=combineLocomotion(out,land,S(.70,.88));
  // Jump_Loop is an in-air pose held in place. Set its preview height separately.
  const trajectory=.44*S(.13,.40)*(1-S(.41,.81));
  out.ground=Math.max(out.ground*(1-S(.42,.62)),trajectory);
  return out;
 }
 function combineLocomotion(a,b,w){
  if(w<=0)return a;if(w>=1)return b;
  const f=a.frame.map((x,i)=>x*(1-w)+b.frame[i]*w);
  for(let i=3;i<f.length;i+=4){
   let d=0;for(let j=0;j<4;j++)d+=a.frame[i+j]*b.frame[i+j];
   if(d<0)for(let j=0;j<4;j++)f[i+j]=a.frame[i+j]*(1-w)-b.frame[i+j]*w;
  }
  return {joints:a.joints,frame:f,ground:a.ground*(1-w)+b.ground*w};
 }
 function locomotionMatrices(clip){
  const map=new Map();
  for(let i=0;i<clip.joints.length;i++){
   const q=clip.frame.slice(3+i*4,7+i*4),n=Math.hypot(...q),[x,y,z,w]=q.map(v=>v/n);
   map.set(clip.joints[i],[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,0,0,0,1]);
  }
  return map;
 }

const map={1:'Hips',2:'Spine2',3:'Head',4:'LeftArm',5:'LeftForeArm',6:'LeftHand',7:'RightArm',8:'RightForeArm',9:'RightHand',10:'LeftUpLeg',11:'LeftLeg',12:'LeftFoot',13:'RightUpLeg',14:'RightLeg',15:'RightFoot',18:'LeftShoulder',19:'RightShoulder',20:'LeftToeBase',21:'RightToeBase',30:'Spine',31:'Spine1',32:'Neck'};
const heroes=new Set(['mage','cogumela','nexus']);
const skills=new Set(['spell','dash','exile','ultimate']);
// The shipped Mago and Cogumela carry props on the left; new imported
// sockets can explicitly select a different side without replacing the prop.
export const dualStaffGrip=(hero,p)=>p?.staffGripSide==='right'?'right':
 p?.staffGripSide==='left'?'left':(heroes.has(hero)?'left':'right');
export const HERO_STAFF_MELEE=Object.freeze({
 duration:dualStaffClip.duration,
 contacts:Object.freeze(dualStaffClip.contacts.map(c=>Object.freeze({
   phase:c.phase, time:c.time, progress:c.time/dualStaffClip.duration
 })))
});
const legJoint=/^(Hips|(?:Left|Right)(?:UpLeg|Leg|Foot|Toe.*))$/;
const isLegJoint=name=>legJoint.test(name);
function matrixQuat(m){
 const t=m[0]+m[5]+m[10];let x,y,z,w,k;
 if(t>0){k=2*Math.sqrt(1+t);w=k/4;x=(m[6]-m[9])/k;y=(m[8]-m[2])/k;z=(m[1]-m[4])/k;}
 else if(m[0]>m[5]&&m[0]>m[10]){k=2*Math.sqrt(1+m[0]-m[5]-m[10]);x=k/4;y=(m[4]+m[1])/k;z=(m[8]+m[2])/k;w=(m[6]-m[9])/k;}
 else if(m[5]>m[10]){k=2*Math.sqrt(1+m[5]-m[0]-m[10]);y=k/4;x=(m[4]+m[1])/k;z=(m[9]+m[6])/k;w=(m[8]-m[2])/k;}
 else{k=2*Math.sqrt(1+m[10]-m[0]-m[5]);z=k/4;x=(m[8]+m[2])/k;y=(m[9]+m[6])/k;w=(m[1]-m[4])/k;}
 const n=Math.hypot(x,y,z,w)||1;
 return [x/n,y/n,z/n,w/n];
}
function quatMatrix([x,y,z,w],t){
 return [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,...t,1];
}
function blendMatrix(a,b,u){
 if(u<=0)return a;if(u>=1)return b;
 const qa=matrixQuat(a),qb=matrixQuat(b),sgn=qa.reduce((s,q,i)=>s+q*qb[i],0)<0?-1:1;
 const q=qa.map((v,i)=>v*(1-u)+qb[i]*u*sgn),n=Math.hypot(...q)||1;
 return quatMatrix(q.map(v=>v/n),[12,13,14].map(i=>a[i]+(b[i]-a[i])*u));
}
// Walk/run are sampled with the existing locomotion phase, never the attack clock.
export function staffMovementLayer(p,time=0){
 const weight=p?.gaitAir?0:smooth(.033,.13,p?.moving??0);
 if(weight<=0)return null;
 const phase=p.importedGaitPhase??p.phase;
 const run=smooth(.10,.86,p.gaitRun??0);
 return {weight,run,phase};
}
// Use the in-game GLB's exact authored cycle and phase both before and during attacks.
export function sampleStaffCompatibleLocomotion(authored,key,player,fallbackTime=0){
 const rpg=sampleRpgGround(authored,key,player,fallbackTime);
 if(rpg)return rpg;
 if(!authored?.clips.has(key))return null;
 const phase=player.importedGaitPhase??player.phase;
 const t=(key==='walk'||key==='run')&&Number.isFinite(phase)?
   phase*authored.clips.get(key).duration/(2*Math.PI):fallbackTime;
 return authored.sample(key,t);
}
// Game skin palettes use affine matrices (3x3 may contain source scale).
function inverseAffine(m){
 const [a,d,g,,b,e,h,,c,f,i]=m;
 const A=e*i-f*h,B=c*h-b*i,C=b*f-c*e,D=f*g-d*i,E=a*i-c*g,F=c*d-a*f,G=d*h-e*g,H=b*g-a*h,I=a*e-b*d;
 const det=a*A+b*D+c*G;
 if(Math.abs(det)<1e-9)return null;
 const r=[A/det,D/det,G/det,0,B/det,E/det,H/det,0,C/det,F/det,I/det,0,0,0,0,1];
 for(let k=0;k<3;k++)r[12+k]=-(r[k]*m[12]+r[k+4]*m[13]+r[k+8]*m[14]);
 return r;
}
const lowerIds=rig=>new Set(Object.entries(rig.bones).filter(([name])=>isLegJoint(name)).map(([,id])=>id));
export function overlayStaffOnAuthoredGait(rig,attack,gait,weight){
 if(!gait||!weight)return attack;
 const i=rig.bones.Hips, inv=inverseAffine(attack[i]);
 const current=weight>=1?gait[i]:blendMatrix(attack[i],gait[i],weight);
 const correction=inv?mul(current,inv):null, lower=lowerIds(rig);
 return attack.map((m,j)=>lower.has(j)?blendMatrix(m,gait[j],weight):(correction?mul(correction,m):m));
}
export function preserveStaffLowerDuringFade(rig,visual,gait,weight){
 if(!gait||!weight)return visual;
 for(const i of lowerIds(rig))visual[i]=blendMatrix(visual[i],gait[i],weight);
 return visual;
}
export function selectStaffGaitKey(player){
 return (player.gaitRun??0)>.52||player.ninja?.clip==='run'?'run':'walk';
}
function dualStrikePose(hero,t,angle,grip,layer=null){
 const legacy=staffPose(hero,'strike', t/timingScale(hero),angle);
 const progress=t/dualStaffClip.duration;
 const footHint=legacy.ninja.motion;
 const upper=sampleDualStaff(t,{mirror:grip==='left'});
 return {...legacy,ninja:{...legacy.ninja,rotations:upper,
  fire:HERO_STAFF_MELEE.contacts[0].time,
  dualStaff:true,staffGrip:grip,staffElapsed:t,staffProgress:progress,contacts:HERO_STAFF_MELEE.contacts,
  gaitLayer:layer?{weight:layer.weight,run:layer.run,phase:layer.phase,attackRotations:upper}:null,
  motion:{...footHint,bob:0}
 }};
}
function timingScale(hero){return dualStaffClip.duration/timing[hero].strike[0];}
function staffAt(progress,release,fire,end){
 progress=clamp(Number(progress)||0,0,1);
 if(release<=0)return fire+(end-fire)*progress;
 if(release>=1)return fire*progress;
 return progress<release?fire*progress/release:fire+(end-fire)*(progress-release)/(1-release);
}
// Preserve player physics. releaseAt is action progress, not seconds.
export function applyHeroStaffClip(p,time,id,progress,hero,releaseAt){
 if(!heroes.has(hero))return p;
 if(id==='melee'){
  const t=clamp(Number(progress)||0,0,1)*dualStaffClip.duration;
  return {...p,ninja:dualStrikePose(hero,t,p.rot,dualStaffGrip(hero,p),staffMovementLayer(p,time)).ninja};
 }
 if(skills.has(id)){
  const [end,fire]=timing[hero].cast;
  const t=staffAt(progress,releaseAt??0,fire,end);
  return {...p,ninja:staffPose(hero,'cast',t,p.rot).ninja};
 }
 return p;

}
export {locomotionAt,combineLocomotion,locomotionMatrices,map as labJointNames};
