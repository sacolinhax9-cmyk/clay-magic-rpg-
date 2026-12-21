import {prepareWholeWoodland,drawWoodland} from './bosque-campo.mjs?v=campo-permanente1';
import {worldBounds} from './camera-culling.mjs?v=campo-permanente1';
import {excavationDelta,excavationSites} from './abismo-ground.mjs';
import {craterDelta} from './abismo-world.mjs?v=116';
import {ARENAS,buildArena} from './boss-arenas.mjs?v=v99-live';
import {buildMeadowFlowers} from './clay-meadow.mjs?v=clareira-viva';
import {createGrassFootprints,footprint} from './grass-footprints.mjs?v=campo-permanente1';
import {ROCK_FOOTPRINTS} from './rock-footprints-data.mjs?v=campo-sem-vaos';
import {createClareiraViva} from './clareira-viva.mjs?v=campo-permanente1';
import {valeCoast} from './vale-sectors.mjs?v=so-mapa96';
import {makeSnowHut} from './vale-hut.mjs?v=pizza02';
import {terracotta} from './terracotta.js?v=campo-permanente1';
import { blank, crystal, discRing, ellipsoid, vertex } from './gl.js';
import { createCuttablePillars } from './cuttable-pillars.js?v=abismo116';
import { identity, mat } from './math.js';
import { valeGrade, valePaint, valeReserved, valeRoadDistance, VALE_AREAS, VALE_ROADS, SNOW_TERRACES, VALE_START, VALE_LAKE, TERRAIN_DIVS, valeLakeRadius,valeSetpieceReserved, woodlandFieldMask } from './vale-layout.js?v=campo-permanente1';
import {valeDressing} from './vale-dressing.js?v=campo-permanente1';
import {makeValeForest,woodlandPine} from './vale-forest.js?v=campo-permanente1';
import {valeScenicSites} from './vale-scenography.js?v=campo-permanente1';
import { placeValeProps } from './vale-placement.js?v=pizza02';
import { loadImageTexture } from './glb.js';

