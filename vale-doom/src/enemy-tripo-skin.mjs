import {enemyAssetBuffer} from './enemy-assets-v4.mjs';
import {remapArcaneBossSkin,arcaneBossPoses} from './arcane-boss-parts.mjs?v=vale-vivo1';
// Drop beside glb.js in Vale Doom. Uses the established Titan GPU-skin encoding,
// not the Titan's animation. No shader change and no per-frame vertex upload.
import {loadImageTexture} from './glb.js?v=duelo3';
import {matTRS,mul,smooth,mix,clamp} from './math.js';

export const TRIPO_GROUPS=['torso','head','arm_L','arm_R','leg_L','leg_R','extra','wing_L','wing_R','forearm_L','forearm_R','shin_L','shin_R'];
const I=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const vec=(m,[x,y,z],delta=1)=>[m[0]*x+m[4]*y+m[8]*z+delta*m[12],m[1]*x+m[5]*y+m[9]*z+delta*m[13],m[2]*x+m[6]*y+m[10]*z+delta*m[14]];
function transform(n){
 if(n.matrix)return Float32Array.from(n.matrix);
 const [x,y,z,w]=n.rotation||[0,0,0,1], [a,b,c]=n.scale||[1,1,1], [tx,ty,tz]=n.translation||[0,0,0];
 return Float32Array.from([
  (1-2*(y*y+z*z))*a,2*(x*y+w*z)*a,2*(x*z-w*y)*a,0,
  2*(x*y-w*z)*b,(1-2*(x*x+z*z))*b,2*(y*z+w*x)*b,0,
  2*(x*z+w*y)*c,2*(y*z-w*x)*c,(1-2*(x*x+y*y))*c,0,tx,ty,tz,1
 ]);
}
const TYPES={5120:['getInt8',1,127],5121:['getUint8',1,255],5122:['getInt16',2,32767],5123:['getUint16',2,65535],5125:['getUint32',4,4294967295],5126:['getFloat32',4,1]};
const COUNTS={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
export function decodeTripoGLB(buf){
 const dv=new DataView(buf);
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2)throw Error('Tripo: GLB inválido');
 const len=dv.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),base=28+len;
 const view=id=>{const v=j.bufferViews[id];if(v.buffer!==0)throw Error('Tripo: buffer externo');return new Uint8Array(buf,base+(v.byteOffset||0),v.byteLength);};
 const read=id=>{
  const a=j.accessors[id], v=j.bufferViews[a.bufferView], type=TYPES[a.componentType], w=COUNTS[a.type];
  if(!v||!type||!w||a.sparse||v.buffer!==0)throw Error('Tripo: accessor incompatível');
  const [method,step,max]=type, stride=v.byteStride||w*step, p=base+(v.byteOffset||0)+(a.byteOffset||0);
  const out=a.componentType===5125&&!a.normalized?new Uint32Array(a.count*w):new Float32Array(a.count*w);
  for(let i=0;i<a.count;i++)for(let k=0;k<w;k++){
   const raw=dv[method](p+i*stride+k*step,true);
   out[i*w+k]=a.normalized?Math.max(-1,raw/max):raw;
  }
  return out;
 };
 const world=new Map(),nodes=j.nodes||[];
 const walk=(id,parent)=>{if(world.has(id))return;const n=nodes[id],m=mul(parent,transform(n));world.set(id,m);for(const ch of n.children||[])walk(ch,m);};
 for(const id of j.scenes?.[j.scene??0]?.nodes||[])walk(id,I());
 if(!world.size)throw Error('Tripo: cena ausente');
 return {j,world,read,view};
}

