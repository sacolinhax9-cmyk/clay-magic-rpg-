// Titã Primordial: the user-supplied original surface, attached to the existing Golem joints.
import {parseGLB,loadImageTexture} from './glb.js';
import {clamp,matTRS,mix,mul,smooth} from './math.js';
import {H} from './world.js?v=029';
import {computeEnemyPoses} from './enemy_anim.js?v=029';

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
];
export function titanWeights(x,y,z=0){
 const side=x<0, a=Math.abs(x), upper=side?2:3, lower=side?6:7;
 // The gauntlets sit below the waist and forward of the hips. Do not bind them to the legs.
 const sleeveEdge=mix(mix(.316,.211,smooth(-.06,.087,z)),.260,smooth(.52,.69,y));
 const sleeve=smooth(sleeveEdge-.036,sleeveEdge+.050,a)*smooth(mix(.36,.28,smooth(.25,.36,a)),mix(.44,.337,smooth(.25,.36,a)),y)*(1-smooth(.833,.892,y));
 const cuff=smooth(.205,.265,a)*smooth(.066,.128,z)*smooth(.291,.342,y)*(1-smooth(.705,.825,y));
 const arm=1-(1-sleeve)*(1-cuff);
 const elbow=1-smooth(.531,.610,y);
 const leg=(1-smooth(.382,.485,y))*smooth(.034,.109,a);
 const head=smooth(.786,.861,y)*(1-smooth(.176,.237,a));
 const other=head>=leg?1:side?4:5, otherWeight=(1-arm)*Math.max(head,leg);
 return {joints:[0,other,upper,lower], weights:[1-arm-otherWeight,otherWeight,arm*(1-elbow),arm*elbow]};
}

export async function loadArenaTitan(renderer) {
 const [asset,texture]=await Promise.all([
   parseGLB('./assets/titan_arena.glb'),loadImageTexture(renderer.gl,'./assets/titan_arena.jpg'),
 ]);
 const prim=asset.gltf.meshes[0].primitives[0], read=k=>asset.readAccessor(prim.attributes[k]).data;
 const p=read('POSITION'),n=read('NORMAL'),uv=read('TEXCOORD_0'),c=new Float32Array(p.length);
 const idx=asset.readAccessor(prim.indices).data;
 if(p.length/3>65535)throw Error('Modelo do Titã excede o limite móvel.');
 for(let i=0;i<p.length;i+=3){
  p[i]*=1.39;p[i+2]*=1.14;
  const nx=n[i]/1.39,ny=n[i+1],nz=n[i+2]/1.14,h=Math.hypot(nx,ny,nz)||1;
  n[i]=nx/h;n[i+1]=ny/h;n[i+2]=nz/h;
  const {joints,weights}=titanWeights(p[i],p[i+1],p[i+2]);
  const w0=Math.round(weights[0]*255),w1=Math.min(255-w0,Math.round(weights[1]*255));
  const w2=Math.min(255-w0-w1,Math.round(weights[2]*255));
  c[i]=joints[0]+8*joints[1]+64*joints[2]+512*joints[3];
  c[i+1]=w0+256*w1;c[i+2]=w2;
 }
 return {mesh:renderer.mesh({p,n,uv,c},idx),texture, matrices:new Float32Array(titanRig.length*16)};
}

function aroundPivot([x,y,z],q){
 const m=matTRS(x+(q?.dx??0),y+(q?.dy??0),z+(q?.dz??0),q?.rx??0,q?.ry??0,q?.rz??0);
 m[12]-=m[0]*x+m[4]*y+m[8]*z;
 m[13]-=m[1]*x+m[5]*y+m[9]*z;
 m[14]-=m[2]*x+m[6]*y+m[10]*z;
 return m;
}

export function titanMatrices(titan,poses,e={}){
 const jointMatrices=[];
 for(let i=0;i<titanRig.length;i++){
  const [name,parent,pivot]=titanRig[i];
  let q=poses[name];
  if(i===2||i===3){
   // Inherit the same attack cues; fit the range to this model's shoulders.
   q={rx:clamp((q?.rx??0)*.63,-1.43,1.0),ry:q?.ry,rz:clamp((q?.rz??0)*.68,-.78,.78)};
  }else if(i>=6){
   const bend=.12*(e.moving||0)+.22*(e.attackBlend||0)-.12*(e.slamSquash||0);
   q={rx:-bend};
  }
  const local=aroundPivot(pivot,q), m=parent<0?local:mul(jointMatrices[parent],local);
  jointMatrices.push(m);
  titan.matrices.set(m,i*16);
 }
 return titan.matrices;
}
export function drawArenaTitan(renderer,titan,e,time){
 const gl=renderer.gl;
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,titan.texture);
 let root,poses=computeEnemyPoses(e,time),tint=[1,1,1],tintAmt=0,crack=e.shellActive?0:.78,glow=.04;
 if(e.dying){
   const p=1-clamp(e.deathTimer/.56,0,1);
   const recoil=smooth(0,.21,p)*(1-smooth(.26,.53,p)),buckle=smooth(.16,.77,p),settle=smooth(.64,1,p);
   const s=e.scale*(1+.28*buckle+.12*settle-.055*recoil),sy=e.scale*mix(1,.115,.83*buckle)*(1-.27*settle);
   root=matTRS(e.x,H(e.x,e.z)+.035*recoil,e.z,-.34*recoil+.48*buckle,e.rot+.32*buckle,
      (e.id%2?1:-1)*(.16*recoil+.24*buckle),s,sy,s);
   poses={head:{rx:-recoil*.28+buckle*.79},arm_L:{rz:buckle*.92+recoil*.20},
     arm_R:{rz:-buckle*.84-recoil*.23},leg_L:{rx:buckle*.35},leg_R:{rx:buckle*.35}};
   tint=[1,.72,.38];tintAmt=recoil*.34+buckle*.34;crack=1;glow=.22+recoil*.52+settle*.18;
 }else{
   root=matTRS(e.x,H(e.x,e.z)+(e.hopY||0),e.z,0,e.rot,0,e.scale,e.scale,e.scale);
   glow+=(e.attackBlend||0)*(.36+Math.sin(time*22)*.14);
   if(e.hitFlash>0){tint=[1,.92,.8];tintAmt=.52;glow+=.48;}
 }
 renderer.draw(titan.mesh,root,{textured:1,tint,tintAmt,crack,glow,titanSkin:titanMatrices(titan,poses,e)});
}
