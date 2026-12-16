import {sampleVale,VALE_SIZE} from './vale-terrain.js';
import {ATLAS_N,ATLAS_PATCHES} from './vale-codex-samples.js';
import {VALE_HABITAT_RADIUS} from './vale-encounters.js?v=vale10';
export const VALE_ENTRY={x:-132,z:151};
export const valeHome=(x,z)=>({x:x+VALE_ENTRY.x,z:z+VALE_ENTRY.z});
export const VALE_START=valeHome(0,1.5);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const valeBase=(x,z)=>90*sampleVale(x*VALE_SIZE/500,z*VALE_SIZE/500);
export const VALE_AREAS={
  core:{...VALE_ENTRY,r:21,blend:11,patch:36,colors:[[113,160,79],[164,185,105]]},
  arena:{...valeHome(0,-36),r:12,y:14.1,blend:9,patch:23,colors:[[143,109,75],[177,140,99]]},
  ruins:{x:-195,z:190,r:12,blend:9,patch:38,colors:[[118,117,143],[176,157,175]]},
  woods:{...valeHome(-31,5),r:8,blend:7,patch:23,colors:[[75,123,66],[138,160,85]]},
  ridge:{...valeHome(3,30),r:7,blend:7,patch:22,colors:[[158,122,74],[187,152,98]]},
  swamp:{x:-166,z:43,r:18,blend:13,patch:57,colors:[[57,112,91],[84,123,99]]},
  desert:{x:144,z:-16,r:20,blend:15,patch:64,colors:[[196,140,82],[223,181,109]]},
  porcelain:{x:42,z:10,r:19,blend:15,patch:55,y:valeBase(42,10),colors:[[181,215,231],[233,244,245]]},
  furnace:{x:14,z:-148,r:21,blend:15,patch:63,colors:[[70,56,62],[123,70,53]]},
  abyss:{x:0,z:148,r:19,blend:16,patch:56,colors:[[74,61,111],[113,84,148]]},
};
const areas=Object.entries(VALE_AREAS).map(([id,a])=>[id,a]);
const pads=areas.map(([,a])=>a);
export const VALE_LAKE={x:-156,z:133,rx:6.5,rz:8.8,y:12.35};
export const VALE_CAMP={x:-142,z:141.6};
export function valeLakeRadius(x,z){
 const u=(x-VALE_LAKE.x)/VALE_LAKE.rx,v=(z-VALE_LAKE.z)/VALE_LAKE.rz;
 const t=Math.atan2(v,u);
 return Math.hypot(u,v)/(1+.07*Math.cos(3*t+.8)+.045*Math.sin(5*t));
}
// Broad, asymmetric land districts around a connected woodland interior.
 // The radius of an enemy patrol is intentionally not the size of the biome.