function classify(name,[x,y,z],pivot,cfg){
 const label=String(name||'').toLowerCase(), k=label.replace(/[^a-z0-9]/g,'');
 if(cfg.map?.[name])return cfg.map[name];
 let side=x<0?'L':'R';
 if(Math.abs(x)<.016){const r=/right|[_. -]r$|^r[_. -]/.test(label);side=r?'R':'L';}
 if(/wing|asa/.test(k))return 'wing_'+side;
 if(/flame|fire|cinder|chama|tail|halo|ornament|gem/.test(k))return 'extra';
 // ForeArm contains 'ear'. Only match an ear at the end of a bone name.
 if(/head|neck|face|facial|jaw|ear$|eye|antenna|horn/.test(k))return 'head';
 if(/forearm|lowerarm|hand|thumb|index|mid[0-9]|ring[0-9]|middlefinger|ringfinger|pinky|wrist|elbow/.test(k))return 'forearm_'+side;
 if(/(?:left|right)arm$|shoulder|clavic|upperarm/.test(k))return 'arm_'+side;
 if(/upleg|thigh|upperleg/.test(k))return 'leg_'+side;
 if(/(?:left|right)leg$|lowerleg|shin|knee|ankle|foot|toe|calf/.test(k))return 'shin_'+side;
 if(/hip|pelvis|waist|spine|chest|torso|root|body/.test(k))return 'torso';
 let min=Infinity,best='torso';
 for(const [key,p] of Object.entries(pivot)){
  if(key.startsWith('forearm_')||key.startsWith('shin_'))continue;
  const dy=(y-p[1])*.82,d=(x-p[0])**2+dy*dy+(z-p[2])**2*.58;
  if(d<min){min=d;best=key;}
 }
 return best;
}
function pack(colors,i,pairs){
 const top=Array.from(pairs).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,p)=>s+p[1],0)||1;
 while(top.length<4)top.push([0,0]);
 if(sum===1&&top.every(r=>!r[1]))top[0]=[0,1];
 const q=top.map(p=>Math.round(p[1]*255/sum));
 const last=top.findLastIndex(p=>p[1]>0);
 let sofar=0;for(let j=0;j<4;j++){q[j]=j===last?255-sofar:j<last?Math.min(255-sofar,q[j]):0;sofar+=q[j];}
 colors[i]=top[0][0]+32*top[1][0]+1024*top[2][0]+32768*top[3][0];
 colors[i+1]=q[0]+256*q[1];colors[i+2]=q[2];
}
const scale=(q,f)=>q.map(x=>x*f);

// Native mesh UV splits can carry slightly different quantized weights even
// for coincident vertices. Weld the weights (not the geometry) and relax only
// local joint transitions to prevent visible creases / stretched edges.
function relaxNativeWeights(b,groupCount,used){
 const lookup=new Map(),ids=new Int32Array(b.pos.length/3),n=ids.length,neighbors=[],members=[];
 for(let i=0;i<n;i++){
  const k=[0,1,2].map(d=>Math.round(b.pos[i*3+d]*1e5)).join(',');
  let j=lookup.get(k);if(j==null){j=members.length;lookup.set(k,j);members.push([]);neighbors.push(new Set());}ids[i]=j;members[j].push(i);
 }
 const weights=new Float32Array(members.length*groupCount);
 const unpack=i=>{const a=Math.round(b.color[i*3]),q=Math.round(b.color[i*3+1]),z=Math.round(b.color[i*3+2]);return [[a%32,q%256],[Math.floor(a/32)%32,Math.floor(q/256)],[Math.floor(a/1024)%32,z],[Math.floor(a/32768)%32,255-q%256-Math.floor(q/256)-z]];};
 for(let i=0;i<n;i++)for(const [k,w] of unpack(i))if(k<groupCount&&w>0)weights[ids[i]*groupCount+k]+=w/255/members[ids[i]].length;
 for(let i=0;i<(b.idx?.length??0);i+=3){
  const a=ids[b.idx[i]],c=ids[b.idx[i+1]],d=ids[b.idx[i+2]];
  if(a!==c){neighbors[a].add(c);neighbors[c].add(a);}if(c!==d){neighbors[c].add(d);neighbors[d].add(c);}if(d!==a){neighbors[d].add(a);neighbors[a].add(d);}
 }
 let prev=weights;
 for(let pass=0;pass<2;pass++){
  const next=prev.slice();
  for(let i=0;i<members.length;i++){
   const row=i*groupCount,adj=neighbors[i];if(!adj.size)continue;
   let max=0,dom=0;for(let g=0;g<groupCount;g++)if(prev[row+g]>max){max=prev[row+g];dom=g;}
   // Protect areas with a uniform rigid bone; work only on a transition.
   let min=1;for(const j of adj)min=Math.min(min,prev[j*groupCount+dom]);
   if(max>.97&&min>.97)continue;
   const a=max>.95?.17:.28;
   for(let g=0;g<groupCount;g++){
    let avg=0;for(const j of adj)avg+=prev[j*groupCount+g];
    next[row+g]=prev[row+g]*(1-a)+a*avg/adj.size;
   }
  }
  prev=next;
 }
 used.fill(0);
 for(let i=0;i<n;i++){
  const row=ids[i]*groupCount,pairs=[];
  for(let k=0;k<groupCount;k++){const w=prev[row+k];if(w>.002)pairs.push([k,w]);}
  pack(b.color,i*3,pairs);for(const [k,w] of unpack(i))if(k<groupCount&&w>0)used[k]+=w/255;
 }
}
// Support vertices sampled from the actual four-legged shell silhouette, to
// keep a rolling/crouched creature above ground without scanning 8k verts/frame.
function floorSupport(batches){
 const samples=[];
 for(const b of batches){
  const vi=new Set();
  for(let i=0;i<128;i++){
   const a=i*Math.PI*2/128,c=Math.cos(a),s=Math.sin(a);let best=Infinity,k0=0;
   for(let k=0;k<b.pos.length;k+=3){const y=c*b.pos[k+1]-s*b.pos[k+2];if(y<best){best=y;k0=k;}}vi.add(k0);
  }
  for(const k of vi)samples.push({p:Array.from(b.pos.subarray(k,k+3)),c:Array.from(b.color.subarray(k,k+3))});
 }
 return samples;
}
function groundYAfterSkin(sample,mats){
 const [p,q,z]=sample.c.map(Math.round),bones=[p%32,Math.floor(p/32)%32,Math.floor(p/1024)%32,Math.floor(p/32768)%32],w=[q%256,Math.floor(q/256),z,255-q%256-Math.floor(q/256)-z];
 const [x,y,h]=sample.p;let out=0;
 for(let i=0;i<4;i++){const k=bones[i]*16;if(w[i])out+=(mats[k+1]*x+mats[k+5]*y+mats[k+9]*h+mats[k+13])*w[i]/255;}
 return out;
}


