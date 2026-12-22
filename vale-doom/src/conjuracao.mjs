import {sampleRpgJump} from './rpg-motion.mjs?v=locomocao63-raildo4';
import {castData} from './conjuracao-data.mjs?v=cast1';
import {mul,clamp,smooth} from './math.js';
import {sampleStaffCompatibleLocomotion,selectStaffGaitKey} from './hero-staff-transfer.js?v=locomocao63-raildo4';

// Visual cues only. Never drive damage, projectiles, targeting, or cooldowns.
const motion=(clip,release,tail,extra={})=>Object.freeze({clip,release,tail,...extra});
export const CAST_MOTIONS=Object.freeze({
 energia:Object.freeze({spell:motion('Direct2H',0,.63),exile:motion('Omni',0,.72)}),
 nexus:Object.freeze({spell:motion('Call1H_L',.71,.63,{formation:true}),ultimate:motion('Omni',4.29,.68)}),
 mage:Object.freeze({spell:motion('Direct1H_R',.015,.52),exile:motion('Direct1H_L',.015,.49),ultimate:motion('Omni',1.19,.60)}),
 cogumela:Object.freeze({spell:motion('Call1H_L',.025,.52,{staffHand:'right'}),exile:motion('Direct1H_L',.015,.49,{staffHand:'right'})})
});
const alias=Object.freeze({energia:'maga',nexus:'nexus',mage:'mago',cogumela:'cogumela'});
const EPS=1e-6;
const locomotionKey=p=>(p.moving??0)>.045?selectStaffGaitKey(p):'look_around';
const qnorm=q=>{const n=Math.hypot(...q)||1;return Array.from(q,v=>v/n);};
function nlerp(a,b,u){
 const sign=a.reduce((s,v,i)=>s+v*b[i],0)<0?-1:1;
 return qnorm(a.map((v,i)=>v*(1-u)+b[i]*u*sign));
}
function getQuats(clip,time,wrap=false){
 const x=clamp((wrap?((time%clip.duration)+clip.duration)%clip.duration:time)*clip.fps,0,clip.quats.length-1);
 const n=Math.floor(x),a=clip.quats[n],b=clip.quats[Math.min(clip.quats.length-1,n+1)],u=x-n;
 return Object.fromEntries(clip.names.map((name,i)=>{
  const off=i*4, a4=a.slice(off,off+4), b4=b.slice(off,off+4);
  return [name,nlerp(a4,b4,u)];
 }));
}
export function beginCastVisual(hero,id,field=null){
 const cfg=CAST_MOTIONS[hero]?.[id];
 return cfg?{hero,id,cfg,field,elapsed:0,releaseAt:cfg.formation&&field?.scene?null:cfg.release}:null;
}
export function advanceCastVisual(cast,dt,hero){
 if(!cast||cast.hero!==hero)return null;
 cast.elapsed+=Math.max(0,Number.isFinite(dt)?dt:0);
 if(cast.cfg.formation&&cast.releaseAt===null){
  const phase=cast.field?.scene?.phase;
  if(phase==='failed'||phase==='done')return null;
  if(phase!=='forming'||cast.elapsed>=9)cast.releaseAt=cast.elapsed;
 }
 const release=cast.releaseAt;
 return release!==null&&cast.elapsed>=release+cast.cfg.tail?null:cast;
}
export function energyCastVisual(action){
 const id=action?.id==='energyRajada'?'spell':action?.id==='energyCerco'?'exile':null;
 if(!id)return null;
 const visual=beginCastVisual('energia',id);
 visual.elapsed=action.elapsed||0;
 visual.releaseAt=action.field?.charge??0;
 visual.holdNeutral=true;
 return visual;
}
export function castPosePacket(cast){
 if(!cast)return null;
 const {cfg,hero,id,elapsed,releaseAt}=cast;
 const library=castData[alias[hero]],load=library?.[cfg.clip+'_Load'],release=library?.[cfg.clip+'_Cast'];
 if(!load||!release)return null;
 const released=releaseAt!==null&&elapsed>=releaseAt;
 const age=released?elapsed-releaseAt:0;
 const chargeTime=Math.max(0,elapsed-.15)*.79;
 const preparing=releaseAt===null||releaseAt>.16;
 if(released&&age>=cfg.tail)return cast.holdNeutral?{hero,id,key:cfg.clip,phase:'recover',staffHand:null,source:release.source,rotations:{},weight:0}:null;
 let q=preparing?getQuats(load,chargeTime,true):getQuats(release,0);
 if(released){
   const target=getQuats(release,age/Math.max(EPS,cfg.tail)*release.duration);
   const transition=preparing?smooth(0,.105,age):1;
   for(const name of release.names)q[name]=q[name]?nlerp(q[name],target[name],transition):target[name];
 }
 // Preserve all authored lower-body gait, and ease only the selected casting bones.
 const attackWeight=(preparing?smooth(0,.17,elapsed):smooth(0,.07,elapsed))*(released?1-smooth(cfg.tail*.79,cfg.tail,age):1);
 return {hero,id,key:cfg.clip,phase:released?'cast':elapsed<.17?'load':'hold',staffHand:cfg.staffHand??null,
  source:released?release.source:load.source,rotations:q,weight:attackWeight};
}
export function withCastPose(p,packet){
 return packet?{...p,ninja:{...p.ninja,conjuration:packet}}:p;
}
export function castBasePalette(authored,p,t){
 const air=sampleRpgJump(authored,p);if(air)return air;
 const key=locomotionKey(p);
 return sampleStaffCompatibleLocomotion(authored,key,p,t)??sampleStaffCompatibleLocomotion(authored,'look_around',p,t);
}

