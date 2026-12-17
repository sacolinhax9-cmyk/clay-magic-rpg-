import {terracotta} from './terracotta.js';
import { blank, crystal, discRing, ellipsoid, vertex } from './gl.js';
import { createCuttablePillars } from './cuttable-pillars.js?v=terra12';
import { identity, mat } from './math.js';
import { valeGrade, valePaint, valeReserved, valeRoadDistance, VALE_AREAS, VALE_ROADS, VALE_START, VALE_LAKE, TERRAIN_DIVS, valeLakeRadius,valeSetpieceReserved } from './vale-layout.js?v=vale10';
import {valeDressing} from './vale-dressing.js?v=vale10';
import {makeValeForest} from './vale-forest.js?v=vale10';
import {valeScenicSites} from './vale-scenography.js?v=vale10';
import { placeValeProps } from './vale-placement.js?v=vale10';
import { loadImageTexture } from './glb.js';

// Direct sample of the laboratory map, at its original 500 × 500 size and
// 90-unit vertical scale. No legacy height, meadow, paths or biome palette.
export const VALE_WORLD_LIMIT = 249;
export function valeGround(x,z) { return valeGrade(x,z); }
const palette = [[80,141,100],[128,168,93],[169,182,119],[180,138,101],[198,146,114],[214,172,133]];
export function valeColor(x,y,z){
  const band=Math.min(4.99,Math.max(0,y/90*5.12)), k=Math.floor(band);
  const v=.91+.043*Math.sin(x*.15+Math.sin(z*.081)*1.6)+.032*Math.sin(z*.41+x*.053)+.023*Math.cos(y*.58+x*.03);
  return valePaint(x,z,palette[k].map((c,i)=>Math.min(1,(c+(palette[k+1][i]-c)*(band-k))*v/255)));
}
const DIST={tree:93,pine:93,twisted:86,dead:83,bush:49,rock:63,pebble:19,path:24,grass:17,flower:21,petal:17,mushroom:21,plant:19};
const SOLID={tree:.085,pine:.09,twisted:.10,dead:.10,rock:.31};
const DIR='./assets/vale/';
const PIGMENT={Leaves_NormalTree:[.57,.77,.28],Leaves_TwistedTree:[.94,.34,.29],Leaves_Pine:[.22,.60,.41],Bark_NormalTree:[.69,.38,.25],Bark_DeadTree:[.70,.48,.34],Bark_TwistedTree:[.60,.31,.21],Rocks:[.64,.60,.65],PathRocks:[.75,.61,.51],Grass:[.56,.73,.25]};
const FRAME_LIMIT=245000;

