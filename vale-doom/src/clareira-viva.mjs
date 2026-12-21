import {woodlandFieldMask} from './vale-layout.js?v=bosque-final';
import {blank,vertex} from './gl.js?v=bosque-final';
import {color,createRng} from './math.js';

export const GRASS_TILE=8;
const shades=['82a958','a4c657','b6cf64','bcd774','73b56d'].map(color);
const roots=['345b36','376438','326444'].map(color);
const mid=['528740','709a46','55a060'].map(color);
const tileKey=(i,j)=>i+':'+j;
export const grassMask=woodlandFieldMask;

export function grassTile(i,j,detail,ground,blocked=()=>false,crosses=()=>false){
 const mesh=blank(), loX=i*GRASS_TILE, loZ=j*GRASS_TILE;
 const fast=detail<0;
 detail=Math.max(0,detail);
 if(!grassMask(loX+4,loZ+4,ground(loX+4,loZ+4))&&![[0,0],[8,0],[0,8],[8,8],[4,0],[0,4],[4,8],[8,4]].some(([x,z])=>grassMask(loX+x,loZ+z,ground(loX+x,loZ+z))))return mesh;
 mesh.indices=[];
 // One fixed planting lattice. LOD changes remove lower-priority leaves,
 // never move the ones the player was already looking at.
 const cells=40,step=GRASS_TILE/cells;
 const eligible=(x,z,p)=>grassMask(x,z,ground(x,z))&&!blocked(x,z,p);
 for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
   if(fast&&(i%2||j%2))continue;
   if(!fast&&detail===0&&(i%2||j%2))continue;
   const {rand}=createRng((Math.imul(1+i+cells*j,187193) ^ Math.imul(zSeed()+64,73856093))>>>0);
   const bx=loX+(i+.50+(rand()-.5)*.22)*step,bz=loZ+(j+.50+(rand()-.5)*.22)*step;
   if(!eligible(bx,bz,.021))continue;
   const direction=(i+j)%2*.81+(rand()-.5)*.85+Math.PI*.5*((i*3+j)%4);
   const bucket=rand(),sway=.88+.12*Math.sin(bx*.57+Math.sin(bz*.75));
   const n=fast?3:4;
   for(let k=0;k<n;k++){
     const low=fast||k>1, line=k%2, soft=.5+.5*Math.sin(bx*.77+Math.sin(bz*.59)+bz*.31);
     const a=(low?(.22+.38*soft+line*.46+((i+j)%2)*Math.PI):direction+k*1.75)+(rand()-.5)*(low?.29:.61);
     const q=Math.cos(a),s=Math.sin(a),off=low?((line-.5)*.13):((line-.5)*.11);
     const x=bx-s*off,z=bz+q*off;
     const wide=fast?2.05:detail===0?1.96:1;
     const height=(low?(fast?.23:.113)+rand()*.06:.21+rand()*.103)*sway;
     const w=(low?.046+rand()*.010:.022+rand()*.010)*wide;
     const reach=low?(fast||detail===0?.59:.51)+rand()*.13:.18+rand()*.12;
     const root=roots[(i+j+k)%roots.length],middle=mid[Math.floor(rand()*mid.length)];
     const top=shades[Math.floor((bucket*.53+rand()*.46)*shades.length)];
     if(crosses(x,z,x+q*reach,z+s*reach,w+.016))continue;
     const normal=[s*.17,.97,-q*.17];
     const levels=(detail<2||(low&&detail<3))?[[0,0,.73,root],[.52,.57,1,middle],[1,1,0,top]]:
         (detail<3||k!==0)?[[0,0,.7,root],[.52,.53,1,middle],[.80,.84,.71,top],[1,1,0,top]]:
        [[0,0,.64,root],[.31,.25,.92,middle],[.52,.52,1,middle],[.8,.86,.73,top],[1,1,0,top]];
     const data=[];
     for(const [v,d,spread,c] of levels){
       const rows=spread?[-1,1]:[0];
       for(const h of rows){
         const px=x+q*d*reach-s*h*w*spread,pz=z+s*d*reach+q*h*w*spread;
         data.push([px,pz,v,h,c]);
       }
     }
     if(!data.every(([px,pz])=>eligible(px,pz,.012)))continue;
     const first=mesh.p.length/3;
     for(const [px,pz,v,h,c] of data){
       vertex(mesh,[px,ground(px,pz)-.015+height*v, pz],normal,c,[2+(h+1)*.5,v]);
     }
     for(let l=0;l<levels.length-2;l++){
       const u=first+2*l;mesh.indices.push(u,u+1,u+2,u+1,u+3,u+2);
     }
     const end=first+data.length-1;mesh.indices.push(end-2,end-1,end);
   }
 }
 function zSeed(){return (i+330)*157+j;}
 return mesh;
}

export function createClareiraViva(renderer,ground,{mobile=false,blocked,crosses}={}){
 const {gl}=renderer, cache=new Map(), seen=new Map(), heights=new Map();
 let frame=0;
 const range=146, fine=mobile?63:91, middle=mobile?21:33, near=mobile?10:16, close=mobile?6:9;
 function free(m){if(m&&typeof gl.deleteBuffer==='function')for(const k of ['p','n','c','uv','i'])if(m[k])gl.deleteBuffer(m[k]);}
 return (x,z,view,time,drawChunk,inCamera)=>{
   frame++;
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
   let builds=mobile?2:4, quick=inCamera?(mobile?7:12):0;
   const begin=performance.now();
   const queue=[];
   for(const c of candidates){
     let entry=cache.get(c.key);
     const detail=c.d<close+(entry?.detail===3?2:0)?3:c.d<near+(entry?.detail===2?3:0)?2:c.d<middle+(entry?.detail===1?4:0)?1:c.d<fine?0:-1;
     // A quick turn gets lightweight real leaf meshes first. Expensive folds
     // replace them gradually; keep recent GPU meshes for a turn back.
     const pending=!entry||entry.detail!==detail;
     const fast=pending&&!entry&&quick>0&&!seen.has(c.key+':-1')&&(builds<=0||c.d>27);
     const requested=fast?-1:detail;
     const emptyKey=c.key+':'+requested;
     if(pending&&(builds>0||fast)&&!seen.has(emptyKey)){
       const geom=grassTile(c.i,c.j,requested,ground,blocked,crosses);
       if(fast)quick--;else builds--;
       const spent=performance.now()-begin;
       if(spent>(mobile?6:10))builds=0;
       if(spent>(mobile?9:13))quick=0;
       if(entry)free(entry.mesh);
       if(geom.p.length){
         entry={mesh:renderer.mesh(geom,geom.indices),vertices:geom.p.length/3,elements:geom.indices.length,detail:requested,frame};cache.set(c.key,entry);
       }else{cache.delete(c.key);seen.set(emptyKey,true);entry=null;}
     }
     if(entry){entry.frame=frame; queue.push([c,entry]);}
   }
   if(queue.length){
     gl.uniform2f(renderer.U.uMeadowWind,1,time);
     try{
       let vertices=0,elements=0;
       for(const [c,entry] of queue){
         if(vertices+entry.vertices>(mobile?428000:825000)||elements+entry.elements>(mobile?815000:1590000))continue;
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
