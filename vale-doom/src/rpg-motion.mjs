// Explosive LLC RPG Animations GLB FREE, official Godot Asset Store MIT listing.
// Only palette and cadence: world movement, collisions and effects remain in the game controller.
import {motionTime} from './raildo-v11.js?v=63';
import {rpgGaitData} from './rpg-gait-data.mjs?v=locomocao63-raildo';
import {clamp,smooth} from './math.js';
import {pinMixedRunFeet} from './corrida-direcional.mjs?v=locomocao63-raildo';
import {blendGaitPalettes} from './conjuracao.mjs?v=locomocao63-raildo';
const dirs=['Forward','ForwardLeft','Left','BackwardLeft','Backward','BackwardRight','Right','ForwardRight'];
const alias={mago:'mago',maga:'maga',mage:'mago',energia:'maga',nexus:'nexus',cogumela:'cogumela'};
const tau=2*Math.PI;
const metadata=(hero,key)=>rpgGaitData[alias[hero]]?.[key];
const wrap=x=>((x%1)+1)%1;
const fullRun=p=>(p.gaitRun??0)>.52;
function keyFor(dir,run,sprint){return run?(dir==='Forward'&&sprint?'RPG Sprint':'RPG Run '+dir):'RPG Strafe '+dir;}
export function hasRpgClips(authored){return !!authored?.clips?.has('RPG Jump Land')&&authored.clips.has('RPG Run Forward');}
export function advanceRpgGait(p,hero,{dx,dz,dt,sprint,inAir,blocked=false}){
 const state=p.rpgGait??={phase:wrap((p.importedGaitPhase??p.phase??0)/tau),a:'Forward',b:'Forward',mix:0,sprint:false};
 const dist=Math.hypot(dx,dz);
 if(inAir||blocked||dist<1e-6||dt<=0)return state;
 const run=fullRun(p),c=Math.cos(p.rot??0),s=Math.sin(p.rot??0);
 const x=dx*c-dz*s,z=dx*s+dz*c;
 const f=wrap(Math.atan2(x,z)/tau)*8,i=Math.floor(f)%8;
 const a=dirs[i],b=dirs[(i+1)%8],ka=keyFor(a,run,sprint),kb=keyFor(b,run,sprint);
 // Match the original forward cycles to Vale's controller speeds.
 const forward=run?6.2*22/30:3.45*23/30;
 const la=a==='Forward'?forward:metadata(hero,ka)?.stride??1.2;
 const lb=b==='Forward'?forward:metadata(hero,kb)?.stride??1.2;
 // Blend displacement vectors, not their lengths alone. Travel and cycle
 // remain synchronized, even diagonally or when a wall blocks all movement.
 const aa=i*Math.PI/4,bb=(i+1)*Math.PI/4;
 const A=[Math.sin(aa)*la,Math.cos(aa)*la],B=[Math.sin(bb)*lb,Math.cos(bb)*lb];
 const ux=x/dist,uz=z/dist,pa=A[0]*uz-A[1]*ux,pb=B[0]*uz-B[1]*ux;
 const mix=Math.abs(pa-pb)>1e-8?clamp(pa/(pa-pb),0,1):f-i;
 const stride=clamp((A[0]*(1-mix)+B[0]*mix)*ux+(A[1]*(1-mix)+B[1]*mix)*uz,.45,4.6);
 Object.assign(state,{a,b,mix,run,sprint:!!sprint,stride,phase:wrap(state.phase+dist/stride)});
 return state;
}
function atPhase(authored,rig,hero,key,phase){
 const clip=authored.clips.get(key);
 if(!clip)return null;
 const p=wrap(phase),palette=authored.sample(key,p*clip.duration),data=metadata(hero,key);
 if(!rig||!data)return {palette,plants:{}};
 const f=p*(data.toes.length-1),n=Math.floor(f),m=Math.min(n+1,data.toes.length-1),u=f-n;
 const plants={};
 for(const [j,k] of ['Left','Right'].entries()){
  const A=data.toes[n][j],B=data.toes[m][j],w=data.contacts[n][j]*(1-u)+data.contacts[m][j]*u;
  if(w>0)plants[k]={at:A.map((v,i)=>v*(1-u)+B[i]*u),weight:w};
 }
 return {palette,plants};
}
export function sampleRpgGround(authored,key,p,time=0){
 if(!hasRpgClips(authored))return null;
 if(key==='look_around')return authored.sample(authored.raildo?'look_around':'RPG Idle',time);
 if(!['walk','run'].includes(key))return null;
 const state=p.rpgGait,rig=authored.rpgRig,hero=authored.rpgHero,run=key==='run';
 // Keep v63 strafing and reverse clips, including their contact solver.
 if(authored.raildo){
  const mix=state?.mix??0;
  const strength=!state?1:state.a==='Forward'?1-mix:state.b==='Forward'?mix:0;
  if(strength>0){
   const seconds=state?state.phase*authored.clips.get(key).duration:p.rpgPreviewElapsed??time;
   const pose=authored.sample(key,seconds);
   authored.clothPose={key,time:seconds,strength};
   if(strength>=.99999)return pose;
   const other=state.a==='Forward'?state.b:state.a;
   const side=atPhase(authored,rig,hero,keyFor(other,run,false),state.phase);
   return side?blendGaitPalettes(side.palette,pose,strength):pose;
  }
 }
 // Portraits and older callers have no distance state. Use the exact authored elapsed time.
 if(!state||!hero){
  const name=keyFor('Forward',run,false);
  const dur=authored.clips.get(name)?.duration??1;
  const previewPhase=Number.isFinite(p.rpgPreviewElapsed)?p.rpgPreviewElapsed/dur:Number.isFinite(time)?time/dur:0;
  const data=atPhase(authored,rig,hero,name,previewPhase);
  return data?rig?pinMixedRunFeet(rig,data.palette,data.plants):data.palette:null;
 }
 const a=keyFor(state.a,run,state.sprint),b=keyFor(state.b,run,state.sprint),weight=state.mix??0;
 const A=atPhase(authored,rig,hero,a,state.phase),B=atPhase(authored,rig,hero,b,state.phase);
 if(!A&&!B)return null;
 if(!B||(A&&weight<=1e-5))return rig?pinMixedRunFeet(rig,A.palette,A.plants):A.palette;
 if(!A||weight>=1-1e-5)return rig?pinMixedRunFeet(rig,B.palette,B.plants):B.palette;
 const pose=blendGaitPalettes(A.palette,B.palette,weight),plants={};
 for(const k of ['Left','Right']){
  const left=A.plants[k],right=B.plants[k];
  if(left&&right)plants[k]={at:left.at.map((v,i)=>v*(1-weight)+right.at[i]*weight),weight:Math.min(left.weight,right.weight)};
 }
 return rig?pinMixedRunFeet(rig,pose,plants):pose;
}
export function rpgJumpActive(authored,p){return hasRpgClips(authored)&&(p.gaitAir||(p.land>0&&(p.landAge??1)<.24));}
export function rpgJumpTime(p,clipDuration){
 const landStart=.59; // Jump/Land overlap begins after the take-off and aerial sequence.
 if(p.gaitAir)return clamp((p.gaitAirAge??0)/(.92),0,1)*landStart;
 return landStart+clamp((p.landAge??0)/.24,0,1)*(clipDuration-landStart);
}
export function sampleRpgJump(authored,p){
 if(!rpgJumpActive(authored,p))return null;
 if(authored.raildo){
  const time=motionTime(p,p.gaitAir?'jump':'land',0);
  authored.clothPose={key:'jump',time,strength:1};
  return authored.sample('jump',time,{loop:false});
 }
 const d=authored.clips.get('RPG Jump Land').duration;
 return authored.sample('RPG Jump Land',rpgJumpTime(p,d),{loop:false});
}
