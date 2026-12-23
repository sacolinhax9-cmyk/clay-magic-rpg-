import test from 'node:test';
import assert from 'node:assert/strict';
import {choreographEnemy} from '../vale-doom/src/enemy-choreography.mjs';
import {faceWarning} from '../vale-doom/src/combat-cadence.mjs';
import {sampleBlenderTitan} from '../vale-doom/src/blender-combat-runtime.mjs';

test('A mira cruza a fronteira angular pelo arco curto e termina antes do impacto',()=>{
 const from=Math.PI-.12,to=-Math.PI+.12;
 assert.equal(faceWarning(from,to,0),from);
 assert.ok(Math.abs(faceWarning(from,to,.235)-Math.PI)<1e-8);
 assert.ok(Math.abs(faceWarning(from,to,.47)-from-.24)<1e-8);
 assert.equal(faceWarning(from,to,.47),faceWarning(from,to,1));
});
test('Varredura do Titã • arco contínuo com rotação completa até o contato',()=>{
 const yaw=k=>sampleBlenderTitan({titanMove:{kind:'titan-sweep',t:.65*k/16,windup:.65,release:.92,duration:1.43}}).torso.ry;
 assert.ok(yaw(16)-yaw(9)>1.5);
 for(let k=1;k<=16;k++)assert.ok(Math.abs(yaw(k)-yaw(k-1))<.4);
});
for(const [key,first,next] of [['errante','lunge','lunge'],['xama','cast','cast'],['golem','slam','volley']]){
 test(key+' • guarda contínua entre os golpes e relaxamento no final',()=>{
  const boss=key==='golem';
  const base={meshKey:key,kind:boss?'golem':key==='xama'?'rachado':'errante',isBoss:boss,alive:true,phase:0,moving:0,stun:0,id:3,comboLength:2};
  const pose=(phase,step,extra={})=>choreographEnemy({...base,combatMove:step?next:first,comboStep:step,combatPhase:phase,
   combatProgress:phase==='recovery'?1:0,bossCombat:boss?{}:null,mobComboPending:boss?0:1-step,mobComboTTL:1,...extra},1.3);
  const a=pose('recovery',0),b=pose('windup',1),c=pose('recovery',1),idle=pose('idle',1);
  const distance=(x,y)=>Math.max(...['torso','arm_L','arm_R'].flatMap(g=>['rx','ry','rz'].map(k=>Math.abs(x[g][k]-y[g][k]))));
  assert.ok(distance(a,b)<1e-6);
  if(!boss)assert.ok(distance(a,pose('idle',0))<1e-6);
  if(!boss)assert.ok(distance(pose('idle',0,{mobComboTTL:.09}),pose('windup',1,{guardRemaining:.09}))<1e-6);
  assert.ok(distance(a,idle)>.08);
  assert.ok(distance(c,idle)<1e-6);
 });
}
