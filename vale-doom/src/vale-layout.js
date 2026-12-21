import {sampleVale,VALE_SIZE} from './vale-terrain.js';
import {ATLAS_N,ATLAS_PATCHES} from './vale-codex-samples.js';
import {VALE_HABITAT_RADIUS} from './vale-encounters.js?v=vale10';
import {sectorAt,sectorGround,snowCover,radialElevation,valeCoast} from './vale-sectors.mjs?v=pizza02';
export const VALE_ENTRY={x:-132,z:151};
export const valeHome=(x,z)=>({x:x+VALE_ENTRY.x,z:z+VALE_ENTRY.z});
export const VALE_START=valeHome(0,1.5);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const valeBase=(x,z)=>radialElevation(x,z,90*sampleVale(x*VALE_SIZE/500,z*VALE_SIZE/500));
export const VALE_AREAS={
  core:{...VALE_ENTRY,r:21,blend:11,patch:36,colors:[[113,160,79],[164,185,105]]},
  arena:{x:-114,z:99,r:12,y:15.4,blend:9,patch:23,colors:[[143,109,75],[177,140,99]]},
  ruins:{x:102,z:94,r:12,blend:9,patch:38,colors:[[118,117,143],[176,157,175]]},
  woods:{x:-168,z:138,r:8,blend:7,patch:23,colors:[[75,123,66],[138,160,85]]},
  ridge:{x:-95,z:185,r:7,blend:7,patch:22,colors:[[158,122,74],[187,152,98]]},
  swamp:{x:-129,z:-118,r:18,blend:13,patch:57,colors:[[57,112,91],[84,123,99]]},
  desert:{x:149,z:-70,r:20,blend:15,patch:64,colors:[[196,140,82],[223,181,109]]},
  porcelain:{x:0,z:0,r:19,blend:15,patch:55,y:valeBase(0,0),colors:[[181,215,231],[233,244,245]]},
  furnace:{x:92,z:-154,r:21,blend:15,patch:63,colors:[[70,56,62],[123,70,53]]},
  abyss:{x:142,z:141,r:19,blend:16,patch:56,colors:[[74,61,111],[113,84,148]]},
};
const areas=Object.entries(VALE_AREAS).map(([id,a])=>[id,a]);
const pads=areas.map(([,a])=>a);
export const VALE_LAKE={x:-156,z:133,rx:6.5,rz:8.8,y:14.1};
export const VALE_CAMP={x:-142,z:141.6};
export function valeLakeRadius(x,z){
 const u=(x-VALE_LAKE.x)/VALE_LAKE.rx,v=(z-VALE_LAKE.z)/VALE_LAKE.rz;
 const t=Math.atan2(v,u);
 return Math.hypot(u,v)/(1+.07*Math.cos(3*t+.8)+.045*Math.sin(5*t));
}
// Broad, asymmetric land districts around a connected woodland interior.
 // The radius of an enemy patrol is intentionally not the size of the biome.
