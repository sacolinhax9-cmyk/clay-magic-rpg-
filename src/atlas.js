// Logical coordinates remain the stable identifiers for quests, physics,
// saves and targeting. The map chart is bijective, including at square seams.
const R=19.5, S=Math.sqrt(3), D=R*(S-1);
export function expand(x,z){
 const k=1+D/Math.max(R,Math.abs(x),Math.abs(z));
 return [x*k,z*k];
}
export function original(x,z){
 const k=1-D/Math.max(R*S,Math.abs(x),Math.abs(z));
 return [x*k,z*k];
}
export const atlasGLSL=`
vec3 atlas(vec3 p){
 p.xz*=1.+${D}/max(19.5,max(abs(p.x),abs(p.z)));
 return p;
}
`;
export const areas={core:[0,1.5],arena:[0,-22.88],ruins:[26.4,-4.5],woods:[-26.5,5],ridge:[2,27],swamp:[-99,27],desert:[144,-16],porcelain:[-116,-116],furnace:[10,-118],abyss:[0,148]};
const cells=new Map(),tiles=[];
const key=(x,z)=>Math.floor(x/3)+256*Math.floor(z/3);
export function atlasHeight(x,z){
 if(!tiles.length||Math.max(Math.abs(x),Math.abs(z))>216)return;
 const [u,v]=expand(x,z),cell=cells.get(key(u,v));
 if(!cell)return;
 for(const f of cell){
  const a=(u-f.x)*f.ux+(v-f.z)*f.uz,b=(u-f.x)*f.vx+(v-f.z)*f.vz;
  if(a>=-.0001&&b>=-.0001&&a+b<=1.0001)return f.y+a*f.dh+b*f.dk;
 }
}
// Each bucket stores inverse barycentric transforms of the actual GLB faces.
// Physics and rendering therefore use the same height even on steep rims.
function indexTriangle(p,i,j,k){
 const x=p[i],y=p[i+1],z=p[i+2],a=p[j]-x,b=p[j+2]-z,c=p[k]-x,d=p[k+2]-z;
 const det=a*d-b*c;
 if(Math.abs(det)<1e-9)return;
 const face={x,y,z,ux:d/det,uz:-c/det,vx:-b/det,vz:a/det,dh:p[j+1]-y,dk:p[k+1]-y};
 for(let u=Math.floor((x+Math.min(0,a,c)-.001)/3);u<=Math.floor((x+Math.max(0,a,c)+.001)/3);u++)
 for(let v=Math.floor((z+Math.min(0,b,d)-.001)/3);v<=Math.floor((z+Math.max(0,b,d)+.001)/3);v++){
  const id=u+256*v;
  if(!cells.has(id))cells.set(id,[]);
  cells.get(id).push(face);
 }
}
export function readAtlas(buffer){
 if(tiles.length)return tiles;
 const view=new DataView(buffer),decoder=new TextDecoder();
 for(let start=0;start<buffer.byteLength;){
  if(view.getUint32(start,true)!==0x46546c67)throw Error('Bloco inválido do Atlas');
  const size=view.getUint32(start+8,true),len=view.getUint32(start+12,true);
  const g=JSON.parse(decoder.decode(new Uint8Array(buffer,start+20,len)));
  const mesh=g.meshes[0].primitives[0];
  function get(id,Type,n){
   const acc=g.accessors[id],bv=g.bufferViews[acc.bufferView];
   return new Type(buffer,start+28+len+(bv.byteOffset||0)+(acc.byteOffset||0),acc.count*n);
  }
  const p=get(mesh.attributes.POSITION,Float32Array,3),n=get(mesh.attributes.NORMAL,Float32Array,3);
  const colorIndex=mesh.attributes.COLOR_0;
  const stride=g.bufferViews[g.accessors[colorIndex].bufferView].byteStride||3;
  const rgb=get(colorIndex,Uint8Array,stride);
  const c=new Float32Array(p.length);
  for(let i=0;i<c.length;i++)c[i]=Math.pow(rgb[Math.floor(i/3)*stride+i%3]/255,1/2.2);
  const indices=get(mesh.indices,g.accessors[mesh.indices].componentType===5125?Uint32Array:Uint16Array,1);
  if(p.length/3>65535)throw Error('Bloco fora do perfil leve');
  for(let i=0;i<indices.length;i+=3)indexTriangle(p,3*indices[i],3*indices[i+1],3*indices[i+2]);
  // Store source XZ in the scene buffers. The common vertex projection
  // expands these once, together with scenery, fragments and support pads.
  const pos=p.slice();
  for(let i=0;i<pos.length;i+=3)[pos[i],pos[i+2]]=original(p[i],p[i+2]);
  const {min,max}=g.accessors[mesh.attributes.POSITION];
  tiles.push({data:{p:pos,n,c,uv:new Float32Array(p.length/3*2)},indices,min,max});
  start+=size;
 }
 if(tiles.length!==49)throw Error('Atlas incompleto');
 return tiles;
}
export async function loadAtlas(renderer){
 const res=await fetch(new URL('../assets/atlas-low.bin',import.meta.url));
 if(!res.ok)throw Error('Falha ao abrir o Atlas');
 const raw=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 readAtlas(raw);
 const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 return (x,z)=>{
  const [u,v]=expand(x,z);
  for(const tile of tiles){
   if(tile.min[0]>u+86||tile.max[0]<u-86||tile.min[2]>v+86||tile.max[2]<v-86)continue;
   tile.mesh??=renderer.mesh(tile.data,tile.indices);
   renderer.draw(tile.mesh,identity);
  }
 };
}

export function safeStart(world,id){
 if(!Object.hasOwn(areas,id))return null;
 const [cx,cz]=areas[id];
 for(let i=0;i<196;i++){
  const r=Math.sqrt(i)*.31,x=cx+r*Math.sin(i*2.4),z=cz+r*Math.cos(i*2.4);
  if(!world.collide(x,z,.53,atlasHeight(x,z)))return [x,z];
 }
 return null;
}