export const VALE_DISTRICTS={
 swamp:[-187,36,67,83,-.16],
 desert:[182,-3,74,97,-.20],
 furnace:[20,-182,109,67,.18],
 abyss:[17,185,91,67,-.23],
 ruins:[-203,192,41,58,.34],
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
 for(const id of ['core','ridge']){
  const a=VALE_AREAS[id];
  if(Math.hypot(x-a.x,z-a.z)<a.r+6)return id;
 }
 let best=1,zone='woods';
 for(const id of districts){
  const a=VALE_AREAS[id];
  if(Math.hypot(x-a.x,z-a.z)<=a.r)return id;
  const score=valeDistrictScore(id,x,z);
  if(score<best){zone=id;best=score;}
 }
 return zone;
}
export function valeIsForest(x,z){
 const id=valeRegionId(x,z);
 return id==='woods'||id==='core'||id==='ridge';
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
const start=[VALE_ENTRY.x,VALE_ENTRY.z], east=[-98,143], junction=[-37,136];
const guides=[
 [start,[-132,115],[-143,101],[-158,82],[-172,65],[-173,52],[-166,43]],
 [start,east,junction,[-10,118],[19,111],[49,104],[70,89],[61,71],[33,65],[20,52],[30,43],[56,42],[72,32],[69,20],[54,12],[42,10]],
 [start,east,junction,[-6,135],[25,135],[55,126],[73,112],[89,96],[113,66],[135,39],[145,12],[144,-16]],
 [start,[-132,115],[-143,101],[-164,89],[-189,78],[-198,49],[-194,18],[-184,-6],[-148,-29],[-135,-48],[-111,-71],[-85,-97],[-57,-116],[-23,-135],[14,-148]],
 [start,east,junction,[-20,146],[0,148]],
 [start,[-151,156],[-163,156]],
 [start,[-147,176],[-129,181]],
 [start,[-152,154],[-164,162],[-173,174],[-186,185],[-195,190]],
 [ [-172,65],[-183,39],[-187,16],[-184,-6] ],
 [ [14,-148],[57,-157],[100,-145],[132,-122],[151,-96],[154,-65],[144,-16] ],
 [ [144,-16],[167,22],[180,62],[167,99],[137,129],[96,152],[52,156],[24,152],[0,148] ],
];
function curve(a,b,c,d,t){
  return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
}
export const VALE_ROADS=guides.map(points=>{
  const list=[];
  for(let i=0;i<points.length-1;i++){
    const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
    const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/2.5);
    for(let j=0;j<n;j++)list.push([curve(a[0],b[0],c[0],d[0],j/n),curve(a[1],b[1],c[1],d[1],j/n)]);
  }
  return [...list,points.at(-1)];
});
export function valeGate(id){
 const roadIndex={swamp:0,porcelain:1,desert:2,furnace:3,abyss:4,ruins:7}[id];
 if(roadIndex==null)return null;
 const a=VALE_AREAS[id], distance=id==='ruins'?16.6:id==='porcelain'?26:27;
 const road=VALE_ROADS[roadIndex];
 const approach=[...road].reverse();
 const [x,z]=approach.find(([x,z])=>Math.hypot(x-a.x,z-a.z)>=distance&&valeRegionId(x,z)===id)
   ??approach.find(([x,z])=>Math.hypot(x-a.x,z-a.z)>a.r+1&&valeRegionId(x,z)===id)??road.at(-1);
 return {x,z,spawnX:x,spawnZ:z};
}
function shaped(x,z){
  const flat=pads.find(a=>(x-a.x)**2+(z-a.z)**2<=a.r*a.r);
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
  return y;
}
const segments=VALE_ROADS.flatMap((road,route)=>{
  const raw=road.map(([x,z])=>shaped(x,z));
  const level=raw.map((h,i)=>i===0||i===raw.length-1?h:
    (raw[Math.max(0,i-2)]+2*raw[i-1]+3*h+2*raw[i+1]+raw[Math.min(raw.length-1,i+2)])/9);
  const fixed=road.map(([x,z])=>pads.find(a=>Math.hypot(x-a.x,z-a.z)<=a.r));
  const distance=road.map(()=>0);
  for(let i=1;i<road.length;i++)distance[i]=distance[i-1]+Math.hypot(road[i][0]-road[i-1][0],road[i][1]-road[i-1][1]);
  for(let i=0;i<road.length;i++){
    if(fixed[i]){level[i]=fixed[i].y;continue;}
    let lo=-Infinity,hi=Infinity;
    for(let j=0;j<road.length;j++)if(fixed[j]){
      const d=(route===1?.30:.42)*Math.abs(distance[j]-distance[i]);
      lo=Math.max(lo,fixed[j].y-d);hi=Math.min(hi,fixed[j].y+d);
    }
    level[i]=lo<=hi?clamp(level[i],lo,hi):(lo+hi)/2;
  }
  // Limit grades between every sample, not just against the start/end.
  // Keep the smooth shoulders so walking a little off-center remains safe.
  const cap=route===1?.31:.43;
  for(let pass=0;pass<3;pass++){
    for(let i=1;i<road.length;i++)if(!fixed[i]){
      const d=cap*(distance[i]-distance[i-1]);
      level[i]=clamp(level[i],level[i-1]-d,level[i-1]+d);
    }
    for(let i=road.length-2;i>=0;i--)if(!fixed[i]){
      const d=cap*(distance[i+1]-distance[i]);
      level[i]=clamp(level[i],level[i+1]-d,level[i+1]+d);
    }
  }
  if(route===1){
    // Use an uninterrupted graded climb for the circling trail instead of
    // inheriting the downhill dip at the base of the original mountainside.
    const foot=road.findIndex(([x,z])=>x>=31&&z>100);
    const rim=fixed.findIndex(a=>a===VALE_AREAS.porcelain);
    const span=distance[rim]-distance[foot];
    const low=Math.max(level[foot]-1,level[rim]-.29*span);
    for(let i=foot;i<rim;i++){
      const t=(distance[i]-distance[foot])/span;
      level[i]=mix(low,level[rim],t);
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
  const woodland=[.15+.17*canopy,.32+.26*canopy,.13+.14*canopy];
  let color=original.map((v,i)=>mix(v,woodland[i],.71));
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
    const camp=Math.hypot(x-VALE_CAMP.x,z-VALE_CAMP.z),lake=valeLakeRadius(x,z);
    const bank=1-smooth(1.08,1.26,lake);
    const footX=x-(VALE_CAMP.x+3),footZ=z-(VALE_CAMP.z+3.4);
    const t=clamp((footX*5+footZ*5)/50);
    const foot=1-smooth(.57,1.65,Math.hypot(footX-t*5,footZ-t*5));
    const dirt=Math.max(bank,foot*.84,1-smooth(3.1,5.5,camp));
    color=color.map((v,i)=>mix(v,[.52,.38,.21][i],dirt*.92));
  }
  const {d2}=closestRoad(x,z);
  if(d2<7.2**2){
    const forest=valeIsForest(x,z);
    const inside=1-smooth(forest?2.15:4.0,forest?4.7:6.8,Math.sqrt(d2)+.52*Math.sin(x*.57+z*.37)+.13*Math.sin(z*2.2));
    const clay=[174+31*wave,121+25*wave,76+17*wave];
    color=color.map((c,i)=>mix(c,clay[i]/255,inside*.98));
  }
  return color;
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
    const inPad=pads.some(a=>(x-a.x)**2+(z-a.z)**2<=a.r**2);
    const mask=inPad?0:1-smooth(5.3,13,Math.sqrt(d2));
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
  const move=(x,z)=>({x:a.x+(x-b.x)*scale,z:a.z+(z-b.z)*scale});
  return {...b,x:a.x,z:a.z,domainRadius:ice?32:b.domainRadius,
    kiln:valeGate(b.id)??b.kiln,
    climate:b.climate?.shelters?{...b.climate,shelters:b.climate.shelters.map(s=>({...s,...move(s.x,s.z)}))}:b.climate,
    encounters:b.encounters.map(e=>({...e,...(e.isBiomeBoss?{x:a.x,z:a.z}:move(e.x,e.z))}))};
}