export const VALE_DISTRICTS={
 swamp:[-135,-120,85,91,-.16],
 desert:[155,-68,78,79,-.20],
 furnace:[87,-159,79,64,.18],
 abyss:[147,147,81,70,-.23],
 ruins:[94,92,75,69,.34],
};
export function valeDistrictScore(id,x,z){
 const d=VALE_DISTRICTS[id], a=VALE_AREAS[id];
 if(!d){
  const dx=x-a.x,dz=z-a.z,r=id==='arena'?17:42;
  return Math.hypot(dx,dz)/r;
 }
 const [cx,cz,rx,rz,angle]=d, dx=x-cx,dz=z-cz;
 const c=Math.cos(angle),s=Math.sin(angle),u=(dx*c+dz*s)/rx,v=(-dx*s+dz*c)/rz;
 const t=Math.atan2(v,u);
 const peripheral=Math.hypot(u,v)/(1+.10*Math.sin(t*3+.4)+.065*Math.cos(t*5-1)+.035*Math.sin(x*.081-z*.074));
 const habitat=Math.hypot(x-a.x,z-a.z)/(VALE_HABITAT_RADIUS[id]+2);
 return Math.min(peripheral,habitat);
}
const districts=['arena','porcelain',...Object.keys(VALE_DISTRICTS)];
export function valeRegionId(x,z){
 if(snowCover(x,z,valeBase(x,z))>=.53 || Math.hypot(x,z)<50)return 'porcelain';
 const sector=sectorAt(x,z);
 if(sector==='marsh')return 'swamp';
 if(sector==='ember')return valeDistrictScore('furnace',x,z)<valeDistrictScore('desert',x,z)?'furnace':'desert';
 if(sector==='arcane')return valeDistrictScore('ruins',x,z)<valeDistrictScore('abyss',x,z)?'ruins':'abyss';
 for(const id of ['core','ridge','arena','woods']){
  const a=VALE_AREAS[id];
  if(Math.hypot(x-a.x,z-a.z)<a.r+(id==='core'?8:5))return id;
 }
 return 'woods';
}
export function valeIsForest(x,z){
 const id=valeRegionId(x,z);
 return id==='woods'||id==='core'||id==='ridge';
}
// The new carpet is contained by the clearing boundary, without affecting biomes or collision.
export function clearingTurf(x,z){
 const a=VALE_AREAS.core, d=Math.hypot(x-a.x,z-a.z);
 if(d>=a.r+7)return 0;
 const lake=smooth(1.04,1.2,valeLakeRadius(x,z));
 const camp=smooth(2.5,4.3,Math.hypot(x-VALE_CAMP.x,z-VALE_CAMP.z));
 const respawn=.46+.54*smooth(.9,4.5,Math.hypot(x-VALE_START.x,z-VALE_START.z));
 return (1-smooth(a.r+.4,a.r+7,d))*lake*camp*respawn;
}
// Shared vegetation boundary: never plant in another biome or on submerged ground.
export function woodlandLand(x,z,y){
 return sectorAt(x,z)==='woodland' && valeRegionId(x,z)!=='porcelain' &&
   y>2 && valeCoast(x,z) && !(valeLakeRadius(x,z)<1.17 && y<=VALE_LAKE.y);
}
// Shared footprint for grass and the visible turf under it.
export function woodlandFieldMask(x,z,y){
 return woodlandLand(x,z,y)?1:0;
}
export function valeSetpieceReserved(x,z){
 return valeLakeRadius(x,z)<1.3||Math.hypot(x-VALE_CAMP.x,z-VALE_CAMP.z)<5.4;
}

