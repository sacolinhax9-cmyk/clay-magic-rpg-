// Cadence data is deliberately in seconds; never tied to frame rate.
// Keep the existing family identity, combat damage, hitboxes and VFX.
const boss=(order,wind,recover,between,burst,radial,length=2,burstGap=.25)=>Object.freeze({order,wind,recover,between,burst,radial,length,burstGap});
const mob=(wind,recover,between,length)=>Object.freeze({wind,recover,between,length});
export const CADENCE=Object.freeze({
 golem:boss(['slam','volley','eruption'],.83,1.05,.42,2,false,2,.27),
 colosso:boss(['slam','eruption','volley'],.85,1.04,.37,2,false,2,.26),
 matriarca:boss(['eruption','volley','slam'],.78,.98,.36,3,true,3,.24),
 escriba:boss(['volley','eruption','slam'],.66,.93,.31,3,false,3,.23),
 imperatriz:boss(['volley','slam','eruption'],.75,.95,.34,3,true,2,.24),
 fornalha:boss(['eruption','slam','volley'],.83,1.02,.37,3,false,2,.25),
 artesao:boss(['volley','eruption','slam'],.73,1.01,.34,3,true,3,.23),
 titan:boss(['titan-sweep','titan-fissure','titan-boulder'],.82,1.08,.42,3,false,2,.26),
 magoTreino:mob(.88,1.02,.67,1),magoRachado:mob(.71,.76,.47,2),
 errante:mob(.65,.78,.48,2),erranteRusher:mob(.82,.88,.54,2),
 xama:mob(.79,.84,.48,2),ourico:mob(.65,.73,.46,2),
 porcelana:mob(.72,.80,.48,2),gargula:mob(.86,.90,.52,2),
 fundido:mob(.83,.95,.55,2),brasa:mob(.71,.78,.47,2),
 sombra:mob(.77,.82,.48,2),slime:mob(14/30,.76,.62,1),
});
export const combatKey=e=>e.farmGolem?'titan':e.isBoss&&e.biomeBoss&&e.meshKey==='golem'?'colosso':
 e.kind==='training'?'magoTreino':e.meshKey==='errante'&&e.rusher?'erranteRusher':
 e.meshKey??(e.kind==='rachado'?'magoRachado':e.kind);
export const cadenceFor=e=>CADENCE[combatKey(e)]??(e.isBoss?CADENCE.golem:CADENCE.errante);
export const cap=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
export function cue(e,move,phase,progress=0,step=e.comboStep??0,length=e.comboLength??1){
 e.combatMove=move;e.combatPhase=phase;e.combatProgress=cap(progress);
 e.comboStep=Math.max(0,step|0);e.comboLength=Math.max(1,Math.min(3,length|0));
}
export function idleCue(e){
 cue(e,null,'idle',0,0,1);
}
export function canDamage(player,maxJump=.85){
 return (player.invuln||0)<=0 && (player.jump||0)<maxJump;
}
export function startMobCadence(e,move){
 const cfg=cadenceFor(e);
 // Every hostile opener has a reply. Rushers and wounded outer enemies
 // occasionally delay a third strike instead of looping pressure forever.
 const follow=e.mobComboPending>0&&e.mobComboTTL>0&&e.combatMove===move;
 if(!follow)e.mobAttackCount=(e.mobAttackCount||0)+1;
 const third=(e.rusher||e.zone?.tier==='outer'&&e.hp<=e.maxHp*.5)&&e.mobAttackCount%2===0;
 const length=follow?e.comboLength:cfg.length===1?1:third?3:2;
 // Keep the guard continuous even if a moving target re-enters reach
 // in the last fraction of a second before the combo expires.
 e.guardRemaining=follow?e.mobComboTTL:0;
 const step=follow?e.comboStep+1:0;
 if(!follow)e.mobComboPending=length-1;
 else e.mobComboPending=Math.max(0,e.mobComboPending-1);
 e.mobComboTTL=0;e.windupDuration=cfg.length===1?cfg.wind:
  step===1?Math.max(.43,cfg.wind*.63):step===2?cfg.wind*.87:Math.max(.64,cfg.wind*.87);
 cue(e,move,'windup',0,step,length);
 return e.windupDuration;
}
export function finishMobCadence(e,move){
 const cfg=cadenceFor(e),follow=e.mobComboPending>0;
 const recover=follow?(combatKey(e)==='errante'?.46:.30):Math.max(.87,cfg.recover);
 e.familyRecovery=recover;e.recoveryDuration=recover;
 e.attackCD=recover+(follow?.015:.24);
 e.mobComboTTL=follow?recover+1.15:0;
 cue(e,move,'recovery',0);
}
export function resetCombatCadence(e){
 e.mobComboPending=0;e.mobComboTTL=0;e.guardRemaining=0;e.windupDuration=0;e.recoveryDuration=0;
 idleCue(e);
}
export function nearbyThreat(o,p){
 return o.alive&&!o.allyTime&&!o.stun&&!o.darkBladePin&&!o.gravityHeld&&!o.doomHeld&&
 Math.hypot(o.x-p.x,o.z-p.z)<14&&
 (o.familyCast||o.aiState==='windup'||o.aiState==='lunge'||
 o.aiState==='training-windup'||o.combatPhase==='active'||
 (o.bossCombat&&o.bossCombat.step+1<o.bossCombat.queue.length)||
 (o.farmGolem&&(o.titanMove?.phase==='active'||o.titanComboRemaining>0))||
 (o.mobComboPending>0&&o.mobComboTTL>0));
}

// The family silhouette also determines its committed motion envelope.
export function lungeSpec(e){
 const outer=e.zone?.tier==='outer',k=combatKey(e);
 if(k==='ourico')return {duration:.41,speed:outer?10.2:9.3};
 if(k==='porcelana')return {duration:.33,speed:outer?10.0:8.8};
 if(k==='fundido')return {duration:.44,speed:outer?7.9:7.3};
 if(k==='sombra')return {duration:.38,speed:outer?9.4:8.5};
 return {duration:e.rusher?.46:.34,speed:e.rusher?(outer?10.6:9):(outer?9.2:8)};
}
export function castSpec(e){
 const k=combatKey(e),outer=e.zone?.tier==='outer';
 if(k==='magoTreino')return {speed:4.4,spread:.24};
 if(k==='xama')return {speed:5.8,spread:.31};
 if(k==='gargula')return {speed:6.3,spread:.33};
 if(k==='brasa')return {speed:6.6,spread:.23};
 if(k==='sombra')return {speed:6.7,spread:.22};
 return {speed:outer?6.5:5.6,spread:.24};
}

// A dodge can change the next heading, never the active hit path.
// Ease across the shortest arc and finish turning before the release.
export function faceWarning(from,to,progress){
 const delta=Math.atan2(Math.sin(to-from),Math.cos(to-from));
 const t=cap(progress/.47);
 return from+delta*t*t*(3-2*t);
}