function inverse(m){
 const [a,d,g,,b,e,h,,c,f,i]=m;
 const A=e*i-f*h,B=c*h-b*i,C=b*f-c*e,D=f*g-d*i,E=a*i-c*g,F=c*d-a*f,G=d*h-e*g,H=b*g-a*h,I=a*e-b*d;
 const det=a*A+b*D+c*G;
 if(Math.abs(det)<EPS)return null;
 const r=[A/det,D/det,G/det,0,B/det,E/det,H/det,0,C/det,F/det,I/det,0,0,0,0,1];
 for(let k=0;k<3;k++)r[12+k]=-(r[k]*m[12]+r[k+4]*m[13]+r[k+8]*m[14]);
 return r;
}
function matrixQuat(m){
 const t=m[0]+m[5]+m[10];let x,y,z,w,k;
 if(t>0){k=2*Math.sqrt(1+t);w=k/4;x=(m[6]-m[9])/k;y=(m[8]-m[2])/k;z=(m[1]-m[4])/k;}
 else if(m[0]>m[5]&&m[0]>m[10]){k=2*Math.sqrt(1+m[0]-m[5]-m[10]);x=k/4;y=(m[4]+m[1])/k;z=(m[8]+m[2])/k;w=(m[6]-m[9])/k;}
 else if(m[5]>m[10]){k=2*Math.sqrt(1+m[5]-m[0]-m[10]);y=k/4;x=(m[4]+m[1])/k;z=(m[9]+m[6])/k;w=(m[8]-m[2])/k;}
 else{k=2*Math.sqrt(1+m[10]-m[0]-m[5]);z=k/4;x=(m[8]+m[2])/k;y=(m[9]+m[6])/k;w=(m[1]-m[4])/k;}
 return qnorm([x,y,z,w]);
}
function quatMatrix([x,y,z,w]){
 return [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,
  2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,
  2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,0,0,0,1];
}
export function blendGaitPalettes(base,target,weight){
 if(weight<=0)return base;
 if(weight>=1)return target;
 return base.map((a,i)=>{
  const b=target[i], m=quatMatrix(nlerp(matrixQuat(a),matrixQuat(b),weight));
  for(let j=0;j<3;j++)m[12+j]=a[12+j]+(b[12+j]-a[12+j])*weight;
  return m;
 });
}
// Compose in the mesh bind basis. Unselected descendants inherit their newly
// animated parents but retain their precise authored local transform.
export function composeCastPalette(rig,base,packet){
 if(!base||!packet||packet.weight<EPS)return base;
 const overrides=new Map(Object.entries(packet.rotations).map(([name,q])=>[rig.bones[name],q]));
 const result=base.slice(),changed=new Set();
 for(const {index,parent,pivot} of rig.chain){
  const target=overrides.get(index),fromParent=parent!==null&&changed.has(parent);
  if(!target&&!fromParent)continue;
  const inv=parent===null?null:inverse(base[parent]);
  if(parent!==null&&!inv)continue;
  let local=inv?mul(inv,base[index]):base[index];
  if(target){
   const current=matrixQuat(local);
   const next=quatMatrix(nlerp(current,target,packet.weight));
   for(let k=0;k<3;k++){
    const posed=local[k]*pivot[0]+local[k+4]*pivot[1]+local[k+8]*pivot[2]+local[12+k];
    next[12+k]=posed-next[k]*pivot[0]-next[k+4]*pivot[1]-next[k+8]*pivot[2];
   }
   if(index===rig.bones.Hips&&Number.isFinite(packet.hipsY))next[13]+=packet.hipsY*packet.weight;
   local=next;
  }
  result[index]=parent===null?local:mul(result[parent],local);
  changed.add(index);
 }
 return result;
}