// Direct sample of the laboratory map, at its original 500 × 500 size and
// 90-unit vertical scale. No legacy height, meadow, paths or biome palette.
export const VALE_WORLD_LIMIT = 249;
let terrainScars=[];
const SCAR_KEY='clay-magic:vale-doom:terrain-scars:v1';
export function valeGround(x,z) {
  let hole=0,rim=0;
  for(const scar of terrainScars){
    if(Math.abs(x-scar.x)>scar.mask||Math.abs(z-scar.z)>scar.mask)continue;
    const h=scar.type==='scoop'?excavationDelta(x,z,scar):craterDelta(x,z,scar);
    hole=Math.min(hole,h);rim=Math.max(rim,h);
  }
  return valeGrade(x,z)+(hole<-.025?hole:rim+hole);
}
function readScars(){
  try{
    const data=JSON.parse(globalThis.localStorage?.getItem(SCAR_KEY)??'[]');
    return Array.isArray(data)?data.filter(q=>q&&[q.x,q.z,q.r,q.heading,q.mask].every(Number.isFinite)&&
      Math.abs(q.x)<250&&Math.abs(q.z)<250&&q.r>=.5&&q.r<=5&&q.mask>=q.r&&q.mask<=7&&
      (q.type==='impact'||q.type==='scoop'&&Number.isFinite(q.depth)&&q.depth>0&&q.depth<2)):[];
  }catch{return [];}
}
const palette = [[80,141,100],[128,168,93],[169,182,119],[180,138,101],[198,146,114],[214,172,133]];
export function valeColor(x,y,z){
  const band=Math.min(4.99,Math.max(0,y/90*5.12)), k=Math.floor(band);
  const v=.91+.043*Math.sin(x*.15+Math.sin(z*.081)*1.6)+.032*Math.sin(z*.41+x*.053)+.023*Math.cos(y*.58+x*.03);
  return valePaint(x,z,palette[k].map((c,i)=>Math.min(1,(c+(palette[k+1][i]-c)*(band-k))*v/255)));
}
const DIST={tree:93,pine:93,twisted:86,dead:83,bush:49,rock:63,pebble:19,path:24,grass:17,flower:21,petal:17,mushroom:21,plant:19};
const woodlandTreeKind=new Set(['pine','tree','twisted','dead']);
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
    for(let j=0;j<16;j++)for(let i=0;i<16;i++){const k=j*17+i,x=-250+(ix+i)*step,z=-250+(iz+j)*step;if(valeCoast(x+step*.34,z+step*.34))indices.push(k,k+17,k+1);if(valeCoast(x+step*.67,z+step*.67))indices.push(k+1,k+17,k+18);}
    if(indices.length)tiles.push({x:-250+(ix+8)*step,z:-250+(iz+8)*step, bounds:worldBounds(v.p),mesh:renderer.mesh(v,indices)});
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
// Keep every stone placement identical. Retire scattered legacy grass so all
// grass in the woodland uses the same low, closed, cartoon mesh.
const stoneProp=new Set(['rock','pebble','path']);
export function filterValeVegetation(placements,H){
 return placements.filter(q=>stoneProp.has(q.m.kind)||
   (q.m.kind!=='grass'&&woodlandFieldMask(q.x,q.z,H(q.x,q.z))));
}
export async function loadValeWorld(renderer, stage=()=>{}, {stream=false,startX=VALE_START.x,startZ=VALE_START.z}={}){
  const manifest=await fetch(DIR+'terrain.json',{signal:AbortSignal.timeout(18000)}).then(r=>{if(!r.ok)throw Error('Catálogo do Vale indisponível');return r.json();});
  terrainScars=[];
  const placements=filterValeVegetation(placeValeProps(manifest.assets,valeGrade,(x,z)=>valeReserved(x,z)||valeSetpieceReserved(x,z)),valeGrade);
  const forest=makeValeForest(valeGround), grassFootprints=createGrassFootprints();
  const footprintOf=(data,end=data.p.length/3,start=0)=>{
    const pts=[];
    for(let i=start*3;i<end*3;i+=3)pts.push([data.p[i],data.p[i+2]]);
    return footprint(pts);
  };
  for(const {data,start,end} of forest.stoneMeshes)grassFootprints.add(footprintOf(data,end,start));
  for(const q of placements){
    const hull=ROCK_FOOTPRINTS[q.m.name];
    if(!hull)continue;
    const c=Math.cos(q.r)*q.h,s=Math.sin(q.r)*q.h;
    grassFootprints.add(hull.map(([x,z])=>[q.x+c*x+s*z,q.z-s*x+c*z]));
  }
  const tiles=buildValeTerrain(renderer,forest.canopyShade);
  const gl=renderer.gl, textures=new Map(), model=new Map(), options=new Map();
  const tex=url=>{if(!textures.has(url))textures.set(url,loadImageTexture(gl,url));return textures.get(url);};
  const nearest=new Map();
  for(const q of placements){
    const d=Math.hypot(q.x-startX,q.z-startZ);
    nearest.set(q.m.name,Math.min(nearest.get(q.m.name)??Infinity,d));
  }
  const jobs=manifest.assets.filter(a=>nearest.has(a.name)).sort((a,b)=>(nearest.get(b.name)??1e6)-(nearest.get(a.name)??1e6));
  const get = (url)=>fetch(url,{signal:AbortSignal.timeout(20000)});
  let failed=0;
  const propStats={models:0,objects:placements.length,rendered:0};
  async function loadProp(asset){
    // Both procedural and scattered pines share the carved crown. Their
    // transforms and interaction IDs are kept; old cone meshes are not loaded.
    if(woodlandTreeKind.has(asset.kind)){
      const variant=Math.max(0,Number(asset.name.split('_').at(-1))-1)||0;
      const data=blank();data.scenery=true;
      woodlandPine(data,0,0,0,[7.08,7.14,7.16,10,8.49][variant]??7.2,variant*1.17,variant+({pine:0,tree:1,twisted:2,dead:3}[asset.kind]),()=>0,1);
      const indices=Uint16Array.from({length:data.p.length/3},(_,i)=>i);
      const opts={};
      model.set(asset.name,[{mesh:renderer.mesh(data),opts,geometry:{data,indices}}]);
      propStats.models=model.size;
      return;
    }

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
      return {mesh,opts,geometry:p};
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
    for(let i=jobs.length-1;i>=0;i--)if(woodlandTreeKind.has(jobs[i].kind)){
      await loadProp(jobs.splice(i,1)[0]);
    }
    // Wait until the render loop is live before requesting optional scenery.
    // The first jobs are the actual meshes closest to the entry point.
    const start=()=>Promise.all(Array.from({length:4},worker)).then(()=>{
      if(failed)console.warn('Modelos do Vale não carregados:',failed);
    });
    return makeWorld(start);
  }
  await Promise.all(Array.from({length:6},worker));
  return makeWorld(()=>Promise.resolve());
  async function makeWorld(streamProps){
  const buckets=new Map(), permanentTrees=placements.filter(q=>woodlandTreeKind.has(q.m.kind));
  const cuttablePillars=createCuttablePillars(renderer,valeGround);
  const forestRanges=new Map();
  const forestChunks=forest.chunks.map(q=>{
    q.data.scenery=true;
    const chunk={...q,bounds:worldBounds(q.data.p),mesh:renderer.mesh(q.data),ranges:[],signature:''};
    forestRanges.set(q.data,chunk.ranges);
    return chunk;
  });
  function addBaked(x,z,data,start=0,end=data.p.length/3,open=false){
    let minY=Infinity,maxY=-Infinity,r=0;
    for(let i=start*3;i<end*3;i+=3){
      r=Math.max(r,Math.hypot(data.p[i]-x,data.p[i+2]-z));
      minY=Math.min(minY,data.p[i+1]);maxY=Math.max(maxY,data.p[i+1]);
    }
    return cuttablePillars.add(x,minY,z,r,maxY-minY,()=>({data:{
      p:data.p.slice(start*3,end*3),n:data.n.slice(start*3,end*3),
      c:data.c.slice(start*3,end*3),uv:data.uv.slice(start*2,end*2),openCutMesh:open
    }}),true);
  }
  const obstacles=[...forest.obstacles];
  for(const o of forest.cutObjects){
    const id=addBaked(o.x,o.z,o.b,o.start,o.end,o.open);
    o.obstacle.cutId=id;
    forestRanges.get(o.b).push({id,start:o.start,end:o.end});
  }
  for(const q of forestChunks)if(!q.ranges.length)q.data=null;
  for(const q of placements){
    q.y=valeGround(q.x,q.z);
    q.mtx=mat(q.x,q.y,q.z,q.r,q.h,q.h,q.h);
    {
      q.cutId=cuttablePillars.add(q.x,q.y,q.z,q.h*1.35,q.h,()=>{
        const parts=model.get(q.m.name);
        if(!parts)return null;
        const data=blank(),indices=[],m=q.mtx;data.materials=[];data.materialOptions=parts.map(p=>p.opts);
        for(const [id,{geometry:g}] of parts.entries()){
          const base=data.p.length/3,{p,n,c,uv}=g.data;
          for(let j=0;j<p.length;j+=3){
            const x=p[j],y=p[j+1],z=p[j+2],nx=n[j],ny=n[j+1],nz=n[j+2];
            data.p.push(m[12]+m[0]*x+m[4]*y+m[8]*z,m[13]+m[1]*x+m[5]*y+m[9]*z,m[14]+m[2]*x+m[6]*y+m[10]*z);
            data.n.push((m[0]*nx+m[4]*ny+m[8]*nz)/q.h,(m[1]*nx+m[5]*ny+m[9]*nz)/q.h,(m[2]*nx+m[6]*ny+m[10]*nz)/q.h);
            data.c.push(c[j],c[j+1],c[j+2]);data.uv.push(uv[j/3*2],uv[j/3*2+1]);
          }
          for(const i of g.indices)indices.push(base+i);
          for(let i=0;i<g.indices.length;i+=3)data.materials.push(id);
        }
        return {data,indices};
      },true);
    }
    cuttablePillars.markGravityExternal(q.cutId);
    if(SOLID[q.m.kind]){
      const o=[q.x,q.z,q.h*SOLID[q.m.kind],q.m.kind];
      o.cutId=q.cutId;obstacles.push(o);
    }
    const key=Math.floor(q.x/32)+':'+Math.floor(q.z/32);
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(q);
  }
  const take=(data,from,to)=>({
    p:data.p.slice(from*3,to*3),n:data.n.slice(from*3,to*3),
    c:data.c.slice(from*3,to*3),uv:data.uv.slice(from*2,to*2)
  });
  const arenas=Object.keys(ARENAS).map(id=>{
    const {a,b,e,floor,pieces}=buildArena(id,valeGround);
    if(id==='arena')grassFootprints.add(footprintOf(b,floor.body));
    return {a,bounds:worldBounds(b.p.slice(0,floor.body*3).concat(e.p.slice(0,floor.edge*3))),body:renderer.mesh(take(b,0,floor.body)),edge:renderer.mesh(take(e,0,floor.edge)),
      pieces:pieces.map(({x,z,stops,body,edge})=>{
        const data=take(b,...body), accents=take(e,...edge);
        const all=Object.fromEntries(Object.keys(data).map(k=>[k,data[k].concat(accents[k])]));
        if(id==='arena')grassFootprints.add(footprintOf(data));
        const cutId=addBaked(x,z,all,0,all.p.length/3,true);
        cuttablePillars.markGravityExternal(cutId);
        for(const [dx,dz,r] of stops){
          const o=[x+dx,z+dz,r,'arena'];o.cutId=cutId;obstacles.push(o);
        }
        return {x,z,cutId,body:renderer.mesh(data),edge:accents.p.length?renderer.mesh(accents):null};
      })};
  });
  const blockerCells=new Map(), blockerKey=(x,z)=>Math.floor(x/12)+':'+Math.floor(z/12);
  for(const o of obstacles){
    const key=blockerKey(o[0],o[1]);
    if(!blockerCells.has(key))blockerCells.set(key,[]);
    blockerCells.get(key).push(o);
  }
  const waterObstacle=[VALE_LAKE.x,VALE_LAKE.z,VALE_LAKE.rx,'water'];
  const shoreObstacle=[0,0,240,'water'];
  function collide(x,z,r=.29){
    if(!valeCoast(x,z))return shoreObstacle;
    if(valeLakeRadius(x,z)<.88+Math.min(1,r)/VALE_LAKE.rx*.4)return waterObstacle;
    const bx=Math.floor(x/12),bz=Math.floor(z/12);
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)for(const o of blockerCells.get((bx+i)+':'+(bz+j))??[])
      if(!cuttablePillars.active(o.cutId)&&(x-o[0])**2+(z-o[1])**2<(o[2]+r)**2)return o;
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

  // Clay waymarkers used only on the spiral mountain trail.
  const landmarks=[];
  function addLandmark(x,z,build,range){
    const b=blank();build(b);
    if(woodlandFieldMask(x,z,valeGrade(x,z)))grassFootprints.add(footprintOf(b));
    const cutId=addBaked(x,z,b);cuttablePillars.markGravityExternal(cutId);
    landmarks.push({x,z,bounds:worldBounds(b.p),mesh:renderer.mesh(b),range,cutId});
  }
  const colors=['9dddf8'];
  for(const [r,road] of VALE_ROADS.entries()){
    for(let i=9;i<road.length-4;i+=14){
      const [ax,az]=road[i-1],[x,z]=road[i];
      const len=Math.hypot(x-ax,z-az)||1;
      for(const sign of [-1,1]){
        const px=x+(z-az)/len*sign*4.5,pz=z-(x-ax)/len*sign*4.5;
        if(valeRoadDistance(px,pz)<4)continue;
        const y=valeGround(px,pz);
        addLandmark(px,pz,b=>{
          ellipsoid(b,px,y+.12,pz,.34,.23,.31,'554237',0,8,5);
          ellipsoid(b,px,y+.41,pz,.24,.25,.23,'815f49',0,8,5);
          crystal(b,px,y+.77,pz,.23,colors[r]);
        });
      }
    }
  }
  for(const [ix,p] of SNOW_TERRACES.entries()){
    for(let i=0;i<6;i++){
      const angle=i*1.04+ix*.45,rad=p.r*.75;
      const x=p.x+Math.cos(angle)*rad,z=p.z+Math.sin(angle)*rad,y=valeGround(x,z);
      if(valeRoadDistance(x,z)<4.3)continue;
      addLandmark(x,z,b=>{
        ellipsoid(b,x,y+.03,z,.63,.15,.5,'bdd9e6',angle,8,4);
        crystal(b,x,y+.42,z,.34+(i%3)*.09,ix===0?'c7edf8':'83bde8');
      },65);
    }
  }
  for(const q of [...valeDressing(valeGround),...valeScenicSites(valeGround)].filter(q=>!valeSetpieceReserved(q.x,q.z))){
     addLandmark(q.x,q.z,q.build,q.range);
  }
  const gravityPlacements=new Set(), placementForGravity=new Map(placements.map(q=>[q.cutId,q]));
  let fx=0,fz=1,drawn=0;

  const overlook=makeSnowHut(renderer,valeGround);
  const drawCliffs=terracotta(renderer,valeGround);
  const sea=mesh(b=>{
    for(const [x,z] of [[-690,-690],[690,-690],[690,690],[-690,-690],[690,690],[-690,690]])
      vertex(b,[x,2,z],[0,1,0],[.18,.40,.49],[0,0]);
  });
  const scarMeshes=new Map(),meteorChunks=new Set();
  function freeMesh(mesh){if(mesh)for(const k of ['p','n','c','uv','i'])if(mesh[k])gl.deleteBuffer(mesh[k]);}
  function saveScars(){try{globalThis.localStorage?.setItem(SCAR_KEY,JSON.stringify(terrainScars));}catch{}}
  function clearMeteorCrater(){
    terrainScars=[];
    for(const mesh of scarMeshes.values())freeMesh(mesh);
    for(const q of meteorChunks)freeMesh(q.mesh);
    scarMeshes.clear();meteorChunks.clear();saveScars();
  }
  function scarMesh(scar){
    freeMesh(scarMeshes.get(scar));
    const b=blank(),indices=[],n=scar.type==='scoop'?18:24,L=scar.mask;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const x=scar.x+L*(2*i/n-1),z=scar.z+L*(2*j/n-1),y=valeGround(x,z);
      const dx=valeGround(x+.075,z)-valeGround(x-.075,z),dz=valeGround(x,z+.075)-valeGround(x,z-.075),d=Math.hypot(dx,.15,dz);
      const cut=Math.min(1,Math.max(0,(valeGrade(x,z)-y)*1.9));
      const strata=(.5+.5*Math.sin(y*15+x*2.1+z*.8))*.16;
      const soil=scar.type==='scoop'?[.35+strata,.20+strata*.65,.105+strata*.57]:[.23+strata,.11+strata*.66,.077+strata*.31];
      const base=valeColor(x,y,z).map(v=>v*(1-forest.canopyShade(x,z)));
      vertex(b,[x,y+.016,z],[-dx/d,.15/d,-dz/d],base.map((v,k)=>v*(1-cut)+soil[k]*cut),[0,0]);
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*(n+1)+i;indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);}
    scarMeshes.set(scar,renderer.mesh(b,indices));
  }
  function addScar(scar){
    terrainScars.push(scar);scarMesh(scar);
    for(const q of terrainScars)if(q!==scar&&Math.hypot(scar.x-q.x,scar.z-q.z)<scar.mask+q.mask)scarMesh(q);
    saveScars();
  }
  function openMeteorCrater(hit){
    const same=terrainScars.some(s=>s.type==='impact'&&Math.hypot(s.x-hit.x,s.z-hit.z)<Math.max(1.2,s.r*.40)&&s.r>=hit.r*.84);
    if(!same&&Math.abs(hit.x)<249&&Math.abs(hit.z)<249)addScar({...hit,type:'impact',mask:hit.r*1.35});
  }
  function meteorExcavations([x,y,z]){
    return excavationSites(x,z,y,valeGround,(a,b,r)=>valeCoast(a,b)&&valeGrade(a,b)>2.75&&
      !valeSetpieceReserved(a,b)&&Math.hypot(a-VALE_START.x,b-VALE_START.z)>5&&Math.abs(a)+r<248&&Math.abs(b)+r<248,terrainScars);
  }
  function liftMeteorChunk(scar){
    if(meteorChunks.size>=36){const old=[...meteorChunks].find(q=>q.landed);if(old)releaseMeteorChunk(old);}
    const b=blank(), c=valeColor(scar.x,scar.y,scar.z);
    ellipsoid(b,0,0,0,scar.r*.79,scar.depth*.61,scar.r*.74,[.46,.26,.15],scar.heading,9,5,.23);
    for(let i=0;i<b.p.length;i+=3){
      const edge=b.p[i+1]/scar.depth;
      if(edge>.20){const k=Math.min(1,(edge-.20)*2.8);for(let j=0;j<3;j++)b.c[i+j]=b.c[i+j]*(1-k)+c[j]*k;}
    }
    const block={mesh:renderer.mesh(b),pos:[scar.x,scar.y,scar.z],rot:[0,0,0,1],scale:1};
    addScar({...scar,mask:scar.r*1.16});meteorChunks.add(block);return block;
  }
  function releaseMeteorChunk(block){if(meteorChunks.delete(block))freeMesh(block.mesh);}
  terrainScars=readScars();
  for(const scar of terrainScars)scarMesh(scar);
  const maskData=new Float32Array(72);
  function setFloorMasks(bands){
    const count=Math.min(24,bands.length);
    for(let i=0;i<count;i++){const t=bands[i];maskData.set([t.x,t.z,t.mask],i*3);}
    gl.uniform1i(renderer.U.uAbismoCount,count);
    if(count)gl.uniform3fv(renderer.U['uAbismoScars[0]'],maskData);
  }
  function drawMeteorChunk(b){
    const [x,y,z,w]=b.rot,k=b.scale;
    const m=new Float32Array([
      (1-2*(y*y+z*z))*k,2*(x*y+z*w)*k,2*(x*z-y*w)*k,0,
      2*(x*y-z*w)*k,(1-2*(x*x+z*z))*k,2*(y*z+x*w)*k,0,
      2*(x*z+y*w)*k,2*(y*z-x*w)*k,(1-2*(x*x+y*y))*k,0,...b.pos,1]);
    renderer.draw(b.mesh,m,{});
  }

  let flowers=null,solarFlowers=null;
  const mobile=!!globalThis.matchMedia?.('(pointer:coarse), (max-width:800px)')?.matches;
  const fieldShade=(x,z)=>1-forest.canopyShade(x,z);
  const field=renderer.grassMesh?await prepareWholeWoodland(renderer,grassFootprints,TERRAIN_DIVS,fieldShade,stage):null;
  const drawGrass=field
    ? (_x,_z,_view,time,draw,box)=>drawWoodland(renderer,field,time,draw,box,[_x,_z])
    : createClareiraViva(renderer,valeGrade,{mobile,shade:fieldShade,terrainDivs:TERRAIN_DIVS,...grassFootprints});
  function draw(x,z,frustum=null,time=0){
    const view=(wx,wz,pad)=>{
      if(frustum?.sphere)return frustum.sphere(wx,valeGround(wx,wz)+pad*.36,wz,pad*1.45);
      if(!frustum)return true;
      const dx=wx-frustum.x,dz=wz-frustum.z,forward=dx*frustum.fx+dz*frustum.fz;
      return forward>=-pad&&Math.abs(dx*frustum.fz-dz*frustum.fx)<=pad+Math.max(0,forward)*frustum.tan;
    };
    renderer.draw(sea,identity,{glow:.42});
    const boxVisible=(bounds)=>!frustum?.box||frustum.box(...bounds);
    drawCliffs(x,z,boxVisible);
    if(renderer.painted&&Math.hypot(x-overlook.x,z-overlook.z)<115&&view(overlook.x,overlook.z,12))overlook.draw();
    const mask=renderer.U.uAbismoGround, scars=terrainScars.filter(t=>Math.hypot(t.x-x,t.z-z)<168&&view(t.x,t.z,t.mask+32));
    const zones=(wx,wz,r)=>scars.filter(t=>Math.abs(t.x-wx)<r+t.mask&&Math.abs(t.z-wz)<r+t.mask);
    const terrainRange=woodlandFieldMask(x,z,valeGrade(x,z))?215:150;
    for(const t of tiles)if(Math.hypot(t.x-x,t.z-z)<terrainRange&&(frustum?.box?boxVisible(t.bounds):view(t.x,t.z,26))){
      if(scars.length)setFloorMasks(zones(t.x,t.z,500/TERRAIN_DIVS*8+.1));
      renderer.draw(t.mesh,identity,{});
    }
    if(scars.length)setFloorMasks([]);
    for(const q of arenas){
      if(Math.hypot(q.a.x-x,q.a.z-z)<110&&(frustum?.box?boxVisible(q.bounds):view(q.a.x,q.a.z,32))){
        if(scars.length)setFloorMasks(zones(q.a.x,q.a.z,34));
        renderer.draw(q.body,identity,{glow:.10});
        renderer.draw(q.edge,identity,{glow:.42});
      }
      if(scars.length)setFloorMasks([]);
      for(const m of q.pieces){
        const v=cuttablePillars.gravityPose(m.cutId)??m;
        if(Math.hypot(v.x-x,v.z-z)>100||(!v.pose&&!view(v.x,v.z,8)))continue;
        cuttablePillars.gravityDraw(m.cutId,m.body,identity,{glow:.10});
        if(m.edge)cuttablePillars.gravityDraw(m.cutId,m.edge,identity,{glow:.42});
      }
    }
    for(const band of scars)if(view(band.x,band.z,band.mask)){
      gl.uniform4f(mask,band.x,band.z,band.mask,-1);
      renderer.draw(scarMeshes.get(band),identity,{});
    }
    if(scars.length)gl.uniform4f(mask,0,0,0,0);
    for(const b of meteorChunks)if(view(b.pos[0],b.pos[2],5)&&Math.hypot(b.pos[0]-x,b.pos[2]-z)<110)drawMeteorChunk(b);
    const core=VALE_AREAS.core;
    if(Math.hypot(core.x-x,core.z-z)<56&&view(core.x,core.z,31)){
      const blooms=renderer.solarPreview?(solarFlowers??=buildMeadowFlowers(renderer,valeGrade,{solar:1})):(flowers??=buildMeadowFlowers(renderer,valeGrade));
      if(scars.length)setFloorMasks(zones(core.x,core.z,40));
      if(blooms)renderer.draw(blooms,identity,{glow:.028});
    }
    drawGrass(x,z,frustum?.box?()=>true:view,time,(px,pz,mesh,grassFar)=>{
      if(scars.length)setFloorMasks(zones(px,pz,17));
      renderer.draw(mesh,identity,{glow:.024,grassFar});
    },frustum?.box);
    if(scars.length)setFloorMasks([]);
    for(const m of landmarks){const v=cuttablePillars.gravityPose(m.cutId)??m;if((v.pose||(view(v.x,v.z,13)&&boxVisible(m.bounds)))&&Math.hypot(x-v.x,z-v.z)<(m.range??56))cuttablePillars.gravityDraw(m.cutId,m.mesh,identity,{});}
    for(const q of forestChunks){
      const dx=q.x-x,dz=q.z-z,dist=Math.hypot(dx,dz);
      if((q.kind!=='canopy'&&dist>=q.range)||!boxVisible(q.bounds)||(!frustum?.box&&(!view(q.x,q.z,29)||(dist>=36&&dx*fx+dz*fz<=-.38*dist))))continue;
      if(q.ranges.length){
        const missing=q.ranges.filter(o=>cuttablePillars.active(o.id));
        const signature=missing.map(o=>o.id).join(',');
        if(signature!==q.signature){
          const ranges=[];let from=0;
          for(const o of missing){if(from<o.start)ranges.push([from,o.start-from]);from=Math.max(from,o.end);}
          if(from<q.mesh.count)ranges.push([from,q.mesh.count-from]);
          q.kept=missing.length?ranges:null;q.signature=signature;
        }
      }
      if(q.mesh)renderer.draw(q.mesh,identity,{glow:q.kind==='water'?.10:0,ranges:q.kept});
    }
    const cx=Math.floor(x/32),cz=Math.floor(z/32), visible=[];
    for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)for(const q of buckets.get((cx+i)+':'+(cz+j))??[]){
      const v=cuttablePillars.gravityPose(q.cutId);if(v||woodlandTreeKind.has(q.m.kind))continue;
      const dx=q.x-x,dz=q.z-z,len=Math.hypot(dx,dz);
      if(len>DIST[q.m.kind])continue;
      if(frustum?.sphere?!frustum.sphere(q.x,q.y+q.h*.45,q.z,Math.max(.9,q.h*1.45)):
        (!view(q.x,q.z,Math.max(3.2,q.h))||(len>16&&dx*fx+dz*fz<-.22*len)))continue;
      visible.push([q,len]);
    }
    for(const q of permanentTrees){
      if(cuttablePillars.gravityPose(q.cutId))continue;
      const r=Math.max(3,q.h*7);
      if(frustum?.sphere?!frustum.sphere(q.x,q.y+q.h*4,q.z,r):!view(q.x,q.z,r))continue;
      if(cuttablePillars.split(q.cutId))continue;
      for(const part of model.get(q.m.name)??[])cuttablePillars.gravityDraw(q.cutId,part.mesh,q.mtx,part.opts);
    }
    for(const q of gravityPlacements){
      const v=cuttablePillars.gravityPose(q.cutId);
      if(v&&!v.stored&&Math.hypot(v.x-x,v.z-z)<DIST[q.m.kind]+16)visible.push([q,Math.hypot(v.x-x,v.z-z)*.55]);
      else if(!v)gravityPlacements.delete(q);
    }
    visible.sort((a,b)=>a[1]-b[1]); drawn=0;let elements=0;
    for(const [q] of visible){
      const parts=model.get(q.m.name);
      if(!parts||cuttablePillars.split(q.cutId))continue;
      const cost=parts.reduce((n,p)=>n+p.mesh.count,0);
      if(!cuttablePillars.gravityPose(q.cutId)&&elements+cost>(frustum?.heavyDoom?143000:FRAME_LIMIT))continue;
      for(const part of parts)cuttablePillars.gravityDraw(q.cutId,part.mesh,q.mtx,part.opts);
      drawn++;elements+=cost;
    }
    propStats.rendered=drawn;
  }
  return {isVale:true,campfire:forest.fire,pineCount:forest.pineCount,propStats,streamProps,overworld:{draw,setViewDir(x,z){fx=x;fz=z;}},cuttablePillars,bushes:{events:0,active:0,update(){},draw(){}},
    takeGravity(id){
      const q=placementForGravity.get(id);
      if(q&&!model.get(q.m.name))return false;
      if(!cuttablePillars.takeGravity(id))return false;
      if(q)gravityPlacements.add(q);
      return true;
    },
    openMeteorCrater,clearMeteorCrater,meteorExcavations,liftMeteorChunk,releaseMeteorChunk,terrainScars:()=>terrainScars.map(s=>({...s})),groundHeight:valeGround,findSpawn:(x,z,r)=>findValePosition(x,z,collide,r),tracePath,collide,groundRingMesh,dangerDiscMesh,shadowMesh,clayDropMesh,
    obstacles,platforms:[],fragments:[],vertexCount:tiles.reduce((n,t)=>n+t.mesh.count,0)};
  }
}
