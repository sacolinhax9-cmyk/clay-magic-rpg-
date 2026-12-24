import {applyV6BossReaction,hasV6BossReaction} from './boss-hit-v6.mjs?v=22';
import {enemyAssetUrl} from './enemy-assets-v4.mjs';
// Titã Primordial: the user-supplied original surface, attached to the existing Golem joints.
import {parseGLB,loadImageTexture} from './glb.js?v=duelo3';
import {clamp,matTRS,mix,mul,smooth} from './math.js';
import {H} from './world.js?v=vale-vivo3';
import {splitTitanSurface} from './titan-seams.js?v=032';
import {TITAN_HEIGHT,titanFingerRig,titanFingerWeights,titanGrip,titanSkillPose} from './titan-fingers.js?v=036';
import {titanSecondaryPose} from './titan-secondary-motion.mjs?v=duelo3';
import {computeEnemyPoses} from './enemy_anim.js?v=22';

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

// Verified Tripo surface: original attack clock and GPU shader retained.
// The runtime pivots are measured on the new bind skeleton, not the old sculpt.
const tripoTitanRig = [["torso",-1,[0.0019531247307896054,0.5527346156491557,0.013671873115527238]],["head",0,[-0.0019531348897704856,0.9082030054151494,-0.03320313880494544]],["arm_L",0,[-0.14648432531277522,0.7832033030195382,-0.03710940022364235]],["arm_R",0,[0.14257800611503216,0.7832034938113154,-0.03710938554153049]],["leg_L",-1,[-0.07617187219189296,0.5410158685384108,0.013671863892361845]],["leg_R",-1,[0.08007808397127894,0.5410158659904261,0.013671868548974328]],["forearm_L",2,[-0.22070306579492935,0.6269535301277731,-0.041015705944741535]],["forearm_R",3,[0.21289039514892114,0.6269535984441436,-0.041015690366154274]],["L_little",6,[-0.3000394312649068,0.4340844064601425,-0.008852618587735268],-0.48],["L_little_tip",8,[-0.2888918928943284,0.4015705443621904,-0.006994690639733501],-0.27],["L_middle",6,[-0.3288374691372292,0.4257235890940836,0.04502745014869854],-0.54],["L_middle_tip",10,[-0.3353402281557597,0.3894940829187812,0.04874333095489504],-0.28],["L_index",6,[-0.31025794153439545,0.4433740702949164,0.07661235722981825],-0.54],["L_index_tip",12,[-0.30932900753527715,0.40714428987210766,0.09054690388845056],-0.25],["L_thumb",6,[-0.27031246816829746,0.48982237825786223,0.041311582897422545],0.39],["L_thumb_tip",14,[-0.25730693508537084,0.47124307604174126,0.06546476398566778],0.25],["R_little",7,[0.30100361020334176,0.42839134417436764,-0.008363420882900206],-0.48],["R_little_tip",16,[0.28713527697181424,0.39973020412096705,-0.006514302387956316],-0.27],["R_middle",7,[0.3296647574479421,0.4219194615435973,0.04433632346257595],-0.54],["R_middle_tip",18,[0.33613662857877896,0.3867861753815829,0.0480345528704661],-0.28],["R_index",7,[0.3102492696580612,0.440410618486428,0.07762041566229139],-0.54],["R_index_tip",20,[0.3093246177223686,0.4052773891691022,0.0896396578848171],-0.25],["R_thumb",7,[0.2732668915600113,0.4894122086178903,0.044336332526470144],0.39],["R_thumb_tip",22,[0.2584739726713901,0.46814736956809255,0.0692994651511083],0.25]];
const tripoTitanHands = [[-0.30809046458566564,0.45947608520572664,0.0447177960493512],[0.3099409938784882,0.4589017693869923,0.04433633801881609]];
let activeTitanRig=titanRig;
let activeTitanHands=[[-.387,.425,.185],[.387,.425,.185]];
export async function loadArenaTitan(renderer){
 try{
  const [meshURL,texURL]=await Promise.all([enemyAssetUrl('titan_mesh'),enemyAssetUrl('titan_tex','image/jpeg')]);
  let asset,texture;try{[asset,texture]=await Promise.all([parseGLB(meshURL),loadImageTexture(renderer.gl,texURL)]);}finally{URL.revokeObjectURL(meshURL);URL.revokeObjectURL(texURL);}
  const prim=asset.gltf.meshes[0].primitives[0], read=k=>asset.readAccessor(prim.attributes[k]).data;
  const p=read('POSITION'),n=read('NORMAL'),uv=read('TEXCOORD_0'),c=read('_TITAN_PACKED'),idx=asset.readAccessor(prim.indices).data;
  if(p.length!==33183||n.length!==p.length||c.length!==p.length||uv.length/2!==p.length/3||idx.length!==52950)throw Error('Superfície Tripo do Titã incompleta.');
  const mesh=renderer.mesh({p,n,uv,c},idx);
  activeTitanRig=tripoTitanRig;activeTitanHands=tripoTitanHands;
  return {mesh,texture,rig:activeTitanRig,matrices:new Float32Array(24*16),source:'tripo-v4'};
 }catch(err){
  console.warn('Titã Tripo indisponível; mantendo o Titã original.',err);
  activeTitanRig=titanRig;activeTitanHands=[[-.387,.425,.185],[.387,.425,.185]];
  return loadLegacyArenaTitan(renderer);
 }
}

