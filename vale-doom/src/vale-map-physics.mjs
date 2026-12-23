/* World-space collision and deterministic placement for actual scenery meshes.
 * Coordinates are metres, not the normalized GLTF asset's local units.
 * Convex hulls preserve the solid outline; compound landmarks are split across
 * connected mesh components, so an open arch stays open.
 */
import {mat} from './math.js';
const EPS=1e-7, TAU=Math.PI*2;
const sq=(x,z)=>x*x+z*z;
export function convexHull(points){
 const p=points.map(q=>[q[0],q[1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const uniq=p.filter((v,i)=>!i||Math.abs(v[0]-p[i-1][0])+Math.abs(v[1]-p[i-1][1])>EPS);
 if(uniq.length<3)return uniq;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function half(a){const out=[];for(const q of a){while(out.length>1&&cross(out.at(-2),out.at(-1),q)<=EPS)out.pop();out.push(q);}out.pop();return out;}
 return half(uniq).concat(half([...uniq].reverse()));
}
function segmentDistance2(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(sq(dx,dz)||1)));
 return sq(x-a[0]-dx*t,z-a[1]-dz*t);
}
export function pointWithinHull(x,z,hull,padding=0){
 if(hull.length<3)return false;
 let inside=true;
 for(let i=0;i<hull.length;i++){
  const a=hull[i],b=hull[(i+1)%hull.length];
  inside=inside&&((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0])>=-EPS);
  if(padding>0&&segmentDistance2(x,z,a,b)<padding*padding)return true;
 }
 return inside;
}
export function hullsOverlap(a,b,padding=0){
 for(const poly of [a,b])for(let i=0;i<poly.length;i++){
  const u=poly[i],v=poly[(i+1)%poly.length],nx=v[1]-u[1],nz=u[0]-v[0],l=Math.hypot(nx,nz);
  if(l<EPS)continue;
  let amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity;
  for(const p of a){const d=p[0]*nx+p[1]*nz;amin=Math.min(amin,d);amax=Math.max(amax,d);}
  for(const p of b){const d=p[0]*nx+p[1]*nz;bmin=Math.min(bmin,d);bmax=Math.max(bmax,d);}
  if(amax+padding*l<=bmin||bmax+padding*l<=amin)return false;
 }
 return true;
}
const circleHull=(x,z,r)=>Array.from({length:16},(_,i)=>[x+Math.cos(i*TAU/16)*r,z+Math.sin(i*TAU/16)*r]);
const hullRadius=(h,x,z)=>Math.max(0,...h.map(p=>Math.hypot(p[0]-x,p[1]-z)));
function shape(x,z,hull,kind,height=Infinity,canopy=0){
 const radius=hullRadius(hull,x,z);
 return {x,z,hull,radius,kind,height,canopy};
}
const translate=(h,x,z)=>h.map(p=>[p[0]+x,p[1]+z]);
function shapeAt(local,x,z,baseY=0){
 const f=shape(x,z,translate(local.hull,x,z),local.kind,local.height,local.canopy);
 f.bottom=baseY;f.top=baseY+local.height;
 if(local.canopyHull){f.canopyHull=translate(local.canopyHull,x,z);f.crownBottom=baseY+local.crownLow;f.crownTop=baseY+local.crownHigh;}
 return f;
}
function gridIndex(size=8){
 const map=new Map(),key=(x,z)=>Math.floor(x/size)+':'+Math.floor(z/size);
 function range(x,z,r,fn){for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++)fn(i+':'+j);}
 return {add(v,r=v.radius){range(v.x,v.z,r,k=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v);});},
 near(x,z,r=0){if(!r)return map.get(key(x,z))??[];const out=new Set();range(x,z,r,k=>{for(const v of map.get(k)??[])out.add(v)});return out;}};
}
const localTransform=(x,z,yaw,h)=>[h*(Math.cos(yaw)*x+Math.sin(yaw)*z),h*(-Math.sin(yaw)*x+Math.cos(yaw)*z)];
/** Mesh's full footprint, or its geometry clipped to a low-height band. */
export function meshFootprint(parts,yaw,h,{roof=Infinity,floor=-Infinity}={}){
 const points=[];let top=-Infinity,bottom=Infinity;
 const c=Math.cos(yaw)*h,si=Math.sin(yaw)*h;
 const take=(x,z)=>points.push([c*x+si*z,-si*x+c*z]);
 for(const part of parts){
  const {data,indices}=part,p=data.p;
  for(let i=0;i<p.length;i+=3){
   const y=p[i+1]*h;top=Math.max(top,y);bottom=Math.min(bottom,y);
   if(y>=floor&&y<=roof)take(p[i],p[i+2]);
  }
  if(!Number.isFinite(roof)&&!Number.isFinite(floor))continue;
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
   const a=indices[i+j]*3,b=indices[i+(j+1)%3]*3,ya=p[a+1]*h,yb=p[b+1]*h;
   for(const plane of [floor,roof])if(Number.isFinite(plane)&&(ya<plane)!==(yb<plane)){
    const t=(plane-ya)/(yb-ya);if(t>=0&&t<=1)take(p[a]+(p[b]-p[a])*t,p[a+2]+(p[b+2]-p[a+2])*t);
   }
  }
 }
 return {hull:convexHull(points),top,bottom};
}
const fixedShape=o=>{
 const h=o.hitHull??o.plantHull??circleHull(o[0],o[1],o[2]);
 const f=shape(o[0],o[1],h,o[3]);f.top=o.hitTop??Infinity;f.bottom=o.hitBottom??-Infinity;return f;
};
function conflict(a,b,gap=.16){
 const d=Math.hypot(a.x-b.x,a.z-b.z);
 // Use actual full projected tree silhouettes, not a generic crown sphere:
 // if they are disjoint in the horizontal plane no branches/leaves can clip.
 if(a.canopyHull&&b.canopyHull&&d<a.canopy+b.canopy+.16&&hullsOverlap(a.canopyHull,b.canopyHull,.16))return true;
 // A rock under a high canopy is natural. Only treat foliage and rock (or
 // tall landmark) as conflicting when their real height bands overlap.
 const crownAgainstSolid=(tree,solid)=>tree.canopyHull&&!solid.canopyHull&&Number.isFinite(solid.top)&&solid.top>tree.crownBottom&&solid.bottom<tree.crownTop&&d<tree.canopy+solid.radius+.09&&hullsOverlap(tree.canopyHull,solid.hull,.09);
 if(crownAgainstSolid(a,b)||crownAgainstSolid(b,a))return true;
 if(sq(a.x-b.x,a.z-b.z)>sq(a.radius+b.radius+gap,0))return false;
 return hullsOverlap(a.hull,b.hull,gap);
}
/** Resolve only physical overlap or invalid ground; keep every unaffected anchor.
 * Tree placements already carry their stable, approved index, size and yaw.
 * All random offsets are deterministic and search closest-ring first.
 */
