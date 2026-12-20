// Titã Primordial: the user-supplied original surface, attached to the existing Golem joints.
import {parseGLB,loadImageTexture} from './glb.js';
import {clamp,matTRS,mix,mul,smooth} from './math.js';
import {H} from './world.js?v=abismo116';
import {splitTitanSurface} from './titan-seams.js?v=032';
import {TITAN_HEIGHT,titanFingerRig,titanFingerWeights,titanGrip,titanSkillPose} from './titan-fingers.js?v=036';
import {computeEnemyPoses} from './enemy_anim.js?v=abismo116';

// Bind coordinates are measured on the Titã, not on the interchangeable Golem pieces.
export const titanRig = [
 ['torso',-1,[0,.475,-.025]],
 ['head',0,[0,.80,-.028]],
 ['arm_L',0,[-.306,.745,-.073]],
 ['arm_R',0,[ .306,.745,-.073]],
 ['leg_L',-1,[-.157,.450,-.032]],
 ['leg_R',-1,[ .157,.450,-.032]],
 ['forearm_L',2,[-.396,.567,-.054]],
 ['forearm_R',3,[ .396,.567,-.054]],
 ...titanFingerRig,
];
export function titanWeights(x,y,z=0,group=0,withFingers=false){
 if(withFingers){const hand=titanFingerWeights(x,y,z,group);if(hand)return hand;}
 if(group===2||group===3){
  const elbow=1-smooth(.515,.620,y);
  return {joints:[group,group+4,0,0],weights:[1-elbow,elbow,0,0]};
 }
 // The original loincloth reaches between two distinct boots. Its center
 // averages the legs instead of following the torso down into the floor on
 // the crouch; the feet themselves become 100% single-leg skinning.
 const lateral=smooth(-.052,.052,x);
 const split=smooth(.036,.13,Math.abs(x));
 const leg=mix(1-smooth(.235,.45,y),1-smooth(.382,.485,y),split);
 const head=smooth(.786,.861,y)*(1-smooth(.176,.237,Math.abs(x)));
 return {joints:[0,4,5,1],weights:[1-leg-head,leg*(1-lateral),leg*lateral,head]};
}

export async function loadArenaTitan(renderer) {
 const [asset,texture,groups]=await Promise.all([
   parseGLB('./assets/titan_arena.glb'),
   loadImageTexture(renderer.gl,'./assets/titan_arena.jpg'),
   fetch('./assets/titan-rigid-arms.bin?v=032').then(async r=>{
     if(!r.ok)throw Error('Mapa de juntas do Titã não carregou.');
     return new Uint8Array(await r.arrayBuffer());
   })
 ]);
 const prim=asset.gltf.meshes[0].primitives[0], read=k=>asset.readAccessor(prim.attributes[k]).data;
 const p=read('POSITION'),n=read('NORMAL'),uv=read('TEXCOORD_0'),idx=asset.readAccessor(prim.indices).data;
 for(let i=0;i<p.length;i+=3){
  p[i]*=1.39;p[i+2]*=1.14;
  const nx=n[i]/1.39,ny=n[i+1],nz=n[i+2]/1.14,h=Math.hypot(nx,ny,nz)||1;
  n[i]=nx/h;n[i+1]=ny/h;n[i+2]=nz/h;
 }
 const surface=splitTitanSurface(p,n,uv,idx,groups), c=new Float32Array(surface.p.length);
 for(let i=0;i<surface.p.length;i+=3){
  const {joints,weights}=titanWeights(surface.p[i],surface.p[i+1],surface.p[i+2],surface.pieces[i/3],true);
  const w0=Math.round(weights[0]*255),w1=Math.min(255-w0,Math.round(weights[1]*255));
  const w2=Math.min(255-w0-w1,Math.round(weights[2]*255));
  c[i]=joints[0]+32*joints[1]+1024*joints[2]+32768*joints[3];
  c[i+1]=w0+256*w1;c[i+2]=w2;
 }
 return {mesh:renderer.mesh({p:surface.p,n:surface.n,uv:surface.uv,c},surface.idx),texture,matrices:new Float32Array(titanRig.length*16)};
}

function aroundPivot([x,y,z],q){
 const m=matTRS(x+(q?.dx??0),y+(q?.dy??0),z+(q?.dz??0),q?.rx??0,q?.ry??0,q?.rz??0);
 m[12]-=m[0]*x+m[4]*y+m[8]*z;
 m[13]-=m[1]*x+m[5]*y+m[9]*z;
 m[14]-=m[2]*x+m[6]*y+m[10]*z;
 return m;
}

// The arena damage telegraph is the clock: reuse its exact deadline even at low FPS.
function titanSlamContact(e){
 if(e.farmSlamRemaining!=null && e.stun<=0) return 1-smooth(.035,.22,e.farmSlamRemaining);
 return smooth(0,.32,e.farmSlamImpact||0);
}

