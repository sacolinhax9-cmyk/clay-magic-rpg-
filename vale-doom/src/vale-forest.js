import { blank,ellipsoid,tri,triCols } from './gl.js?v=vale-vivo2-fix1';
import {branch} from './scenery.js?v=vale-vivo2-fix1';
import {color,createRng} from './math.js';
import {VALE_AREAS,VALE_CAMP,VALE_LAKE,VALE_ROADS,valeIsForest,valeLakeRadius,valeRoadDistance,valeSetpieceReserved,clearingTurf} from './vale-layout.js?v=clareira98';

const treeColors=['244c36','2e623d','3d7542','477f46','55874b'];
const turf=['52712f','708943','6a863b','9f9d43','a78636'].map(color);
const roots=['323d20','464020','535025'].map(color);
const dirt=['8f6948','a07e53','ad905e'];
const rad=(x,z,a)=>Math.hypot(x-a.x,z-a.z);
export function makeValeForest(H,{skipLegacyGrass=false,collectTrees=false}={}){
 const {rand}=createRng(147109), bins=new Map(), shadows=new Map(), obstacles=[], pinePoints=[], cutObjects=[], treeSpots=[];
 const mesh=(x,z,kind)=>{
   const cell=kind+':'+Math.floor(x/32)+':'+Math.floor(z/32);
   if(!bins.has(cell))bins.set(cell,{x:32*(Math.floor(x/32)+.5),z:32*(Math.floor(z/32)+.5),kind,data:blank(),range:kind==='detail'?38:kind==='water'?67:93});
   return bins.get(cell).data;
 };
 const reserved=(x,z)=> !valeIsForest(x,z)||valeSetpieceReserved(x,z)||Math.max(Math.abs(x),Math.abs(z))>233;
 const slope=(x,z)=>Math.abs(H(x+1,z)-H(x-1,z))+Math.abs(H(x,z+1)-H(x,z-1));
 function pine(x,z,h){
  if(reserved(x,z)||valeRoadDistance(x,z)<6.4||rad(x,z,VALE_AREAS.core)<8.5||slope(x,z)>2.4)return;
  if(pinePoints.some(p=>Math.hypot(x-p[0],z-p[1])<3.15))return;
  pinePoints.push([x,z]);const obstacle=[x,z,.21+h*.032,'pine'];if(!collectTrees)obstacles.push(obstacle);
  const sx=x-h*.59,sz=z+h*.68,key=Math.floor(sx/10)+':'+Math.floor(sz/10);
  if(!shadows.has(key))shadows.set(key,[]);
  shadows.get(key).push([sx,sz,h]);
  const b=mesh(x,z,'canopy'),y=H(x,z),r=.18+h*.027,turn=rand()*6.283;
  const start=b.p.length/3;
  branch(b,[x,y-.28,z],[x+.13,y+h*.83,z],r,r*.40,'694d39',6);
  for(let l=0;l<6;l++){
   const level=l/5,base=.27+level*.57,spread=h*(.29-.22*level),hi=y+h*(base+.20-.08*level);
   const p=[],q=[],n=7,cent=[x+.12*level,y+h*base-.14,z];
   for(let j=0;j<n;j++){
    const a=turn+j*6.283/n+l*.63,u=spread*(.71+rand()*.39),k=y+h*base+(rand()-.5)*h*.09;
    p.push([x+u*Math.cos(a),k,z+u*Math.sin(a)]);
    q.push([x+u*.62*Math.cos(a+.17),k+h*.065,z+u*.62*Math.sin(a+.17)]);
   }
   for(let j=0;j<n;j++){
    const k=(j+1)%n,top=[x+.12,hi,z];
    tri(b,p[k],p[j],cent,color(treeColors[0]));
    tri(b,p[k],p[j],q[j],color(treeColors[(j+l)%3+1]));
    tri(b,q[k],p[k],q[j],color(treeColors[(j+l+1)%3+1]));
    tri(b,q[k],q[j],top,color(treeColors[(j+l)%4+1]));
   }
  }
  if(collectTrees){
   treeSpots.push({x,z,h,r:turn,radius:obstacle[2],kind:'pine',obstacle});
   for(const k of ['p','n','c','uv'])b[k].length=start*(k==='uv'?2:3);
  }else cutObjects.push({b,start,end:b.p.length/3,x,z,obstacle});
 }
 // Plant irregular rows along trails so the forest reads at walking height,
 // then fill broad intervals with small groves rather than uniform scatter.
 for(const road of VALE_ROADS){
  for(let i=2;i<road.length;i+=3){
   const [x,z]=road[i],[ax,az]=road[i-1],n=Math.hypot(x-ax,z-az)||1;
   for(const s of [1,-1]){
    const side=s*(7.25+rand()*4);
    pine(x+(z-az)/n*side,z-(x-ax)/n*side,6+rand()*5.4);
   }
  }
 }
 for(let z=-211;z<=218;z+=21)for(let x=-216;x<=216;x+=21){
  const px=x+(rand()-.5)*10,pz=z+(rand()-.5)*10;
  if(rand()>.13)pine(px,pz,5.8+rand()*6.5);
  if(rand()>.57)pine(px+4.4,pz-3.6,5.5+rand()*4);
 }
 function clump(x,z,n,tall){
  const b=skipLegacyGrass?null:mesh(x,z,'detail'),turn=rand()*6.283,base=roots[Math.floor(rand()*3)];
  for(let j=0;j<n;j++){
   const a=turn+j*2.39996,r=Math.sqrt(rand())*.62,h=(.12+rand()*.51)*tall,s=.035+rand()*.075;
   const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,dx=Math.cos(a),dz=Math.sin(a);
   const py=H(px,pz)+.018,tip=turf[Math.floor(rand()*5)];
   if(b)triCols(b,[px-dz*s,py,pz+dx*s],[px+dz*s,py,pz-dx*s],[px+dx*h*.55,py+h,pz+dz*h*.55],base,base,tip);
  }
 }
 for(let z=-220;z<=225;z+=3.2)for(let x=-220;x<=225;x+=3.2){
  const px=x+rand()*3.2,pz=z+rand()*3.2;
  if(reserved(px,pz)||slope(px,pz)>3.0||valeRoadDistance(px,pz)<4.2)continue;
  if(clearingTurf(px,pz)>.35)continue;
  const explore=rad(px,pz,VALE_AREAS.core)<42||rad(px,pz,VALE_AREAS.woods)<37;
  const patch=.5+.26*Math.sin(px*.16+pz*.14)+.23*Math.cos(pz*.29-px*.21);
  if(!explore&&rand()>.28+patch*.50)continue;
  clump(px,pz,explore?15:10,.64+patch*.63);
  if(explore&&patch>.42&&!reserved(px+1.1,pz+.7))clump(px+1.1,pz+.7,11,.87+patch*.41);
 }
 const {x,z}=VALE_CAMP,y=H(x,z), camp=mesh(x,z,'camp');
 // Built as cloth panels and liveable props, not a flat picture.
 function tent(px,pz){
  const start=camp.p.length/3,y=H(px,pz)-.08,A=[px-1.48,y,pz-1.72],B=[px+1.48,y,pz-1.72],C=[px-1.58,y,pz+1.62],D=[px+1.58,y,pz+1.62];
  const U=[px-.06,y+2.24,pz-1.72],V=[px-.06,y+2.1,pz+1.62];
  for(const [p,q,r,c] of [[A,U,V,'a6a66b'],[A,V,C,'949556'],[U,B,D,'b5ae6f'],[U,D,V,'a4a164'],[V,D,C,'72754d'],[A,B,U,'555b40']])
   tri(camp,p,q,r,color(c));
  branch(camp,[px-.07,y,pz-1.78],U,.06,.041,'69523a',5);
  branch(camp,[px-.07,y,pz+1.67],V,.06,.041,'69523a',5);
  const obstacle=[px,pz,1.48,'tent'];obstacles.push(obstacle);
  cutObjects.push({b:camp,start,end:camp.p.length/3,x:px,z:pz,obstacle,open:true});
 }
 tent(x-1.9,z-1.7);
 const fire={x:x+1.35,z:z+.82,y:H(x+1.35,z+.82)};
 for(let j=0;j<10;j++){
  const a=j*6.283/10;
  ellipsoid(camp,fire.x+.73*Math.cos(a),fire.y+.11,fire.z+.73*Math.sin(a),.21,.16,.18,j%2?'918976':'746e60',a,6,4);
 }
 for(let i=0;i<3;i++){
  const a=i*2.094,dx=Math.cos(a)*.51,dz=Math.sin(a)*.51;
  branch(camp,[fire.x+dx,fire.y+.1,fire.z+dz],[fire.x+.03,fire.y+.67,fire.z],.12,.085,'644330',6);
 }
 for(const [px,pz] of [[x+1.1,z+2.75],[x+3.05,z-1.02]]){
  const start=camp.p.length/3,h=H(px,pz);branch(camp,[px-.68,h+.15,pz],[px+.81,H(px+.81,pz)+.17,pz+.06],.21,.18,'765437',7);
  const obstacle=[px,pz,.44,'camp-log'];obstacles.push(obstacle);
  cutObjects.push({b:camp,start,end:camp.p.length/3,x:px,z:pz,obstacle});
 }
 const l=VALE_LAKE, water=mesh(l.x,l.z,'water');
 let ring=[];
 // Avoid gaps between color/physics by making the water slightly wider than
 // the submerged bed; surrounding land naturally occludes the outer edge.
 for(let j=0;j<42;j++){
  const a=j*6.283/42,r=1.17*(1+.07*Math.cos(3*a+.8)+.045*Math.sin(5*a));
  ring.push([l.x+l.rx*r*Math.cos(a),l.y,l.z+l.rz*r*Math.sin(a)]);
  const px=l.x+l.rx*(r+.15)*Math.cos(a),pz=l.z+l.rz*(r+.15)*Math.sin(a);
  if(j%3===0)ellipsoid(mesh(px,pz,'camp'),px,H(px,pz)+.06,pz,.46+rand()*.28,.23,.36+rand()*.22,j%2?'878e82':'a2a396',a,7,4);
 }
 for(let j=0;j<ring.length;j++)tri(water,[l.x,l.y,l.z],ring[(j+1)%ring.length],ring[j],color(j%4===0?'459f9f':'439c9f'));
 function canopyShade(x,z){
  const bx=Math.floor(x/10),bz=Math.floor(z/10);
  let shade=0;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
   for(const [sx,sz,h] of shadows.get((bx+i)+':'+(bz+j))??[]){
    const dx=x-sx,dz=z-sz;
    const u=(dx*.66-dz*.75)/(h*.95),v=(dx*.75+dz*.66)/(h*.26);
    const strength=Math.max(0,1-u*u-v*v);
    shade=Math.max(shade,strength*.48);
   }
  return shade;
 }
 return {chunks:[...bins.values()],obstacles,cutObjects,fire,pineCount:pinePoints.length,canopyShade,treeSpots};
}
