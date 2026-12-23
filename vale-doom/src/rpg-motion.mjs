// Preserve the player's approved Raildo run; only left/right use side bakes.
import {motionTime} from './raildo-v11.js?v=63-run4';
import {classifyDirectionalRun} from './corrida-direcional.mjs?v=vale-vivo2-fix1';
import {directionData} from './raildo-directions-data.mjs?v=vale-vivo2';
const stride={walk:3.45*23/30,run:6.2*22/30};
const heights={mago:1.72,maga:1.72,nexus:1.62,cogumela:1.70};
const alias={mage:'mago',energia:'maga',nexus:'nexus',cogumela:'cogumela',cogumella:'cogumela',mago:'mago',maga:'maga'};
export function advanceRpgGait(p,hero,{dx,dz,dt,inAir,blocked=false,sprint,facingYaw}){
 const state=p.rpgGait??={phase:0};
 if(inAir||blocked||dt<=0){state.direction=null;return state;}
 const key=p.gaitRun>.52?'run':'walk',distance=Math.hypot(dx,dz);
 let rig=alias[hero];
 const direction=key==='run'&&sprint&&Number.isFinite(facingYaw)&&rig&&distance>1e-6?classifyDirectionalRun(dx,dz,facingYaw,state.direction):null;
 const directional=direction==='left'||direction==='right';
 if(directional){
  if(direction!==state.direction){
   state.fromDirection=state.direction;state.direction=direction;state.directionAge=0;
  }
  state.directionAge+=dt;
  const clip=directionData[rig][direction];
  state.stride=clip.stride*heights[rig];
  state.hero=rig;
 }else if(!directional){state.direction=null;state.fromDirection=null;state.stride=null;}
 state.phase=(state.phase+distance/(state.direction&&state.stride||stride[key]))%1;
 state.speed=distance/dt;state.key=key;
 return state;
}
function matrix(x,y,z,w,t){
 return [(1-2*(y*y+z*z)),2*(x*y+z*w),2*(x*z-y*w),0,
  2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,
  2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,...t,1];
}
export function directionPose(authored,base,state){
 const conf=directionData[state.hero], clip=conf?.[state.direction];
 if(!authored.jointNames||!clip)return base;
 const p=state.phase*(clip.samples.length-1),i=Math.floor(p),f=p-i;
 const sample=(clip,q)=>clip.samples[i][q]*(1-f)+clip.samples[Math.min(i+1,clip.samples.length-1)][q]*f;
 const before=conf[state.fromDirection],fade=before?Math.min(1,(state.directionAge||0)/.09):1;
 let drop=sample(clip,0);if(fade<1)drop=sample(before,0)*(1-fade)+drop*fade;
 const corrected=base.map(m=>{const q=m.slice();q[13]-=drop;return q});
 for(let j=0;j<clip.bones.length;j++){
  const at=authored.jointNames.indexOf(clip.bones[j]);if(at<0)continue;
  const b=j*7+1;
  function fetch(c){
   const a=c.samples[i],d=c.samples[Math.min(i+1,c.samples.length-1)];
   const flip=a.slice(b,b+4).reduce((n,x,l)=>n+x*d[b+l],0)<0?-1:1;
   return Array.from({length:7},(_,l)=>a[b+l]*(1-f)+d[b+l]*f*(l<4?flip:1));
  }
  const w=fetch(clip);
  if(fade<1){
   const v=fetch(before),sgn=w.slice(0,4).reduce((n,x,k)=>n+x*v[k],0)<0?-1:1;
   for(let k=0;k<7;k++)w[k]=w[k]*fade+v[k]*(1-fade)*(k<4?sgn:1);
  }
  const n=Math.hypot(...w.slice(0,4))||1;
  corrected[at]=matrix(w[0]/n,w[1]/n,w[2]/n,w[3]/n,[w[4],w[5]-drop,w[6]]);
 }
 return corrected;
}
export function sampleRpgGround(authored,key,p,time=0){
 if(!authored?.clips.has(key))return null;
 if(key==='look_around')return authored.sample(key,time);
 if(key!=='walk'&&key!=='run')return null;
 const seconds=p.rpgGait?p.rpgGait.phase*authored.clips.get(key).duration:p.rpgPreviewElapsed??time;
 authored.clothPose={key,time:seconds};
 const base=authored.sample(key,seconds);
 return key==='run'&&['left','right'].includes(p.rpgGait?.direction)?directionPose(authored,base,p.rpgGait):base;
}
export function rpgJumpActive(authored,p){
 return authored?.clips.has('jump')&&(p.gaitAir||(p.land>0&&p.landAge<.24));
}
export function sampleRpgJump(authored,p){
 if(!rpgJumpActive(authored,p))return null;
 const time=motionTime(p,p.gaitAir?'jump':'land',0);
 authored.clothPose={key:'jump',time};
 return authored.sample('jump',time,{loop:false});
}