export function prepareTripoSkin(buf,cfg={}){
 const {j,world,read,view}=decodeTripoGLB(buf), groups=TRIPO_GROUPS, shape=cfg.joint||cfg;
 const batches=[],all=new Array(3).fill(null).map(()=>[Infinity,-Infinity]);
 const byName=predicate=>[...world.entries()].filter(([id])=>predicate((j.nodes[id]?.name||'').toLowerCase())).map(([,m])=>[m[12],m[13],m[14]]);
 const steps=byName(n=>/(^|[.:_])toe(?:base)?$|(?:left|right)toebase$/.test(n));
 const feet=byName(n=>/(^|[.:_])foot$|(?:left|right)foot$/.test(n));
 const mean=(p,k)=>p.reduce((s,row)=>s+row[k],0)/p.length;
 let forward='unverified',angle=0;
 if(cfg.yawDegrees!=null){angle=cfg.yawDegrees*Math.PI/180;forward='manual';}
 else if(steps.length===2&&feet.length===2){
  const x=mean(steps,0)-mean(feet,0),z=mean(steps,2)-mean(feet,2);
  if(Math.hypot(x,z)>1e-7){angle=-Math.round(Math.atan2(x,z)/(Math.PI/2))*Math.PI/2;forward='toes';}
 }
 if(cfg.yaw180){angle+=Math.PI;forward='manual';}
 const c=Math.cos(angle),s=Math.sin(angle);
 const orient=([x,y,z])=>[c*x+s*z,y,c*z-s*x];
 for(const [id,m] of world){
  const node=j.nodes[id], skin=j.skins?.[node.skin];
  if(node.mesh==null)continue;
  for(const prim of j.meshes[node.mesh].primitives){
   if((prim.mode??4)!==4||prim.extensions?.KHR_draco_mesh_compression)throw Error('Tripo: exporte GLB sem Draco');
   const a=prim.attributes, src=read(a.POSITION), pos=new Float32Array(src.length), norm=new Float32Array(src.length);
   const inN=a.NORMAL==null?null:read(a.NORMAL);
   const normalM=I(); // inverse transpose of the local linear 3x3
   for(let c=0;c<3;c++){const b=((c+1)%3)*4,d=((c+2)%3)*4;
    normalM[c*4]=m[b+1]*m[d+2]-m[b+2]*m[d+1];
    normalM[c*4+1]=m[b+2]*m[d]-m[b]*m[d+2]; normalM[c*4+2]=m[b]*m[d+1]-m[b+1]*m[d];}
   const handed=m[0]*normalM[0]+m[1]*normalM[1]+m[2]*normalM[2]<0?-1:1;
   for(let k=0;k<src.length;k+=3){
    const p=orient(vec(m,src.subarray(k,k+3))), n=inN?orient(vec(normalM,inN.subarray(k,k+3),0)):[0,1,0], mag=(Math.hypot(...n)||1)*handed;
    pos.set(p,k);norm.set(scale(n,1/mag),k);
    for(let d=0;d<3;d++){all[d][0]=Math.min(all[d][0],p[d]);all[d][1]=Math.max(all[d][1],p[d]);}
   }
   if(pos.length/3>65535)throw Error('Tripo: primitive maior que teto de WebGL1');
   const idx=prim.indices==null?null:Uint16Array.from(read(prim.indices));
   const uv=a.TEXCOORD_0==null?new Float32Array(pos.length/3*2):read(a.TEXCOORD_0);
   const mat=j.materials?.[prim.material]?.pbrMetallicRoughness;
   const im=j.textures?.[mat?.baseColorTexture?.index]?.source, map=j.images?.[im];
   const tex=map?.bufferView!=null?{bytes:view(map.bufferView),type:map.mimeType}:null;
   const joints=a.JOINTS_0==null?null:read(a.JOINTS_0), weights=a.WEIGHTS_0==null?null:read(a.WEIGHTS_0);
   batches.push({pos,norm,idx,uv,tex,skin,joints,weights});
  }
 }
 if(!batches.length)throw Error('Tripo: mesh ausente');
 const height=all[1][1]-all[1][0], maxSide=(all[0][1]-all[0][0])/height*.5;
 if(!Number.isFinite(height)||height<.000001)throw Error('Tripo: altura inválida');
 const center=[(all[0][0]+all[0][1])*.5, all[1][0], (all[2][0]+all[2][1])*.5];
 const normalize=q=>q.map((v,k)=>(v-center[k])/height);
 const neck=shape.neck??.65,hip=shape.hip??.31,ws=shape.waist??.17;
 const [sx,sy]=shape.shoulder??[.23,.54], [hx,hy]=shape.hands??[.44,.26];
 const anchor={torso:[0,hip,0],head:[0,neck,0], arm_L:[-sx,sy,0],arm_R:[sx,sy,0],
 leg_L:[-ws*.6,hip,0],leg_R:[ws*.6,hip,0],extra:[0,shape.flame?.72:.54,0],
 forearm_L:[-lerpElbow(sx,hx),lerpElbow(sy,hy),0],forearm_R:[lerpElbow(sx,hx),lerpElbow(sy,hy),0],
 shin_L:[-ws*.6,hip*.54,0],shin_R:[ws*.6,hip*.54,0]};
 function lerpElbow(a,b){return (a+b)*.5;}
 if(shape.wings){anchor.wing_L=[-sx*.75,sy+.1,-.11];anchor.wing_R=[sx*.75,sy+.1,-.11];}
 const used=new Array(groups.length).fill(0), hasNative=batches.some(b=>!!b.skin&&!!b.joints&&!!b.weights);
 if(!hasNative&&!cfg.allowUnrigged)throw Error('Tripo: export não tem pesos/rig; usar inimigo anterior');
 const wrists={},hinges={};let nativeVertices=0;
 // Native weights preserve welding. Named joints map to the actual control point;
 // unnamed segments use spatial grouping rather than relying on vendor bone order.
 for(const b of batches){
  const data=b.skin?.joints?.map((node,id)=>{
   const p=normalize(orient(vec(world.get(node)||I(),[0,0,0]))), n=j.nodes[node]?.name;
   const key=classify(n,p,anchor,cfg), lname=String(n||'').toLowerCase();
   if(key.startsWith('forearm_')&&/(?:hand|wrist)$/.test(lname))wrists[key.slice(-1)]=p;
   const primary=key==='torso'?/(hips?|pelvis)$/:key==='head'?/neck(?:twist01)?$/:key.startsWith('arm')?/(?:upperarm|leftarm|rightarm)$/:key.startsWith('forearm')?/(?:forearm|lowerarm)$/:key.startsWith('leg')?/(?:thigh|upleg)$/:key.startsWith('shin')?/(?:leftleg|rightleg|shin|lowerleg)$/:key.startsWith('wing')?/(?:wing|asa)(?:[_.]?[lr]|[_.]?01)?$/:/flame(?:root)?$/;
   const d=(p[0]-anchor[key]?.[0])**2+(p[1]-anchor[key]?.[1])**2-(primary.test(lname)?.15:0);
   if(anchor[key]&&(!hinges[key]||d<hinges[key].d))hinges[key]={p,d};
   return Math.max(0,groups.indexOf(key));
  })||[];
  b.color=new Float32Array(b.pos.length);
  for(let i=0;i<b.pos.length;i+=3){
   const pt=normalize(b.pos.subarray(i,i+3));b.pos.set(pt,i);
   const [x,y,z]=pt, pairs=new Map();
   if(b.joints&&b.weights&&data.length){
    nativeVertices++;
    for(let t=0,jj=i/3*4;t<4;t++){
     const w=b.weights[jj+t],k=data[b.joints[jj+t]];
     if(w>0&&k!=null)pairs.set(k,(pairs.get(k)||0)+w);
    }
   }
   if(shape.wings&&z<-.09&&Math.abs(x)>ws*1.10&&y>sy-.07&&y<neck+.075){
    const amount=smooth(ws*1.1,ws*1.65,Math.abs(x))*smooth(.09,.19,-z);
    const k=groups.indexOf(x<0?'wing_L':'wing_R');for(const [m,w] of pairs)pairs.set(m,w*(1-amount));
    pairs.set(k,(pairs.get(k)||0)+amount);
   }
   if(shape.flame&&y>.705){
    const amount=smooth(.705,.82,y);for(const [k,w] of pairs)pairs.set(k,w*(1-amount));pairs.set(6,(pairs.get(6)||0)+amount);
   }
   if(!pairs.size){
    const arm=smooth(sx*.78,hx*.9,Math.abs(x))*(1-smooth(neck-.035,neck+.07,y))*smooth(hy-.13,hy+.02,y);
    const leg=(1-arm)*(1-smooth(hip-.025,hip+.08,y)), head=(1-arm-leg)*smooth(neck-.035,neck+.027,y);
    pairs.set(x<0?2:3,arm); pairs.set(x<0?4:5,leg);pairs.set(1,head);pairs.set(0,1-arm-leg-head);
   }
   for(const [k,v] of pairs)used[k]+=v;
   pack(b.color,i,pairs);
  }
 }
 const nativeBiped=batches.length===1&&!cfg.arcaneBoss&&!cfg.quadruped&&batches[0].skin?.joints?.some(n=>/mixamo/i.test(j.nodes[n]?.name||''));
 if(nativeBiped)relaxNativeWeights(batches[0],groups.length,used);
 if(hasNative&&used.filter(x=>x>.5).length<3)throw Error('Tripo: rig sem grupos úteis; usar inimigo anterior');
 const pivots=groups.map(k=>hinges[k]?.p??anchor[k]??[0,sy,0]);
 const rollFloor=cfg.quadruped?Array.from({length:65},(_,i)=>{
  const a=i*Math.PI*2/64,c=Math.cos(a),s=Math.sin(a);let y=Infinity;
  for(const b of batches)for(let k=0;k<b.pos.length;k+=3)y=Math.min(y,.5+c*(b.pos[k+1]-.5)-s*b.pos[k+2]);
  return Math.max(0,-y);
 }):null;
 return {batches,wrists,pivots,used,nativeVertices,maxSide,height,groups,angle,forward,rollFloor,floorVertices:cfg.quadruped?floorSupport(batches):null};
}

