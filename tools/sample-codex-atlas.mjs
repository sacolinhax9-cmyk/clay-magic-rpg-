// Resample Codex's original high-detail GLBs into small local terrain/color
// patches. Usage: node tools/sample-codex-atlas.mjs /path/to/atlas/mapa
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2], {areas}=JSON.parse(readFileSync(join(dir,'manifest.json')));
const N=49, R={core:35,arena:24,ruins:24,woods:24,ridge:24,swamp:39,desert:42,porcelain:38,furnace:44,abyss:42};
const patches=areas.map(a=>({...a,r:R[a.id],samples:new Float32Array(N*N*4).fill(NaN)}));
for(const file of readdirSync(dir).filter(s=>/^high\d\d\.glb$/.test(s))){
 const b=readFileSync(join(dir,file)), n=b.readUInt32LE(12), o=28+n;
 const g=JSON.parse(b.toString('utf8',20,20+n)), m=g.meshes[0].primitives[0];
 const read=(i)=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],off=b.byteOffset+o+(v.byteOffset??0)+(a.byteOffset??0);return {a,v,off}};
 const {a,v,off}=read(m.attributes.POSITION), p=new Float32Array(b.buffer,off,a.count*3);
 const ca=read(m.attributes.COLOR_0), c=new Uint8Array(b.buffer,ca.off,ca.a.count*(ca.v.byteStride??3)), stride=ca.v.byteStride??3;
 const ia=read(m.indices), idx=new (ia.a.componentType===5125?Uint32Array:Uint16Array)(b.buffer,ia.off,ia.a.count);
 const cover=patches.filter(q=>q.x+q.r>=a.min[0]&&q.x-q.r<=a.max[0]&&q.z+q.r>=a.min[2]&&q.z-q.r<=a.max[2]);
 if(!cover.length)continue;
 const bins=new Map(),key=(x,z)=>Math.floor(x/2)+512*Math.floor(z/2);
 for(let i=0;i<idx.length;i+=3){
  const j=idx[i]*3,k=idx[i+1]*3,l=idx[i+2]*3,x=p[j],z=p[j+2],dx=p[k]-x,dz=p[k+2]-z,ex=p[l]-x,ez=p[l+2]-z,det=dx*ez-dz*ex;
  if(Math.abs(det)<1e-9)continue;
  const t=[j,k,l,x,z,dx,dz,ex,ez,det];
  for(let zz=Math.floor((z+Math.min(0,dz,ez)-.001)/2);zz<=Math.floor((z+Math.max(0,dz,ez)+.001)/2);zz++)
  for(let xx=Math.floor((x+Math.min(0,dx,ex)-.001)/2);xx<=Math.floor((x+Math.max(0,dx,ex)+.001)/2);xx++){
   const id=xx+512*zz;if(!bins.has(id))bins.set(id,[]);bins.get(id).push(t);
  }
 }
 for(const q of cover)for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const index=4*(j*N+i);if(Number.isFinite(q.samples[index]))continue;
  const x=q.x+q.r*(2*i/(N-1)-1),z=q.z+q.r*(2*j/(N-1)-1);
  for(const [a,b,d,tx,tz,dx,dz,ex,ez,det] of bins.get(key(x,z))??[]){
   const u=((x-tx)*ez-(z-tz)*ex)/det,v=((z-tz)*dx-(x-tx)*dz)/det,w=1-u-v;
   if(Math.min(u,v,w)<-.00005)continue;
   q.samples[index]=w*p[a+1]+u*p[b+1]+v*p[d+1];
   for(let m=0;m<3;m++)q.samples[index+1+m]=w*c[a/3*stride+m]+u*c[b/3*stride+m]+v*c[d/3*stride+m];
   break;
  }
 }
}
const out={};
for(const q of patches){
 if(q.samples.some(Number.isNaN))throw Error('Missing samples: '+q.id);
 const middle=q.samples[4*((N*N-1)/2)], bytes=Buffer.alloc(N*N*5);
 for(let i=0;i<N*N;i++){
   bytes.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(400*(q.samples[i*4]-middle)))),i*5);
   for(let k=0;k<3;k++)bytes[i*5+2+k]=Math.round(q.samples[i*4+1+k]);
 }
 out[q.id]=bytes.toString('base64');
}
writeFileSync(new URL('../src/vale-codex-samples.js',import.meta.url),'// Sampled from the high-detail Codex Atlas GLBs. Rebuild with tools/sample-codex-atlas.mjs.\nexport const ATLAS_N='+N+';\nexport const ATLAS_PATCHES='+JSON.stringify(out)+';\n');
