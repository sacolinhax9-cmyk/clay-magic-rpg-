import test from 'node:test';
import assert from 'node:assert/strict';
import {BLENDER_COMBAT_DATA} from '../vale-doom/src/blender-combat-data.mjs';
import {sampleBlenderCombat,sampleBlenderTitan,sampleBlenderSlime} from '../vale-doom/src/blender-combat-runtime.mjs';
import {choreographEnemy} from '../vale-doom/src/enemy-choreography.mjs';

test('19 real Blender project clips, 53 actions and matching packed curve channel counts',()=>{
 assert.equal(Object.keys(BLENDER_COMBAT_DATA).length,19);
 assert.equal(Object.values(BLENDER_COMBAT_DATA).reduce((sum,v)=>sum+Object.keys(v.clips).length,0),53);
 for(const [key,meta] of Object.entries(BLENDER_COMBAT_DATA)){
  for(const [move,clip] of Object.entries(meta.clips)){
   const expected=key==='slime'?65*6*2:51*meta.groups.length*9*2;
   assert.equal(atob(clip).length,expected,key+' '+move);
  }
 }
});
test('all 17 generic rigs actually select Blender attack channels and keep move boundaries continuous',()=>{
 for(const [key,meta] of Object.entries(BLENDER_COMBAT_DATA)){
  if(key==='titan'||key==='slime')continue;
  const e={meshKey:key,kind:['errante','porcelana','ourico','fundido'].includes(key)?'errante':'rachado',moving:0,phase:1.3,id:5,hp:100,maxHp:100,alive:true,stun:0,shellActive:true,comboStep:0};
  const poses=(move,phase,p)=>choreographEnemy({...e,combatMove:move==='family'?'family:'+key:move,combatPhase:phase,combatProgress:p},1.2);
  for(const move of Object.keys(meta.clips)){
   const a=poses(move,'windup',.71),b=poses(move,'active',0),end=poses(move,'windup',1),recovery=poses(move,'recovery',1),idle=poses(move,'idle',0);
   assert(a.fromBlender&&b.fromBlender,key+' did not choose actual Blender data');
   for(const group of meta.groups)for(const channel of ['dx','dy','dz','rx','ry','rz','sx','sy','sz']){
    assert.ok(Number.isFinite(a[group][channel]),key+' finite');
    assert.ok(Math.abs(b[group][channel]-end[group][channel])<1e-5,key+' contact seam');
    assert.ok(Math.abs(recovery[group][channel]-idle[group][channel])<1e-5,key+' recovery seam');
   }
  }
 }
});
test('Titan authored secondary channels and Slime elastic supplement are finite and reusable',()=>{
 for(const [kind,[windup,release,duration]] of Object.entries({'titan-boulder':[1.16,1.94,2.50],'titan-sweep':[.65,.92,1.43],'titan-fissure':[.66,1.28,1.80],'titan-charge':[.70,1.32,1.82]}))
  for(let i=0;i<50;i++){const q=sampleBlenderTitan({titanMove:{kind,windup,release,duration,t:i*duration/49}});assert(q?.head&&q.leg_L&&q.leg_R);assert(Object.values(q.head).every(Number.isFinite));}
 for(let i=0;i<=160;i++){const s=sampleBlenderSlime(i/100,1.6);assert(s.scale.every(x=>x>.70&&x<1.3));assert(s.angles.every(Number.isFinite));}
});
