import {director} from '../singularidade/doom/director.mjs?v=cinema93';
import {sceneAt} from '../singularidade/doom/soundtrack.mjs?v=cinema93';
import {smooth,clamp,mix} from './math.js';

const initial=()=>({weight:0,x:0,z:0,y:0,back:0,side:0,tint:0});
export function createValeDoomCamera(){
 let s=initial();
 return (p)=>{
  const {cast,dt,yaw,cx,cz,playerY,aspect,lift=0,reduced=false}=p;
  const q=cast?.frame, dx=cast?cast.x-cx:0, dz=cast?cast.z-cz:0, range=Math.hypot(dx,dz);
  const facing=range<2.2?1:(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/range;
  const weight=q?smooth(-.08,.67,facing)*(1-smooth(19,34,range))*(1-smooth(.58,2.25,q.age)):0;
  const clock=q?sceneAt(cast.seconds):0, d=q?director(clock,q,true,!reduced):null;
  const live=q?(q.open>0?1:smooth(.04,1.3,clock)):0;
  const aimHeight=q?cast.y+q.height+lift*(q.lift??1)-playerY:0;
  // Aim between player and the actual effect, never at a constant height.
  // The responsive dolly leaves more room around the horizon in portrait.
  const mixAim=weight*(reduced?.66:1);
  const aim=Math.min(.66,8/Math.max(range,1))*mixAim;
  const ease=(k)=>1-Math.exp(-dt*k);
  s.x=mix(s.x,dx*aim,ease(8.5)); s.z=mix(s.z,dz*aim,ease(8.5));
  s.y=mix(s.y,clamp((aimHeight-1.18)*(.41+.08*live),0,8.1)*mixAim,ease(6.7));
  const portrait=1-smooth(.70,1.14,aspect), pullback=(2.4+portrait*3.2+clamp(aimHeight-6,0,7)*.36);
  s.back=mix(s.back,mixAim*pullback,ease(6.0));
  s.side=mix(s.side,mixAim*(reduced?0:(d?.rig?.side??0)*.73),ease(7.0));
  s.weight=mix(s.weight,mixAim,ease(7.0));
  const red=q&&q.open>0?Math.max(q.skyRed,q.open*.99)*(1-smooth(.64,3.25,q.age)):0;
  // The onset is on the opening beat, independent of controller direction.
  s.tint=red>s.tint?red:mix(s.tint,red,ease(9.5));
  const pulse=reduced?0:mixAim;
  return {...s,centerY:q?cast.y+q.height+lift:null,
   yaw:(d?.yaw??0)*pulse*.61,pitch:(d?.pitch??0)*pulse*.35,roll:(d?.roll??0)*pulse*.34,
   dolly:clamp((d?.dolly??0)*.43,-2.0,2.0)*pulse,
   focal:1+((d?.rig?.focal??1)-1)*pulse*.74,
  };
 };
}
