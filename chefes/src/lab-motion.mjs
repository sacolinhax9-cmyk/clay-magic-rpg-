import {travelAt} from './spline.mjs';
import {DUELS,lockPattern} from './biome-duels.mjs?v=21';
import {CADENCE} from './combat-cadence.mjs';
export function cast(key,index){
 const cfg=DUELS[key],[kind,title,hint,wind]=cfg.moves[index];
 const boss={x:0,z:0,rot:0,scale:3.25,meshKey:key,kind:'golem',isBoss:true,biomeBoss:true,alive:true,shellActive:true,phase:0,stun:0,moving:0,id:3,hitFlash:0,attackBlend:0,strikeBlend:0,comboStep:0,comboLength:1,combatMove:kind};
 const move={x:0,z:0,kind,wind,angle:0,skill:{...cfg,key},t:0};
 move.target={x:0,z:3.8};
 move.events=lockPattern(move,move.target,false);
 const end=Math.max(...move.events.map(q=>q.at))+.24;
 const total=end+CADENCE[key].recover+.14;
 move.recover=total-end;
 boss.bossCombat={move};
 return {boss,move,end,total,title,hint};
}
export function sample({boss,move,end,total},t){
 const {wind}=move;
 move.t=t;
 const phase=t<wind?'windup':t<end?'active':'recovery';
 const p=phase==='windup'?t/wind:phase==='active'?(t-wind)/(end-wind):(t-end)/(total-end);
 boss.combatPhase=phase;boss.combatProgress=p;
 boss.attackBlend=phase==='windup'?Math.min(1,p*2):phase==='active'?.4*(1-p):0;
 boss.strikeBlend=phase==='active'?1:phase==='recovery'?Math.max(0,.3-p):0;
 const tr=travelAt(move.kind,phase,p);
 if(tr)[boss.x,boss.hopY,boss.z,boss.rot]=tr;
 return phase;
}
