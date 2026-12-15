// Offline asset build, not a runtime dependency.
// npm install --prefix /tmp/clay-asset-tools meshoptimizer@1.3.0
// MESHOPT_ENTRY=/tmp/clay-asset-tools/node_modules/meshoptimizer/index.js \
//   node tools/optimize-nexus.mjs Nexus.glb Nexus-Mobile.glb 380000 2048
// Requires Python 3 + Pillow for the three reduced textures.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const [inFile,outFile,triangleArg='380000',textureArg='2048']=process.argv.slice(2);
const target=Number(triangleArg), textureSize=Number(textureArg);
assert.ok(inFile&&outFile&&resolve(inFile)!==resolve(outFile),'Pass separate input and output files');
assert.ok(Number.isInteger(target)&&target>=10000&&Number.isInteger(textureSize)&&textureSize>=512);
const tool=process.env.MESHOPT_ENTRY?pathToFileURL(resolve(process.env.MESHOPT_ENTRY)).href:'meshoptimizer';
const {MeshoptSimplifier,MeshoptEncoder}=await import(tool);
await Promise.all([MeshoptSimplifier.ready,MeshoptEncoder.ready]);
const source=readFileSync(inFile);
assert.equal(source.readUInt32LE(0),0x46546c67);
assert.equal(source.readUInt32LE(4),2);
assert.equal(source.readUInt32LE(8),source.length);
const jsonLength=source.readUInt32LE(12);
const input=JSON.parse(source.toString('utf8',20,20+jsonLength));
const dataStart=28+jsonLength;
const sourceView=(i)=>{
  const view=input.bufferViews[i];
  const start=dataStart+(view.byteOffset??0);
  return source.subarray(start,start+view.byteLength);
};
const primitive=input.meshes[0].primitives[0];
assert.equal(input.meshes.length,1);
assert.equal(input.meshes[0].primitives.length,1);
assert.equal(primitive.mode??4,4);
const accessor=(i,n,Type,componentType)=>{
  const a=input.accessors[i], b=sourceView(a.bufferView);
  assert.equal(a.componentType,componentType);
  assert.ok(!a.sparse&&!input.bufferViews[a.bufferView].byteStride);
  return new Type(b.buffer,b.byteOffset+(a.byteOffset??0),a.count*n);
};
const p=accessor(primitive.attributes.POSITION,3,Float32Array,5126);
const n=accessor(primitive.attributes.NORMAL,3,Float32Array,5126);
const uv=accessor(primitive.attributes.TEXCOORD_0,2,Float32Array,5126);
const indices=accessor(primitive.indices,1,Uint32Array,5125);
const count=p.length/3, attrs=new Float32Array(count*5), lock=new Uint8Array(count);
const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],lim=Array(6).fill(0);
for(let i=0;i<count;i++){
  attrs[i*5]=uv[i*2];attrs[i*5+1]=uv[i*2+1];
  for(let c=0;c<3;c++){
    const value=p[i*3+c];
    attrs[i*5+2+c]=n[i*3+c];
    if(value<lo[c]){lo[c]=value;lim[c]=i;}
    if(value>hi[c]){hi[c]=value;lim[3+c]=i;}
  }
}
for(const i of lim)lock[i]=1;
console.log('Simplifying',indices.length/3,'triangles with UV and normal error…');
const [reduced,error]=MeshoptSimplifier.simplifyWithAttributes(indices,p,3,attrs,5,[1.6,1.6,.36,.36,.36],lock,target*3,.0045,['RegularizeLight']);
const [remap,unique]=MeshoptEncoder.reorderMesh(reduced,true,false);
console.log('Simplified',reduced.length/3,'triangles',unique,'vertices; relative appearance error',error);
const ps=new Float32Array(unique*3),ns=new Float32Array(unique*3),ts=new Float32Array(unique*2);
for(let from=0;from<count;from++){
  const to=remap[from];
  if(to===0xffffffff)continue;
  for(let c=0;c<3;c++){ps[to*3+c]=p[from*3+c];ns[to*3+c]=n[from*3+c];}
  ts[to*2]=uv[from*2];ts[to*2+1]=uv[from*2+1];
}
const littleVertex=(a)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const views=[],chunks=[];
let offset=0;
function append(payload,target){
  const view={buffer:0,byteOffset:offset,byteLength:payload.length};
  if(target)view.target=target;
  const pad=(4-payload.length%4)%4;
  chunks.push(payload,Buffer.alloc(pad));
  offset+=payload.length+pad;
  views.push(view);
  return views.length-1;
}
const textureScaler=`
import io, sys
from PIL import Image
n = int(sys.argv[1])
mime = sys.argv[2]
im = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB')
im = im.resize((n,n), Image.Resampling.LANCZOS)
if mime == 'image/png':
    im.save(sys.stdout.buffer, 'PNG', optimize=True)
else:
    im.save(sys.stdout.buffer, 'JPEG', quality=94, subsampling=0, optimize=True)
`;
const images=input.images.map(im=>{
  const res=spawnSync('python3',['-c',textureScaler,`${textureSize}`,im.mimeType],
    {input:sourceView(im.bufferView),maxBuffer:24*1024*1024});
  assert.equal(res.status,0,res.stderr?.toString()||'Unable to resize texture');
  return {...im,bufferView:append(res.stdout)};
});
const accessors=[];
function addAttribute(payload,type,gpuTarget,componentType,count,min,max){
  const a={bufferView:append(littleVertex(payload),gpuTarget),componentType,count,type};
  if(min!==undefined)Object.assign(a,{min,max});
  accessors.push(a);
  return accessors.length-1;
}
const outLo=[Infinity,Infinity,Infinity],outHi=[-Infinity,-Infinity,-Infinity];
for(let i=0;i<ps.length;i++){let c=i%3;outLo[c]=Math.min(outLo[c],ps[i]);outHi[c]=Math.max(outHi[c],ps[i]);}
const POSITION=addAttribute(ps,'VEC3',34962,5126,unique,outLo,outHi);
const NORMAL=addAttribute(ns,'VEC3',34962,5126,unique);
const TEXCOORD_0=addAttribute(ts,'VEC2',34962,5126,unique);
const outIndices=addAttribute(reduced,'SCALAR',34963,5125,reduced.length,[0],[unique-1]);
const cleanGLTF={
  asset:{version:'2.0',generator:'Clay Magic mobile edition (meshoptimizer 1.3.0)'},
  scenes:[{nodes:[0]}],scene:0,nodes:[{name:'Nexus-Mobile',mesh:0}],
  meshes:[{name:'Nexus-Mobile',primitives:[{attributes:{POSITION,NORMAL,TEXCOORD_0},indices:outIndices,material:primitive.material}]}],
  materials:input.materials,images,textures:input.textures,samplers:input.samplers,
  accessors,bufferViews:views,buffers:[{byteLength:offset}],
};
const jsonRaw=Buffer.from(JSON.stringify(cleanGLTF)), json=Buffer.concat([jsonRaw,Buffer.alloc((4-jsonRaw.length%4)%4,32)]);
const head=Buffer.alloc(20),binHead=Buffer.alloc(8);
head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+offset,8);
head.writeUInt32LE(json.length,12);head.writeUInt32LE(0x4e4f534a,16);
binHead.writeUInt32LE(offset,0);binHead.writeUInt32LE(0x004e4942,4);
writeFileSync(outFile,Buffer.concat([head,json,binHead,...chunks]));
console.log(JSON.stringify({fromBytes:source.length,toBytes:head.readUInt32LE(8),textureSize,triangles:reduced.length/3,
  vertices:unique,maxRelativeAppearanceError:error,originalBounds:[lo,hi],outputBounds:[outLo,outHi]}));
