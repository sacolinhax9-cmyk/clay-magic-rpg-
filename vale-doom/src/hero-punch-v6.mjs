// Original approved V6 scene (not the later 38-second video replica).
// Samples include its pose-to-pose timing, hand release, foot support and unilateral charge.
// Retarget as relative rotations about each target rig's own bind pivots: no mesh or locomotion replacement.
import {PUNCH_V6_DATA} from './hero-punch-v6-data.mjs';
import {sampleStaffCompatibleLocomotion,overlayStaffOnAuthoredGait,selectStaffGaitKey,preserveStaffLowerDuringFade} from './hero-staff-transfer.js?v=vale-vivo2-fix1';
import {clamp,smooth} from './math.js';
const {names,clips}=PUNCH_V6_DATA;
const STRONG=9;
export const PUNCH_V6=Object.freeze(clips.slice(0,10).map(({quats,times,lift,...meta})=>Object.freeze({...meta,contacts:Object.freeze(meta.contacts.map(c=>Object.freeze(c)))})));
export const PUNCH_V6_STRONG=STRONG;
export const PUNCH_V6_CHARGE_START=.24;
export const PUNCH_V6_CHARGE_FULL=1;
const samples=new Map();
function source(index,charging){
 const n=charging?10:Math.max(0,Math.min(STRONG,Math.trunc(Number(index)||0)));
 if(samples.has(n))return samples.get(n);
 const clip=clips[n],binary=atob(clip.quats),data=new Int16Array(binary.length/2);
 for(let i=0;i<data.length;i++){const bits=binary.charCodeAt(i*2)|(binary.charCodeAt(i*2+1)<<8);data[i]=bits;}
 const ret={times:clip.times,data};
 samples.set(n,ret);return ret;
}
function quaternion(data,a,b,u){
 const q0=data.subarray(a,a+4),q1=data.subarray(b,b+4);
 const dot=q0.reduce((sum,v,i)=>sum+v*q1[i],0)/(32767*32767);
 let A=1-u,B=u;const angle=Math.acos(clamp(Math.abs(dot),0,1)),sin=Math.sin(angle);
 if(sin>1e-5){A=Math.sin(angle*(1-u))/sin;B=Math.sin(angle*u)/sin;}
 if(dot<0)B=-B;
 const q=Array.from(q0,(v,i)=>v*A+q1[i]*B),n=Math.hypot(...q)||1;
 return q.map(v=>v/n);
}
function rotation([x,y,z,w]){
 return [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,0,0,0,1];
}
export function punchV6Frame(index,progress,charging=false){
 const {times,data}=source(index,charging),p=clamp(Number(progress)||0,0,1);
 let lo=0,hi=times.length-1;
 while(hi-lo>1){const mid=(hi+lo)>>1;if(times[mid]<=p)lo=mid;else hi=mid;}
 const t=clamp((p-times[lo])/(times[hi]-times[lo]||1),0,1),stride=names.length*4;
 const out={};
 for(let i=0;i<names.length;i++)out[names[i]]=quaternion(data,lo*stride+i*4,hi*stride+i*4,t);
 return out;
}
export function samplePunchV6Rotations(index,progress,{charging=false}={}){
 return Object.fromEntries(Object.entries(punchV6Frame(index,progress,charging)).map(([name,q])=>[name,rotation(q)]));
}
export function samplePunchV6(rig,index,progress,{charging=false}={}){
 const values=samplePunchV6Rotations(index,progress,{charging});
 return rig.animate(Object.fromEntries(Object.entries(values).filter(([name])=>rig.bones[name]!==undefined).map(([name,m])=>[rig.bones[name],m]))).slice();
}
// Measured V6 airborne clearance for the two actual jumping attacks; no duplicate physical jump.
export function punchV6Lift(player){
 const p=player?.punchV6;if(!p||p.charging||player.gaitAir)return 0;
 const clip=clips[Math.max(0,Math.min(STRONG,Math.trunc(Number(p.index)||0)))],u=clamp(Number(p.progress)||0,0,1);
 if(!clip?.lift)return 0;
 let a=0,b=clip.times.length-1;while(b-a>1){const i=(a+b)>>1;if(clip.times[i]<=u)a=i;else b=i;}
 const t=clamp((u-clip.times[a])/(clip.times[b]-clip.times[a]||1),0,1);
 return (clip.lift[a]+(clip.lift[b]-clip.lift[a])*t)*(1-.65*smooth(.035,.26,player.moving??0));
}
export function punchV6Pose(rig,authored,player,fallbackTime=0){
 const p=player?.punchV6;
 if(!p)return null;
 const palette=samplePunchV6(rig,p.index??0,p.charging?p.power??0:p.progress??0,{charging:!!p.charging});
 // The additive moving layer preserves the approved walk/run step cycle and hip height.
 const weight=player.gaitAir?0:smooth(.035,.26,player.moving??0);
 const key=selectStaffGaitKey(player);
 const gait=weight&&authored?sampleStaffCompatibleLocomotion(authored,key,player,fallbackTime):null;
 return {palette:gait?overlayStaffOnAuthoredGait(rig,palette,gait,weight):palette,gait,weight};
}
export function preservePunchV6Gait(rig,palette,result){
 return result?.gait?preserveStaffLowerDuringFade(rig,palette,result.gait,result.weight):palette;
}
export function applyHeroPunchClip(player,index,progress,charging=false,power=0){
 return {...player,punchV6:{index,progress,charging,power}};
}
