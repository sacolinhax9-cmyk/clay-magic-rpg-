import {slimeChoreography} from './slime-choreography.mjs?v=duelo2';
import {loadSlimeVisual,drawSlimeVisual} from './slime-tripo-visual.mjs?v=vale-vivo3';
import {parseGLB} from './glb.js?v=vale-vivo3';
import {mat,mul} from './math.js';
import {valeIsForest,valeReserved,valeSetpieceReserved,valeGrade} from './vale-layout.js?v=pizza02';
import {valeCoast} from './vale-sectors.mjs?v=pizza02';

export const SLIME_HP=35,SLIME_DAMAGE=5,SLIME_COIN=1,SLIME_HOP=1.6;
const anchors=[[-108,172],[-168,113],[-192,145],[-91,187],[-67,138],[-128,211],[-66,198],[-205,85]];
const safeForest=(x,z)=>valeIsForest(x,z)&&valeCoast(x,z)&&!valeSetpieceReserved(x,z);
export const slimeInsideForest=safeForest;
export function slimeSpawns(world){
 const result=[];
 const ground=world.groundHeight??valeGrade;
 const safe=(x,z)=>safeForest(x,z)&&!valeReserved(x,z)&&!world.collide(x,z,1.05,ground(x,z))
 && Math.abs(ground(x+1,z)-ground(x-1,z))<1.35&&Math.abs(ground(x,z+1)-ground(x,z-1))<1.35
 && result.every(p=>Math.hypot(p.x-x,p.z-z)>=23);
 for(const [x,z] of anchors){
  let found=null;
  for(let r=0;r<=14&&!found;r+=1.4)for(let i=0;i<(r===0?1:16);i++){
   const a=i*Math.PI/8, q={x:x+r*Math.cos(a),z:z+r*Math.sin(a)};
   if(safe(q.x,q.z)){found=q;break}
  }
  if(found)result.push(found);
 }
 return result;
}
export const SLIME_LAUNCH=14/30,SLIME_LAND=35/30;
export function advanceSlime(e,player,dt,walk,damagePlayer){
 let d=Math.hypot(player.x-e.x,player.z-e.z),homeDist=Math.hypot(e.x-e.homeX,e.z-e.homeZ);
 const engaged=d<e.aggroRange&&homeDist<11.5;
 if(e.slimeT==null)e.slimeT=0;
 if(e.slimeWait==null)e.slimeWait=.7+(e.id%5)*.23;
 if(!e.slimeHopping){
  e.slimeT=0;e.moving=0;e.hopY=0;e.aiState=engaged?'chase':'patrol';
  if(!engaged&&d>66)return;
  e.slimeWait-=dt;
  if(e.slimeWait>0)return;
  let tx=player.x-e.x,tz=player.z-e.z;
  if(!engaged){
   if(homeDist>e.patrolRadius+.9){tx=e.homeX-e.x;tz=e.homeZ-e.z}
   else {const a=(e.patrolAngle+=1.93);tx=Math.sin(a);tz=Math.cos(a)}
  }
  const len=Math.hypot(tx,tz)||1;
  e.slimeDX=tx/len;e.slimeDZ=tz/len;
  e.rot=Math.atan2(e.slimeDX,e.slimeDZ);
  e.slimeHopping=true;e.slimeHit=false;e.slimeAttack=engaged;
  e.slimeFollow=engaged&&!!e.slimeNext;
  e.slimeNext=engaged&&!e.slimeFollow;
  e.slimeStride=engaged?Math.min(e.slimeFollow?4.8:3.8,len/(SLIME_LAND-SLIME_LAUNCH)):1.16;
  e.aiState=engaged?'windup':'patrol';
 }
 const old=e.slimeT,next=Math.min(SLIME_HOP,old+dt);e.slimeT=next;
 const air=Math.max(0,Math.min(next,SLIME_LAND)-Math.max(old,SLIME_LAUNCH));
 if(air>0){e.aiState=e.slimeAttack?'lunge':'patrol';e.moving=walk(e,e.slimeDX,e.slimeDZ,e.slimeStride*air)?1:0}
 else e.moving=0;
 if(old<SLIME_LAND&&next>=SLIME_LAND){
  e.aiState=e.slimeAttack?'chase':'patrol';e.moving=0;
  if(!e.slimeHit&&e.slimeAttack&&e.attackCD<=0&&Math.hypot(e.x-player.x,e.z-player.z)<e.radius+.6&&(player.jump||0)<.7&&Math.abs((player.y??0)-(e.slimeGroundY??player.y??0))<1.4){
   e.slimeHit=true;damagePlayer(e.damage,e.x,e.z);e.attackCD=1.18
  }
 }
 if(next>=SLIME_HOP){e.slimeHopping=false;e.slimeT=0;e.slimeWait=e.slimeAttack?(e.slimeFollow?.73:.025):1.2+(e.id%4)*.29;e.aiState=engaged?'chase':'patrol'}
}
export function cancelSlimeHop(e){e.slimeNext=false;e.slimeT=0;e.slimeHopping=false;e.slimeWait=.45;e.slimeHit=true;e.hopY=0}
function trs(t=[0,0,0],q=[0,0,0,1],s=[1,1,1]){
 const [x,y,z,w]=q,[sx,sy,sz]=s,xx=x*x,yy=y*y,zz=z*z,xy=x*y,xz=x*z,yz=y*z,wx=w*x,wy=w*y,wz=w*z;
 return new Float32Array([(1-2*(yy+zz))*sx,2*(xy+wz)*sx,2*(xz-wy)*sx,0,2*(xy-wz)*sy,(1-2*(xx+zz))*sy,2*(yz+wx)*sy,0,2*(xz+wy)*sz,2*(yz-wx)*sz,(1-2*(xx+yy))*sz,0,t[0],t[1],t[2],1])
}
function trackAt(track,t){
 if(!track)return null;
 const {times,data,num,rotation}=track;let i=0;
 while(i<times.length-2&&t>times[i+1])i++;
 let f=Math.max(0,Math.min(1,(t-times[i])/(times[i+1]-times[i]||1)));
 let sign=1;
 if(rotation){let dot=0;for(let k=0;k<num;k++)dot+=data[i*num+k]*data[(i+1)*num+k];if(dot<0)sign=-1}
 const out=Array.from({length:num},(_,k)=>data[i*num+k]*(1-f)+sign*data[(i+1)*num+k]*f);
 if(rotation){const n=Math.hypot(...out)||1;return out.map(x=>x/n)}return out;
}
function mergeGroup(renderer,items){
 const nv=items.reduce((n,a)=>n+a.data.p.length/3,0),ni=items.reduce((n,a)=>n+a.indices.length,0);
 const p=new Float32Array(nv*3),n=new Float32Array(nv*3),c=new Float32Array(nv*3),uv=new Float32Array(nv*2),indices=new Uint16Array(ni);
 let start=0,off=0;
 for(const a of items){
  const m=a.matrix,{data}=a,axes=[0,4,8].map(j=>{const q=m[j]*m[j]+m[j+1]*m[j+1]+m[j+2]*m[j+2]||1;return [m[j]/q,m[j+1]/q,m[j+2]/q]});
  for(let v=0;v<data.p.length/3;v++){
   const k=v*3,b=(start+v)*3;
   for(let j=0;j<3;j++){
    p[b+j]=m[12+j]+m[j]*data.p[k]+m[4+j]*data.p[k+1]+m[8+j]*data.p[k+2];
    n[b+j]=axes[0][j]*data.n[k]+axes[1][j]*data.n[k+1]+axes[2][j]*data.n[k+2];
    c[b+j]=data.c[k+j]*(a.tint?.[j]??1);
   }
   const len=Math.hypot(n[b],n[b+1],n[b+2])||1;for(let j=0;j<3;j++)n[b+j]/=len;
  }
  for(let i=0;i<a.indices.length;i++)indices[off+i]=a.indices[i]+start;
  start+=data.p.length/3;off+=a.indices.length;
 }
 if(nv>65535)throw Error('Slime exceeds compact index range');
 return renderer.mesh({p,n,c,uv},indices);
}
export async function loadSlime(renderer,url='./assets/slime-cartoon-pulo.glb?v=1'){
 const {gltf,buildPrimitiveMesh,readAccessor}=await parseGLB(url);
 const groups={body:[],outline:[],face:[]};
 for(const node of gltf.nodes){
  if(node.mesh===undefined)continue;
  const group=node.name.startsWith('01')?'body':node.name.startsWith('02')?'outline':'face';
  for(const prim of gltf.meshes[node.mesh].primitives){
   const src=buildPrimitiveMesh({mesh(data,indices){return{data,indices}}},prim),material=gltf.materials[prim.material];
   const col=material.pbrMetallicRoughness?.baseColorFactor;
   groups[group].push({...src,matrix:node.matrix??trs(node.translation,node.rotation,node.scale),tint:col?.slice(0,3).map(x=>x**(1/2.2))});
  }
 }
 const animation=gltf.animations.find(a=>a.name==='Pulo_Elastico');
 if(!animation)throw Error('Animação Pulo_Elastico ausente');
 const tracks={};
 for(const ch of animation.channels){const s=animation.samplers[ch.sampler],v=readAccessor(s.output);tracks[ch.target.path]={times:readAccessor(s.input).data,data:v.data,num:v.num,rotation:ch.target.path==='rotation'}}
 const rig={body:mergeGroup(renderer,groups.body),outline:mergeGroup(renderer,groups.outline),face:mergeGroup(renderer,groups.face),tracks};
 // Request when the first Slime is seen, without delaying the initial screen.
 let pending=false;rig.ensureVisual=()=>{if(!pending&&!rig.tripoVisual){pending=true;loadSlimeVisual(renderer,null,{yawDegrees:-90,packKey:'slime'}).then(visual=>{rig.tripoVisual=visual;}).catch(err=>{console.warn('Visual Tripo do Slime:',err);setTimeout(()=>{pending=false;},30000);});}};
 return rig;
}
export function sampleSlimePose(rig,t){
 const time=Math.max(0,Math.min(SLIME_HOP,t||0));
 return {t:trackAt(rig.tracks.translation,time)??[0,0,0],q:trackAt(rig.tracks.rotation,time)??[0,0,0,1],s:trackAt(rig.tracks.scale,time)??[1,1,1]};
}
export function drawSlime(renderer,rig,e,groundY){
 rig.ensureVisual?.();
 let pose=slimeChoreography(sampleSlimePose(rig,e.slimeT),e,SLIME_LAUNCH,SLIME_LAND,SLIME_HOP);
 let opacity=1;
 if(e.dying){
  const d=Math.max(0,Math.min(1,1-e.deathTimer/.56));
  pose={t:[0,0,0],q:[0,0,0,1],s:[1+.35*d,Math.max(.10,1-.92*d),1+.35*d]};
  opacity=1-d*.83;
 }
 const scale=e.scale,base=mat(e.x,groundY+(e.gravityLift||0),e.z,e.rot,scale);
 const matrix=mul(base,trs(pose.t,pose.q,pose.s));
 e.slimeTop=(pose.t[1]+1.317*pose.s[1])*scale+.20;
 const gl=renderer.gl,cull=gl.isEnabled(gl.CULL_FACE),blend=gl.isEnabled(gl.BLEND);
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 try{
  if(rig.tripoVisual){drawSlimeVisual(renderer,rig.tripoVisual,matrix,e,opacity);return;}
  renderer.draw(rig.body,matrix,{jelly:1,alpha:.86*opacity,glow:e.hitFlash>0?.22:0});
  renderer.draw(rig.outline,matrix,{alpha:opacity,glow:0,tint:[.025,.07,.045],tintAmt:.7});
  renderer.draw(rig.face,matrix,{alpha:opacity,glow:0});
 }finally{
  if(!blend)gl.disable(gl.BLEND);
  if(!cull)gl.disable(gl.CULL_FACE);
 }
}
