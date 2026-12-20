import {sceneAt, MUSIC_START, IMPACT_ON_AUDIO} from '../singularidade/doom/soundtrack.mjs';
import {sequence} from '../singularidade/doom/sequence.mjs';

export const RADIUS=16, RECHARGE=25, LIFT=5.1, HEIGHT=7.05+LIFT;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const hash=n=>(Math.sin(n*127.1+31.7)*43758.5453)%1;
export const effectAt=seconds=>sequence(sceneAt(seconds));
export function touches(center,o,{ground,reach=RADIUS}){
  if(!o||!Number.isFinite(o.x)||!Number.isFinite(o.z))return false;
  const y=Number.isFinite(o.y)?o.y:ground(o.x,o.z);
  const half=Math.max(.12,Math.min(5,(o.height??o.scale??0)*.5));
  const r=Math.max(.12,Math.min(8,o.r??o.radius??0));
  if(!Number.isFinite(y)||!Number.isFinite(half)||!Number.isFinite(r))return false;
  const horizontal=Math.max(0,Math.hypot(o.x-center.x,o.z-center.z)-r);
  const vertical=Math.max(0,Math.abs(y+half-(center.y+2.1))-half);
  return horizontal*horizontal+vertical*vertical<=reach*reach;
}
export function bodyAt(center,o,id,kind,time,ground){
  const h=Number.isFinite(o.y)?o.y:ground(o.x,o.z);
  const dx=o.x-center.x,dz=o.z-center.z;
  const radius=Math.hypot(dx,dz);
  const delay=Math.min(.84,radius*.048)+(.09+hash(id)*.10);
  const start=Math.min(IMPACT_ON_AUDIO-.012,Math.max(time,MUSIC_START+delay));
  const span=Math.max(.012,Math.min(8.1+(.5+hash(id))*.7,IMPACT_ON_AUDIO-start));
  return {kind,id,body:o,x:o.x,y:h,z:o.z,x0:o.x,y0:h,z0:o.z,radius,
    angle:radius>.01?Math.atan2(dz,dx):id*2.399963,
    birth:time,start,span,
    stored:false,
    yaw:0,tilt:0,elong:1,thin:1,height:o.height??o.scale??0,launched:false,done:false};
}
export function pull(body,center,seconds,ground){
  if(body.stored)return;
  const t=seconds>=IMPACT_ON_AUDIO?1:clamp((seconds-body.start)/body.span);
  const u=ease(t);
  // Several complete, accelerating laps. Every object converges to the same
  // world-space core, then stays hidden there until the soundtrack hits.
  const whorl=2*Math.PI*(1.75*t+4.35*t*t);
  const distance=body.radius*(1-u)+.67*Math.sin(Math.PI*t)*(1-t);
  const a=body.angle+whorl;
  body.x=center.x+Math.cos(a)*distance;body.z=center.z+Math.sin(a)*distance;
  const footEnd=center.y+HEIGHT-Math.min(1.60,body.height*.48)*(1-ease((t-.83)/.17));
  const lift=ease(t*1.48);
  const orbitY=Math.sin(a+.64)*Math.min(1.44,distance*.37)*lift;
  const y=lerp(body.y0,footEnd,lift)+orbitY;
  body.y=t>=1?center.y+HEIGHT:Math.max(ground(body.x,body.z)+.035*Math.min(1,t*6),y);
  body.yaw=whorl;body.tilt=body.kind==='enemy'?.28*u*Math.sin(a):.72*u;
  body.elong=1+(body.kind==='enemy'?.44:1.7)*ease((t-.34)/.48);
  body.thin=1-(body.kind==='enemy'?.34:.65)*ease((t-.34)/.48);
  body.stored=t>=1;

}
export function launch(body,center){
  if(body.launched)return;
  const angle=body.angle+hash(body.id)*.45, speed=(body.kind==='enemy'?8.5:11.5)+(hash(body.id+4)+1)*2.3;
  body.vx=Math.cos(angle)*speed;body.vz=Math.sin(angle)*speed;body.vy=2.0+hash(body.id+19)*1.45;
  body.launched=true;body.stored=false;
  body.elong=Math.min(body.elong,1.18);body.thin=Math.max(body.thin,.68);body.elapsed=0;body.bounce=0;body.yaw0=body.yaw;body.tilt0=body.tilt;
  body.damageApplied=false;
}
export function advanceFlight(b,dt,{ground,valid=()=>true,limit=232}){
  for(let rem=Math.min(dt,.18);rem>1e-7&&!b.done;){
    const s=Math.min(1/100,rem);rem-=s;b.elapsed+=s;
    const nx=clamp(b.x+b.vx*s,-limit,limit),nz=clamp(b.z+b.vz*s,-limit,limit);
    const floor=ground(nx,nz), y=b.y+b.vy*s;
    if((b.kind==='enemy'&&y<floor+.66&&!valid(nx,nz,b))||!Number.isFinite(floor)){
      b.vx*= -.16;b.vz*= -.16;
    }else{b.x=nx;b.z=nz;}
    b.vy-=16*s;b.y=y;
    const support=ground(b.x,b.z);
    if(b.y<=support){
      b.y=support;
      if(b.kind==='prop'&&b.bounce<2&&b.vy< -2.1){b.vy=-b.vy*.23;b.bounce++;b.vx*=.43;b.vz*=.43;}
      else {b.vy=0;b.vx*=Math.exp(-s*13);b.vz*=Math.exp(-s*13);if(Math.hypot(b.vx,b.vz)<.32||b.kind!=='prop')b.done=true;}
    }
    b.elong=1+(b.elong-1)*Math.exp(-s*7);b.thin=1+(b.thin-1)*Math.exp(-s*7);
    b.yaw=b.yaw0+b.elapsed*(b.kind==='prop'?2.2:.4);
    b.tilt=b.kind==='prop'?lerp(b.tilt0,1.09+(hash(b.id)+1)*.22,ease(b.elapsed/.84)):
      b.tilt0*Math.exp(-b.elapsed*5);
    if(b.elapsed>3){b.y=support;b.done=true;}
  }
}
