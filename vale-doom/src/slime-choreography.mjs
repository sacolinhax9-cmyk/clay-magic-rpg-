import {sampleBlenderSlime,sampleBlenderSlimeIdle} from './blender-combat-runtime.mjs?v=vale-vivo3';
const cap=x=>Math.max(0,Math.min(1,Number(x)||0));
const smooth=(a,b,x)=>{const t=cap((x-a)/(b-a));return t*t*(3-2*t);};
const qm=(a,b)=>[
 a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],
 a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
 a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],
 a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
// Visual elasticity layers on the original animation. No shift of contact,
// navigation, launch/land time or damage. Scale remains positive, the lowest
// point stays pinned to floor via the original bottom-origin GLB.
export function slimeChoreography(native,e,launch,land,end){
 if(e.dying||e.stun>0||e.darkBladePin||e.gravityHeld )return native;
 if(!e.slimeHopping){const a=sampleBlenderSlimeIdle(e);return a?{...native,s:native.s.map((v,i)=>v*a.scale[i])}:native;}
 const t=Math.max(0,Math.min(end,Number(e.slimeT)||0)),attack=!!e.slimeAttack;
 const authored=sampleBlenderSlime(t,end);
 if(authored){
  // Contact at the original launch/land frames: no root translation or
  // collision drift. Only the Blender-authored squash and angular follow.
  if(Math.abs(t-launch)<1e-6||Math.abs(t-land)<1e-6)return native;
  const force=attack?1:.65,[pitch,yaw,roll]=authored.angles.map(x=>x*force);
  const sx=Math.sin(pitch/2),cx=Math.cos(pitch/2),sz=Math.sin(roll/2),cz=Math.cos(roll/2);
  const q=qm(native.q,[sx*cz,sx*sz,cx*sz,cx*cz]),mag=Math.hypot(...q)||1;
  return {...native,q:q.map(v=>v/mag),s:native.s.map((v,i)=>v*(1+(authored.scale[i]-1)*force))};
 }
 let squash=0,stretch=0,pitch=0,roll=0;
 if(t<launch){
   squash=(attack?.13:.075)*smooth(0,launch*.72,t)*(1-smooth(launch*.80,launch,t));
   pitch=(attack?-.10:-.055)*Math.sin(Math.PI*t/launch);
 }else if(t<land){
   const p=cap((t-launch)/(land-launch));
   stretch=(attack?.16:.08)*Math.sin(Math.PI*p);
   pitch=(attack?.14:.07)*Math.sin(Math.PI*2*p);
 }else{
   const p=cap((t-land)/(end-land));
   squash=(attack?.12:.07)*Math.sin(Math.PI*p)*(1-.37*p);
   roll=(e.id%2?1:-1)*.10*Math.sin(Math.PI*2*p)*(1-p);
 }
 const up=1+stretch-squash,side=1+.48*(squash-stretch);
 // Keep attack floor contact at the native translation; avoid sinking by
 // using no supplementary translation or roll at the collision instant.
 const q=qm(native.q,[Math.sin(pitch*.5)*Math.cos(roll*.5),Math.sin(pitch*.5)*Math.sin(roll*.5),Math.cos(pitch*.5)*Math.sin(roll*.5),Math.cos(pitch*.5)*Math.cos(roll*.5)]);
 const mag=Math.hypot(...q)||1;
 return {...native,q:q.map(x=>x/mag),s:[native.s[0]*side,native.s[1]*up,native.s[2]*side]};
}