for(const a of pads)a.y??=valeBase(a.x,a.z);
// Blend sampled Codex relief/materials into the existing Vale landmass.
// Exact flat encounter floors and road profiles take priority.
const patches=Object.fromEntries(Object.entries(ATLAS_PATCHES).map(([id,b])=>{
 const data=Uint8Array.from(atob(b),c=>c.charCodeAt(0));
 return [id,new DataView(data.buffer)];
}));
const sourceHeight=(p,i)=>p.getInt16(i*5,true)/400;
export function valeAtlasSample(id,u,v,channel=0){
 const p=patches[id], n=ATLAS_N-1;
 if(!p)return 0;
 const x=clamp((u+1)*n/2,0,n), z=clamp((v+1)*n/2,0,n);
 const i=Math.min(n-1,Math.floor(x)),j=Math.min(n-1,Math.floor(z)),k=j*ATLAS_N+i;
 const f=channel?(p,k)=>p.getUint8(k*5+1+channel)/255:sourceHeight;
 return mix(mix(f(p,k),f(p,k+1),x-i),mix(f(p,k+ATLAS_N),f(p,k+ATLAS_N+1),x-i),z-j);
}
// The only built route: tuck an uphill spiral into the slopes.
const polar=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
const spiralAngle=t=>2.45+6.32*t;
const spiralRadius=t=>104-86*t;
export const VALE_ROADS=[Array.from({length:216},(_,i)=>{
 const t=i/215;return polar(spiralRadius(t),spiralAngle(t));
})];
export const SNOW_TERRACES=[
 ['lower','Mirante das Geadas',.64,'exploração e coleta'],
 ['middle','Bacia de Cristal',.73,'inimigos da neve e coleta'],
 ['upper','Platô do Vento',.86,'inimigos da neve antes do chefe'],
].map(([id,name,t,purpose],i)=>{
 const [x,z]=polar(spiralRadius(t)+(i===2?13.5:16),spiralAngle(t)-.026);
 return {id,name,x,z,r:i===2?5.3:7.5,blend:7,purpose,y:valeBase(x,z)};
});
const gateOffsets={swamp:[-10,25],porcelain:VALE_ROADS[0].find(([x,z])=>Math.hypot(x,z)<28),desert:[-17,22],furnace:[-17,23],abyss:[-24,16],ruins:[-13,11]};
export function valeGate(id){
 const off=gateOffsets[id],a=VALE_AREAS[id];if(!a||!off)return null;
 const x=a.x+off[0],z=a.z+off[1];return {x,z,spawnX:x,spawnZ:z};
}
function shaped(x,z){
  const flat=pads.find(a=>(x-a.x)**2+(z-a.z)**2<=(a.r+(a===VALE_AREAS.porcelain?1.8:0))**2);
  if(flat)return flat.y;
  let y=valeBase(x,z);
  let sum=0,n=0;
  for(const [id,a] of areas){
    const dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz);
    if(d>=a.patch)continue;
    const weight=(1-smooth(a.r,a.patch,d))*smooth(a.r-1,a.r+7,d);
    const detail=valeAtlasSample(id,dx/a.patch,dz/a.patch);
    sum+=clamp(detail,-9,id==='porcelain'?1:8)*weight*.94;
    n+=weight;
  }
  y=Math.min(VALE_AREAS.porcelain.y,y+sum/Math.max(1,n));
  for(const a of pads){
    const r2=(x-a.x)**2+(z-a.z)**2;
    if(r2<(a.r+a.blend)**2)y=mix(a.y,y,smooth(a.r,a.r+a.blend,Math.sqrt(r2)));
  }
  for(const a of SNOW_TERRACES){
    const r=Math.hypot(x-a.x,z-a.z);
    if(r<a.r+a.blend)y=mix(a.y,y,smooth(a.r,a.r+a.blend,r));
  }
  return y;
}
const segments=VALE_ROADS.flatMap(road=>{
  const raw=road.map(([x,z])=>shaped(x,z));
  const level=raw.map((h,i)=>i===0||i===raw.length-1?h:
    (raw[Math.max(0,i-2)]+2*raw[i-1]+3*h+2*raw[i+1]+raw[Math.min(raw.length-1,i+2)])/9);
  const fixed=road.map(([x,z])=>pads.find(a=>Math.hypot(x-a.x,z-a.z)<=a.r+(a===VALE_AREAS.porcelain?3.2:0)));
  const distance=road.map(()=>0);
  for(let i=1;i<road.length;i++)distance[i]=distance[i-1]+Math.hypot(road[i][0]-road[i-1][0],road[i][1]-road[i-1][1]);
  for(let i=0;i<road.length;i++){
    if(fixed[i]){level[i]=fixed[i].y;continue;}
    let lo=-Infinity,hi=Infinity;
    for(let j=0;j<road.length;j++)if(fixed[j]){
      const d=(.30)*Math.abs(distance[j]-distance[i]);
      lo=Math.max(lo,fixed[j].y-d);hi=Math.min(hi,fixed[j].y+d);
    }
    level[i]=lo<=hi?clamp(level[i],lo,hi):(lo+hi)/2;
  }
  // Limit grades between every sample, not just against the start/end.
  // Keep the smooth shoulders so walking a little off-center remains safe.
  const cap=.30;
  for(let pass=0;pass<3;pass++){
    for(let i=1;i<road.length;i++)if(!fixed[i]){
      const d=cap*(distance[i]-distance[i-1]);
      level[i]=clamp(level[i],level[i-1],level[i-1]+d);
    }
    for(let i=road.length-2;i>=0;i--)if(!fixed[i]){
      const d=cap*(distance[i+1]-distance[i]);
      level[i]=clamp(level[i],level[i+1]-d,level[i+1]);
    }
  }
  return road.slice(1).map(([bx,bz],i)=>{
    const [ax,az]=road[i],dx=bx-ax,dz=bz-az;
    return {ax,az,dx,dz,den:dx*dx+dz*dz,y0:level[i],y1:level[i+1],
      minX:Math.min(ax,bx)-13,maxX:Math.max(ax,bx)+13,minZ:Math.min(az,bz)-13,maxZ:Math.max(az,bz)+13};
  });
});
function closestRoad(x,z){
  let d2=169,y=0;
  for(const seg of segments){
    if(x<seg.minX||x>seg.maxX||z<seg.minZ||z>seg.maxZ)continue;
    const ax=x-seg.ax,az=z-seg.az,t=clamp((ax*seg.dx+az*seg.dz)/seg.den);
    const dd=(ax-t*seg.dx)**2+(az-t*seg.dz)**2;
    if(dd<d2){d2=dd;y=mix(seg.y0,seg.y1,t);}
  }
  return {d2,y};
}
export function valeRoadDistance(x,z){return Math.sqrt(closestRoad(x,z).d2);}
export function valeReserved(x,z){
  return pads.some(a=>(x-a.x)**2+(z-a.z)**2<(a.r+2)**2)||closestRoad(x,z).d2<7.2**2;
}
export function valePaint(x,z,original){
  const canopy=.5+.28*Math.sin(x*.91+Math.sin(z*.55)*2)+.18*Math.sin(z*.87-x*.38);
  const h=valeBase(x,z);
  const radial=sectorGround(x,z,h);
  const snow=snowCover(x,z,h);
  let color=original.map((v,i)=>mix(v,radial[i]*(.94+.09*canopy),.93));
  const wave=.55+.22*Math.sin(.36*x+.13*z)+.18*Math.sin(z*.72-x*.38);
  for(const [id,a] of areas){
    const dx=x-a.x,dz=z-a.z,d2=dx*dx+dz*dz,outer=a.patch;
    if(d2<outer**2){
      const k=1-smooth(a.r-1,outer,Math.sqrt(d2)+2*Math.sin(x*.21)*Math.cos(z*.19));
      color=color.map((v,i)=>{
        const old=mix(a.colors[0][i],a.colors[1][i],wave)/255;
        const codex=Math.pow(valeAtlasSample(id,dx/outer,dz/outer,i+1),1/2.2);
        return mix(v,mix(old,codex,.43),k);
      });
    }
  }
  for(const id of districts){
    const a=VALE_AREAS[id];
    const score=valeDistrictScore(id,x,z);
    if(score>1.17)continue;
    const altitude=id==='porcelain'?smooth(a.y-32,a.y-13,valeBase(x,z)):1;
    const k=(1-smooth(.71,1.17,score))*.86*altitude;
    color=color.map((v,i)=>mix(v,mix(a.colors[0][i],a.colors[1][i],wave)/255,k));
  }
  if(valeIsForest(x,z)){
    if(woodlandLand(x,z,valeGrade(x,z))){
      // Exposed earth is clay brown; only the visible blades provide green.
      const soil=(.83+.21*canopy+.10*wave);
      color=[.245,.184,.119].map(c=>c*soil);
    }
    const camp=Math.hypot(x-VALE_CAMP.x,z-VALE_CAMP.z),lake=valeLakeRadius(x,z);
    const bank=1-smooth(1.08,1.26,lake);
    const dirt=Math.max(bank,1-smooth(3.1,5.5,camp));
    color=color.map((v,i)=>mix(v,[.52,.38,.21][i],dirt*.92));
  }
  const {d2}=closestRoad(x,z);
  if(d2<7.2**2){
    const inside=1-smooth(1.08,2.95,Math.sqrt(d2)+.24*Math.sin(x*.57+z*.37)+.13*Math.sin(z*2.2));
    const clay=[mix(161+19*wave,159,snow),mix(137+16*wave,185,snow),mix(106+15*wave,209,snow)];
    color=color.map((c,i)=>mix(c,clay[i]/255,inside*.98));
  }
  return color.map((c,i)=>mix(c,radial[i],snow*(d2<3**2?.15:.72)));
}
export const TERRAIN_DIVS=256;
const pitch=500/TERRAIN_DIVS, row=TERRAIN_DIVS+1;
let grid;
function bake(){
  const heights=new Float64Array(row*row);
  for(let j=0;j<row;j++)for(let i=0;i<row;i++){
    const x=-250+i*pitch,z=-250+j*pitch, base=shaped(x,z);
    const {d2,y}=closestRoad(x,z);
    // Roads join, but don't warp the interior of a combat platform.
    const inPad=pads.some(a=>(x-a.x)**2+(z-a.z)**2<=(a.r+(a===VALE_AREAS.porcelain?1.8:0))**2);
    const terraced=SNOW_TERRACES.some(a=>Math.hypot(x-a.x,z-a.z)<a.r+1);
    const mask=inPad||terraced?0:(1-smooth(Math.hypot(x,z)<28?4.3:2.8,8.5,Math.sqrt(d2)))*smooth(0,8,Math.hypot(x-VALE_ROADS[0][0][0],z-VALE_ROADS[0][0][1]));
    let h=mix(base,y,mask);
    const lake=valeLakeRadius(x,z);
    if(!inPad&&lake<1.75&&d2>7.8**2){
      const bed=VALE_LAKE.y-1.5+2.5*smooth(.49,1.23,lake);
      h=mix(bed,h,smooth(1.05,1.68,lake));
    }
    heights[j*row+i]=h;
  }
  return heights;
}
export function valeGrade(x,z){
  grid??=bake();
  const u=clamp((x+250)/pitch,0,TERRAIN_DIVS),v=clamp((z+250)/pitch,0,TERRAIN_DIVS);
  const i=Math.min(TERRAIN_DIVS-1,Math.floor(u)),j=Math.min(TERRAIN_DIVS-1,Math.floor(v));
  const ax=u-i,az=v-j,k=j*row+i,a=grid[k],b=grid[k+1],c=grid[k+row],d=grid[k+row+1];
  // Same diagonal as the renderer: physics walks on the actual visible surface.
  return ax+az<=1?a+(b-a)*ax+(c-a)*az:d+(c-d)*(1-ax)+(b-d)*(1-az);
}
export function placeValeBiome(b){
  const a=VALE_AREAS[b.id];
  if(!a)return b;
  // Scatter the snow mobs up the mountainside, not across the boss platform.
  const ice=b.id==='porcelain', scale=ice?.52:1;
  let snowSpawn=0;
  const move=(x,z)=>({x:a.x+(x-b.x)*scale,z:a.z+(z-b.z)*scale});
  return {...b,x:a.x,z:a.z,domainRadius:ice?68:b.domainRadius,
    kiln:valeGate(b.id)??b.kiln,
    climate:b.climate?.shelters?{...b.climate,shelters:b.climate.shelters.map(s=>({...s,...move(s.x,s.z)}))}:b.climate,
    encounters:b.encounters.map(e=>{
      if(e.isBiomeBoss)return {...e,x:a.x,z:a.z};
      if(!ice)return {...e,...move(e.x,e.z)};
      const f=snowSpawn++, pad=SNOW_TERRACES[1+f%2], ang=f*2.39996, r=Math.min(pad.r-1,2.2+Math.floor(f/2)*1.4);
      return {...e,x:pad.x+r*Math.cos(ang),z:pad.z+r*Math.sin(ang)};
    })};
}
