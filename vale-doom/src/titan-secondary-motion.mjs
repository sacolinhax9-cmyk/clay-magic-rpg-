import {sampleBlenderTitan} from './blender-combat-runtime.mjs?v=vale-vivo3';
const cap=x=>Math.max(0,Math.min(1,Number(x)||0));
const sm=(a,b,x)=>{let t=cap((x-a)/(b-a));return t*t*(3-2*t);};
// Keep the hand trajectory and exact existing attack/ground contacts. Only
// head anticipation, leg weight transfer on sweep/charge, and visible follow
// through are altered. Boulder/ground-fissure feet and forearms are untouched.
export function titanSecondaryPose(poses,e){
 const m=e.titanMove;
 if(!m||e.dying||e.stun>0||!Number.isFinite(m.t)||!(m.windup>0))return poses;
 const t=m.t,w=m.windup,r=m.release,d=m.duration;
 const open=sm(0,w*.55,t)*(1-sm(r,d,t));
 const pulse=sm(w*.68,w,t)*(1-sm(w,r,t));
 const q={...poses,head:{...poses.head}};
 q.head.rx=(q.head.rx||0)-.085*open+.11*pulse;
 q.head.ry=(q.head.ry||0)+(m.kind==='titan-sweep'?.105:-.035)*open;
 q.head.rz=(q.head.rz||0)+(m.kind==='titan-sweep'?.075:.02)*open;
 if(m.kind==='titan-charge'){
   const p=cap((t-w)/(r-w)), gait=Math.sin(p*Math.PI*4),strength=sm(w,w+.085,t)*(1-sm(r-.08,r,t));
   q.leg_L={...poses.leg_L,rx:(poses.leg_L?.rx||0)-.17*gait*strength,dy:(poses.leg_L?.dy||0)+.018*Math.max(0,-gait)*strength};
   q.leg_R={...poses.leg_R,rx:(poses.leg_R?.rx||0)+.17*gait*strength,dy:(poses.leg_R?.dy||0)+.018*Math.max(0,gait)*strength};
 }else if(m.kind==='titan-sweep'){
   q.leg_L={...poses.leg_L,rz:(poses.leg_L?.rz||0)-.075*open};
   q.leg_R={...poses.leg_R,rz:(poses.leg_R?.rz||0)+.075*open};
 }
 const clip=sampleBlenderTitan(e);
 if(clip?.head)q.head=clip.head;
 if(clip&&(m.kind==='titan-sweep'||m.kind==='titan-charge')){for(const k of ['torso','head','arm_L','arm_R','forearm_L','forearm_R','leg_L','leg_R'])if(clip[k])q[k]=clip[k];}
 return q;
}
