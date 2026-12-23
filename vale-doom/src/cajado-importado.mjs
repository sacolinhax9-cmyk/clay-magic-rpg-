import {dodgeStaffClearance} from './vale-dodge-contact.mjs?v=vale-vivo3';
import {parseGLB,loadImageTexture} from './glb.js?v=vale-vivo3';
import {mat,matTRS,mul} from './math.js';

// Original Tripo model supplied by the player; this file is its mobile LOD.
// GLB and exact source/albedo identities are documented in assets/cajado-importado.txt.
export const STAFF_URI=new URL('../assets/cajado-importado-jogo.glb?v=ida-volta1',import.meta.url);
export const STAFF_SOURCE_GRIP=Object.freeze([-.0005,.288,-.0006]);
const LENGTH={mage:1.38,cogumela:1.32,nexus:1.39};
const STAFF_BIND=matTRS(0,0,0,Math.PI*.5,0,0);
const norm=(m,j)=>{const v=[m[j],m[j+1],m[j+2]],d=Math.hypot(...v);return d>1e-6?v.map(x=>x/d):null;};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function orthoGrip(hand,knuckle){
 const X=norm(hand,0),rawY=norm(hand,4);
 if(!X||!rawY)return null;
 const Y=rawY.map((v,i)=>v-dot(X,rawY)*X[i]),yn=Math.hypot(...Y);
 if(yn<1e-6)return null;
 for(let i=0;i<3;i++)Y[i]/=yn;
 const Z=[X[1]*Y[2]-X[2]*Y[1],X[2]*Y[0]-X[0]*Y[2],X[0]*Y[1]-X[1]*Y[0]];
 const origin=[12,13,14].map(i=>hand[i]+(knuckle&&Number.isFinite(knuckle[i])?(knuckle[i]-hand[i])*.58:0));
 if(!origin.every(Number.isFinite))return null;
 return new Float32Array([...X,0,...Y,0,...Z,0,...origin,1]);
}
export function staffMatrix(hand,knuckle,hero){
 if(!hand||!LENGTH[hero])return null;
 const grip=orthoGrip(hand,knuckle);if(!grip)return null;
 const scale=LENGTH[hero];
 const m=mul(mul(mul(grip,STAFF_BIND),mat(0,0,0,0,scale)),mat(...STAFF_SOURCE_GRIP.map(x=>-x)));
 return m;
}
export async function loadImportedStaff(renderer){
 const {gl,U}=renderer,raw=await parseGLB(STAFF_URI),{gltf}=raw;
 const primitive=gltf.meshes?.[0]?.primitives?.[0];
 if(!primitive)throw Error('Cajado importado sem malha');
 const mtl=gltf.materials?.[primitive.material],ti=mtl?.pbrMetallicRoughness?.baseColorTexture?.index;
 const source=gltf.textures?.[ti]?.source,image=gltf.images?.[source];
 if(!image||image.bufferView===undefined)throw Error('Textura original do cajado ausente');
 const imgURL=URL.createObjectURL(new Blob([raw.readView(image.bufferView)],{type:image.mimeType}));
 let texture;
 try{
  gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  texture=await loadImageTexture(gl,imgURL);
 }finally{URL.revokeObjectURL(imgURL);}
 const mesh=raw.buildPrimitiveMesh(renderer,primitive);
 return {draw(bone,hero,p,flare=0,restoreTexture=null){
  if(!LENGTH[hero])return false; // Maga excluded, also guarded at its renderer.
  const castHand=p?.ninja?.conjuration?.staffHand;
  const side=(castHand==='right'||(p?.ninja?.dualStaff&&p.ninja.staffGrip==='right'))?'Right':'Left';
  let model=staffMatrix(bone(side+'Hand'),bone(side+'HandMiddle1'),hero);
  if((p?.evadeProgress||0)>0)model=dodgeStaffClearance(model,p.y);
  if(!model)return false;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(U.uTex,0);
  renderer.draw(mesh,model,{textured:1,glow:flare,spec:.16});
  gl.bindTexture(gl.TEXTURE_2D,restoreTexture);
  return true;
 }};
}
