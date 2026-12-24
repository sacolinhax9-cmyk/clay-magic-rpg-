import {ACTIONS} from './novas.mjs?v=21';
import {cubic} from './spline.mjs';
import {BIOME_ACTIONS as PREVIOUS} from './biome-actions.mjs?v=duelo4';
const BIOME_ACTIONS=Object.fromEntries(Object.keys(PREVIOUS).map(k=>[k,{...PREVIOUS[k],...ACTIONS[k]}]));
// The clip data is evaluated Blender F-curves, not procedural pose scaling.
// Keep native AI clock and collision. Decode one clip at first use, sample
// normalized phases; monotonic cubic interpolation of densely baked Bézier samples.
import {BLENDER_COMBAT_DATA} from './blender-combat-data.mjs?v=vale-vivo2';
import {BLENDER_MOTION_V3} from './blender-motion-v3-data.mjs?v=duelo3';
const N=17,SCALE=4096,DEFAULT={dx:0,dy:0,dz:0,rx:0,ry:0,rz:0,sx:1,sy:1,sz:1};
const props=Object.keys(DEFAULT), cache=new Map();
const sat=x=>Math.max(0,Math.min(1,Number(x)||0));
const sm=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
function decoded(key,move,kind='attack'){
 const k=key+':'+kind+':'+move;
 if(cache.has(k))return cache.get(k);
 const text=(kind==='attack'?BIOME_ACTIONS[key]?.[move]:null)??BLENDER_MOTION_V3[key]?.[kind]?.[move]??(kind==='attack'?BLENDER_COMBAT_DATA[key]?.clips[move]:null);if(!text)return null;
 const bytes=Uint8Array.from(atob(text),x=>x.charCodeAt(0)),view=new DataView(bytes.buffer);
 const a=Float32Array.from({length:bytes.length/2},(_,i)=>view.getInt16(i*2,true)/SCALE);
 cache.set(k,a);return a;
}
const canonical=move=>move.startsWith('family:')?'family':move==='training-dodge'?'cast':move;
function row(key,move,phase,p){
 const meta=BLENDER_MOTION_V3[key]??BLENDER_COMBAT_DATA[key],groups=meta?.groups, a=decoded(key,move);
 if(!a||!groups)return null;
 const stage={windup:0,active:1,recovery:2}[phase];if(stage==null)return null;
 const v=sat(p)*(N-1),j=Math.min(N-2,Math.floor(v)),u=v-j,stride=groups.length*9,
  x=(stage*N+j)*stride,y=x+stride;
 const q={};
 for(let k=0;k<groups.length;k++){
  const out={};for(let h=0;h<9;h++){
   const i=x+k*9+h;
   out[props[h]]=cubic(a[i-(j?stride:0)],a[i],a[i+stride],a[i+(j<N-2?2:1)*stride],u);
  }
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
// Carry weight into the next strike instead of going through the idle pose.
// Use a common stance per rig so e.g. slam -> volley joins at the same pose.
// Legs stay on the live gait while a melee attacker closes the last gap.
function loadedGuard(key,clips,lead,idle){
 const move=clips.slam?'slam':clips.lunge?'lunge':'cast';
 let pose=row(key,move,'windup',.42);
 if(!pose)return idle;
 if(lead%2)pose=mirror(pose);
 const out={...idle};
 for(const [part,v] of Object.entries(pose)){
  if(/^(leg|shin|foot)/.test(part))continue;
  const a=idle[part]??DEFAULT,amount=part==='head'?.42:.69;
  out[part]=Object.fromEntries(props.map(n=>[n,a[n]+amount*(v[n]-a[n])]));
 }
 return out;
}
export function sampleBlenderCombat(key,clock,e,idle){
 let move=canonical(String(clock.move||''));const meta=BLENDER_MOTION_V3[key]??BLENDER_COMBAT_DATA[key];
 const clips=meta?.attack??meta?.clips;
 if(!meta||key==='titan'||key==='slime')return null;
 if(clock.phase==='idle'){
  if(!e.mobComboPending||!e.mobComboTTL||e.stun>0||e.dying||e.allyTime>0||
     e.gravityHeld||e.doomHeld||e.darkBladePin)return null;
  return blend(idle,loadedGuard(key,clips,clock.combo+1,idle),sm(0,.22,e.mobComboTTL));
 }
 if(!clips[move]&&!BIOME_ACTIONS[key]?.[move])move=clips.cast?'cast':clips.lunge?'lunge':clips.slam?'slam':null;
 if(!move)return null;
 let q=row(key,move,clock.phase,clock.p);if(!q)return null;
 if(move==="crown"&&clock.phase==="recovery"&&q.extra)q.extra.ry-=2*Math.PI;
 if(!BIOME_ACTIONS[key]?.[move]&&clock.combo%2===1)q=mirror(q);
 // Preserve the continuous live gait at the first/last key, not a snap to
 // the fixed preview rest pose. Combination follow-ups remain committed.
 let weight=1;
 if(clock.phase==='windup')weight=sm(0,.20,clock.p);
 else if(clock.phase==='recovery')weight=1-sm(.70,1,clock.p);
 q=blend(idle,q,weight);
 const chain=!!e.bossCombat||move==='lunge'||move==='cast';
 if(chain&&clock.phase==='windup'&&clock.combo>0&&clock.p<.44){
  const guard=loadedGuard(key,clips,clock.combo,idle);
  const held=e.bossCombat?1:sm(0,.22,e.guardRemaining??1);
  q=blend(q,guard,held*(1-sm(.06,.44,clock.p)));
 }else if(chain&&clock.phase==='recovery'&&
    (e.mobComboPending>0||e.bossCombat&&clock.combo+1<e.comboLength)){
  q=blend(q,loadedGuard(key,clips,clock.combo+1,idle),sm(.22,.98,clock.p));
 }
 // Synchronize secondary ornament/palm recoil to the actual family marks.
 // Damage remains strictly in the AI's event handler.
 if(move==='family'&&clock.phase==='active'&&e.familyCast?.marks?.length){
  let v=0;for(const mark of e.familyCast.marks){const age=e.familyCast.t-mark.at;v=Math.max(v,sm(0,.045,age)*(1-sm(.045,.14,age)));}
  v*=sm(0,.06,clock.p)*(1-sm(.89,1,clock.p));
  if(q.extra){q.extra.sx*=1+.05*v;q.extra.sy*=1+.06*v;q.extra.sz*=1+.05*v;}
  if(q.hand_L2){q.hand_L2.dz+=.028*v;q.hand_R2.dz+=.028*v;}
 }
 q.fromBlender=true;q.biomeAction=!!BIOME_ACTIONS[key]?.[move];q.fromV3=q.biomeAction||!!BLENDER_MOTION_V3[key]?.attack[move];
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

// Distances come from simulation, not fixed wall-clock animation playback.
function gaitRow(key,move,phase){
 const groups=BLENDER_MOTION_V3[key]?.groups,a=decoded(key,move,'gait');if(!groups||!a)return null;
 const count=33, v=(((phase%1)+1)%1)*(count-1),j=Math.min(count-2,Math.floor(v)),u=v-j,stride=groups.length*9;
 const q={};for(let k=0;k<groups.length;k++){
  const p={};for(let h=0;h<9;h++){const x=j*stride+k*9+h;p[props[h]]=a[x]*(1-u)+a[x+stride]*u;}
  q[groups[k]]=p;
 }return q;
}
export function sampleBlenderLocomotion(key,e,time,legacyIdle){
 const meta=BLENDER_MOTION_V3[key];if(!meta||key==='slime')return null;
 const stopped=e.stun>0||e.darkBladePin||e.gravityHeld||e.doomHeld||e.dying;
 const mv=stopped?0:sat(e.moving),id=Number(e.id)||0;
 const idle=gaitRow(key,'idle',(Number(time)||0)*.73+id*.117);if(!idle)return null;
 const rest=blend(legacyIdle,idle,1);
 if(mv<.025)return rest;
 const fast=e.aiState==='chase'||mv>.75, stride=Math.max(.3,(Number(e.scale)||1)*(fast?.60:.47));
 const phase=Number.isFinite(e.visualTravel)?e.visualTravel/stride:(Number(e.phase)||0)/(2*Math.PI);
 const side=Number(e.gaitSide)||0, forward=Number(e.gaitForward)||0;
 const direct=gaitRow(key,fast?'run':'walk',forward<-.25?-phase:phase)??idle;
 let lateral=gaitRow(key,'strafe',phase);if(lateral&&side<0)lateral=mirror(lateral);
 const motion=lateral?blend(direct,lateral,sat(Math.abs(side))):direct;
 return blend(rest,blend(legacyIdle,motion,1),sm(.025,.68,mv));
}
export function sampleBlenderSlimeIdle(e){
 const q=gaitRow('slime','idle',(Number(e.slimeWait)||0)*.6+(Number(e.id)||0)*.117)?.body;
 return q?{angles:[q.rx,q.ry,q.rz],scale:[q.sx,q.sy,q.sz]}:null;
}
