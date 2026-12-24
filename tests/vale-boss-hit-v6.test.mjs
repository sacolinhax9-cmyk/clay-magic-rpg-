import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {decodeEnemyPack} from '../vale-doom/src/enemy-assets-v4.mjs';
import {prepareTripoSkin,tripoPoseMatrices,decodeTripoGLB} from '../vale-doom/src/enemy-tripo-skin.mjs';
import {remapArcaneBossSkin} from '../vale-doom/src/arcane-boss-parts.mjs';
import {enemyV4Profiles} from '../vale-doom/src/enemy-v4-profiles.mjs';
import {computeEnemyPoses} from '../vale-doom/src/enemy_anim.js';
import {loadArenaTitan,drawArenaTitan} from '../vale-doom/src/arena-titan.js';
import {BOSS_HIT_V6_DATA as DATA} from '../vale-doom/src/boss-hit-v6-data.mjs';
import {applyV6BossReaction,startV6BossReaction,tickV6BossReaction,clearV6BossReaction,v6StrongStunDuration,V6_REACTION_DURATIONS} from '../vale-doom/src/boss-hit-v6.mjs';
const clips=DATA.clips;
const fresh=key=>({meshKey:key==='titan'?'golem':key,isBoss:true,biomeBoss:!['titan','golem'].includes(key),farmGolem:key==='titan',id:2,phase:0,hp:100,maxHp:100,moving:0,stun:0,alive:true,attackBlend:0,strikeBlend:0,hitFlash:0,aiState:'chase',x:0,z:0,scale:2,rot:0,cracks:0,shellActive:true});
const diff=(a,b)=>Math.max(...Array.from(a,(v,i)=>Math.abs(v-b[i])));
const rotations=q=>['torso','head','arm_L','arm_R','forearm_L','forearm_R'].flatMap(p=>['rx','ry','rz'].map(k=>q[p]?.[k]??0));
test('V6 source contains nine distinct authored recoil clips plus charged frame 102, all returning to rest',()=>{
 assert.deepEqual(clips.map(c=>c.frame),[10,20,45,74,102,131,157,170,198,102]);
 assert.equal(DATA.rate,120);assert.equal(DATA.sourceSha256.length,64);assert.equal(DATA.labSha256.length,64);
 for(const c of clips){
  assert(c.rows.every(r=>r.length===33&&r.every(Number.isFinite)));
  assert(c.rows.some(r=>Math.hypot(...r.slice(0,18))>.1));
  assert(c.rows.at(-1).every(x=>x===0));
 }
 assert.equal(new Set(clips.map(c=>JSON.stringify(c.rows))).size,10);
 assert.equal(DATA.staggerRows.length,31);
});
test('hit clock rejects nonboss and duplicate contact, blends buffered hits, and strong recovery clears',()=>{
 const e=fresh('colosso');assert.equal(startV6BossReaction({...e,isBoss:false},0),false);
 const base=computeEnemyPoses(e,0);assert.equal(applyV6BossReaction(base,e),base);
 assert.equal(startV6BossReaction(e,0),true);assert.equal(startV6BossReaction(e,0),false);
 tickV6BossReaction(e,.12);const before=rotations(applyV6BossReaction(base,e));
 assert.equal(startV6BossReaction(e,1),true);const after=rotations(applyV6BossReaction(base,e));
 assert(diff(before,after)<1e-6,'blend retains visible pose on buffered next punch');
 tickV6BossReaction(e,V6_REACTION_DURATIONS[1]+.01);assert.equal(e.v6BossReaction,null);
 assert.equal(startV6BossReaction(e,8,true,1),true);assert.equal(e.v6BossReaction.index,9);assert.equal(e.v6BossReaction.stunLeft,v6StrongStunDuration(1));
 tickV6BossReaction(e,.7);assert(e.v6BossReaction.stunLeft>0);
 assert(diff(rotations(base),rotations(applyV6BossReaction(base,e)))>.03,'charged stagger persists after main reaction');
 tickV6BossReaction(e,2);assert.equal(e.v6BossReaction,null);
 startV6BossReaction(e,0);e.dying=true;tickV6BossReaction(e,0);assert.equal(e.v6BossReaction,null);
 assert.equal(startV6BossReaction(e,0),false);clearV6BossReaction(e);
});
const buffers={};
for(const name of ['boss-arcane-v4','boss-nature-v4']){
 const raw=fs.readFileSync(new URL('../chefes/assets/enemies-v4/'+name+'.bin',import.meta.url));
 const pack=decodeEnemyPack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));for(const k of pack.keys)buffers[k]=pack.get(k);
}
const skinPoint=(b,mat,i,out)=>{
 const pack=Math.round(b.color[i]),wpack=Math.round(b.color[i+1]),w2=Math.round(b.color[i+2]),js=[pack%32,Math.floor(pack/32)%32,Math.floor(pack/1024)%32,Math.floor(pack/32768)%32],ws=[wpack%256,Math.floor(wpack/256),w2,255-wpack%256-Math.floor(wpack/256)-w2],x=b.pos[i],y=b.pos[i+1],z=b.pos[i+2];
 out[0]=out[1]=out[2]=0;
 for(let a=0;a<4;a++){if(!ws[a])continue;const p=js[a]*16,w=ws[a]/255;out[0]+=(mat[p]*x+mat[p+4]*y+mat[p+8]*z+mat[p+12])*w;out[1]+=(mat[p+1]*x+mat[p+5]*y+mat[p+9]*z+mat[p+13])*w;out[2]+=(mat[p+2]*x+mat[p+6]*y+mat[p+10]*z+mat[p+14])*w;}
};
for(const key of ['golem','colosso','escriba','fornalha','matriarca','artesao','imperatriz']){
 test(key+': all ten V6 responses animate original geometry without replacing Codex poses',()=>{
  const cfg=enemyV4Profiles[key],src=remapArcaneBossSkin(prepareTripoSkin(buffers[key],cfg),cfg),rig={...src,profile:cfg,matrices:new Float32Array(src.groups.length*16)};
  const e=fresh(key),base=computeEnemyPoses(e,0),mat0=tripoPoseMatrices(rig,base,e,0).slice();
  let count=0,maxFloorDrop=0,maxVertexShift=0;
  const fingerprints=[];
  for(let i=0;i<10;i++){
   clearV6BossReaction(e);startV6BossReaction(e,i,i===9,1);
   const duration=clips[i].duration;
   let peak=0;
   for(let j=1;j<=7;j++){
    tickV6BossReaction(e,duration/8);
    const p=computeEnemyPoses(e,0),mat=tripoPoseMatrices(rig,p,e,0).slice();
    assert.equal(p.fromV6BossHit,true);assert(mat.every(Number.isFinite));count++;
    peak=Math.max(peak,diff(mat,mat0));
    if(!cfg.hover)for(const part of ['leg_L','leg_R','shin_L','shin_R']){
     const j=rig.groups.indexOf(part)*16;
     assert(diff(mat.slice(j,j+16),mat0.slice(j,j+16))<1e-6,'existing foot support unchanged '+part);
    }
    if(j===2||j===4||j===6){
     for(const b of src.batches){
      const at=[0,0,0],orig=[0,0,0];
      let min=Infinity,min0=Infinity;
      for(let k=0;k<b.pos.length;k+=3){
       skinPoint(b,mat,k,at);skinPoint(b,mat0,k,orig);
       assert(at.every(Number.isFinite));min=Math.min(min,at[1]);min0=Math.min(min0,orig[1]);
       maxVertexShift=Math.max(maxVertexShift,Math.hypot(...at.map((v,n)=>v-orig[n])));
      }
      maxFloorDrop=Math.max(maxFloorDrop,min0-min);
     }
    }
   }
   assert(peak>.04,'visible recoil');
   fingerprints.push(peak.toFixed(4));
   tickV6BossReaction(e,2);assert.equal(e.v6BossReaction,null);
   assert(diff(tripoPoseMatrices(rig,computeEnemyPoses(e,0),e,0),mat0)<1e-6,'idle restored exactly');
  }
  assert(new Set(fingerprints).size>=7,'distinct strike paths');
  assert(maxFloorDrop<.08,key+' no large floor penetration: '+maxFloorDrop);
  assert(maxVertexShift<.75,key+' deformation bounded: '+maxVertexShift);
  console.log(JSON.stringify({key,samples:count,nativeVertices:src.nativeVertices,maxFloorDrop,maxVertexShift}));
 });
}
test('Titã original Tripo 24-bone draw path receives all ten V6 reactions and preserves its attacks after release',async()=>{
 const prevFetch=globalThis.fetch,prevImage=globalThis.Image;
 globalThis.fetch=async(url,opts)=>{const u=new URL(url);if(u.protocol==='blob:')return prevFetch(url,opts);if(u.protocol==='file:'){u.search='';return new Response(fs.readFileSync(u));}throw Error('unexpected '+url)};
 globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload())}};
 const gl=new Proxy({createTexture:()=>({})},{get:(t,k)=>t[k]??(()=>{})});let matrices;
 const renderer={gl,mesh(data,idx){return {p:data.p}},draw(mesh,mtx,opts){assert(mtx.every(Number.isFinite));matrices=opts.titanSkin.slice();assert(matrices.every(Number.isFinite));}};
 try{
  const titan=await loadArenaTitan(renderer);assert.equal(titan.source,'tripo-v4');const e=fresh('titan');
  drawArenaTitan(renderer,titan,e,0);const base=matrices;
  for(let i=0;i<10;i++){
   startV6BossReaction(e,i,i===9,1);tickV6BossReaction(e,.12);drawArenaTitan(renderer,titan,e,0);
   assert(diff(matrices,base)>.02,'titan recoil '+i);
   tickV6BossReaction(e,2);drawArenaTitan(renderer,titan,e,0);assert(diff(matrices,base)<1e-6);
  }
  const existing={...e,titanMove:{kind:'titan-sweep',t:.35,windup:.8,release:1.1,duration:1.7},aiState:'windup'};
  drawArenaTitan(renderer,titan,existing,0);const attack=matrices; assert(diff(attack,base)>.01);
  startV6BossReaction(existing,2);tickV6BossReaction(existing,.12);drawArenaTitan(renderer,titan,existing,0);assert(diff(matrices,attack)>.01);
  tickV6BossReaction(existing,2);drawArenaTitan(renderer,titan,existing,0);assert(diff(matrices,attack)<1e-6);
 }finally{globalThis.fetch=prevFetch;globalThis.Image=prevImage}
});