export async function loadEnemyTexture(gl,url,im){
 if(typeof createImageBitmap==='function'&&globalThis.matchMedia?.('(pointer: coarse)').matches){
  try{
   const image=await createImageBitmap(new Blob([im.bytes],{type:im.type}),{resizeWidth:1024,resizeHeight:1024,resizeQuality:'high'});
   const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);image.close();
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
   return tex;
  }catch(error){console.warn('Textura otimizada indisponível:',error);}
 }
 return loadImageTexture(gl,url);
}
export async function loadTripoEnemy(renderer,url,cfg={}){
 const buffer=cfg.packKey?await enemyAssetBuffer(cfg.packKey):await fetch(url,{signal:AbortSignal.timeout(24000)}).then(r=>{if(!r.ok)throw Error('Tripo: modelo indisponível');return r.arrayBuffer();});
 const src=remapArcaneBossSkin(prepareTripoSkin(buffer,cfg),cfg), matrices=new Float32Array(16*src.groups.length);
 const textures=new Map();
 async function tex(im){
  if(!im)return null;
  if(!textures.has(im.bytes.byteOffset)){
   const u=URL.createObjectURL(new Blob([im.bytes],{type:im.type}));
   textures.set(im.bytes.byteOffset,loadEnemyTexture(renderer.gl,u,im).finally(()=>URL.revokeObjectURL(u)));
  }
  return textures.get(im.bytes.byteOffset);
 }
 const batches=await Promise.all(src.batches.map(async b=>({mesh:renderer.mesh({p:b.pos,n:b.norm,uv:b.uv,c:b.color},b.idx),texture:await tex(b.tex)})));
 return {batches,pivots:src.pivots,groups:src.groups,matrices,used:src.used,nativeVertices:src.nativeVertices,tripoSkin:true,profile:cfg,rollFloor:src.rollFloor,floorVertices:src.floorVertices};
}