export function titanMatrices(titan,poses,e={}){
 const impact=e.dying?0:titanSlamContact(e);
 const jointMatrices=[];
 const grip=titanGrip(e,impact);
 const articulated=!!e.titanMove;
 const boulder=e.titanMove?.kind==='titan-boulder';
 poses=titanSkillPose(poses,e);
 for(let i=0;i<Math.min(titanRig.length,titan.matrices.length/16);i++){
  const [name,parent,pivot,flex]=titanRig[i];
  let q=poses[name];
  if(i===0&&impact){
   q={...q,dy:mix(q?.dy??0,-.27-(e.hopY||0)/(e.scale||1),impact),
    rx:mix(q?.rx??0,.88,impact),ry:mix(q?.ry??0,0,impact),rz:mix(q?.rz??0,0,impact)};
  }else if(i===2||i===3){
   // Inherit the same attack cues; fit the range to this model's shoulders.
   q={rx:mix(clamp((q?.rx??0)*(boulder?1:articulated?.91:.63),boulder?-2.36:-1.84,1.0),-1.03,impact),
    ry:mix(q?.ry??0,0,impact),rz:mix(clamp((q?.rz??0)*(boulder?1:articulated?.87:.68),-1.03,1.03),i===2?.10:-.10,impact)};
  }else if(i>=8){
   q={rx:flex*grip};
  }else if(i>=6){
   const bend=.08*(e.moving||0)+.16*(e.attackBlend||0)-.09*(e.slamSquash||0);
   q={...q,rx:mix(q?.rx??-bend,-.09,impact)};
  }
  const local=aroundPivot(pivot,q), m=parent<0?local:mul(jointMatrices[parent],local);
  jointMatrices.push(m);
  titan.matrices.set(m,i*16);
 }
 return titan.matrices;
}
// Shared by the renderer and the projectile origin. Sockets sit between
// knuckles and opposed thumbs; the grip midpoint is independent of renderer
// frame order and of finger flex. Articulated bones stay on the live rig.
const gripHands=[[-.387,.425,.185],[.387,.425,.185]];
function gripPoint(matrix,i,[x,y,z]){
 const k=i*16;
 return {
  x:matrix[k]*x+matrix[k+4]*y+matrix[k+8]*z+matrix[k+12],
  y:matrix[k+1]*x+matrix[k+5]*y+matrix[k+9]*z+matrix[k+13],
  z:matrix[k+2]*x+matrix[k+6]*y+matrix[k+10]*z+matrix[k+14],
 };
}
export function titanBoulderGrip(e,time=0){
 const poses=computeEnemyPoses({...e,moving:e.moving??0},time);
 // Only torso, shoulders and forearms are needed for these attachment points.
 const joints=titanMatrices({matrices:new Float32Array(8*16)},poses,e);
 const root=matTRS(e.x,H(e.x,e.z)+(e.hopY||0),e.z,0,e.rot,0,e.scale,e.scale*TITAN_HEIGHT,e.scale);
 const [left,right]=gripHands.map((p,i)=>{
  const at=gripPoint(joints,i+6,p);
  return gripPoint(root,0,[at.x,at.y,at.z]);
 });
 const x=(left.x+right.x)*.5,y=(left.y+right.y)*.5,z=(left.z+right.z)*.5;
 return {x,y,z,left,right};
}
export function drawArenaTitan(renderer,titan,e,time){
 const gl=renderer.gl;
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,titan.texture);
 let root,poses=computeEnemyPoses(e,time),tint=[1,1,1],tintAmt=0,crack=e.shellActive?0:.78,glow=.04;
 if(e.dying){
   const p=1-clamp(e.deathTimer/.56,0,1);
   const recoil=smooth(0,.21,p)*(1-smooth(.26,.53,p)),buckle=smooth(.16,.77,p),settle=smooth(.64,1,p);
   const s=e.scale*(1+.28*buckle+.12*settle-.055*recoil),sy=e.scale*TITAN_HEIGHT*mix(1,.115,.83*buckle)*(1-.27*settle);
   root=matTRS(e.x,H(e.x,e.z)+.035*recoil,e.z,-.34*recoil+.48*buckle,e.rot+.32*buckle,
      (e.id%2?1:-1)*(.16*recoil+.24*buckle),s,sy,s);
   poses={head:{rx:-recoil*.28+buckle*.79},arm_L:{rz:buckle*.92+recoil*.20},
     arm_R:{rz:-buckle*.84-recoil*.23},leg_L:{rx:buckle*.35},leg_R:{rx:buckle*.35}};
   tint=[1,.72,.38];tintAmt=recoil*.34+buckle*.34;crack=1;glow=.22+recoil*.52+settle*.18;
 }else{
   root=matTRS(e.x,H(e.x,e.z)+(e.hopY||0),e.z,0,e.rot,0,e.scale,e.scale*TITAN_HEIGHT,e.scale);
   glow+=(e.attackBlend||0)*(.36+Math.sin(time*22)*.14);
   if(e.hitFlash>0){tint=[1,.92,.8];tintAmt=.52;glow+=.48;}
 }
 renderer.draw(titan.mesh,root,{textured:1,tint,tintAmt,crack,glow,titanSkin:titanMatrices(titan,poses,e)});
}