export function resolveMapPlacements({placements,trees,factory,rockParts,fixed=[],ground,treeValid,propValid,region}){
 const index=gridIndex(),stats={treeMoved:0,rockMoved:0,decorMoved:0,treeDropped:0,rockDropped:0,decorDropped:0,maxMove:0,oldTreeRoots:[],oldRockRoots:[]};
 for(const o of fixed){const f=fixedShape(o);if(f.radius>0)index.add(f);}
 const valid=(p,s,x0,z0,check)=>check(p.x,p.z,x0,z0)&&s.hull.every(([x,z])=>check(x,z,x0,z0,true));
 function find(q,local,i,check,limit=18,gap=.16,insert=true){
  const x0=q.x,z0=q.z,origRegion=region?.(x0,z0);
  const tryAt=(x,z)=>{
   if(origRegion!==undefined&&region(x,z)!==origRegion)return null;
   const f=shapeAt(local,x,z,ground(x,z));
   const reach=Math.max(f.radius,f.canopy)+gap;
   for(const b of index.near(x,z,reach))if(conflict(f,b,gap))return null;
   if(!valid({x,z},f,x0,z0,check))return null;
   return f;
  };
  let f=tryAt(x0,z0),cx=x0,cz=z0;
  // Some historical seeds are on the ocean-facing side of the island,
  // beyond the real playable coastline. Project those inward in the same
  // sector first; do not delete a tree just because its original seed was
  // already off the map.
  if(!f&&Math.hypot(x0,z0)>212&&!check(x0,z0,x0,z0)){
   const d=Math.hypot(x0,z0);
   for(let r=1;r<=100;r++){
    const a=x0*(1-r/d),b=z0*(1-r/d);
    if((origRegion===undefined||region(a,b)===origRegion)&&check(a,b,x0,z0)){
     cx=a;cz=b;f=tryAt(cx,cz);stats.offMapRelocated=(stats.offMapRelocated??0)+1;break;
    }
   }
  }
  if(!f){
   const angle=(i*2.399963229728653)%TAU;
   for(let r=.55;r<=limit&&!f;r+=r<12?.55:1.15){
    const count=Math.max(12,Math.ceil(TAU*r/(r<12?.75:1.35)));
    for(let k=0;k<count;k++){
     const a=angle+TAU*k/count;f=tryAt(cx+Math.cos(a)*r,cz+Math.sin(a)*r);if(f)break;
    }
   }
  }
  if(!f)return null;
  if(insert)index.add(f,Math.max(f.radius,f.canopy));
  const d=Math.hypot(f.x-x0,f.z-z0);
  stats.maxMove=Math.max(stats.maxMove,d);
  if(cx===x0&&cz===z0)stats.maxLocalMove=Math.max(stats.maxLocalMove??0,d);
  return {f,d};
 }
 const accepted=[],rocks=placements.filter(q=>q.m.kind==='rock');
 for(const [i,q] of rocks.entries()){
  const parts=rockParts(q.m.name);
  if(!parts?.length){stats.rockDropped++;continue;}
  const fp=meshFootprint(parts,q.r,q.h);
  if(fp.hull.length<3){stats.rockDropped++;continue;}
  const local=shape(0,0,fp.hull,'rock',q.h);
  const result=find(q,local,i,propValid,18,.12);
  if(!result){stats.rockDropped++;continue;}
  if(result.d>.001){stats.rockMoved++;stats.oldRockRoots.push(shapeAt(local,q.x,q.z));}
  q.x=result.f.x;q.z=result.f.z;q.hitHull=result.f.hull;q.hitRadius=result.f.radius;
  accepted.push(q);
 }
 const resolvedTrees=[];
 if(factory)for(const [i,q] of trees.entries()){
  const v=factory.variants[q.variant],trunk=v.detail[0][0];
  const fp=meshFootprint([trunk],q.yaw,q.h,{roof:1.3,floor:0});
  const plant=meshFootprint([trunk],q.yaw,q.h,{roof:.73});
  const hull=fp.hull.length>=3?fp.hull:circleHull(0,0,Math.max(q.radius,.35));
  const root=plant.hull.length>=3?plant.hull:hull;
  // Use the root outline for placement; actual collision separately includes
  // the waist-height trunk. Protect crown silhouettes from severe interpenetration.
  const foliage=v.detail[0][1],full=meshFootprint([trunk,foliage],q.yaw,q.h);
  const crown=meshFootprint([foliage],q.yaw,q.h);
  const local=shape(0,0,convexHull([...root,...hull]),'tree',q.h,Math.max(v.radius*q.h,hullRadius(full.hull,0,0)));
  local.canopyHull=full.hull;local.crownLow=crown.bottom;local.crownHigh=crown.top;
  const result=find(q,local,i+rocks.length,treeValid,94,.20);
  if(!result){stats.treeDropped++;(stats.treeDroppedSites??=[]).push([q.x,q.z,q.h,q.variant]);continue;}
  if(result.d>.001){stats.treeMoved++;stats.oldTreeRoots.push(shapeAt(shape(0,0,root,'tree'),q.x,q.z));}
  q.x=result.f.x;q.z=result.f.z;q.y=ground(q.x,q.z)-.018;
  q.mtx=mat(q.x,q.y,q.z,q.yaw,q.h,q.h,q.h);
  q.hitHull=translate(hull,q.x,q.z);q.plantHull=translate(root,q.x,q.z);
  q.hitRadius=hullRadius(q.hitHull,q.x,q.z);q.canopyHull=result.f.canopyHull;q.canopyRadius=result.f.canopy;q.crownBottom=result.f.crownBottom;q.crownTop=result.f.crownTop;resolvedTrees.push(q);
 }
 const DECOR={bush:.60,plant:.30,flower:.21,mushroom:.43};
 // Small visual props can share an intentional patch together, but never
 // emerge from giant roots or inside rocks. Paths, pebbles and grass retain
 // existing placement logic so the terrain design is not silently changed.
 for(const [i,q] of placements.entries()){
  if(q.m.kind==='rock')continue;
  const factor=DECOR[q.m.kind];
  if(factor){
   const local=shape(0,0,circleHull(0,0,Math.max(.10,q.h*factor)),q.m.kind);
   const current=shapeAt(local,q.x,q.z);
   const blocked=[...index.near(q.x,q.z,current.radius+.04)].some(b=>conflict(current,b,.04));
   if(!blocked&&propValid(q.x,q.z,q.x,q.z)){accepted.push(q);continue;}
   const result=find(q,local,rocks.length+trees.length+i,propValid,28,.04,false);
   if(!result){stats.decorDropped++;(stats.decorDroppedSites??=[]).push([q.x,q.z,q.m.kind]);continue;}
   if(result.d>.001)stats.decorMoved++;
   q.x=result.f.x;q.z=result.f.z;
  }
  accepted.push(q);
 }
 return {placements:accepted,trees:resolvedTrees,stats};
}
/** Connected triangle components in generated landmark geometry. Each gets a
 * low-solid projected hull; unrelated pillars never become one invisible wall.
 */
