import {enemyAssetBuffer} from './enemy-assets-v4.mjs';
// Add beside slime-enemy.mjs and enemy-tripo-skin.mjs. This skin does not drive
// motion; the native Pulo_Elastico tracks and slime state machine still do.
import {decodeTripoGLB,loadEnemyTexture} from './enemy-tripo-skin.mjs?v=vale-vivo2-fix1';
import {loadImageTexture} from './glb.js?v=vale-vivo2-fix1';
const transform=(m,x,y,z,w=1)=>[m[0]*x+m[4]*y+m[8]*z+w*m[12],m[1]*x+m[5]*y+m[9]*z+w*m[13],m[2]*x+m[6]*y+m[10]*z+w*m[14]];
export const SLIME_TARGET_H=1.317;
export function prepareSlimeVisual(buf,{yawDegrees=0}={}){
 const {j,world,read,view}=decodeTripoGLB(buf);
 if(j.extensionsUsed?.includes('EXT_meshopt_compression'))throw Error('Slime: decode Meshopt before export');
 const pieces=[], bounds=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];
 const a=yawDegrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const turn=([x,y,z])=>[c*x+s*z,y,c*z-s*x];
 for(const [id,m] of world){
  const node=j.nodes[id];if(node.mesh==null)continue;
  for(const p of j.meshes[node.mesh].primitives){
   if((p.mode??4)!==4||p.extensions?.KHR_draco_mesh_compression)throw Error('Slime: expected uncompressed triangles');
   const attr=p.attributes, pos=read(attr.POSITION), norm=attr.NORMAL==null?null:read(attr.NORMAL),nvert=pos.length/3;
   if(nvert>65535)throw Error('Slime: GLB index range incompatible');
   const rawIndices=p.indices==null?null:read(p.indices);if(rawIndices?.some(x=>x>=nvert||x<0))throw Error('Slime: invalid indices');
   const indices=rawIndices?Uint16Array.from(rawIndices):null,uv=attr.TEXCOORD_0==null?new Float32Array(nvert*2):read(attr.TEXCOORD_0);
   const base=j.materials?.[p.material]?.pbrMetallicRoughness, source=j.images?.[j.textures?.[base?.baseColorTexture?.index]?.source];
   const tex=source?.bufferView!=null?{bytes:view(source.bufferView),type:source.mimeType,id:source.bufferView}:null;
   const factor=base?.baseColorFactor??[1,1,1,1],color=new Float32Array(pos.length),normal=new Float32Array(pos.length);
   // Linear-normal transform for scale/rotation. Tripo exports uniform scales;
   // divide each axis by its length squared for the usual TRS matrix.
   const nm=m.slice();for(const j0 of [0,4,8]){const d=m[j0]**2+m[j0+1]**2+m[j0+2]**2||1;for(let a0=0;a0<3;a0++)nm[j0+a0]/=d;}
   for(let k=0;k<pos.length;k+=3){
    const pv=turn(transform(m,pos[k],pos[k+1],pos[k+2]));
    const nv=norm?turn(transform(nm,norm[k],norm[k+1],norm[k+2],0)):[0,1,0],len=Math.hypot(...nv)||1;
    pos.set(pv,k);normal.set(nv.map(x=>x/len),k);
    for(let d=0;d<3;d++){bounds[d][0]=Math.min(bounds[d][0],pv[d]);bounds[d][1]=Math.max(bounds[d][1],pv[d]);color[k+d]=Math.pow(factor[d],1/2.2)}
   }
   pieces.push({pos,normal,color,uv,indices,tex});
  }
 }
 const h=bounds[1][1]-bounds[1][0];if(!pieces.length||!Number.isFinite(h)||h<1e-6)throw Error('Slime: empty mesh');
 const center=[(bounds[0][0]+bounds[0][1])/2,bounds[1][0],(bounds[2][0]+bounds[2][1])/2],sc=SLIME_TARGET_H/h;
 for(const piece of pieces){for(let k=0;k<piece.pos.length;k++)piece.pos[k]=(piece.pos[k]-center[k%3])*sc;}
 return {pieces,height:SLIME_TARGET_H,triangles:pieces.reduce((n,p)=>n+(p.indices?p.indices.length:p.pos.length/3)/3,0)};
}
export async function loadSlimeVisual(renderer,url,opts){
 const buf=opts?.packKey?await enemyAssetBuffer(opts.packKey):await fetch(url,{signal:AbortSignal.timeout(22000)}).then(r=>{if(!r.ok)throw Error('Slime skin: '+r.status);return r.arrayBuffer();});
 const data=prepareSlimeVisual(buf,opts),textures=new Map();
 async function texture(t){if(!t)return null;if(!textures.has(t.id)){const url=URL.createObjectURL(new Blob([t.bytes],{type:t.type}));textures.set(t.id,loadEnemyTexture(renderer.gl,url,t).finally(()=>URL.revokeObjectURL(url)));}return textures.get(t.id);}
 return Promise.all(data.pieces.map(async p=>({mesh:renderer.mesh({p:p.pos,n:p.normal,c:p.color,uv:p.uv},p.indices),texture:await texture(p.tex)})));
}
export function drawSlimeVisual(renderer,batches,matrix,e,opacity){
 const gl=renderer.gl;
 for(const b of batches){
  if(b.texture){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,b.texture);}
  renderer.draw(b.mesh,matrix,{textured:b.texture?1:0,jelly:1,alpha:.86*opacity,glow:e.hitFlash>0?.22:0});
 }
}
