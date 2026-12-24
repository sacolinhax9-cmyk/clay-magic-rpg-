// A random delay is sampled once per cycle. The opening starts only when the
// current committed attack has ended; no active warning or combo is truncated.
const clamp01=x=>Math.max(0,Math.min(1,x));
function drawRange(rng,min,max){const value=rng();return min+(max-min)*clamp01(Number.isFinite(value)?value:.5);}
export function resetBossOpening(e){if(e)e.meleeOpening=null;}
export function bossOpeningEligible(e,p){
 if(!e?.isBoss||!e.alive||e.dying||e.allyTime>0||e.titanReturning||e.farmGolem&&!e.titanEngaged)return false;
 const d=Math.hypot(e.x-p.x,e.z-p.z);
 return d<Math.min(22,Math.max(12,(e.aggroRange||14)+4));
}
export function canOpenBoss(e,telegraphs=[]){
 return !e.bossCombat&&!e.familyCast&&!e.titanMove&&!e.gravityHeld&&!e.doomHeld&&!e.darkBladePin&&
 (e.stun||0)<=0&&e.aiState!=='windup'&&e.aiState!=='lunge'&&!telegraphs.some(t=>t.owner===e);
}
export function tickBossOpening(e,p,dt,{rng=Math.random,telegraphs=[]}={}){
 if(!bossOpeningEligible(e,p)){resetBossOpening(e);return {open:false,started:false};}
 dt=Math.max(0,Math.min(.1,dt));
 if(!e.meleeOpening){const duration=drawRange(rng,4.6,8.8);e.meleeOpening={phase:'guard',remaining:duration,duration,extended:false};}
 const o=e.meleeOpening;
 if(o.phase==='open'){
  o.remaining=Math.max(0,o.remaining-dt);
  if(o.remaining>0)return {open:true,started:false};
  const duration=drawRange(rng,4.6,8.8);e.meleeOpening={phase:'guard',remaining:duration,duration,extended:false};
  return {open:false,started:false,closed:true};
 }
 o.remaining=Math.max(0,o.remaining-dt);
 if(o.remaining>0||!canOpenBoss(e,telegraphs))return {open:false,started:false};
 const duration=drawRange(rng,3.8,5.2);e.meleeOpening={phase:'open',remaining:duration,duration,extended:false};
 return {open:true,started:true};
}
export const bossOpeningActive=e=>!!(e?.meleeOpening?.phase==='open'&&e.meleeOpening.remaining>0);
export function extendBossOpening(e,seconds){
 if(!bossOpeningActive(e)||e.meleeOpening.extended)return;
 e.meleeOpening.extended=true;
 e.meleeOpening.remaining=Math.max(e.meleeOpening.remaining,seconds);
 e.meleeOpening.duration=Math.max(e.meleeOpening.duration,e.meleeOpening.remaining);
}
export function bossOpeningView(e){
 const o=e?.meleeOpening;
 if(!o)return null;
 if(o.phase==='open')return {open:true,fraction:clamp01(o.remaining/o.duration),remaining:o.remaining,label:'BRECHA · SOCO '+o.remaining.toFixed(1)+'s'};
 return {open:false,fraction:clamp01(1-o.remaining/o.duration),remaining:o.remaining,label:o.remaining<=0?'AGUARDE A BRECHA':'DEFESA ATIVA'};
}