export function buildValeTerrain(renderer, shade=()=>0){
  const tiles=[], step=500/TERRAIN_DIVS;
  function stamp(x,z){
    const y=valeGround(x,z), a=valeGround(x+.65,z)-valeGround(x-.65,z), b=valeGround(x,z+.65)-valeGround(x,z-.65), d=Math.hypot(a,1.3,b);
    return [[x,y,z],[-a/d,1.3/d,-b/d],valeColor(x,y,z).map(v=>v*(1-shade(x,z))),[0,0]];
  }
  for(let iz=0;iz<TERRAIN_DIVS;iz+=16) for(let ix=0;ix<TERRAIN_DIVS;ix+=16){
    const v=blank(), indices=[];v.scenery=true;
    for(let j=0;j<=16;j++)for(let i=0;i<=16;i++)vertex(v,...stamp(-250+(ix+i)*step,-250+(iz+j)*step));
    for(let j=0;j<16;j++)for(let i=0;i<16;i++){const k=j*17+i; indices.push(k,k+17,k+1,k+1,k+17,k+18);}
    tiles.push({x:-250+(ix+8)*step,z:-250+(iz+8)*step, mesh:renderer.mesh(v,indices)});
  }
  return tiles;
}
function read(bin,d,id){
  const a=d.accessors[id], v=d.bufferViews[a.bufferView], off=(v.byteOffset||0)+(a.byteOffset||0);
  const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
  const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType];
  if(!Type||!width||(v.byteStride&&v.byteStride!==Type.BYTES_PER_ELEMENT*width))throw Error('Unsupported accessor');
  return new Type(bin,off,a.count*width);
}
export function parseValeProp(bin,d){
  const source=d.meshes[0].primitives;
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
  for(const p of source){
    const a=read(bin,d,p.attributes.POSITION);
    for(let i=0;i<a.length;i++) {const j=i%3;lo[j]=Math.min(lo[j],a[i]);hi[j]=Math.max(hi[j],a[i]);}
  }
  const mid=[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2], h=hi[1]-lo[1];
  return source.map(p=>{
    const {POSITION,NORMAL,TEXCOORD_0,COLOR_0}=p.attributes, raw=read(bin,d,POSITION);
    const out=Float32Array.from(raw,(v,i)=>(v-mid[i%3])/h);
    const n=read(bin,d,NORMAL), uv=read(bin,d,TEXCOORD_0);
    const col=new Float32Array(raw.length).fill(1);
    if(COLOR_0!==undefined){
      const c=read(bin,d,COLOR_0), stride=c.length*3/raw.length;
      for(let i=0;i<col.length/3;i++)for(let j=0;j<3;j++)col[i*3+j]=Math.pow(Math.max(0,c[i*stride+j]),1/2.2);
    }
    const m=d.materials[p.material], t=m.pbrMetallicRoughness.baseColorTexture;
    return {data:{p:out,n,c:col,uv},indices:read(bin,d,p.indices),material:m.name,alpha:m.alphaMode==='MASK'?m.alphaCutoff??.5:0, texture:t?d.images[d.textures[t.index].source].uri:null};
  });
}
export function findValePosition(x,z,collide,clearance=.6){
  const safe=(a,b)=>Math.abs(a)<248&&Math.abs(b)<248&&!collide(a,b,clearance)&&Math.max(Math.abs(valeGround(a+1,b)-valeGround(a-1,b)),Math.abs(valeGround(a,b+1)-valeGround(a,b-1)))<1.4;
  if(safe(x,z))return {x,z};
  for(let r=1;r<=23;r++)for(let j=0;j<16;j++){
    const a=x+r*Math.cos(j*Math.PI/8),b=z+r*Math.sin(j*Math.PI/8);
    if(safe(a,b))return {x:a,z:b};
  }
  return {x,z};
}
export async function loadValeWorld(renderer, stage=()=>{}, {stream=false,startX=VALE_START.x,startZ=VALE_START.z}={}){
  const manifest=await fetch(DIR+'terrain.json',{signal:AbortSignal.timeout(18000)}).then(r=>{if(!r.ok)throw Error('Catálogo do Vale indisponível');return r.json();});
  const placements=placeValeProps(manifest.assets,valeGround,(x,z)=>valeReserved(x,z)||valeSetpieceReserved(x,z));
  const forest=makeValeForest(valeGround);
  const tiles=buildValeTerrain(renderer,forest.canopyShade);
  const gl=renderer.gl, textures=new Map(), model=new Map(), options=new Map();
  const tex=url=>{if(!textures.has(url))textures.set(url,loadImageTexture(gl,url));return textures.get(url);};
  const nearest=new Map();
  for(const q of placements){
    const d=Math.hypot(q.x-startX,q.z-startZ);
    nearest.set(q.m.name,Math.min(nearest.get(q.m.name)??Infinity,d));
  }
  const jobs=[...manifest.assets].sort((a,b)=>(nearest.get(b.name)??1e6)-(nearest.get(a.name)??1e6));
  const get = (url)=>fetch(url,{signal:AbortSignal.timeout(20000)});
  let failed=0;
  const propStats={models:0,objects:placements.length,rendered:0};
  async function loadProp(asset){

    const base=DIR+'assets/'+asset.name;
    const [d,bin]=await Promise.all([
      get(base+'.gltf').then(r=>{if(!r.ok)throw Error(asset.name);return r.json();}),
      get(base+'.bin').then(r=>{if(!r.ok)throw Error(asset.name);return r.arrayBuffer();}),
    ]);
    const parsed=parseValeProp(bin,d);
    model.set(asset.name,await Promise.all(parsed.map(async p=>{
      const crown=p.material==='Leaves_NormalTree'&&asset.kind==='tree';
      const key=[p.material,p.texture,p.alpha,crown].join('|');
      if(!options.has(key))options.set(key,Promise.all([
        p.texture?tex(DIR+'assets/'+p.texture):null,
        tex(DIR+(crown?'copa-argila-altura':'massa-'+p.material)+'.webp'),
        crown?tex(DIR+'copa-argila-cor.webp'):null,
      ]).then(([texture,clay,crown])=>({texture,clay,crown,textured:texture?1:0,alphaCut:p.alpha,tint:PIGMENT[p.material],tintAmt:PIGMENT[p.material]?.length ? .56 : 0})));
      const mesh=renderer.mesh(p.data,p.indices), opts=await options.get(key);
      return {mesh,opts};
    })));
    propStats.models=model.size;
  }
  async function worker(){for(let asset;(asset=jobs.pop());){
    try{await loadProp(asset);}
    catch(error){
      if(!stream)throw error;
      failed++; console.warn('Modelo do Vale indisponível:',asset.name,error);
    }
  }}
  if(stream){
    // Wait until the render loop is live before requesting optional scenery.
    // The first jobs are the actual meshes closest to the entry point.
    const start=()=>Promise.all(Array.from({length:4},worker)).then(()=>{
      if(failed)console.warn('Modelos do Vale não carregados:',failed);
    });
    return makeWorld(start);
  }
  await Promise.all(Array.from({length:6},worker));
  return makeWorld(()=>Promise.resolve());
  function makeWorld(streamProps){
  const buckets=new Map();
  const cuttablePillars=createCuttablePillars(renderer,valeGround);
  const forestChunks=forest.chunks.map(q=>({...q,mesh:renderer.mesh(q.data),data:null}));
  const obstacles=[...forest.obstacles];
  for(const q of placements){
    q.y=valeGround(q.x,q.z);
    q.mtx=mat(q.x,q.y,q.z,q.r,q.h,q.h,q.h);
    if(SOLID[q.m.kind])obstacles.push([q.x,q.z,q.h*SOLID[q.m.kind],q.m.kind]);
    const key=Math.floor(q.x/32)+':'+Math.floor(q.z/32);
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(q);
  }
  const blockerCells=new Map(), blockerKey=(x,z)=>Math.floor(x/12)+':'+Math.floor(z/12);
  for(const o of obstacles){
    const key=blockerKey(o[0],o[1]);
    if(!blockerCells.has(key))blockerCells.set(key,[]);
    blockerCells.get(key).push(o);
  }
  const waterObstacle=[VALE_LAKE.x,VALE_LAKE.z,VALE_LAKE.rx,'water'];
  function collide(x,z,r=.29){
    if(valeLakeRadius(x,z)<.88+Math.min(1,r)/VALE_LAKE.rx*.4)return waterObstacle;
    const bx=Math.floor(x/12),bz=Math.floor(z/12);
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)for(const o of blockerCells.get((bx+i)+':'+(bz+j))??[])
      if((x-o[0])**2+(z-o[1])**2<(o[2]+r)**2)return o;
    return null;
  }
  function tracePath(x,z,ax,az,length,{radius=.29}={}){
    let xx=x,zz=z,hitObstacle=null,hitWall=false;
    for(let t=.14;t<=length+.0001;t+=.14){
      const a=x+ax*t,b=z+az*t;
      if(Math.max(Math.abs(a),Math.abs(b))>VALE_WORLD_LIMIT){hitWall=true;break;}
      hitObstacle=collide(a,b,radius); if(hitObstacle)break;
      xx=a;zz=b;
    }
    return {x:xx,z:zz,dist:Math.hypot(x-xx,z-zz),hitObstacle,hitWall};
  }
  const mesh=(build)=>{const b=blank();build(b);return renderer.mesh(b);};
  const shadowMesh=mesh(b=>{for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])vertex(b,[x,0,z],[0,1,0],[1,1,1],[(x+1)/2,(z+1)/2]);});
  const groundRingMesh=mesh(b=>discRing(b,.82,1,'ffe399',32));
  const dangerDiscMesh=mesh(b=>discRing(b,.05,1,'ff5c3b',28));
  const clayDropMesh=mesh(b=>ellipsoid(b,0,0,0,.18,.14,.18,'e59a5c',0,10,7,.08));

  // Small, batched clay waymarkers. The same five routes appear on the map.
  const landmarks=[];
  const colors=['5ec9b8','9dddf8','e8b15b','ff7b48','b491dd','a4d654','ecbc75','c3a4f0','83bd9f','e8a868','b6a4ec'];
  for(const [r,road] of VALE_ROADS.entries()){
    for(let i=7;i<road.length-1;i+=5){
      const [ax,az]=road[i-1],[x,z]=road[i];
      const len=Math.hypot(x-ax,z-az)||1;
      for(const sign of [-1,1]){
        const px=x+(z-az)/len*sign*7.8,pz=z-(x-ax)/len*sign*7.8;
        if(valeRoadDistance(px,pz)<7)continue;
        const y=valeGround(px,pz);
        const mark=mesh(b=>{
          ellipsoid(b,px,y+.12,pz,.34,.23,.31,'554237',0,8,5);
          ellipsoid(b,px,y+.41,pz,.24,.25,.23,'815f49',0,8,5);
          crystal(b,px,y+.77,pz,.23,colors[r]);
        });
        landmarks.push({x:px,z:pz,mesh:mark});
      }
    }
  }
  const ice=VALE_AREAS.porcelain;
  for(let i=0;i<14;i++){
    const angle=i*Math.PI/7,r=14.2+i%2;
    const x=ice.x+Math.cos(angle)*r,z=ice.z+Math.sin(angle)*r;
    if(valeRoadDistance(x,z)<6.8)continue;
    const y=valeGround(x,z);
    landmarks.push({x,z,mesh:mesh(b=>{
      ellipsoid(b,x,y+.06,z,1.2,.23,.86,'cadfe9',angle,8,5);
      crystal(b,x,y+.55,z,.59+(i%3)*.14,'89c8ef');
    })});
  }
  for(const q of [...valeDressing(valeGround),...valeScenicSites(valeGround)].filter(q=>!valeSetpieceReserved(q.x,q.z))){
     landmarks.push({x:q.x,z:q.z,range:q.range,mesh:mesh(q.build)});
  }
  let fx=0,fz=1,drawn=0;

  const drawCliffs=terracotta(renderer,valeGround);
  function draw(x,z){
    drawCliffs(x,z);
    for(const t of tiles)if(Math.hypot(t.x-x,t.z-z)<150)renderer.draw(t.mesh,identity,{});
    for(const m of landmarks)if(Math.hypot(x-m.x,z-m.z)<(m.range??56))renderer.draw(m.mesh,identity,{});
    for(const q of forestChunks){
      const dx=q.x-x,dz=q.z-z,dist=Math.hypot(dx,dz);
      if(dist<q.range&&(dist<36||dx*fx+dz*fz>-.38*dist))
        renderer.draw(q.mesh,identity,q.kind==='water'?{glow:.10}:{});
    }
    const cx=Math.floor(x/32),cz=Math.floor(z/32), visible=[];
    for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)for(const q of buckets.get((cx+i)+':'+(cz+j))??[]){
      const dx=q.x-x,dz=q.z-z,len=Math.hypot(dx,dz);
      if(len>DIST[q.m.kind]||(len>16&&dx*fx+dz*fz<-.22*len))continue;
      visible.push([q,len]);
    }
    visible.sort((a,b)=>a[1]-b[1]); drawn=0;let elements=0;
    for(const [q] of visible){
      const parts=model.get(q.m.name);
      if(!parts)continue;
      const cost=parts.reduce((n,p)=>n+p.mesh.count,0);
      if(elements+cost>FRAME_LIMIT)continue;
      for(const part of parts)renderer.draw(part.mesh,q.mtx,part.opts);
      drawn++;elements+=cost;
    }
    propStats.rendered=drawn;
  }
  return {isVale:true,campfire:forest.fire,pineCount:forest.pineCount,propStats,streamProps,overworld:{draw,setViewDir(x,z){fx=x;fz=z;}},cuttablePillars,bushes:{events:0,active:0,update(){},draw(){}},
    groundHeight:valeGround,findSpawn:(x,z,r)=>findValePosition(x,z,collide,r),tracePath,collide,groundRingMesh,dangerDiscMesh,shadowMesh,clayDropMesh,
    obstacles,platforms:[],fragments:[],vertexCount:tiles.reduce((n,t)=>n+t.mesh.count,0)};
  }
}
