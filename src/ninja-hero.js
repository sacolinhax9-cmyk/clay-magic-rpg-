import { mat, clamp, mix, smooth, TAU } from './math.js';
import {nexusMotion,walkTorso} from './locomotion.js?v=ritmo-original';
import {NINJA_CHAIN,NINJA_ATTACKS} from './ninja-combat.js?v=terra08';
import { config, strike, combo, locomotion } from './ninja-hero-data.js';
import { ninjaGait } from './ninja-gait-20.js';

const nId=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function nMul(a,b,out=new Float32Array(16)){
 for(let j=0;j<4;j++)for(let i=0;i<4;i++)out[i+j*4]=a[i]*b[j*4]+a[i+4]*b[j*4+1]+a[i+8]*b[j*4+2]+a[i+12]*b[j*4+3];return out;
}
function nTrs(node){
 if(node.matrix)return Float32Array.from(node.matrix);
 const [x,y,z,w]=node.rotation||[0,0,0,1],[sx,sy,sz]=node.scale||[1,1,1],[tx,ty,tz]=node.translation||[0,0,0];
 return Float32Array.from([(1-2*(y*y+z*z))*sx,2*(x*y+w*z)*sx,2*(x*z-w*y)*sx,0,2*(x*y-w*z)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+w*x)*sy,0,2*(x*z+w*y)*sz,2*(y*z-w*x)*sz,(1-2*(x*x+y*y))*sz,0,tx,ty,tz,1]);
}
function nijRest(rig){
 const out=Array(rig.length);
 const at=i=>out[i]??=(rig[i][1]<0?rig[i].slice(2):rig[i].slice(2).map((v,k)=>v+at(rig[i][1])[k]));
 return rig.map((_,i)=>at(i));
}
function parseNinjaGlb(raw){
 const h=new DataView(raw);
 if(h.getUint32(0,true)!==0x46546c67||h.getUint32(4,true)!==2||h.getUint32(8,true)!==raw.byteLength)throw Error('Arquivo 3D inválido.');
 const len=h.getUint32(12,true),d=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,20,len))),bin=28+len;
 const nodeId=d.nodes?.findIndex(n=>n.mesh!==undefined)??-1, node=d.nodes?.[nodeId], pr=d.meshes[node?.mesh??0].primitives[0], a=pr.attributes;
 function attr(i){
  const x=d.accessors[i], b=d.bufferViews[x.bufferView], k={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[x.type],o=bin+(b.byteOffset||0)+(x.byteOffset||0);
  const C=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array})[x.componentType];
  if(!C||!k||x.sparse)throw Error('Formato da malha não reconhecido.');
  if(b.byteStride&&b.byteStride!==C.BYTES_PER_ELEMENT*k){const dest=new C(x.count*k);for(let t=0;t<x.count;t++)dest.set(new C(raw,o+t*b.byteStride,k),t*k);return dest;}
  return new C(raw,o,x.count*k);
 }
 const im=d.images[d.textures[d.materials[pr.material].pbrMetallicRoughness.baseColorTexture.index].source],bv=d.bufferViews[im.bufferView];
 const textureBytes=new Uint8Array(raw,bin+(bv.byteOffset||0),bv.byteLength);
 const data={pos:attr(a.POSITION),normal:attr(a.NORMAL),uv:attr(a.TEXCOORD_0),indices:attr(pr.indices),textureBytes,mime:im.mimeType};
 if(node?.skin!==undefined){
  const skin=d.skins[node.skin],W=Array(d.nodes.length),parents=Array(d.nodes.length).fill(-1);
  d.nodes.forEach((n,i)=>{for(const child of n.children||[])parents[child]=i;});
  const world=i=>W[i]??=(parents[i]<0?nTrs(d.nodes[i]):nMul(world(parents[i]),nTrs(d.nodes[i])));
  data.parents=parents;data.jointIds=skin.joints;data.names=skin.joints.map(i=>d.nodes[i].name||'');
  data.joints=attr(a.JOINTS_0);data.weights=attr(a.WEIGHTS_0);
  data.inverseBind=skin.inverseBindMatrices!==undefined?attr(skin.inverseBindMatrices):null;
  data.jointsWorld=skin.joints.map(world);data.meshWorld=world(nodeId);
 }
 return data;
}
async function decodeNinja(path,{signal}={}){
 const r=await fetch(path,{signal});if(!r.ok)throw Error('Não foi possível carregar a malha.');
 const data=parseNinjaGlb(await r.arrayBuffer()),url=URL.createObjectURL(new Blob([data.textureBytes],{type:data.mime}));
 const pic=new Image();try{pic.src=url;await pic.decode()}finally{URL.revokeObjectURL(url)}
 return {...data,pic};
}
function makeNativeNinjaSkin(raw,rig,config){
 const {weights,joints,jointIds,jointsWorld,inverseBind,meshWorld}=raw;
 if(jointIds?.length!==config.expectedBones||!weights||!joints||!inverseBind||jointIds.length*16!==inverseBind.length)throw Error('O modelo não contém o rig esperado.');
 const n=raw.pos.length/3;
 if(joints.length!==n*4||weights.length!==n*4||raw.normal.length!==n*3)throw Error('Pesos do modelo inválidos.');
 const rest=nijRest(rig),[ox,oy,oz]=config.offset,sc=config.scale;
 const mesh=nId(),un=nId();
 mesh[0]=mesh[5]=mesh[10]=sc;mesh[12]=-ox*sc;mesh[13]=-oy*sc;mesh[14]=-oz*sc;
 un[0]=un[5]=un[10]=1/sc;un[12]=ox;un[13]=oy;un[14]=oz;
 const bindSpace=nMul(mesh,meshWorld);
 const pos=new Float32Array(raw.pos.length),normal=new Float32Array(raw.normal.length);
 for(let i=0;i<pos.length;i+=3){
  const x=raw.pos[i],y=raw.pos[i+1],z=raw.pos[i+2],ax=raw.normal[i],ay=raw.normal[i+1],az=raw.normal[i+2];
  for(let k=0;k<3;k++){pos[i+k]=bindSpace[k]*x+bindSpace[k+4]*y+bindSpace[k+8]*z+bindSpace[k+12];normal[i+k]=(bindSpace[k]*ax+bindSpace[k+4]*ay+bindSpace[k+8]*az)/sc;}
 }
 // With the uploaded bind, the right factor is numerically identity.
 // We calculate it explicitly so the input inverse bind matrices remain authoritative.
 const correction=jointIds.map((_,i)=>nMul(nMul(mesh,jointsWorld[i]),nMul(inverseBind.subarray(i*16,i*16+16),un)));
 const mapped=jointIds.map(j=>config.sourceNodeToBone[j]);
 if(mapped.some(i=>!Number.isInteger(i)||i<0||i>=rig.length))throw Error('Rig do ninja não corresponde ao arquivo.');
 const W=new Float32Array(weights.length);
 for(let i=0;i<joints.length;i+=4){
  let sum=0;for(let k=0;k<4;k++){const w=weights[i+k];if(joints[i+k]>=jointIds.length||!Number.isFinite(w)||w<0)throw Error('Influências de osso inválidas.');sum+=w;}
  if(sum<.00001)throw Error('Vértice sem osso associado.');
  for(let k=0;k<4;k++)W[i+k]=weights[i+k]/sum;
 }
 const pp=new Float32Array(pos.length),nn=new Float32Array(normal.length),M=new Float32Array(jointIds.length*16),scratch=nId();
 const mats=jointIds.map((_,i)=>M.subarray(i*16,i*16+16));
 function deform(bones){
  for(let j=0;j<mapped.length;j++){
   const i=mapped[j], m=bones[i],[x,y,z]=rest[i];scratch.set(m);
   for(let k=0;k<3;k++)scratch[12+k]-=m[k]*x+m[k+4]*y+m[k+8]*z;
   nMul(scratch,correction[j],mats[j]);
  }
  for(let i=0,i4=0;i<pos.length;i+=3,i4+=4){
   const x=pos[i],y=pos[i+1],z=pos[i+2],nx=normal[i],ny=normal[i+1],nz=normal[i+2];
   let X=0,Y=0,Z=0,NX=0,NY=0,NZ=0;
   for(let h=0;h<4;h++){
    const w=W[i4+h];if(w===0)continue;const j=joints[i4+h]*16;
    X+=(M[j]*x+M[j+4]*y+M[j+8]*z+M[j+12])*w;
    Y+=(M[j+1]*x+M[j+5]*y+M[j+9]*z+M[j+13])*w;
    Z+=(M[j+2]*x+M[j+6]*y+M[j+10]*z+M[j+14])*w;
    NX+=(M[j]*nx+M[j+4]*ny+M[j+8]*nz)*w;
    NY+=(M[j+1]*nx+M[j+5]*ny+M[j+9]*nz)*w;
    NZ+=(M[j+2]*nx+M[j+6]*ny+M[j+10]*nz)*w;
   }
   pp[i]=X;pp[i+1]=Y;pp[i+2]=Z;nn[i]=NX;nn[i+1]=NY;nn[i+2]=NZ;
  }
 }
 return {pos,normal,pp,nn,deform,boneCount:mapped.length};
}


