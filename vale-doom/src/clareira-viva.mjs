import {woodlandFieldMask} from './vale-layout.js?v=bosque-massinha1';
import {blank,vertex} from './gl.js?v=bosque-massinha1';
import {makeGrassCell,sculptGrass} from './bosque-massinha.mjs?v=bosque-massinha1';

export const GRASS_TILE=8;
export const grassMask=woodlandFieldMask;
const tileKey=(i,j)=>i+':'+j;
const no=()=>false;
const up=[0,1,0];
function terrainSurface(H,divs){
 // Sample the same two triangles as the visible Vale terrain. This prevents
 // the thin base leaves sinking into a steep slope or hovering over it.
 if(!divs)return H;
 const s=500/divs, heights=new Map();
 const sample=(i,j)=>{
   const key=i*8192+j;
   if(!heights.has(key))heights.set(key,H(-250+i*s,-250+j*s));
   return heights.get(key);
 };
 return (x,z)=>{
   const a=(x+250)/s,b=(z+250)/s,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
   const B=sample(i+1,j),C=sample(i,j+1);
   return u+v<=1 ? sample(i,j)*(1-u-v)+B*u+C*v : sample(i+1,j+1)*(u+v-1)+B*(1-v)+C*(1-u);
 };
}
export function grassTile(i,j,detail,ground,blocked=no,crosses=no,overlapsRect=null,{shade=()=>1,terrainDivs,mobile=false}={}){
 const mesh=blank(), indices=mesh.indices=[], tx=i*8,tz=j*8;
 if(![0,4,8].some(a=>[0,4,8].some(b=>grassMask(tx+a,tz+b,ground(tx+a,tz+b)))))return mesh;
 const H=terrainSurface(ground,terrainDivs);
 const n=(mobile?[7,9,12,15,17]:[9,11,15,17,19])[Math.min(4,Math.max(0,detail+1))],size=8/n;
 const high=detail>=2,boundaries=[[0,tx,1],[0,tx+8,-1],[2,tz,1],[2,tz+8,-1]];
 const potentiallyBlocked=blocked!==no && (!overlapsRect||overlapsRect(tx-.9,tz-.9,tx+8.9,tz+8.9,.075));
 const midTile=[0,4,8].every(a=>[0,4,8].every(b=>grassMask(tx+a,tz+b,H(tx+a,tz+b))));
 let guardRock=false;
 const add=(p,c,h,s)=>vertex(mesh,p,up,c,[2+s,Math.max(0,Math.min(1,h/.017))]);
 const writer={
  inkShader:true,groundBasal:true,
  ribbon(rows,basal){
   const len=rows[0].points.length, n=mesh.p.length/3;
   for(const [k,row] of rows.entries())for(let j=0;j<len;j++){
    add(row.points[j],row.col[j],row.wind, len===2?j:j===1?.5:j===0?0:1);
   }
   for(let k=0;k<rows.length-1;k++)for(let j=0;j<len-1;j++){
    const a=n+k*len+j,b=a+len;
    indices.push(a,a+1,b);
    if(basal||k!==rows.length-2)indices.push(a+1,b+1,b);
   }
   return true;
  },
  tri(a,b,c,A,B,C,wa,wb,wc,ia,ib,ic){
   if((!midTile)&&![a,b,c].every(p=>grassMask(p[0],p[2],H(p[0],p[2]))))return;
   if(guardRock&&[[a,b],[b,c],[c,a]].some(([u,v])=>crosses(u[0],u[2],v[0],v[2],.003)))return;
   const n=mesh.p.length/3;
   add(a,A,wa,ia?(ia-1)/6:.5);add(b,B,wb,ib?(ib-1)/6:.5);add(c,C,wc,ic?(ic-1)/6:.5);
   indices.push(n,n+1,n+2);
  }
 };
 outer: for(let a=-2;a<n+2;a++)for(let b=-2;b<n+2;b++){
  const x=tx+(a+.35)*size,z=tz+(b+.35)*size;
  const cell=makeGrassCell(i*n+a,j*n+b,size,H,shade);
  const edge=boundaries.filter(([axis,pos,k])=>cell.box.some(p=>(p[axis===0?0:1]-pos)*k<0));
  if(edge.some(([axis,pos,k])=>cell.box.every(p=>(p[axis===0?0:1]-pos)*k<=0)))continue;
  if(!midTile&&!grassMask(...cell.center,H(...cell.center)))continue;
  guardRock=potentiallyBlocked&&(!overlapsRect||overlapsRect(x-size*1.8,z-size*1.8,x+size*1.8,z+size*1.8,.062));
  if(guardRock&&cell.box.every(q=>blocked(...q,.045))&&blocked(...cell.center,.045))continue;
  const trim=guardRock ? (x,z)=>blocked(x,z,.055) : !midTile ? (x,z)=>!grassMask(x,z,H(x,z)) : null;
  const border=edge.length?edge:null;
  for(const blade of cell.basal)sculptGrass(writer,blade,false,trim,border);
  if(detail>=0)for(const blade of cell.raised)sculptGrass(writer,blade,high,trim,border);
  else if(cell.raised.length)sculptGrass(writer,cell.raised[((i*n+a+3*(j*n+b))>>>0)%cell.raised.length],false,trim,border);
  // With these densities tiles stay inside the WebGL1 16-bit index limit.
  if(mesh.p.length/3>63900)break outer;
 }
 return mesh;
}

