import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {choreographEnemy} from '../vale-doom/src/enemy-choreography.mjs';
import {prepareTripoSkin,tripoPoseMatrices} from '../vale-doom/src/enemy-tripo-skin.mjs';
import {enemyV4Profiles} from '../vale-doom/src/enemy-v4-profiles.mjs';
import {decodeEnemyPack} from '../vale-doom/src/enemy-assets-v4.mjs';

const packs=['boss-nature-v4','boss-arcane-v4','enemies-forest-v4','enemies-biomes-v4a','enemies-biomes-v4b'].map(name=>{
 const b=fs.readFileSync(new URL('../vale-doom/assets/enemies-v4/'+name+'.bin',import.meta.url));
 return decodeEnemyPack(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
});
function load(key){
 const profile=enemyV4Profiles[key];
 const src=prepareTripoSkin(packs.find(p=>p.keys.includes(key)).get(key),profile);
 return {...src,profile,matrices:new Float32Array(16*src.groups.length)};
}
function pose(rig,key,move,comboStep,combatProgress,combatPhase='active'){
 const e={meshKey:key,combatPhase,combatProgress,combatMove:move,comboStep,id:2,moving:0,phase:0,isBoss:move==='slam'};
 return tripoPoseMatrices(rig,choreographEnemy(e,1),e,1);
}
function point(m,j,[x,y,z]){
 return [0,1,2].map(k=>{const i=16*j+k;return m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12];});
}
for(const key of ['errante','fundido','porcelana','xama','magoRachado','magoTreino','sombra']){
 test(key+' • cotovelo acima do punho e alcance frontal alternado',()=>{
  const rig=load(key),move=['errante','fundido','porcelana'].includes(key)?'lunge':'cast';
  for(const [step,side] of ['R','L'].entries()){
   const elbow=rig.groups.indexOf('forearm_'+side),wrist=rig.wrists[side];
   assert.ok(rig.pivots[elbow][1]>wrist[1]+.05,'ForeArm precisa ser o pivô, não a mão');
   const m=pose(rig,key,move,step,0);
   const [x,,z]=point(m,elbow,wrist);
   assert.ok(z>.20 && Math.abs(x)<z*.58,'punho saiu da linha de ataque');
   const other=step?'R':'L';
   assert.ok(z>point(m,rig.groups.indexOf('forearm_'+other),rig.wrists[other])[2]+.20);
  }
 });
}
// Measure actual low points of both hands using the same packed weights as WebGL.
function handFloor(rig,m){
 const low=[Infinity,Infinity],ids=['forearm_L','forearm_R'].map(k=>rig.groups.indexOf(k));
 for(const {pos,color} of rig.batches)for(let i=0;i<pos.length;i+=3){
  const joints=color[i],hand=ids.indexOf(joints%32);
  if(hand<0)continue;
  const a=color[i+1]%256,b=Math.floor(color[i+1]/256),c=color[i+2];
  let y=0;
  for(const [k,w] of [a,b,c,255-a-b-c].entries()){
   if(w===0)continue;
   const j=16*((joints>>>(5*k))&31);
   y+=w*(m[j+1]*pos[i]+m[j+5]*pos[i+1]+m[j+9]*pos[i+2]+m[j+13])/255;
  }
  low[hand]=Math.min(low[hand],y);
 }
 return low;
}
for(const key of ['golem','colosso','fornalha','escriba']){
 test(key+' • mãos acima dos ombros e contato no chão',()=>{
  const rig=load(key);
  for(const step of [0,1]){
   const up=pose(rig,key,'slam',step,.71,'windup');
   for(const side of ['L','R']){
    const j=rig.groups.indexOf('arm_'+side);
    assert.ok(point(up,rig.groups.indexOf('forearm_'+side),rig.wrists[side])[1]>point(up,j,rig.pivots[j])[1]+.1);
   }
   for(const p of [0,.125,.25,.5]){
    const low=handFloor(rig,pose(rig,key,'slam',step,p));
    assert.ok(low.every(y=>y>-.04 && y<.06),step+' '+p+' '+low);
   }
  }
 });
}