async function loadLegacyArenaTitan(renderer) {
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

// A small post-rotation of the complete arm kinematic chain keeps the new
// sculpt's smaller palms on opposite sides of the held boulder. It changes
// neither the throw clock nor the shoulder/elbow pivots; no translated seam.
function keepTripoBoulderGrip(joints,rig,e){
 const f=e.titanMove?.t/Math.max(.01,e.titanMove?.windup);
 if(!Number.isFinite(f))return;
 const blend=smooth(.27,.36,f)*(1-smooth(1.015,1.16,f));
 if(blend<.001||joints.length<8)return;
 const apply=(mat,p)=>[mat[0]*p[0]+mat[4]*p[1]+mat[8]*p[2]+mat[12],mat[1]*p[0]+mat[5]*p[1]+mat[9]*p[2]+mat[13],mat[2]*p[0]+mat[6]*p[1]+mat[10]*p[2]+mat[14]];
 const palms=tripoTitanHands.map((p,i)=>apply(joints[6+i],p));
 const center=(palms[0][0]+palms[1][0])*.5;
 const half=Math.max(.11,.62/Math.max(1,e.scale||1));
 for(let side=0;side<2;side++){
  const shoulder=apply(joints[0],rig[2+side][2]), hand=palms[side];
  const target=mix(hand[0],center+(side?half:-half),blend);
  const a=hand.map((v,k)=>v-shoulder[k]), b=[target-shoulder[0],a[1],a[2]];
  const na=Math.hypot(...a),nb=Math.hypot(...b);if(na<.00001||nb<.00001)continue;
  const x=a.map(v=>v/na), y=b.map(v=>v/nb);
  const axis=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
  const l=Math.hypot(...axis);if(l<.00001)continue;
  const [u,v,w]=axis.map(k=>k/l), angle=Math.min(.70,Math.atan2(l,x.reduce((z,k,i)=>z+k*y[i],0))), c=Math.cos(angle), t=1-c, aS=Math.sin(angle);
  const Q=new Float32Array([c+u*u*t,v*u*t+w*aS,w*u*t-v*aS,0,u*v*t-w*aS,c+v*v*t,w*v*t+u*aS,0,u*w*t+v*aS,v*w*t-u*aS,c+w*w*t,0,0,0,0,1]);
  Q[12]=shoulder[0]-Q[0]*shoulder[0]-Q[4]*shoulder[1]-Q[8]*shoulder[2];
  Q[13]=shoulder[1]-Q[1]*shoulder[0]-Q[5]*shoulder[1]-Q[9]*shoulder[2];
  Q[14]=shoulder[2]-Q[2]*shoulder[0]-Q[6]*shoulder[1]-Q[10]*shoulder[2];
  for(let i=0;i<joints.length;i++)if(i===2+side||i===6+side||(i>=8+side*8&&i<16+side*8))joints[i]=mul(Q,joints[i]);
 }
}

export function titanMatrices(titan,poses,e={}){
 const impact=e.dying?0:titanSlamContact(e);
 const jointMatrices=[];
 const grip=titanGrip(e,impact);
 const articulated=!!e.titanMove;
 const boulder=e.titanMove?.kind==='titan-boulder';
 poses=titanSecondaryPose(titanSkillPose(poses,e),e);
 if(hasV6BossReaction(e)&&!poses.fromV6BossHit)poses=applyV6BossReaction(poses,e);
 const rig=titan.rig||activeTitanRig;
 for(let i=0;i<Math.min(rig.length,titan.matrices.length/16);i++){
  const [name,parent,pivot,flex]=rig[i];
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
 if(boulder&&rig===tripoTitanRig){
  keepTripoBoulderGrip(jointMatrices,rig,e);
  jointMatrices.forEach((m,i)=>titan.matrices.set(m,i*16));
 }
 return titan.matrices;
}
// Shared by the renderer and the projectile origin. Sockets sit between
// knuckles and opposed thumbs; the grip midpoint is independent of renderer
// frame order and of finger flex. Articulated bones stay on the live rig.

function gripPoint(matrix,i,[x,y,z]){
 const k=i*16;
 return {
  x:matrix[k]*x+matrix[k+4]*y+matrix[k+8]*z+matrix[k+12],
  y:matrix[k+1]*x+matrix[k+5]*y+matrix[k+9]*z+matrix[k+13],
  z:matrix[k+2]*x+matrix[k+6]*y+matrix[k+10]*z+matrix[k+14],
 };
}
export function titanBoulderGrip(e,time=0){
 const poses=computeEnemyPoses({...e,moving:e.moving??0,v6BossReaction:null},time);
 // Only torso, shoulders and forearms are needed for these attachment points.
 const joints=titanMatrices({matrices:new Float32Array(8*16)},poses,{...e,v6BossReaction:null});
 const root=matTRS(e.x,H(e.x,e.z)+(e.hopY||0),e.z,0,e.rot,0,e.scale,e.scale*TITAN_HEIGHT,e.scale);
 const [left,right]=activeTitanHands.map((p,i)=>{
  const at=gripPoint(joints,i+6,p);
  return gripPoint(root,0,[at.x,at.y,at.z]);
 });
 const x=(left.x+right.x)*.5,y=(left.y+right.y)*.5,z=(left.z+right.z)*.5;
 return {x,y,z,left,right};
}
export function drawArenaTitan(renderer,titan,e,time){
 const gl=renderer.gl;
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,titan.texture);
 let root,poses=computeEnemyPoses(hasV6BossReaction(e)?{...e,v6BossReaction:null,hitFlash:0}:e,time),tint=[1,1,1],tintAmt=0,crack=e.shellActive?0:.78,glow=.04;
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
 renderer.draw(titan.mesh,root,{textured:1,heroToon:titan.source==='tripo-v4',tint,tintAmt,crack,glow,titanSkin:titanMatrices(titan,poses,e)});
}
