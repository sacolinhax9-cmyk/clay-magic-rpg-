// Retargeted from private staff lab 696ee1f, with gameplay phase adapter.
import {staffPose,timing} from './hero-staff-motion.js';
import {locomotion,rig} from './hero-staff-gait-data.js';
import {ninjaGait} from './ninja-gait-20.js';
import {MELEE_CONTACT} from './melee-pose.js';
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
const minus=(a,b)=>a.map((x,i)=>x-b[i]);
const euler=m=>[Math.atan2(-m[9],m[10]),Math.asin(clamp(m[8],-1,1)),Math.atan2(-m[4],m[0])];
const rootOf=m=>m.slice(12,15);
function ninjaPose(clip,t,angle,hero,runBlend){
 if(clip==='strike'||clip==='cast')return staffPose(hero,clip,t,angle);
 let sample=locomotionAt(clip,t);
 if(runBlend!==undefined){
  const phase=t/packs[clip].duration;
  sample=combineLocomotion(locomotionAt('walk',phase*packs.walk.duration),locomotionAt('run',phase*packs.run.duration),runBlend);
 }
 const rotation=locomotionMatrices(sample);
 const bind=rig;
 const rotations=Object.fromEntries([...rotation].map(([id,m])=>[map[id],m]));
 const bones=[],base=[];
 function joint(i,dynamic){
  const list=dynamic?bones:base;if(list[i])return list[i];
  const [,parent,x,y,z]=bind[i],a=mat(x,y+(dynamic&&i===1?sample.frame[1]:0),z);
  const b=dynamic&&rotation.has(i)?mul(a,rotation.get(i)):a;
  return list[i]=parent>=0?mul(joint(parent,dynamic),b):b;
 }
 const delta=i=>minus(rootOf(joint(i,true)),rootOf(joint(i,false)));
 const points=(foot,toe)=>[-.092,.119].map(z=>joint(foot,true)[13]+z*joint(foot,true)[9]-.052*joint(foot,true)[5]).concat(joint(toe,true)[13]-.03);
 const sole=Math.min(...points(12,20),...points(15,21));
 const rest=Math.min(joint(20,false)[13]-.03,joint(21,false)[13]-.03);
 function foot(i){
  const [x,y,z]=delta(i),toe=euler(joint(i,true))[0];
  return {forward:clamp(z*.98,-.42,.42),lift:clamp((y-sole+rest)*.88,0,.43),lateral:x*.48,toe:clamp(toe,-.65,.65),planted:y-sole+rest<.026};
 }
 const left=foot(15),right=foot(12);
 const hips=euler(rotation.get(1)),spine=euler(rotation.get(30)),chest=euler(joint(2,true));
 const arms=[7,4].map((i,k)=>{
  const [x,y,z]=minus(delta(i+2),delta(i)), [a,b,c]=euler(rotation.get(i));
  return {x,y,z,pitch:clamp(.55*a-.65*z,-.54,.54), yaw:clamp(.35*b,-.30,.30), roll:clamp(.42*c+.20*x,-.35,.35)};
 });
 const y=sample.ground*.83,air=y>.015,run=runBlend??(clip==='run'?1:0),ground=clip==='jump'?0:1;
 return {x:sample.frame[0]*.65,y,z:sample.frame[2]*.48,rot:angle,moving:ground,gaitRun:run,gaitAir:air,gaitAirAge:t,land:0,phase:0,hitFlash:0,invuln:0,
  ninja:{clip,rotations,isStaff:false,bob:sample.frame[1]*.55,arms,spine,chest, hips,
   motion:{left,right,run,ground,air,pivot:0,cape:0,rise:0,squash:0,reach:0,spring:0,pitch:chest[0]*.63,yaw:chest[1]*.67,roll:chest[2]*.58,bob:sample.frame[1]*.64}}};
}

const heroes=new Set(['mage','cogumela','nexus']);
const skills=new Set(['spell','dash','exile','ultimate']);
function staffAt(progress,release,fire,end){
 progress=clamp(Number(progress)||0,0,1);
 if(release<=0)return fire+(end-fire)*progress;
 if(release>=1)return fire*progress;
 return progress<release?fire*progress/release:fire+(end-fire)*(progress-release)/(1-release);
}
// Preserve player physics. releaseAt is action progress, not seconds.
export function applyHeroStaffClip(p,time,id,progress,hero,releaseAt){
 if(!heroes.has(hero))return p;
 if(id==='melee'||skills.has(id)){
  const clip=id==='melee'?'strike':'cast',[end,fire]=timing[hero][clip];
  const t=staffAt(progress,releaseAt??(id==='melee'?MELEE_CONTACT:0),fire,end);
  return {...p,ninja:staffPose(hero,clip,t,p.rot).ninja};
 }
 if(id&&id!=='walk'&&id!=='run'&&id!=='jump')return p;
 let clip,t,runBlend;
 if(id==='jump'||p.gaitAir||(p.landAge>=0&&p.landAge<.22&&p.land>0)){
  clip='jump';
  t=p.gaitAir?(p.vy>=0?clamp((p.gaitAirAge||0)*1.35,0,.48):clamp(.52+Math.max(0,-(p.vy||0))*.055,.52,.76)):.76+clamp(p.landAge||0,0,.21)*2;
 }else if(id==='walk'||id==='run'||p.moving>.045){
  clip=id==='run'||(id!=='walk'&&p.gaitRun>.52)?'run':'walk';
  const phase=p.importedGaitPhase??p.phase;
  t=Number.isFinite(phase)?phase*packs[clip].duration/(2*Math.PI):Math.max(0,time||0);
  if(!id)runBlend=smooth(.10,.86,p.gaitRun??0);
 }else return p;
 const ninja=ninjaPose(clip,t,p.rot,hero,runBlend).ninja;
 ninja.motion.air=!!p.gaitAir;
 return {...p,ninja};
}
export {locomotionAt,combineLocomotion,locomotionMatrices,map as labJointNames};
