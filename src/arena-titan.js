// Titã Primordial: the user-supplied original surface, attached to the existing Golem joints.
import {parseGLB,loadImageTexture} from './glb.js';
import {clamp,matTRS,mix,smooth} from './math.js';
import {H} from './world.js?v=029';
import {computeEnemyPoses} from './enemy_anim.js?v=029';

export const titanParts=['torso','head','arm_L','arm_R','leg_L','leg_R'];
export function titanWeights(x,y){
 const side=x<0, a=Math.abs(x);
 const arm=smooth(.179+(y>.66?.024:0),.294+(y>.66?.005:0),a)*smooth(.315,.425,y)*(1-smooth(.806,.877,y));
 const leg=(1-smooth(.31,.455,y))*smooth(.046,.126,a);
 const head=smooth(.764,.855,y)*(1-smooth(.204,.285,a));
 const candidates=[[1,head],[side?2:3,arm],[side?4:5,leg]].sort((a,b)=>b[1]-a[1]);
 const [joint,w]=candidates[0];
 return [0,joint,w];
}

export async function loadArenaTitan(renderer,golem) {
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
  const w=titanWeights(p[i],p[i+1]);c[i]=w[0];c[i+1]=w[1];c[i+2]=w[2];
 }
 return {mesh:renderer.mesh({p,n,uv,c},idx),texture,
   pivots:titanParts.map(name=>golem.parts[name].pivot), matrices:new Float32Array(6*16)};
}

export function titanMatrices(titan,poses){
 for(let i=0;i<titanParts.length;i++){
  const [x,y,z]=titan.pivots[i], q=poses[titanParts[i]];
  const m=matTRS(x+(q?.dx??0),y+(q?.dy??0),z+(q?.dz??0),q?.rx??0,q?.ry??0,q?.rz??0,q?.sx??1,q?.sy??1,q?.sz??1);
  m[12]-=m[0]*x+m[4]*y+m[8]*z;
  m[13]-=m[1]*x+m[5]*y+m[9]*z;
  m[14]-=m[2]*x+m[6]*y+m[10]*z;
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
 renderer.draw(titan.mesh,root,{textured:1,tint,tintAmt,crack,glow,titanSkin:titanMatrices(titan,poses)});
}
