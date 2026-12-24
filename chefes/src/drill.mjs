import {containsStrike} from './biome-duels.mjs?v=21';
import {blank,ellipsoid,discRing} from './gl.js?v=vale-vivo2-fix1';
import {mat,matTRS,clamp} from './math.js';
// A dodge drill at the locked aim point. Only cues crossing this point count.
// Multiple regions with the same impact time are a single contact.
export function trial(move){
 const target={x:0,z:3.8};
 const times=[...new Set(move.events.filter(q=>containsStrike(q,target)).map(q=>q.at))].sort((a,b)=>a-b);
 return {times,next:0,clean:0,evade:-1,flash:-1,success:false};
}
export function evade(round,t){
 if(t-round.evade<.29||round.next>=round.times.length)return;
 round.evade=t;
}
export function score(round,t){
 while(round.next<round.times.length&&round.times[round.next]<=t){
  const time=round.times[round.next++];
  round.success=time>=round.evade&&time-round.evade<=.29;
  if(round.success)round.clean++;
  round.flash=time;
 }
}
export function makeTarget(r){
 const b=blank(),mark=blank();
 ellipsoid(b,0,.39,0,.28,.36,.26,'218c97');
 ellipsoid(b,0,.73,0,.28,.25,.26,'fde9ba');
 ellipsoid(b,0,.94,0,.45,.22,.43,'30e4cf');
 for(const s of [-1,1]){
  ellipsoid(b,.14*s,.1,-.04,.11,.10,.17,'615037');
  ellipsoid(b,.29*s,.42,-.06,.096,.14,.095,'ffe4a6');
  ellipsoid(b,.112*s,.7,-.22,.036,.06,.03,'10172a');
  ellipsoid(b,.21*s,1.098,-.03,.07,.032,.085,'ffffd8');
 }
 discRing(mark,.88,1,'ffffff',36);
 const body=r.mesh(b),rim=r.mesh(mark);
 return (round,t)=>{
  const u=clamp((t-round.evade)/.29,0,1),lift=Math.sin(Math.PI*u);
  const flash=t-round.flash<.24;
  const c=flash&&!round.success?[1,.13,.12]:[.28,1,.85];
  const s=.54+lift*.17;
  r.draw(rim,mat(0,.19,3.8,0,s,1,s),{tint:c,tintAmt:1,glow:.55});
  r.draw(body,matTRS(0,.12+lift*.96,3.8,0,u*2*Math.PI,lift*.35),{glow:.11+lift*.37,tint:c,tintAmt:flash?.65:0});
 };
}
