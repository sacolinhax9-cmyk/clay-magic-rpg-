// One clock for the Raildo poses, the mantle and the moving attack layer.
import {motionTime} from './raildo-v11.js?v=63-run4';
const stride={walk:3.45*23/30,run:6.2*22/30};
export function advanceRpgGait(p,hero,{dx,dz,dt,inAir,blocked=false}){
 const state=p.rpgGait??={phase:0};
 if(inAir||blocked||dt<=0)return state;
 const key=p.gaitRun>.52?'run':'walk';
 const distance=Math.hypot(dx,dz);
 state.phase=(state.phase+distance/stride[key])%1;
 state.speed=distance/dt;
 state.key=key;
 return state;
}
export function sampleRpgGround(authored,key,p,time=0){
 if(!authored?.clips.has(key))return null;
 if(key==='look_around')return authored.sample(key,time);
 if(key!=='walk'&&key!=='run')return null;
 const seconds=p.rpgGait?p.rpgGait.phase*authored.clips.get(key).duration:p.rpgPreviewElapsed??time;
 authored.clothPose={key,time:seconds};
 return authored.sample(key,seconds);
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