const rig = config.rig, size = 1.79 / 2.48;
const trans = (x,y,z)=>mat(x,y,z);
function euler(a,b,c) {
 const x=Math.cos(a),y=Math.sin(a),z=Math.cos(b),w=Math.sin(b),u=Math.cos(c),v=Math.sin(c);
 return [z*u,z*v,-w,0,y*w*u-x*v,y*w*v+x*u,y*z,0,x*w*u+y*v,x*w*v-y*u,x*z,0,0,0,0,1];
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
function grip(bones){
 const w=bones[9],anchor=nMul(w,trans(...config.gripOffset)),l=config.gripAxis;
 const X=unit([0,1,2].map(i=>w[i]*l[0]+w[i+4]*l[1]+w[i+8]*l[2]));
 const side=unit(cross(X,[w[4],w[5],w[6]])), up=cross(side,X);
 // Half-turn around the tipward X axis: flip the edge, not the right-hand socket.
 const Y=up.map((v,i)=>-(v*.966+side[i]*.259)),Z=cross(X,Y);
 const G=[...X.map(v=>v*1.43),0,...Y.map(v=>v*1.43),0,...Z.map(v=>v*1.43),0,anchor[12],anchor[13],anchor[14],1];
 return nMul(G,trans(.405,-.045,0));
}
const sample = (clip, phase) => {
 const tm=clamp(phase,0,1)*(clip.frames.length-1), ia=Math.floor(tm), a=clip.frames[ia], b=clip.frames[Math.min(ia+1,clip.frames.length-1)], f=tm-ia;
 const frame=a.map((v,i)=>mix(v,b[i],f));
 for(let k=3;k<a.length;k+=4){
  const flip=a[k]*b[k]+a[k+1]*b[k+1]+a[k+2]*b[k+2]+a[k+3]*b[k+3]<0;
  if(flip)for(let d=0;d<4;d++)frame[k+d]=mix(a[k+d],-b[k+d],f);
 }
 return frame;
};
function combine(a,b,w){
 const frame=a.map((v,i)=>mix(v,b[i],w));
 for(let k=3;k<a.length;k+=4){
  const flip=a[k]*b[k]+a[k+1]*b[k+1]+a[k+2]*b[k+2]+a[k+3]*b[k+3]<0;
  if(flip)for(let d=0;d<4;d++)frame[k+d]=mix(a[k+d],-b[k+d],w);
 }
 return frame;
}
const idle=locomotion.walk.frames[0].map((_,i)=>i>=3&&(i-3)%4===3?1:0);
// Transfer Clay Magic's original planted-step walk to this skeletal mesh.
export function ninjaClassicWalk(player) {
 const p={...player,moving:1,gaitAir:false,gaitRun:0,land:0,landFrom:null,takeoffFrom:null,poseGround:null,phase:player.phase??0};
 const m=nexusMotion(p),t=walkTorso(p),f=idle.slice();
 f[0]=t.lateral*.9;f[1]=m.bob*.58;
 const set=(id,a=0,b=0,c=0)=>{
  const i=3+locomotion.walk.joints.indexOf(id)*4;
  const x=Math.sin(a/2),y=Math.sin(b/2),z=Math.sin(c/2),X=Math.cos(a/2),Y=Math.cos(b/2),Z=Math.cos(c/2);
  f.splice(i,4,x*Y*Z-X*y*z,X*y*Z+x*Y*z,X*Y*z-x*y*Z,X*Y*Z+x*y*z);
 };
 set(1,0,m.yaw*.26,m.roll*.28);
 set(30,t.pitch*.65,t.yaw*.61,t.roll*.62);
 set(2,m.pitch*.76,t.yaw*.42,t.roll*.40);
 set(3,-t.pitch*.6,-t.yaw*.45,-t.roll*.45);
 for(const [side,j,foot,arm] of [[1,10,m.right,4],[-1,13,m.left,7]]){
  const [, , ,ay,az]=rig[j+1], [, , ,by,bz]=rig[j+2];
  const A=Math.hypot(ay,az),B=Math.hypot(by,bz),a0=Math.atan2(az,-ay),b0=Math.atan2(bz,-by);
  const z=(az+bz)+foot.forward*.60, y=Math.max(.35, .625-foot.lift*.82+f[1]);
  const d=clamp(Math.hypot(z,y),Math.abs(A-B)+.001,A+B-.001);
  const hip=a0-Math.atan2(z,y)-Math.acos(clamp((A*A+d*d-B*B)/(2*A*d),-1,1));
  const knee=Math.PI-Math.acos(clamp((A*A+B*B-d*d)/(2*A*B),-1,1))+b0-a0;
  set(j,hip,0,-foot.lateral*.35);
  set(j+1,knee);
  set(j+2,-hip-knee-foot.toe*.67);
  set(arm,-side*m.arms*(side===1?.25:.13),0,side*.21);
  set(arm+1,-.13-(side===-1?.16:0));
 }
 return f;
}
export function ninjaLiveFrame(player) {
 const cycle=((player.importedGaitPhase??player.phase??0)/TAU%1+1)%1;
 const pace=smooth(.035,.66,player.moving??0);
 let f=combine(sample(ninjaGait.walk,cycle),sample(ninjaGait.run,cycle),smooth(.10,.86,player.gaitRun??0));
 f=combine(idle,f,pace);
 if(player.gaitAir) {
  const age=player.gaitAirAge??.25;
  const take=sample(locomotion.takeoff,clamp(age/.25,0,1)*.72);
  const air=sample(locomotion.air,.27+clamp(age/.75,0,1)*.38);
  f=combine(f,combine(take,air,smooth(.12,.28,age)),smooth(0,.085,age));
 } else if((player.land??0)>0) {
  const age=player.landAge??0, landP=clamp(age/.22,0,1);
  f=combine(sample(locomotion.land,landP),f,smooth(.04,.24,age));
 }
 return f;
}
// Alternating step windows are visual offsets local to the stationary combat
// root. Only one foot travels at a time; the other has a fixed, flat contact.
const steps = [
 [[.20,.43,-.048,.112],[.86,1.11,.040,-.092],[1.49,1.75,-.035,.091],[2.31,2.58,.043,-.111]],
 [[.51,.75,.045,.105],[1.16,1.42,-.040,-.090],[1.85,2.12,.032,.084],[2.61,2.82,-.037,-.099]],
];
const vSub=(a,b)=>a.map((v,i)=>v-b[i]), vAdd=(a,b)=>a.map((v,i)=>v+b[i]);
const vScale=(a,s)=>a.map(v=>v*s), vDot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const point=m=>[m[12],m[13],m[14]];
function aimBone(m,from,to,at) {
 const a=unit(from),b=unit(to),dot=clamp(vDot(a,b),-1,1);
 let xyz=cross(a,b),w=1+dot;
 if(w<.0001){xyz=unit(cross(a,Math.abs(a[0])<.7?[1,0,0]:[0,1,0]));w=0;}
 const out=nMul(nTrs({rotation:unit([...xyz,w])}),m);
 out.set(at,12);return out;
}
function alternateMeleeSupport(bones,t,w) {
 for(const [side,hip,knee,foot,toe,floor] of [[0,10,11,12,20,config.floor[0][2]],[1,13,14,15,21,config.floor[1][2]]]){
  let x=side===0?.188:-.183,z=side===0?-.043:.045,lift=0;
  for(const [start,end,dx,dz] of steps[side]){
   const q=clamp((t-start)/(end-start),0,1),move=smooth(0,1,q);
   x+=dx*move;z+=dz*move;lift+=Math.sin(Math.PI*q)**2*.078;
  }
  const H=point(bones[hip]),K=point(bones[knee]),F=point(bones[foot]);
  const target=[x,floor+lift,z].map((v,i)=>mix(F[i],v,w));
  const upper=Math.hypot(...vSub(K,H)),lower=Math.hypot(...vSub(F,K));
  const aim=vSub(target,H),distance=Math.hypot(...aim),forward=unit(aim);
  const reach=clamp(distance,Math.abs(upper-lower)+.0003,upper+lower-.0003);
  const footAt=vAdd(H,vScale(forward,reach));
  const a=(upper*upper+reach*reach-lower*lower)/(2*reach);
  // Keep the knee's natural bend direction, but prevent inversion when the
  // source clip crosses a nearly straight limb during a change of support.
  const source=vSub(K,H), bias=vAdd(vScale(source,.56),[0,0,.22]);
  let pole=vSub(bias,vScale(forward,vDot(bias,forward)));
  if(Math.hypot(...pole)<.001)pole=cross(forward,[1,0,0]);
  const kneeAt=vAdd(vAdd(H,vScale(forward,a)),vScale(unit(pole),Math.sqrt(Math.max(0,upper*upper-a*a))));
  bones[hip]=aimBone(bones[hip],vSub(K,H),vSub(kneeAt,H),H);
  bones[knee]=aimBone(bones[knee],vSub(F,K),vSub(footAt,kneeAt),kneeAt);
  const matFoot=mat(...footAt,side===0?.12:-.13);
  if(w<1){const fk=bones[foot];for(let i=0;i<12;i++)matFoot[i]=mix(fk[i],matFoot[i],w);}
  bones[foot]=matFoot;
  bones[toe]=nMul(matFoot,trans(...rig[toe].slice(2)));
 }
}
// Visual side only: the game owns dash travel, facing and collision. The
// forward roll pitches around the tucked abdomen, not around the feet.
function ninjaDashFrame(live,p) {
 const turn=smooth(.16,.81,p);
 const squat=smooth(0,.16,p)*(1-smooth(.82,1,p));
 const tuck=smooth(.11,.29,p)*(1-smooth(.67,.84,p));
 const hop=Math.sin(Math.PI*turn)*.17;
 const f=idle.slice();
 const set=(id,r)=>{const i=3+locomotion.walk.joints.indexOf(id)*4;f.splice(i,4,...r);};
 const q=(p,y=0,r=0)=>{
  const x=Math.sin(p/2),a=Math.cos(p/2),b=Math.sin(y/2),c=Math.cos(y/2),d=Math.sin(r/2),e=Math.cos(r/2);
  return [x*c*e-a*b*d,a*b*e+x*c*d,a*c*d-x*b*e,a*c*e+x*b*d];
 };
 f[0]=0;f[1]=-.15*squat-.075*tuck;
 set(1,q(.23*squat+.25*tuck));
 set(30,q(.29*squat+.40*tuck));
 set(2,q(.20*squat+.27*tuck));
 set(3,q(.10*squat+.28*tuck));
 // Elbows tuck at the ribs, right wrist turns the blade inward (parallel
 // to the transverse pitch axis), preserving the fitted grip socket.
 set(7,q(-.48-.40*tuck,-.63*tuck,-.55));
 set(8,q(-.69-.67*tuck,0,.09));
 set(9,q(.23,.89*tuck,.21+.19*tuck));
 set(4,q(-.31-.51*tuck,.33*tuck,.37-.17*tuck));
 set(5,q(-.58-.81*tuck,0,0));
 for(const [side,hip,knee,foot,toe] of [[1,10,11,12,20],[-1,13,14,15,21]]){
  const stagger=side*.075*(1-tuck);
  const h=-.43*squat-.80*tuck+stagger;
  const k=.89*squat+.92*tuck;
  set(hip,q(h,0,.06*side));
  set(knee,q(k));
  set(foot,q(-h-k+.18*tuck,0,-.06*side));
  set(toe,q(-.15*tuck));
 }
 const pivot=.72;
 const root=nMul(nMul(trans(0,pivot+hop,0),euler(TAU*turn,0,0)),trans(0,-pivot,0));
 return { frame:combine(live,f,smooth(0,.13,p)*(1-smooth(.86,1,p))), root };

}
export function ninjaHeroPose(player,time,move,progress){
 const live=ninjaLiveFrame(player);
 let f=live, plant=0, elapsed=0, dashRoot=null;
 if(move==='ninjaDash' && !player.gaitAir){
  const dash=ninjaDashFrame(live,clamp(progress,0,1));
  f=dash.frame;dashRoot=dash.root;
 }
 if(move==='ninjaMelee') {
  elapsed=clamp(progress,0,1)*NINJA_ATTACKS.ninjaMelee.duration;
  const {comboStart,blendEnd,strikeDuration,comboDuration}=NINJA_CHAIN;
  const first=sample(strike,elapsed/strikeDuration);
  const secondTime=elapsed-comboStart;
  const second=sample(combo,secondTime/comboDuration);
  const chain=combine(first,second,smooth(comboStart,blendEnd,elapsed));
  const blend=smooth(0,.1,elapsed)*(1-smooth(2.73,3,secondTime));
  f=combine(live,chain,blend);
  if(!player.gaitAir) plant=blend;
 }
 const rotations = new Map();
 locomotion.walk.joints.forEach((id,i)=>{
  const at=3+i*4,[x,y,z,w]=unit(f.slice(at,at+4));
  rotations.set(id,nTrs({rotation:[x,y,z,w]}));
 });
 const effort=config.fingerCurlScale;
 for(const [d,a,b] of [[22,.30,.65],[24,.25,.71],[26,.21,.66],[33,.29,.64]]){
  rotations.set(d,euler(0,0,effort*a));rotations.set(d+1,euler(0,0,effort*b));
 }
 for(const [d,r] of [[28,[.4668,-.1204,.4733]],[29,[.1026,-.0266,.1300]],[66,[.1315,-.0190,-.1445]]])
  rotations.set(d,euler(...r));
 const bones=Array(rig.length);
 function joint(i) {
  if(bones[i])return bones[i];
  const [,p,x,y,z]=rig[i];
  const sway=i===1?mix(f[0]*.50,clamp(f[0]*.42,-.055,.055),plant):0;
  const bob=i===1?mix(f[1],-.097+clamp(f[1]*.35,-.027,.025),plant):0;
  const d=nMul(trans(x+sway,y+bob,z),(i===0?dashRoot??nId():(rotations.get(i)??nId())));
  return bones[i]=p<0?d:nMul(joint(p),d);
 }
 rig.forEach((_,i)=>joint(i));
 if(plant>0) alternateMeleeSupport(bones,elapsed,plant);
 // World physics already owns the jump trajectory. Remove only the clip's ground offset.
 if(!player.gaitAir){
  let sole=Infinity;
  for(const [foot,toe,heelY,toeY] of config.floor){
   const a=bones[foot],b=bones[toe];
   for(const x of [-.063,.063])sole=Math.min(sole,a[13]+x*a[1]-heelY*a[5]-.092*a[9],a[13]+x*a[1]-heelY*a[5]+.119*a[9],b[13]+x*b[1]-toeY*b[5]+.072*b[9]);
  }
  if(dashRoot) {
   // Keep the whole silhouette clear while inverted, including the long sword.
   // Sample yaw/roll-independent points from the hood, forearms, and sword box.
   const minY=(m,x,y,z)=>m[13]+m[1]*x+m[5]*y+m[9]*z;
   for(const [id,rx,ry,rz] of [[3,.29,.515,.33],[5,.115,.12,.12],[8,.115,.12,.12],[2,.24,.2,.2]]){
    const m=bones[id];
    for(const x of [-rx,rx])for(const y of [0,ry])for(const z of [-rz,rz])
     sole=Math.min(sole,minY(m,x,y,z));
   }
   const sword=grip(bones);
   for(const x of [-.501,.501])for(const y of [0,.126])for(const z of [-.065,.064])
    sole=Math.min(sole,minY(sword,x,y,z));
   const clearance=Math.max(0,-sole);
   for(const m of bones)m[13]+=clearance;
  } else {
   for(const m of bones)m[13]-=clamp(sole,-.31,.31)*.97*(1-plant);
  }
 }
 return bones;
}

export async function loadNinjaHero(renderer) {
 const {gl}=renderer;
 const [raw,sword]=await Promise.all([decodeNinja('./assets/ninja-movimentacao-20.glb'),decodeNinja('./assets/ninja-katana.glb')]);
 const skin=makeNativeNinjaSkin(raw,rig,config);
 function bind(raw,pos,norm,dynamic=false){
  if(raw.indices.some(i=>i>65535))throw Error('Malha do Ninja excede índices WebGL1.');
  const mesh=renderer.mesh({p:pos,n:norm,c:new Float32Array(pos.length).fill(1),uv:raw.uv},raw.indices);
  if(dynamic)for(const [name,arr] of [['p',pos],['n',norm]]){gl.bindBuffer(gl.ARRAY_BUFFER,mesh[name]);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.DYNAMIC_DRAW);}
  const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,raw.pic);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return {mesh,tex};
 }
 const body=bind(raw,skin.pp,skin.nn,true),blade=bind(sword,sword.pos,sword.normal);
 function paint(item,model,glow=0){
  gl.bindTexture(gl.TEXTURE_2D,item.tex);
  renderer.draw(item.mesh,model,{textured:1,glow});
 }
 return {draw(player,time,move=null,progress=0){
  const bones=ninjaHeroPose(player,time,move,progress), model=mat(player.x,player.y,player.z,player.rot,size);
  skin.deform(bones);
  gl.bindBuffer(gl.ARRAY_BUFFER,body.mesh.p);gl.bufferSubData(gl.ARRAY_BUFFER,0,skin.pp);
  gl.bindBuffer(gl.ARRAY_BUFFER,body.mesh.n);gl.bufferSubData(gl.ARRAY_BUFFER,0,skin.nn);
  const prior=gl.getParameter(gl.TEXTURE_BINDING_2D);
  paint(body,model);paint(blade,nMul(model,grip(bones)),.12);
  gl.bindTexture(gl.TEXTURE_2D,prior);
 }};
}
export {decodeNinja as decodeRiggedCharacter,makeNativeNinjaSkin as createWeightedSkin};
