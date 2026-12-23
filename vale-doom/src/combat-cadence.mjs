// Cadence data is deliberately in seconds; never tied to frame rate.
// Keep the existing family identity, combat damage, hitboxes and VFX.
const boss=(order,wind,recover,between,burst,radial)=>Object.freeze({order,wind,recover,between,burst,radial,length:2});
const mob=(wind,recover,between,length)=>Object.freeze({wind,recover,between,length});
export const CADENCE=Object.freeze({
 golem:boss(['slam','volley'],1.10,1.20,.60,2,false),
 colosso:boss(['slam','eruption','volley'],1.18,1.28,.62,2,false),
 matriarca:boss(['eruption','volley','slam'],1.16,1.25,.62,3,true),
 escriba:boss(['volley','eruption','slam'],1.03,1.20,.62,3,false),
 imperatriz:boss(['volley','slam','eruption'],1.20,1.22,.56,3,true),
 fornalha:boss(['eruption','slam','volley'],1.16,1.24,.60,3,false),
 artesao:boss(['volley','eruption','slam'],1.24,1.34,.62,3,true),
 titan:boss(['titan-sweep','titan-fissure','titan-boulder'],1.10,1.24,.60,3,false),
 magoTreino:mob(.88,1.02,.67,1),magoRachado:mob(.84,.86,.56,2),
 errante:mob(.80,.89,.58,2),erranteRusher:mob(1.04,1.02,.67,2),
 xama:mob(.95,.94,.61,2),ourico:mob(.76,.83,.57,2),
 porcelana:mob(.88,.94,.60,2),gargula:mob(1.06,1.03,.60,2),
 fundido:mob(1.0,1.08,.66,2),brasa:mob(.85,.90,.57,2),
 sombra:mob(.94,.91,.59,2),slime:mob(14/30,.76,.62,1),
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
 // Only established outer encounters chain attacks; tutorial remains quiet.
 const follow=e.mobComboPending>0&&(e.mobComboTTL||0)>0&&e.combatMove===move;
 const length=follow?e.comboLength:((e.zone?.tier==='outer'&&cfg.length>1&&
  ((e.mobAttackCount=(e.mobAttackCount||0)+1)%3===0))?cfg.length:1);
 const step=follow?e.comboStep+1:0;
 if(!follow)e.mobComboPending=length-1;
 else e.mobComboPending=Math.max(0,e.mobComboPending-1);
 e.mobComboTTL=0;e.windupDuration=cfg.wind;
 cue(e,move,'windup',0,step,length);
 return cfg.wind;
}
export function finishMobCadence(e,move){
 const cfg=cadenceFor(e),follow=e.mobComboPending>0;
 const recover=follow?cfg.between:cfg.recover;
 e.familyRecovery=recover;e.recoveryDuration=recover;
 e.attackCD=recover+(follow?.10:.42);
 e.mobComboTTL=follow?recover+.9:0;
 cue(e,move,'recovery',0);
}
export function resetCombatCadence(e){
 e.mobComboPending=0;e.mobComboTTL=0;e.windupDuration=0;e.recoveryDuration=0;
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