const around=([x,y,z],q)=>{
 const m=matTRS(x+(q?.dx||0),y+(q?.dy||0),z+(q?.dz||0),q?.rx||0,q?.ry||0,q?.rz||0,q?.sx??1,q?.sy??1,q?.sz??1);
 m[12]-=m[0]*x+m[4]*y+m[8]*z;m[13]-=m[1]*x+m[5]*y+m[9]*z;m[14]-=m[2]*x+m[6]*y+m[10]*z;return m;
};
export function tripoPoseMatrices(rig,poses,e,time){
 poses=arcaneBossPoses(rig,poses,e,time);
 if(rig.profile?.quadruped&&e.meshKey==='ourico'){
  // Four paws use the original paired leg gait; the rolling lunge rotates the
  // whole creature around its shell so no legs or head separate from it.
  if((poses.wholeBodyRoll||(!poses.hierarchical&&e.aiState==='lunge'))&&!e.dying){
   const roll=around([0,.45,0],poses.torso);
   for(let i=0;i<rig.groups.length;i++)rig.matrices.set(roll,i*16);
   return rig.matrices;
  }
  if(!poses.hierarchical)poses={...poses,arm_L:{...poses.leg_R},arm_R:{...poses.leg_L}};
 }
 const body=poses.hierarchical&&!e.dying?around(rig.pivots[0],poses.torso):null;
 let roll=null;
 if(poses.rollAngle!=null&&rig.rollFloor&&!e.dying){
  const turn=poses.rollAngle, phase=((turn/(Math.PI*2))%1+1)%1, idx=phase*64, i=Math.min(63,Math.floor(idx));
  const correction=mix(rig.rollFloor[i],rig.rollFloor[i+1],idx-i)+.035*Math.sin(Math.PI*phase)**2;
  roll=around([0,.5,0],{rx:turn,dy:Math.max(0,correction-(e.hopY||0)/(e.scale||1))});
 }
 for(const [i,k] of rig.groups.entries()){
  let q=poses[k];
  if(k.startsWith('wing_')&&!poses.explicitWings){
   const arm=poses['arm_'+k.slice(-1)]||{};
   q={dx:0,dy:arm.dy,dz:0,rx:(arm.rx||0)*.42,ry:(arm.ry||0)*1.04,rz:(arm.rz||0)*1.2};
  }
  if(k==='extra'&&rig.profile?.joint?.flame&&!poses.hierarchical){
   const b=poses.extra||{}, pulse=1+.09*Math.sin(time*10+(Number(e.id)||0))+.18*(e.attackBlend||0);
   q={dx:0,dy:b.dy,dz:0,rx:(b.rx||0)*.30,ry:0,rz:(b.rz||0)*.32,sx:1/pulse,sy:pulse,sz:1/pulse};
  }
  if(e.dying){
   const d=1-clamp(e.deathTimer/.56,0,1),recoil=smooth(0,.21,d)*(1-smooth(.26,.53,d)),buckle=smooth(.16,.77,d);
   const spread=k==='head'?buckle*.16:(k.startsWith('arm')||k.startsWith('hand'))?buckle*.26:0;
   const pivot=rig.pivots[i];
   q={dx:pivot[0]*spread,dy:-pivot[1]*buckle*.33,dz:pivot[2]*spread,rx:k==='head'?-recoil*.28+buckle*.79:k.startsWith('leg')?buckle*.35:0,
      rz:k==='arm_L'||k==='hand_L2'?buckle*.92+recoil*.20:k==='arm_R'||k==='hand_R2'?-buckle*.84-recoil*.23:0};
  }
  const local=around(rig.pivots[i],q);
  let composed=body&&i>0?mul(body,local):local;
  if(k.startsWith('forearm_')||k.startsWith('shin_')){
   const leg=k.startsWith('shin_'),side=k.slice(-1), parent=rig.groups.indexOf((leg?'leg_':'arm_')+side);
   if(parent>=0&&parent<i){composed=mul(rig.matrices.subarray(parent*16,parent*16+16),local);}
   if(leg&&body&&!rig.profile?.hover&&!rig.profile?.quadruped){
    const pivot=rig.pivots[i], sole=vec(composed,[pivot[0],0,pivot[2]]);
    if(sole[1]<-.015)composed[13]+=-.015-sole[1];
   }
  }
  if(body&&k.startsWith('leg_')&&!rig.profile?.hover&&!rig.profile?.quadruped){
   composed=local;
   // Single thigh control: correct negative floor excursion from tilting.
   const pivot=rig.pivots[i], sole=vec(composed,[pivot[0],0,pivot[2]]);
   if(sole[1]<-.018)composed[13]+=-.018-sole[1];
  }
  rig.matrices.set(roll?mul(roll,composed):composed,i*16);
 }
 if(poses.hierarchical&&rig.profile?.quadruped&&!e.dying&&rig.floorVertices?.length){
  let min=Infinity;for(const sample of rig.floorVertices)min=Math.min(min,groundYAfterSkin(sample,rig.matrices));
  const correction=Math.max(0,-.008-min-(e.hopY||0)/(e.scale||1));
  if(correction)for(let i=0;i<rig.groups.length;i++)rig.matrices[i*16+13]+=correction;
 }
 return rig.matrices;
}
export function drawTripoEnemy(renderer,rig,e,time,baseY,poses){
 const hit=e.hitFlash>0, defeat=e.dying?1-clamp(e.deathTimer/.56,0,1):0, buckle=smooth(.16,.77,defeat);
 const recoil=smooth(0,.21,defeat)*(1-smooth(.26,.53,defeat)),settle=smooth(.64,1,defeat);
 const hover=rig.profile?.hover?(.12+.06*Math.sin(time*2.6))*e.scale*(1-buckle):0;
 const s=e.scale*(1+.28*buckle+.12*settle-.055*recoil),sy=e.scale*mix(1,.115,(e.isBoss?.83:1)*buckle)*(1-.27*settle);
 const root=e.dying?matTRS(e.x,baseY+hover+.035*recoil,e.z,-.34*recoil+.48*buckle,(e.rot||0)+.32*buckle,(e.id%2?1:-1)*(.16*recoil+.24*buckle),s,sy,s)
  :matTRS(e.x,baseY+hover+(e.hopY||0),e.z,0,e.rot||0,0,e.scale,e.scale,e.scale);
 const skin=tripoPoseMatrices(rig,poses,e,time);
 for(const b of rig.batches){
  if(b.texture){renderer.gl.activeTexture(renderer.gl.TEXTURE0);renderer.gl.bindTexture(renderer.gl.TEXTURE_2D,b.texture);}
  renderer.draw(b.mesh,root,{textured:b.texture?1:0,titanSkin:skin,player:0,heroToon:true,
   tint:e.dying?[1,.72,.38]:hit?[1,.92,.8]:[1,1,1],tintAmt:e.dying?recoil*.34+buckle*.34:hit?.52:0,crack:e.dying?1:clamp((e.cracks||0)/3+(e.isBoss&&!e.shellActive?.78:0),0,1),
   glow:e.dying?.22+recoil*.52+settle*.18:(hit?.48:.05)+(e.attackBlend||0)*.30+(e.meshKey==='brasa'?.17:0)});
 }
}