export function createClareiraViva(renderer,ground,{mobile=false,blocked,crosses,overlapsRect,shade,terrainDivs,hulls}={}){
 const {gl}=renderer, cache=new Map(), seen=new Map(), heights=new Map();
 let frame=0, worker=null, current=new Map(), results=[];
 if(typeof Worker==='function'&&Array.isArray(hulls))try{
   worker=new Worker(new URL('./bosque-grama-worker.mjs?v=bosque-massinha1',import.meta.url),{type:'module'});
   worker.postMessage({hulls,terrainDivs,mobile});
   worker.onmessage=e=>{
     current.delete(e.data.key);
     if(e.data.geom)results.push(e.data);
   };
   worker.onerror=()=>{worker.terminate();worker=null;current.clear();};
 }catch{worker=null;}
 function install(key,detail,geom){
   const previous=cache.get(key);
   if(previous)free(previous.mesh);
   if(geom.p.length){
     cache.set(key,{mesh:renderer.mesh(geom,geom.indices),vertices:geom.p.length/3,elements:geom.indices.length,detail,frame});
   }else{cache.delete(key);seen.set(key+':'+detail,true);}
 }
 const range=142, fine=mobile?29:45, middle=mobile?16:26, near=mobile?10:15, close=mobile?5.5:9;
 function free(m){if(m&&typeof gl.deleteBuffer==='function')for(const k of ['p','n','c','uv','i'])if(m[k])gl.deleteBuffer(m[k]);}
 return (x,z,view,time,drawChunk,inCamera)=>{
   frame++;
   for(const {key,detail,geom} of results.splice(0,mobile?3:5))install(key,detail,geom);
   const candidates=[];
   for(let j=Math.floor((z-range)/GRASS_TILE);j<=Math.floor((z+range)/GRASS_TILE);j++)
   for(let i=Math.floor((x-range)/GRASS_TILE);i<=Math.floor((x+range)/GRASS_TILE);i++){
     const px=(i+.5)*GRASS_TILE,pz=(j+.5)*GRASS_TILE,d=Math.hypot(px-x,pz-z);
     if(d>range||!view(px,pz,8))continue;
     const key=tileKey(i,j);
     if(inCamera){
       let rangeY=heights.get(key);
       if(!rangeY){
         let low=Infinity,high=-Infinity;
         for(let nz=-4;nz<=4;nz+=2)for(let nx=-4;nx<=4;nx+=2){
           const y=ground(px+nx,pz+nz);low=Math.min(low,y);high=Math.max(high,y);
         }
         rangeY=[low-3,high+4];
         heights.set(key,rangeY);
       }
       if(!inCamera(px-4.4,rangeY[0],pz-4.4,px+4.4,rangeY[1],pz+4.4))continue;
     }
     if(d>fine&&!grassMask(px,pz,ground(px,pz))&&![[-4,-4],[-4,4],[4,-4],[4,4]].some(([dx,dz])=>grassMask(px+dx,pz+dz,ground(px+dx,pz+dz))))continue;
     candidates.push({i,j,px,pz,d,key});
   }
   candidates.sort((a,b)=>a.d-b.d);
   let builds=mobile?1:2, quick=inCamera?(mobile?4:7):0;
   const begin=performance.now();
   const queue=[];
   for(const c of candidates){
     let entry=cache.get(c.key);
     if(entry)entry.frame=frame;
     const detail=c.d<close+(entry?.detail===3?2:0)?3:c.d<near+(entry?.detail===2?3:0)?2:c.d<middle+(entry?.detail===1?4:0)?1:c.d<fine?0:-1;
     // A quick turn gets lightweight real leaf meshes first. Expensive folds
     // replace them gradually; keep recent GPU meshes for a turn back.
     const pending=!entry||entry.detail!==detail;
     const fast=pending&&!entry&&quick>0&&!seen.has(c.key+':-1')&&(builds<=0||c.d>27);
     const requested=fast?-1:detail;
     const emptyKey=c.key+':'+requested;
     if(pending&&(builds>0||fast)&&!seen.has(emptyKey)){
       if(worker){
         if(!current.has(c.key)&&current.size+results.length<(mobile?5:8)){
           const shadows=Array.from({length:9},(_,k)=>shade?.(c.i*8+k%3*4,c.j*8+Math.floor(k/3)*4)??1);
           current.set(c.key,requested);
           worker.postMessage({i:c.i,j:c.j,detail:requested,key:c.key,shadows});
           if(fast)quick--;else builds--;
         }
       }else{
         const geom=grassTile(c.i,c.j,requested,ground,blocked,crosses,overlapsRect,{shade,terrainDivs,mobile});
         if(fast)quick--;else builds--;
         const spent=performance.now()-begin;
         if(spent>(mobile?6:10))builds=0;
         if(spent>(mobile?9:13))quick=0;
         install(c.key,requested,geom);
         entry=cache.get(c.key);
       }
     }
     if(entry){entry.frame=frame; queue.push([c,entry]);}
   }
   if(queue.length){
     gl.uniform2f(renderer.U.uMeadowWind,2,time);
     try{
       let vertices=0,elements=0;
       for(const [c,entry] of queue){
         if(vertices+entry.vertices>(mobile?269000:505000)||elements+entry.elements>(mobile?497000:990000))continue;
         drawChunk(c.px,c.pz,entry.mesh);vertices+=entry.vertices;elements+=entry.elements;
       }
     }
     finally{gl.uniform2f(renderer.U.uMeadowWind,0,0);}
   }
   if(frame%32===0||cache.size>360){
     for(const [k,entry] of cache)if(frame-entry.frame>94){free(entry.mesh);cache.delete(k);}
     if(cache.size>360){
       const stale=[...cache].filter(([,e])=>e.frame!==frame).sort((a,b)=>a[1].frame-b[1].frame);
       for(const [k,entry] of stale){if(cache.size<=360)break;free(entry.mesh);cache.delete(k);}
     }
   }
 };
}