export function landmarkObstacles(data,ground,cutId){
 const p=data.p,parent=[],points=[],byKey=new Map();
 function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
 function add(x,y,z){const k=[x,y,z].map(v=>Math.round(v*1500)).join(':');if(byKey.has(k))return byKey.get(k);
  const id=parent.length;parent.push(id);points.push([x,y,z]);byKey.set(k,id);return id;}
 for(let i=0;i+8<p.length;i+=9){const a=add(p[i],p[i+1],p[i+2]),b=add(p[i+3],p[i+4],p[i+5]),c=add(p[i+6],p[i+7],p[i+8]);parent[root(b)]=root(a);parent[root(c)]=root(a);}
 const groups=new Map();
 for(let i=0;i<points.length;i++){const k=root(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(points[i]);}
 const result=[];
 for(const group of groups.values()){
  let high=-Infinity,low=Infinity;const near=[];
  for(const [x,y,z] of group){const h=y-ground(x,z);high=Math.max(high,y);low=Math.min(low,y);if(h<=1.65)near.push([x,z]);}
  if(near.length<3||high-low<.27)continue;
  const poly=convexHull(near);if(poly.length<3)continue;
  const x=poly.reduce((n,q)=>n+q[0],0)/poly.length,z=poly.reduce((n,q)=>n+q[1],0)/poly.length;
  const r=hullRadius(poly,x,z);if(r<.16||high<ground(x,z)+.22)continue;
  const o=[x,z,r,'landmark'];o.cutId=cutId;o.hitHull=poly;o.plantHull=poly;o.hitTop=high;o.hitBottom=low;result.push(o);
 }
 return result;
}
/** Fill only actual gaps at vacated former roots/rocks. The existing field
 * is streamed once, as before; no new global grass plan or duplicate tuft
 * paint. New candidate cells are sparse and checked against current solids.
 */
export function restoreVacatedGrass(plan,oldShapes,blocked,isGrass,makeTuft){
 const step=.34,rad=.18,candidates=new Map(),cells=gridIndex(1.2),stats={candidates:0,replanted:0};
 if(!plan||!oldShapes.length)return stats;
 for(const o of oldShapes){
  for(let i=Math.ceil((o.x-o.radius)/step);i<=Math.floor((o.x+o.radius)/step);i++)
   for(let j=Math.ceil((o.z-o.radius)/step);j<=Math.floor((o.z+o.radius)/step);j++){
    const x=i*step,z=j*step,k=i+':'+j;
    if(candidates.has(k)||!pointWithinHull(x,z,o.hull,.03)||!isGrass(x,z)||blocked(x,z,rad))continue;
    const q={x,z,radius:rad,used:false,k};candidates.set(k,q);cells.add(q,.82);
   }
 }
 stats.candidates=candidates.size;
 if(!stats.candidates)return stats;
 function mark(x,z,r){
  if(!(r>0))return;
  const near=cells.near(x,z);
  if(!near.length||blocked(x,z,r))return;
  for(const q of near)if(!q.used&&sq(x-q.x,z-q.z)<sq(r+rad*.67,0))q.used=true;
 }
 const original=plan.points;
 plan.points=(function*(){
  let i=0;
  for(const p of original){
   mark(p.x,p.z,plan.limits?plan.limits[i]*.01:p.radius);i++;
   yield p;
  }
  for(const p of plan.gaps??[])mark(p.x,p.z,p.radius);
  const repaired=[];
  for(const q of candidates.values())if(!q.used){repaired.push(makeTuft(q.x,q.z,Math.round(rad*100)));mark(q.x,q.z,rad);}
  if(repaired.length)plan.gaps=[...(plan.gaps??[]),...repaired];
  stats.replanted=repaired.length;
 })();
 return stats;
}
/** Actual height of each rock at a horizontal coordinate, rather than its
 * bounding box. Supports stepping off and landing on rocks without sinking
 * inside or getting trapped behind their collider after a jump.
 */
export function rockHeightSampler(parts,q){
 const c=Math.cos(q.r)*q.h,s=Math.sin(q.r)*q.h,values=[];
 for(const {data:{p},indices} of parts)for(let i=0;i<indices.length;i+=3){
  const v=[];
  for(let j=0;j<3;j++){const k=indices[i+j]*3;v.push(q.x+c*p[k]+s*p[k+2],q.z-s*p[k]+c*p[k+2],q.y+q.h*p[k+1]);}
  const [ax,az,ay,bx,bz,by,cx,cz,cy]=v,den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
  if(Math.abs(den)<1e-7)continue;
  values.push(...v,den,Math.min(ax,bx,cx),Math.max(ax,bx,cx),Math.min(az,bz,cz),Math.max(az,bz,cz));
 }
 // 14 numbers per triangle; one compact buffer instead of 350 tiny objects
 // per rock. A sample only touches the nearby rock selected by the grid.
 const tri=Float64Array.from(values);
 return (x,z)=>{
  let top=-Infinity;
  for(let i=0;i<tri.length;i+=14){
   if(x<tri[i+10]||x>tri[i+11]||z<tri[i+12]||z>tri[i+13])continue;
   const ax=tri[i],az=tri[i+1],ay=tri[i+2],bx=tri[i+3],bz=tri[i+4],by=tri[i+5],cx=tri[i+6],cz=tri[i+7],cy=tri[i+8],den=tri[i+9];
   const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den,b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den,c=1-a-b;
   if(a>=-EPS&&b>=-EPS&&c>=-EPS)top=Math.max(top,a*ay+b*by+c*cy);
  }
  return top;
 };
}
export function createCanopyShade(trees, factory){
 const index=gridIndex(12);
 if(!factory)return ()=>0;
 for(const q of trees){
  const canopy=factory.variants[q.variant].radius*q.h;
  const h=q.h,x=q.x+.35*h,z=q.z-.29*h;
  index.add({x,z,h,a:Math.max(.65,canopy*.95),b:Math.max(.45,canopy*.58),radius:Math.max(.7,canopy)},Math.max(.7,canopy));
 }
 return (x,z)=>{
  let shade=0;
  for(const p of index.near(x,z)){
   const dx=x-p.x,dz=z-p.z,u=(dx*.78-dz*.625)/p.a,v=(dx*.625+dz*.78)/p.b;
   shade=Math.max(shade,.38*Math.max(0,1-u*u-v*v));
  }
  return shade;
 };
}
export function createMapCollisionIndex(obstacles){
 const index=gridIndex(8);
 for(const o of obstacles){const radius=Math.max(o[2]??0,o.hitHull?hullRadius(o.hitHull,o[0],o[1]):0);if(radius<=0)continue;index.add({x:o[0],z:o[1],radius,o});}
 function query(x,z,r=.29,footY=undefined,disabled=()=>false){
  for(const {o} of index.near(x,z,Math.max(0,r))){
   if(disabled(o.cutId))continue;
   if(Number.isFinite(footY)&&((Number.isFinite(o.hitTop)&&footY>=o.hitTop+.035)||(Number.isFinite(o.hitBottom)&&footY+1.32<o.hitBottom)))continue;
   if(Number.isFinite(footY)&&o.rockSurface){const surface=o.rockSurface(x,z);if(Number.isFinite(surface)&&footY>=surface-.105)continue;}
   if(o.hitHull?pointWithinHull(x,z,o.hitHull,r):sq(x-o[0],z-o[1])<sq(o[2]+r,0))return o;
  }
  return null;
 }
 query.ground=(x,z,footY,terrain,disabled=()=>false)=>{
  let floor=terrain;if(!Number.isFinite(footY))return floor;
  for(const {o} of index.near(x,z))if(o.rockSurface&&!disabled(o.cutId)){const h=o.rockSurface(x,z);if(h>floor&&h<=footY+.16)floor=h;}
  return floor;
 };
 return query;
}
