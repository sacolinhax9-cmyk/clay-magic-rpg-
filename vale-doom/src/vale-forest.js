import { blank,ellipsoid,tri } from './gl.js';
import {branch} from './scenery.js';
import {color,createRng} from './math.js';
import {VALE_AREAS,VALE_CAMP,VALE_LAKE,VALE_ROADS,woodlandFieldMask,valeRoadDistance,valeSetpieceReserved} from './vale-layout.js?v=folhas-3d';

const rad=(x,z,a)=>Math.hypot(x-a.x,z-a.z);
export function woodlandPine(b,x,y,z,h,turn,variant=0){
  const r=.18+h*.027;
  branch(b,[x,y-.28,z],[x+.13,y+h*.83,z],r,r*.40,'694d39',6);
  // Continuous sculpted silhouette: each scalloped bough connects to the
  // next at its shoulder, rather than leaving floating cone sections.
  const shape=[[.29,.055],[.27,.22],[.30,.31],[.42,.24],[.49,.16],
    [.44,.255],[.59,.19],[.64,.13],[.58,.189],[.73,.133],[.78,.087],
    [.73,.13],[.88,.069],[.98,.012],[1.01,.001]];
  const sides=9,phase=turn;
  const rows=shape.map(([level,spread],k)=>Array.from({length:sides},(_,j)=>{
    const a=phase+j*Math.PI*2/sides;
    const lobe=1+.12*Math.sin(j*3.91+phase)+.12*Math.cos(j*2.77+k*.39);
    const tip=Math.max(0,Math.sin(j*2.79+phase+k*.73));
    const r=h*spread*lobe;
    return [x+.13*level+r*Math.cos(a),y+h*(level-tip*(k%3===2?.045:.019)),z+r*Math.sin(a)];
  }));
  const shades=[
   ['57613f','687747','819049','929c4f','ad9a4e','bdab65'],
   ['516a39','677c3e','7d873e','a0964a','aaa34f','b7a95e'],
   ['62663d','7b7e42','928544','aa934d','c59b56','cfaa63'],
   ['52654b','6b7c4c','859953','9b9f56','abb15e','b7af6b'],
   ['656b38','777d3f','91914a','a79a4a','b6a254','c0b066'],
  ];
  const shade=shades[variant%shades.length].map(color);
  for(let k=1;k<rows.length;k++)for(let j=0;j<sides;j++){
   const next=(j+1)%sides,highlight=Math.round(1.1*Math.sin(j*.63+phase)+.55*Math.cos(k*.72));
   const lower=shape[k][0]<shape[k-1][0],c=shade[Math.min(5,Math.max(0,(lower?1:3)+highlight+(k>=11?1:0)))];
   tri(b,rows[k-1][j],rows[k][j],rows[k-1][next],c);
   tri(b,rows[k][j],rows[k][next],rows[k-1][next],c);
  }
  for(let j=0;j<sides;j++){
    const next=(j+1)%sides,last=rows.at(-1);
    tri(b,rows[0][j],[x,y+h*.29,z],rows[0][next],shade[0]);
    tri(b,last[j],last[next],[x+.13,y+h*1.018,z],shade[4]);
  }
}
export function makeValeForest(H){
 const {rand}=createRng(147109), bins=new Map(), shadows=new Map(), obstacles=[], pinePoints=[], cutObjects=[], stoneMeshes=[];
 const mesh=(x,z,kind)=>{
   const cell=kind+':'+Math.floor(x/32)+':'+Math.floor(z/32);
   if(!bins.has(cell))bins.set(cell,{x:32*(Math.floor(x/32)+.5),z:32*(Math.floor(z/32)+.5),kind,data:blank(),range:kind==='detail'?38:kind==='water'?67:93});
   return bins.get(cell).data;
 };
 const reserved=(x,z)=> !woodlandFieldMask(x,z,H(x,z))||valeSetpieceReserved(x,z)||Math.max(Math.abs(x),Math.abs(z))>233;
 const slope=(x,z)=>Math.abs(H(x+1,z)-H(x-1,z))+Math.abs(H(x,z+1)-H(x,z-1));
 function pine(x,z,h){
  if(reserved(x,z)||valeRoadDistance(x,z)<6.4||rad(x,z,VALE_AREAS.core)<8.5||slope(x,z)>2.4)return;
  if(pinePoints.some(p=>Math.hypot(x-p[0],z-p[1])<3.15))return;
  pinePoints.push([x,z]);const obstacle=[x,z,.21+h*.032,'pine'];obstacles.push(obstacle);
  const sx=x-h*.59,sz=z+h*.68,key=Math.floor(sx/10)+':'+Math.floor(sz/10);
  if(!shadows.has(key))shadows.set(key,[]);
  shadows.get(key).push([sx,sz,h]);
  const b=mesh(x,z,'canopy'),y=H(x,z),turn=rand()*6.283;
  const start=b.p.length/3;
  woodlandPine(b,x,y,z,h,turn,Math.round(h*10)%5);
  for(let i=0;i<84;i++)rand(); // preserve unchanged prop placement RNG
  cutObjects.push({b,start,end:b.p.length/3,x,z,obstacle});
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
  const a=j*6.283/10, start=camp.p.length/3;
  ellipsoid(camp,fire.x+.73*Math.cos(a),fire.y+.11,fire.z+.73*Math.sin(a),.21,.16,.18,j%2?'918976':'746e60',a,6,4);
  stoneMeshes.push({data:camp,start,end:camp.p.length/3});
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
  if(j%3===0){
   const data=mesh(px,pz,'camp'),start=data.p.length/3;
   ellipsoid(data,px,H(px,pz)+.06,pz,.46+rand()*.28,.23,.36+rand()*.22,j%2?'878e82':'a2a396',a,7,4);
   stoneMeshes.push({data,start,end:data.p.length/3});
  }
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
 return {chunks:[...bins.values()],obstacles,cutObjects,stoneMeshes,fire,pineCount:pinePoints.length,canopyShade};
}
