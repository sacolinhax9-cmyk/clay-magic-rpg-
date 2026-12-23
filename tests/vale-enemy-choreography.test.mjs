import fs from 'node:fs';
import assert from 'node:assert/strict';
import {choreographEnemy,motionKey,ENEMY_MOTION_PROFILES,combatClock} from '../vale-doom/src/enemy-choreography.mjs';
import {prepareTripoSkin,tripoPoseMatrices} from '../vale-doom/src/enemy-tripo-skin.mjs';
import {remapArcaneBossSkin} from '../vale-doom/src/arcane-boss-parts.mjs';
import {enemyV4Profiles} from '../vale-doom/src/enemy-v4-profiles.mjs';
import {decodeEnemyPack} from '../vale-doom/src/enemy-assets-v4.mjs';
import {prepareSlimeVisual} from '../vale-doom/src/slime-tripo-visual.mjs';
import {slimeChoreography} from '../vale-doom/src/slime-choreography.mjs';
const files=['boss-nature-v4','boss-arcane-v4','enemies-forest-v4','enemies-biomes-v4a','enemies-biomes-v4b'];
const buffers={};for(const f of files){const b=fs.readFileSync(new URL('../vale-doom/assets/enemies-v4/'+f+'.bin',import.meta.url));const p=decodeEnemyPack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));for(const k of p.keys)buffers[k]=p.get(k);}
const fake=(key)=>({meshKey:key,kind:key==='magoRachado'||key==='xama'||key==='gargula'||key==='brasa'||key==='sombra'?'rachado':key==='magoTreino'?'training':key==='ourico'||key==='errante'||key==='porcelana'||key==='fundido'?'errante':'golem',isBoss:['golem','colosso','matriarca','fornalha','escriba','artesao','imperatriz','titan'].includes(key),biomeBoss:['colosso','matriarca','fornalha','escriba','artesao','imperatriz'].includes(key),id:13,phase:1.33,hp:300,maxHp:500,moving:.65,stun:0,alive:true,attackBlend:.4,strikeBlend:.2});
function skinned(b,mat){
 const out=new Float32Array(b.pos.length);
 for(let i=0;i<b.pos.length;i+=3){let pack=Math.round(b.color[i]),wpack=Math.round(b.color[i+1]),w2=Math.round(b.color[i+2]),js=[pack%32,Math.floor(pack/32)%32,Math.floor(pack/1024)%32,Math.floor(pack/32768)%32].map(j=>j*16),ws=[wpack%256,Math.floor(wpack/256),w2,255-wpack%256-Math.floor(wpack/256)-w2];
  const [x,y,z]=b.pos.subarray(i,i+3);
  for(let a=0;a<4;a++){if(ws[a]<=0)continue;const p=js[a],w=ws[a]/255;out[i]+=(mat[p]*x+mat[p+4]*y+mat[p+8]*z+mat[p+12])*w;out[i+1]+=(mat[p+1]*x+mat[p+5]*y+mat[p+9]*z+mat[p+13])*w;out[i+2]+=(mat[p+2]*x+mat[p+6]*y+mat[p+10]*z+mat[p+14])*w;}
 }
 return out;
}
function stats(b,v){
 const edge=(data,a,c)=>Math.hypot(data[a]-data[c],data[a+1]-data[c+1],data[a+2]-data[c+2]);
 const ratios=[];for(let i=0;i<b.idx.length;i+=9){const a=b.idx[i]*3,c=b.idx[i+1]*3;
  const old=edge(b.pos,a,c);if(old<.004)continue;ratios.push(edge(v,a,c)/old);}
 ratios.sort((a,b)=>a-b);
 const d=[];for(let i=0;i<v.length;i+=3)d.push(Math.hypot(v[i]-b.pos[i],v[i+1]-b.pos[i+1],v[i+2]-b.pos[i+2]));
 return {stretch95:ratios[Math.floor(ratios.length*.95)]||1,stretch99:ratios[Math.floor(ratios.length*.99)]||1,max:Math.max(...ratios),move:Math.max(...d),low:Math.min(...v.filter((_,i)=>i%3===1)),high:Math.max(...v.filter((_,i)=>i%3===1))};
}
function matrixDelta(a,b){assert.equal(a.length,b.length);let d=0;for(let i=0;i<a.length;i++)d=Math.max(d,Math.abs(a[i]-b[i]));return d;}
const results=[];
for(const [key,cfg] of Object.entries(enemyV4Profiles)){
 assert(buffers[key],key+' data');
 const src=remapArcaneBossSkin(prepareTripoSkin(buffers[key],cfg),cfg);
 const e=fake(key),rig={...src,profile:cfg,matrices:new Float32Array(src.groups.length*16)};
 const combinations=key==='ourico'?['lunge','family:ourico']:e.isBoss?['slam','volley','eruption','family:'+key]:['lunge','cast','family:'+key];
 const maxStat={stretch95:0,stretch99:0,max:0,move:0,low:1,high:0};
 let samples=0,worst='',discontinuity=0,distinct=[];
 const sample=(move,phase,p,combo=0)=>{const enemy={...e,combatMove:move,combatPhase:phase,combatProgress:p,comboStep:combo,comboLength:3};
   const poses=choreographEnemy(enemy,1.27);assert(poses?.hierarchical);const mats=tripoPoseMatrices(rig,poses,enemy,1.27).slice();assert(mats.every(Number.isFinite),key+' finite mats');return mats;};
 for(const move of combinations){
  for(let combo=0;combo<=2;combo++){
   for(const phase of ['windup','active','recovery']){
    for(const p of [0,.20,.5,.71,.84,1]){
     const m=sample(move,phase,p,combo);samples++;
     if(combo===0&&(p===.71||p===1||p===.5)&&phase!=='windup'||(combo===0&&phase==='windup'&&p===.71)){
      for(const b of src.batches){const v=skinned(b,m);assert(v.every(Number.isFinite),key+' finite vertices');const a=stats(b,v);
       if(a.stretch99>maxStat.stretch99)worst=move+':'+phase+':'+p;
       for(const k of ['stretch95','stretch99','max','move','high'])maxStat[k]=Math.max(maxStat[k],a[k]);maxStat.low=Math.min(maxStat.low,a.low);
      }
     }
    }
   }
   // Matrix continuity, excluding representational 2π wrap which is equal as matrix.
   discontinuity=Math.max(discontinuity,matrixDelta(sample(move,'windup',1,combo),sample(move,'active',0,combo)),matrixDelta(sample(move,'active',1,combo),sample(move,'recovery',0,combo)),matrixDelta(sample(move,'recovery',1,combo),sample(move,'idle',0,combo)));
  }
  distinct.push(sample(move,'windup',.71,0));
 }
 const variant=matrixDelta(sample(combinations[0],'windup',.71,0),sample(combinations[0],'windup',.71,1));
 assert(variant>.005||['ourico','imperatriz','fornalha','golem','magoTreino','brasa','matriarca'].includes(key),key+' mirrored combo');
 assert(discontinuity<.00001,key+' phase discontinuity');
 assert(maxStat.move<1.7 && maxStat.high<2 && maxStat.low>-.7,key+' pose bounds');
 results.push({key,triangles:src.batches.reduce((a,b)=>a+b.idx.length/3,0),samples,...maxStat,worst,discontinuity,variant});
}
const slime=prepareSlimeVisual(buffers.slime,{yawDegrees:-90});assert(slime.triangles>0);
let slimeSamples=0;
for(const attack of [true,false])for(let i=0;i<=160;i++){
 const p=slimeChoreography({t:[0,0,0],q:[0,0,0,1],s:[1,1,1]},{id:2,slimeT:i/100,slimeHopping:true,slimeAttack:attack},14/30,35/30,1.6);
 assert(p.s.every(v=>v>0&&Number.isFinite(v)));assert(Math.abs(Math.hypot(...p.q)-1)<1e-6);
 slimeSamples++;
}
assert(choreographEnemy({...fake('golem'),farmGolem:true,titanMove:{kind:'titan-boulder'}},1)===null);
const titanIdle=choreographEnemy({...fake('golem'),farmGolem:true,combatPhase:'idle'},1);assert(titanIdle?.motionKey==='titan');
assert.equal(results.length,17);
console.log(JSON.stringify({results,slime:{triangles:slime.triangles,samples:slimeSamples},titan:'custom contact path preserved',total:results.length+2},null,2));
