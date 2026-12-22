import {runData} from './corrida-data.mjs?v=run8';
import {clamp,smooth,mul} from './math.js';
import {composeCastPalette,blendGaitPalettes} from './conjuracao.mjs?v=locomocao63-raildo';

export const RUN_DIRECTIONS=Object.freeze(['Forward','ForwardLeft','Left','BackwardLeft','Backward','BackwardRight','Right','ForwardRight']);
export const RUN_MODEL_HEIGHT=Object.freeze({mage:1.72,energia:1.72,nexus:1.62,cogumela:1.70});
const HERO=Object.freeze({mage:'mago',energia:'maga',nexus:'nexus',cogumela:'cogumela'});
const TAU=2*Math.PI,SECTOR=Math.PI/4;
const wrap=(a)=>((a%TAU)+TAU)%TAU;
const EPS=1e-6;
// Same reference as game model yaw and camera forward: +Z front, +X actor left.
export function localRunVector(dx,dz,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return {x:dx*c-dz*s,z:dx*s+dz*c};
}
export function runDirectionWeights(x,z){
 const f=wrap(Math.atan2(x,z))/SECTOR, i=Math.floor(f)%8;
 const t=f-Math.floor(f);
 return {a:RUN_DIRECTIONS[i],b:RUN_DIRECTIONS[(i+1)%8],mix:t};
}
// Orbit yaw points from the player toward the camera. The joystick's forward
// (negative screen Y) and W move away from it, along the opposite world vector.
export function cameraMoveVector(ix,iz,orbitYaw){
 const c=Math.cos(orbitYaw),s=Math.sin(orbitYaw);
 return {x:ix*c-iz*s,z:-ix*s-iz*c};
}
export function runFacing(sprint,amount,orbitYaw,desiredYaw){
 return sprint&&amount>.28?orbitYaw+Math.PI:desiredYaw;
}
const candidate=(hero,key)=>runData[HERO[hero]]?.[key];
function strideMeters(hero,key){
 const data=candidate(hero,key);
 // Stride ratio is dimensionless relative to the target model's height.
 const ref=data?.stridePerCycle??data?.strideRelativeHeight;
 const ws=Number.isFinite(ref)?ref*(RUN_MODEL_HEIGHT[hero]??1.7):data?.strideWorld;
 return clamp(Number.isFinite(ws)?ws:2.15,.75,3.45);
}
function gaitPhase(p){
 const a=p.importedGaitPhase??p.phase??0;
 return Number.isFinite(a)?wrap(a)/TAU:0;
}
export function updateDirectionalRun(p,hero,{dx,dz,dt,sprint,inAir,blocked=false}){
 const stride=p.run8??={weight:0,phase:gaitPhase(p),angle:0,cadence:0,speed:0};
 const width=Math.hypot(dx,dz), speed=width/Math.max(.0001,dt);
 const requesting=!!(sprint&&!inAir&&!blocked&&candidate(hero,'Forward'));
 const aim=requesting?smooth(.28,3.75,speed):0;
 const response=1-Math.exp(-Math.max(0,dt)*(aim>stride.weight?15:22));
 if(aim>.015&&stride.weight<.015)stride.phase=gaitPhase(p);
 stride.weight+=(aim-stride.weight)*response;
 if(aim===0&&stride.weight<.002)stride.weight=0;
 stride.speed=speed;
 if(inAir||blocked){stride.cadence=0;stride.weight=0;return stride;}
 if(width>EPS&&speed>.06&&stride.weight>0){
  const local=localRunVector(dx,dz,p.rot);
  stride.angle=Math.atan2(local.x,local.z);
  const dirs=runDirectionWeights(local.x,local.z);
  const la=strideMeters(hero,dirs.a),lb=strideMeters(hero,dirs.b);
  const aa=RUN_DIRECTIONS.indexOf(dirs.a)*SECTOR,bb=RUN_DIRECTIONS.indexOf(dirs.b)*SECTOR;
  const ax=Math.sin(aa)*la,az=Math.cos(aa)*la,bx=Math.sin(bb)*lb,bz=Math.cos(bb)*lb;
  const ux=local.x/width,uz=local.z/width;
  const pa=ax*uz-az*ux,pb=bx*uz-bz*ux;
  dirs.mix=Math.abs(pa-pb)>EPS?clamp(pa/(pa-pb),0,1):dirs.mix;
  const len=clamp((ax*(1-dirs.mix)+bx*dirs.mix)*ux+(az*(1-dirs.mix)+bz*dirs.mix)*uz,.65,3.45);
  stride.phase=(stride.phase+width/len)%1;
  stride.cadence=speed/len;
  stride.a=dirs.a;stride.b=dirs.b;stride.mix=dirs.mix;stride.stride=len;
 }else stride.cadence=0;
 return stride;
}
function normalized(a){const len=Math.hypot(...a)||1;return a.map(v=>v/len);}
function mixQuat(a,b,t){
 const sign=a.reduce((v,x,i)=>v+x*b[i],0)<0?-1:1;
 return normalized(a.map((x,i)=>x*(1-t)+b[i]*t*sign));
}
const ident=[0,0,0,1];
function sample(clip,phase){
 const idx=phase*(clip.quats.length-1),n=Math.floor(idx),next=Math.min(clip.quats.length-1,n+1),u=idx-n;
 const a=clip.quats[n],b=clip.quats[next];
 const quats=Object.fromEntries(clip.names.map((k,i)=>[k,mixQuat(a.slice(i*4,i*4+4),b.slice(i*4,i*4+4),u)]));
 const hipsY=clip.hipsY?((clip.hipsY[n]??0)*(1-u)+(clip.hipsY[next]??0)*u)*(clip.modelHeight??1):0;
 const toes={};
 if(clip.toeTrack&&clip.contacts)for(const [k,j] of [['Left',0],['Right',1]]){
  const A=clip.toeTrack[n][j],B=clip.toeTrack[next][j];
  toes[k]={at:A.map((x,i)=>x*(1-u)+B[i]*u),weight:(clip.contacts[k][n]??0)*(1-u)+(clip.contacts[k][next]??0)*u};
 }
 return {quats,hipsY,toes};
}
export function directionalGaitPacket(p,hero){
 const state=p.run8;
 if(!(state?.weight>0)||p.gaitAir)return null;
 const a=candidate(hero,state.a??'Forward'),b=candidate(hero,state.b??state.a??'Forward');
 if(!a||!b)return null;
 const ap=sample(a,state.phase),bp=sample(b,state.phase),qa=ap.quats,qb=bp.quats,t=state.mix??0;
 const rotations={};
 for(const k of new Set([...Object.keys(qa),...Object.keys(qb)])){
  rotations[k]=mixQuat(qa[k]??ident,qb[k]??ident,t);
 }
 const plants={};
 if(t>1e-4&&t<1-1e-4)for(const k of ['Left','Right']){
  const A=ap.toes[k],B=bp.toes[k];
  if(A&&B)plants[k]={at:A.at.map((x,i)=>x*(1-t)+B.at[i]*t),weight:Math.min(A.weight,B.weight)};
 }
 return {rotations,plants,weight:state.weight,hipsY:ap.hipsY*(1-t)+bp.hipsY*t,directions:[state.a,state.b],phase:state.phase};
}
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const scale=(a,s)=>a.map(x=>x*s);
const dot=(a,b)=>a.reduce((x,v,i)=>x+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length=a=>Math.hypot(...a);
const normalized3=a=>scale(a,1/Math.max(EPS,length(a)));
const point=(m,v)=>[0,1,2].map(i=>m[i]*v[0]+m[i+4]*v[1]+m[i+8]*v[2]+m[12+i]);
const translated=(m,[x,y,z])=>{const r=Array.from(m);r[12]+=x;r[13]+=y;r[14]+=z;return r;};
function arc(a,b){
 const A=normalized3(a),B=normalized3(b),d=dot(A,B);
 if(d>1-1e-9)return [0,0,0,1];
 const c=d<-.999999?normalized3(cross(A,Math.abs(A[0])<.8?[1,0,0]:[0,1,0])):cross(A,B);
 return normalized([...c,Math.max(0,1+d)]);
}
function around(m,q,from,to){
 const [x,y,z,w]=q;
 const r=[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0,
   2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0,
   2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0,0,0,0,1];
 const t=sub(to,point(r,from));
 r[12]=t[0];r[13]=t[1];r[14]=t[2];
 return mul(r,m);
}
function plantedLeg(rig,pose,side,data){
 const ids=['UpLeg','Leg','Foot','ToeBase'].map(k=>rig.bones[side+k]);
 if(ids.some(i=>i===undefined)||!(data?.weight>EPS))return null;
 const [hip,knee,ankle,toe]=ids.map(i=>point(pose[i],rig.pivots[i]));
 const toeTarget=add(toe,scale(sub(data.at,toe),data.weight));
 return {hip,knee,ankle,toe,ankleGoal:add(ankle,sub(toeTarget,toe)),ids,
  a:length(sub(knee,hip)),b:length(sub(ankle,knee))};
}
export function pinMixedRunFeet(rig,pose,plants){
 if(!Object.values(plants).some(p=>p.weight>EPS))return pose;
 let drop=0;
 for(const [side,data] of Object.entries(plants)){
  const leg=plantedLeg(rig,pose,side,data);if(!leg)continue;
  const dx=sub(leg.ankleGoal,leg.hip),op=leg.a+leg.b-.0002;
  const allowed=Math.sqrt(Math.max(0,op*op-dx[0]*dx[0]-dx[2]*dx[2]));
  drop=Math.max(drop,Math.max(0,-dx[1]-allowed)*data.weight);
 }
 // A short pelvic settle is only used if the planted endpoint would be
 // outside both limb lengths after interpolating across two directions.
 drop=Math.min(.055,drop);
 const out=pose.map(m=>drop>EPS?translated(m,[0,-drop,0]):m);
 for(const [side,data] of Object.entries(plants)){
  const leg=plantedLeg(rig,out,side,data);if(!leg)continue;
  const {hip,knee,ankle,ankleGoal,ids,a,b}=leg;
  const aim=sub(ankleGoal,hip),n=normalized3(aim);
  const d=clamp(length(aim),Math.abs(a-b)+.0001,a+b-.0001);
  const along=(a*a-b*b+d*d)/(2*d);
  const old=sub(knee,hip);
  let pole=sub(old,scale(n,dot(old,n)));
  if(length(pole)<EPS){pole=cross(n,[1,0,0]);if(length(pole)<EPS)pole=cross(n,[0,0,1]);}
  const newKnee=add(hip,add(scale(n,along),scale(normalized3(pole),Math.sqrt(Math.max(0,a*a-along*along)))));
  const newAnkle=add(hip,scale(n,d)),shift=sub(newAnkle,ankle);
  out[ids[0]]=around(out[ids[0]],arc(sub(knee,hip),sub(newKnee,hip)),hip,hip);
  out[ids[1]]=around(out[ids[1]],arc(sub(ankle,knee),sub(newAnkle,newKnee)),knee,newKnee);
  for(const suffix of ['Foot','ToeBase','Toe_End','ToeEnd']){
   const j=rig.bones[side+suffix];if(j!==undefined)out[j]=translated(out[j],shift);
  }
 }
 return out;
}
export function applyDirectionalGait(rig,base,p,hero,authored=null){
 // The RPG sampler already produces its distance-driven eight-way gait.
 // Keep the original Kevin Iglesias directional code for any fallback model.
 if(authored?.clips?.has('RPG Run Forward'))return base;
 const packet=directionalGaitPacket(p,hero);
 if(!base||!packet)return base;
 const weight=packet.weight;
 const native=rig.animate({}).slice();
 const mixed=composeCastPalette(rig,native,{...packet,weight:1});
 const exact=pinMixedRunFeet(rig,mixed,packet.plants);
 return blendGaitPalettes(base,exact,weight>.997?1:weight);
}
