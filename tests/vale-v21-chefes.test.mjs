import assert from 'node:assert/strict';
import test from 'node:test';
import {DUELS} from '../chefes/src/biome-duels.mjs';
import {cast,sample} from '../chefes/src/lab-motion.mjs';
import {trial,evade,score} from '../chefes/src/drill.mjs';
import {choreographEnemy} from '../chefes/src/enemy-choreography.mjs';
import {TRAVEL} from '../chefes/src/novas.mjs';
import {createDuelFX} from '../chefes/src/biome-duel-fx.mjs';
let calls=0;
const fx=createDuelFX({
 mesh(b){assert.ok(b.p.length&&b.p.every(Number.isFinite)&&b.n.every(Number.isFinite));return b.p.length;},
 draw(id,m,opts){assert.ok(id&&m.every(Number.isFinite));assert.ok(opts.alpha>=0&&opts.alpha<=1);calls++;}
},()=>0);
for(const [key,config] of Object.entries(DUELS))for(const [index,[kind]] of config.moves.entries()){
 test(key+' / '+kind+' / movimento e contatos',()=>{
  const clip=cast(key,index),{boss,move,total,end}=clip;
  const stages=new Set(),start=calls;
  assert.equal(!!TRAVEL[kind],index<4);
  for(let frame=0;frame<=100;frame++){
   const t=frame/100*total;
   stages.add(sample(clip,t));
   const pose=choreographEnemy(boss,t);
   assert.ok(pose.biomeAction);
   for(const group of Object.values(pose))if(typeof group==='object')assert.ok(Object.values(group).every(Number.isFinite));
   assert.ok([boss.x,boss.z,boss.rot,boss.hopY??0].every(Number.isFinite));
   fx(boss);
  }
  assert.equal(stages.size,3);
  assert.ok(calls>start);
  assert.ok(Math.abs(boss.x)+Math.abs(boss.z)+Math.abs(Math.sin(boss.rot))+(boss.hopY||0)<.001);
  for(const q of move.events)assert.ok(q.at>=move.wind&&q.at<end);
 });
 test(key+' / '+kind+' / treino a 15, 60 e 120 fps',()=>{
  const {move,total}=cast(key,index);
  for(const fps of [15,60,120]){
   const missed=trial(move),clean=trial(move);
   assert.ok(clean.times.length>0);
   for(let i=0;i<fps*total;i++){
    const t=i/fps;
    score(missed,t);
    if(clean.times[clean.next]-t<=.125 && clean.times[clean.next]>t && clean.times[clean.next]-clean.evade>.29)evade(clean,t);
    score(clean,t);
   }
   assert.equal(missed.clean,0);
   assert.equal(missed.next,clean.times.length);
   assert.equal(clean.clean,clean.times.length);
  }
 });
}
