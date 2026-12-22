import {valeIsForest} from './vale-layout.js?v=clareira98';
const SOLID={tree:.085,pine:.09,twisted:.10,dead:.10,rock:.31};
const FOLHA=new Set(['tree','pine','twisted','dead']);
export function isLegacyTree(q){return FOLHA.has(q.m.kind);}
export function isBosqueTreePlacement(q){return isLegacyTree(q)&&valeIsForest(q.x,q.z);}
export function makeBosqueTreePositions(factory,forest,placements,height){
 const rocks=placements.filter(q=>q.m.kind==='rock');
 const sites=[...forest.treeSpots,...placements.filter(isBosqueTreePlacement).map(q=>({...q,radius:q.h*(SOLID[q.m.kind]??.09),kind:q.m.kind}))];
 return factory.place(sites,height,{blocked:(x,z,r)=>rocks.some(q=>(q.x-x)**2+(q.z-z)**2<(r+.60*q.h)**2)});
}
function hull(points){
 const p=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]),run=arr=>{const v=[];
  for(const q of arr){while(v.length>1){const [a,b]=v.slice(-2);if((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0])>0)break;v.pop();}v.push(q);}
  v.pop();return v;
 };
 return run(p).concat(run(p.reverse()));
}
export function addTrunkFootprint(site,factory,obstacle){
 const v=factory.variants[site.variant],m=site.mtx,points=[];
 // Exact near trunk geometry, clipped to the height of a nearby blade.
 const roof=.73/site.h,msh=v.detail[0][0],P=msh.data.p,I=msh.indices;
 const add=(x,z)=>points.push([m[12]+m[0]*x+m[8]*z,m[14]+m[2]*x+m[10]*z]);
 for(let i=0;i<I.length;i+=3){
  for(let j=0;j<3;j++){
   const k=I[i+j]*3,l=I[i+(j+1)%3]*3,a=P[k+1],b=P[l+1];
   if(a<=roof)add(P[k],P[k+2]);
   if((a<roof)!==(b<roof)){const t=(roof-a)/(b-a);add(P[k]+(P[l]-P[k])*t,P[k+2]+(P[l+2]-P[k+2])*t);}
  }
 }
 const poly=hull(points);
 if(poly.length>=3)obstacle.plantHull=poly;
 return obstacle;
}
export function grassSolidFootprints(obstacles){
 return obstacles.filter(o=>['tree','pine','twisted','dead','rock','camp-log','arena'].includes(o[3]))
  .map(o=>{const [x,z,r,kind]=o,poly=o.plantHull;
   const bound=poly?Math.max(...poly.map(([u,v])=>Math.hypot(u-x,v-z)))+.12:kind==='rock'?(r/.31)*.949+.12:r*1.15+.17;
   return [x,z,bound,poly];
  });
}
export function legacyObstacleList(placements){return placements.flatMap(q=>SOLID[q.m.kind]?[[q.x,q.z,q.h*SOLID[q.m.kind],q.m.kind]]:[]);}
