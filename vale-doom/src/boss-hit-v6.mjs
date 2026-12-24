// Accepted V6 laboratory receive-hit choreography, retargeted to the grouped
// Clay Magic GPU skeleton. The authored source is the Colosso's real GLB
// action, boosted using the V6 lab's timing/strength/overlap rules at 120Hz.
// No attack selection, damage, health, AI, enemy motion, or collision changes.
import {BOSS_HIT_V6_DATA as DATA} from './boss-hit-v6-data.mjs?v=22';
import {clamp,matTRS,mul} from './math.js';
const sm=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const N=DATA.groups.length*3+3, zero=()=>new Array(N).fill(0);
const sample=(rows,q)=>{
 const v=clamp(q,0,rows.length-1),i=Math.min(rows.length-1,Math.floor(v)),j=Math.min(rows.length-1,i+1),p=v-i;
 return rows[i].map((a,k)=>a+(rows[j][k]-a)*p);
};
export const V6_REACTION_DURATIONS=Object.freeze(DATA.clips.map(c=>c.duration));
export const V6_REACTION_SOURCE=Object.freeze({source:DATA.source,sourceSha256:DATA.sourceSha256,labSha256:DATA.labSha256});
export const v6StrongStunDuration=power=>1.15+.65*clamp(Number(power)||0,0,1);
const rawSample=s=>{
 if(!s)return zero();
 const clip=DATA.clips[s.index],age=s.age;
 let r=age<clip.duration?sample(clip.rows,age*DATA.rate):zero();
 // Source reactionFrom blend preserves continuity when the next punch arrives.
 if(age<.055){const w=sm(age/.055);r=r.map((v,k)=>v*w+s.from[k]*(1-w));}
 // The heavy lab releases into its sampled frame-104 stagger, fading over the
 // same .38s entry/exit ramps. It can remain active after the recoil ends.
 const timeLeft=s.stunLeft, stunAge=s.stunAge;
 if(timeLeft>0){
  const w=sm(stunAge/.38)*sm(timeLeft/.38);
  const remaining=Math.max(0,clip.duration-age),tail=sm(remaining/(3.5/24/.91));
  const stagger=sample(DATA.staggerRows,w*(1-tail)*(DATA.staggerRows.length-1));
  r=r.map((v,k)=>v+stagger[k]);
 }
 return r;
};
export function hasV6BossReaction(e){return !!(e?.isBoss&&e.v6BossReaction&&!e.dying&&e.alive!==false);}
export function startV6BossReaction(e,index,strong=false,power=0){
 if(!e?.isBoss||e.dying||e.alive===false)return false;
 const i=strong?9:Math.max(0,Math.min(8,Math.trunc(Number(index)||0))),old=e.v6BossReaction;
 // Same contact gate as V6, notably its final two-hand contact.
 if(old?.index===i&&old.age<.045)return false;
 const from=rawSample(old);
 e.v6BossReaction={index:i,age:0,from,strong:!!strong,
  stunLeft:strong?v6StrongStunDuration(power):(old?.stunLeft||0),
  stunAge:strong?0:(old?.stunAge||0)};
 return true;
}
export function tickV6BossReaction(e,dt){
 const s=e?.v6BossReaction;if(!s)return;
 if(e.dying||e.alive===false){e.v6BossReaction=null;return;}
 dt=Math.max(0,Number(dt)||0);
 s.age+=dt;
 if(s.stunLeft>0){s.stunLeft=Math.max(0,s.stunLeft-dt);s.stunAge+=dt;}
 if(s.age>=DATA.clips[s.index].duration&&s.stunLeft<=0)e.v6BossReaction=null;
}
export function clearV6BossReaction(e){if(e)e.v6BossReaction=null;}
// All rotations are source rest-space group deltas. A coarse grouped joint
// cannot reproduce 65 source bones' distributed spine bends exactly; use the
// measured path with anatomical limits and independent knee controls, holding
// the game's authored foot/gait pose. Floating rigs get no fictitious legs.
const ATTENUATION={
 colosso:{torso:.84,head:.76,arm:.92,forearm:1,limit:.70},
 golem:{torso:.78,head:.68,arm:.88,forearm:.95,limit:.65},
 fornalha:{torso:.80,head:.69,arm:.84,forearm:.95,limit:.64},
 escriba:{torso:.76,head:.70,arm:.84,forearm:.94,limit:.60},
 matriarca:{torso:.68,head:.63,arm:.78,forearm:.80,limit:.5,float:true},
 imperatriz:{torso:.60,head:.63,arm:.69,forearm:.70,limit:.46,float:true},
 artesao:{torso:.63,head:.64,arm:.80,forearm:.80,limit:.48,float:true,hands:true},
 titan:{torso:.77,head:.67,arm:.88,forearm:.92,limit:.62},
};
function fit(vec,scale,limit){
 const n=Math.hypot(...vec)*scale,w=n>limit?limit/n:1;return vec.map(v=>v*scale*w);
}
const DEFAULT={dx:0,dy:0,dz:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1};
function rotate(base,delta){
 const q={...DEFAULT,...base};
 // Compose the source rest-space delta with the existing game pose rather
 // than summing unrelated local Euler axes. Preserve scale and translation.
 const m=mul(matTRS(0,0,0,...delta),matTRS(0,0,0,q.rx,q.ry,q.rz));
 const x=Math.asin(clamp(-m[9],-1,1));
 let y,z;if(Math.abs(m[9])<.999999){y=Math.atan2(m[8],m[10]);z=Math.atan2(m[1],m[5]);}
 else {y=Math.atan2(-m[2],m[0]);z=0;}
 return {...q,rx:x,ry:y,rz:z};
}
export function applyV6BossReaction(poses,e){
 if(!hasV6BossReaction(e)||!poses)return poses;
 const key=e.farmGolem?'titan':(e.isBoss&&e.biomeBoss&&e.meshKey==='golem'?'colosso':e.meshKey||'golem');
 const cfg=ATTENUATION[key]??ATTENUATION.golem, s=e.v6BossReaction, row=rawSample(s);
 const out={...poses};let deltas={};
 // Source leg changes in the lab preserve foot IK. The game already owns
 // planted gait/terrain; carry upper-body deformation without moving feet.
 for(let i=0;i<6;i++){
  const part=DATA.groups[i],kind=i===0?'torso':i===1?'head':i<4?'arm':'forearm';
  const r=fit(row.slice(i*3,i*3+3),cfg[kind],cfg.limit*(kind==='head'?.92:kind==='forearm'?.72:1));
  deltas[part]=r;
  out[part]=rotate(poses[part],r);
 }
 const shift=row.slice(-3);
 out.torso.dx+=shift[0]*(cfg.float?.5:.75);
 out.torso.dy+=shift[1]*(cfg.float?.55:.68);
 // Floating dresses/caps have no planted ankles; retain clearance on the
 // lower hem during the same torso lean instead of introducing a fake step.
 if(cfg.float)out.torso.dy+=Math.abs(deltas.torso[0])*.14+Math.abs(deltas.torso[2])*.07;
 out.torso.dz+=shift[2]*(cfg.float?.60:.80);
 if(cfg.hands){
  // Detached lower hand pairs are genuine separately-weighted controls.
  // Adapt the same source arm response instead of adding imaginary elbows.
  for(const side of ['L','R']){
   const k='hand_'+side+'2';
   const a=deltas['arm_'+side],f=deltas['forearm_'+side];
   out[k]=rotate(poses[k],fit(a.map((v,i)=>v*.67+f[i]*.58),1,cfg.limit));
  }
  out.explicitFourHands=true;
 }
 // Ornament/coupled wings follow the existing torso parent, preserving spin.
 out.fromV6BossHit=true;
 return out;
}
