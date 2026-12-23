// The clip data is evaluated Blender F-curves, not procedural pose scaling.
// Keep native AI clock and collision. Decode one clip at first use, sample
// normalized phases; linear interpolation of densely baked Bézier samples.
import {BLENDER_COMBAT_DATA} from './blender-combat-data.mjs?v=vale-vivo2';
const N=17,SCALE=4096,DEFAULT={dx:0,dy:0,dz:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1};
const props=Object.keys(DEFAULT), cache=new Map();
const sat=x=>Math.max(0,Math.min(1,Number(x)||0));
const sm=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
function decoded(key,move){
 const k=key+':'+move;
 if(cache.has(k))return cache.get(k);
 const text=BLENDER_COMBAT_DATA[key]?.clips[move];if(!text)return null;
 const bytes=Uint8Array.from(atob(text),x=>x.charCodeAt(0)),view=new DataView(bytes.buffer);
 const a=Float32Array.from({length:bytes.length/2},(_,i)=>view.getInt16(i*2,true)/SCALE);
 cache.set(k,a);return a;
}
const canonical=move=>move.startsWith('family:')?'family':move==='training-dodge'?'cast':move;
function row(key,move,phase,p){
 const meta=BLENDER_COMBAT_DATA[key],groups=meta?.groups, a=decoded(key,move);
 if(!a||!groups)return null;
 const stage={windup:0,active:1,recovery:2}[phase];if(stage==null)return null;
 const v=sat(p)*(N-1),j=Math.min(N-2,Math.floor(v)),u=v-j,stride=groups.length*9,
  x=(stage*N+j)*stride,y=x+stride;
 const q={};
 for(let k=0;k<groups.length;k++){
  const out={};for(let h=0;h<9;h++)out[props[h]]=a[x+k*9+h]*(1-u)+a[y+k*9+h]*u;
  q[groups[k]]=out;
 }
 return q;
}
function mirror(q){
 const swapped={};for(const k of Object.keys(q)){
  const mapped=k==='hand_L2'?'hand_R2':k==='hand_R2'?'hand_L2':k.endsWith('_L')?k.slice(0,-2)+'_R':k.endsWith('_R')?k.slice(0,-2)+'_L':k;
  const v=q[mapped]||DEFAULT;swapped[k]={...v,dx:-v.dx,ry:-v.ry,rz:-v.rz};
 }return swapped;
}
const blend=(a,b,t)=>Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,Object.fromEntries(props.map(n=>[n,(a[k]?.[n]??DEFAULT[n])*(1-t)+(b[k]?.[n]??DEFAULT[n])*t]))]));
export function sampleBlenderCombat(key,clock,e,idle){
 let move=canonical(String(clock.move||''));const meta=BLENDER_COMBAT_DATA[key];
 if(!meta||clock.phase==='idle'||key==='titan'||key==='slime')return null;
 if(!meta.clips[move])move=meta.clips.cast?'cast':meta.clips.lunge?'lunge':meta.clips.slam?'slam':null;
 if(!move)return null;
 let q=row(key,move,clock.phase,clock.p);if(!q)return null;
 if(clock.combo%2===1)q=mirror(q);
 // Preserve the continuous live gait at the first/last key, not a snap to
 // the fixed preview rest pose. Combination follow-ups remain committed.
 let weight=1;
 if(clock.phase==='windup')weight=sm(0,.20,clock.p);
 else if(clock.phase==='recovery')weight=1-sm(.70,1,clock.p);
 q=blend(idle,q,weight);
 // Synchronize secondary ornament/palm recoil to the actual family marks.
 // Damage remains strictly in the AI's event handler.
 if(move==='family'&&clock.phase==='active'&&e.familyCast?.marks?.length){
  let v=0;for(const mark of e.familyCast.marks){const age=e.familyCast.t-mark.at;v=Math.max(v,sm(0,.045,age)*(1-sm(.045,.14,age)));}
  v*=sm(0,.06,clock.p)*(1-sm(.89,1,clock.p));
  if(q.extra){q.extra.sx*=1+.05*v;q.extra.sy*=1+.06*v;q.extra.sz*=1+.05*v;}
  if(q.hand_L2){q.hand_L2.dz+=.028*v;q.hand_R2.dz+=.028*v;}
 }
 q.fromBlender=true;
 return q;
}
export function sampleBlenderTitan(e){
 const a=e.titanMove;if(!a)return null;
 const stage=a.t<a.windup?'windup':a.t<a.release?'active':'recovery';
 const p=stage==='windup'?a.t/a.windup:stage==='active'?(a.t-a.windup)/(a.release-a.windup):(a.t-a.release)/(a.duration-a.release);
 return row('titan',a.kind,stage,p);
}
export function sampleBlenderSlime(t,end){
 const a=decoded('slime','hop');if(!a)return null;
 const pos=sat(t/end)*64,i=Math.min(63,Math.floor(pos)),u=pos-i,v=[];
 for(let k=0;k<6;k++)v[k]=a[i*6+k]*(1-u)+a[(i+1)*6+k]*u;
 return {angles:v.slice(0,3),scale:v.slice(3)};
}
