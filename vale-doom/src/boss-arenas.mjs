import {VALE_AREAS,VALE_ROADS,valeRegionId} from './vale-layout.js?v=clareira98';
import {blank,tri,ellipsoid} from './gl.js?v=vale-vivo2-fix1';
import {color} from './math.js';

const TAU=Math.PI*2, rad=(a,b)=>Math.atan2(b,a);
const rink=VALE_ROADS[0].at(-1);
export const ARENAS={
 arena:{name:'Coroa do Titã',style:'Megálitos, cobre e pedra talhada',entry:1.29,sides:10,palette:['5f5148','98816a','dcb877','f0ac64']},
 ruins:{name:'Observatório dos Selos',style:'Arcos de ametista e uma rosa rúnica',entry:2.75,sides:8,palette:['39324e','72638c','b6a1e9','eac6ff']},
 swamp:{name:'Catedral de Micélio',style:'Cogumelos gigantes e luz de esporos',entry:.99,sides:14,palette:['1e453d','477e65','91e0b2','e7f6a0']},
 desert:{name:'Templo do Arenito',style:'Obeliscos, degraus e um sol gravado no piso',entry:2.52,sides:12,palette:['815241','bc8954','f2c887','fdde9b']},
 porcelain:{name:'Coroa de Porcelana',style:'Pétalas de gelo sobre o pico nevado',entry:rad(...rink),sides:12,palette:['3e6885','88bdd5','d8f5fc','9ae6ff']},
 furnace:{name:'Coração da Fornalha',style:'Basalto e veios de lava entre as placas',entry:2.29,sides:8,palette:['342a34','665256','d36b45','ffd079']},
 abyss:{name:'Anel Quebrado',style:'Fragmentos de obsidiana e constelações violetas',entry:3.35,sides:9,palette:['2f2543','53457a','a38cf4','e8cbff']},
};
export function layoutArena(id){
 const a=VALE_AREAS[id],p=ARENAS[id];if(!p||!a)return null;
 const r=a.r-1.05;
 const slots=Array.from({length:p.sides},(_,i)=>p.entry+i*TAU/p.sides)
 .filter(t=>Math.abs(Math.atan2(Math.sin(t-p.entry),Math.cos(t-p.entry)))>.49)
 .map((angle,index)=>({angle,index,x:a.x+Math.cos(angle)*r*.87,z:a.z+Math.sin(angle)*r*.87}));
 return {...a,...p,r,slots,id};
}
function mix(a,b,t){return a.map((v,i)=>v+(b[i]-v)*t)}
const p3=(x,y,z)=>[x,y,z];
const up=[0,1,0];
function face(b,a,c,d,e,col){tri(b,a,c,d,col);tri(b,a,d,e,col);}
function ring(a,b,r0,r1,y,n,offset,c,alternate=null){
 const P=(r,t)=>[a.x+Math.cos(t)*r,a.y+y,a.z+Math.sin(t)*r];
 for(let i=0;i<n;i++){
  const t=offset+i*TAU/n,u=t+TAU/n,v=alternate&&i%2?alternate:c;
  const A=P(r0,t),B=P(r0,u),C=P(r1,u),D=P(r1,t);
  tri(b,A,B,C,v,up,up,up);tri(b,A,C,D,v,up,up,up);
 }
}
function prism(b,x,y,z,r0,r1,h,n,turn,col,leanX=0,leanZ=0){
 const P=(r,t,top)=>[x+Math.cos(t)*r+(top?leanX:0),y+(top?h:0),z+Math.sin(t)*r+(top?leanZ:0)];
 const tints=[.75,.89,1,.91];
 for(let i=0;i<n;i++){
  const t=turn+i*TAU/n,u=t+TAU/n,A=P(r0,t,false),B=P(r0,u,false),C=P(r1,u,true),D=P(r1,t,true);
  const v=col.map(k=>k*tints[i%4]);face(b,B,A,D,C,v);
  if(r1>.0001)tri(b,[x+leanX,y+h,z+leanZ],C,D,col,up,up,up);
 }
}
function band(b,x,y,z,len,width,theta,col){
 const c=Math.cos(theta),s=Math.sin(theta),L=len/2;
 const P=(t,k)=>[x+t*c-k*s,y,z+t*s+k*c];
 const h=width/2;tri(b,P(-L,h),P(L,h),P(L,-h),col,up,up,up);
 tri(b,P(-L,h),P(L,-h),P(-L,-h),col,up,up,up);
}
function support(b,x,z,h,w,y,c,turn){
 prism(b,x,y,z,w*1.34,w*1.03,h*.17,5,turn,c);
 prism(b,x,y+h*.17,z,w,w*.80,h*.74,5,turn,c);
 prism(b,x,y+h*.91,z,w*.81,w*1.12,h*.09,5,turn,c);
}
export function buildArena(id,H){
 const a=layoutArena(id);if(!a)return null;
 const b=blank(), e=blank(),R=a.r,[dark,body,edge,light]=a.palette.map(color);
 ring(a,b,0,R*.97,.08,a.sides*2,a.entry,dark,mix(dark,body,.29));
 ring(a,b,R*.70,R*.815,.093,a.sides*2,a.entry,body,mix(dark,body,.73));
 ring(a,e,R*.785,R*.799,.107,a.sides*2,a.entry,edge);
 ring(a,e,R*.222,R*.242,.103,id==='desert'?16:Math.max(6,a.sides),a.entry,edge);
 // Set inlay into the floor, not raised obstacles across the fighting space.
 switch(id){
  case 'arena':
   for(let i=0;i<8;i++)band(e,a.x,a.y+.106,a.z,R*1.35,.085,a.entry+i*Math.PI/8,edge);
   break;
  case 'ruins':
   ring(a,e,R*.50,R*.514,.105,8,a.entry,edge);
   ring(a,e,R*.50,R*.514,.106,8,a.entry+TAU/16,light);
   for(let i=0;i<8;i++){const t=a.entry+i*TAU/8;band(e,a.x+R*.64*Math.cos(t),a.y+.11,a.z+R*.64*Math.sin(t),R*.16,.18,t,light);}
   break;
  case 'swamp':
   for(let i=0;i<9;i++){const t=a.entry+i*TAU/9;
    for(let k=0;k<4;k++){
     const v=.27+.113*k,A=t+.13*k;
     band(e,a.x+R*v*Math.cos(A),a.y+.109,a.z+R*v*Math.sin(A),R*.13,.11,A+.31,edge);
    }}
   break;
  case 'desert':
   for(let i=0;i<16;i++){const t=a.entry+i*TAU/16;band(e,a.x+R*.47*Math.cos(t),a.y+.11,a.z+R*.47*Math.sin(t),R*.39,i%2?.09:.21,t,edge);}
   break;
  case 'porcelain':
   for(let i=0;i<6;i++){const t=a.entry+i*TAU/6,c=Math.cos(t),s=Math.sin(t);
    band(e,a.x+c*R*.39,a.y+.11,a.z+s*R*.39,R*.49,.15,t,light);
    for(const j of [-1,1])for(const k of [.48,.60]){band(e,a.x+c*R*k-j*s*.44,a.y+.112,a.z+s*R*k+j*c*.44,R*.14,.10,t+j*.79,edge);}
   }
   break;
  case 'furnace':
   for(let i=0;i<8;i++){const t=a.entry+i*TAU/8;
    for(let j=0;j<3;j++){const u=t+(j%2)*.056,k=.38+j*.138;
     band(e,a.x+R*k*Math.cos(u),a.y+.112,a.z+R*k*Math.sin(u),R*.165,.16,u+(j%2?.27:-.27),j===0?light:edge);
    }}
   break;
  case 'abyss':
   ring(a,e,R*.35,R*.365,.105,11,a.entry,edge);
   ring(a,e,R*.53,R*.537,.104,17,a.entry*.6,body);
   for(let i=0;i<19;i++){
    const t=i*2.39996,r=R*(.27+(i%8)*.059);
    band(e,a.x+r*Math.cos(t),a.y+.11,a.z+r*Math.sin(t),.29+(i%3)*.12,.20,t,light);
   }
   break;
 }
 const floor={body:b.p.length/3,edge:e.p.length/3},pieces=[];
 for(const q of a.slots){
  const startB=b.p.length/3,startE=e.p.length/3;
  const {x,z,angle:t,index:i}=q,y=H(x,z),dx=Math.cos(t),dz=Math.sin(t);
  const pillar=()=>support(b,x,z,3.0+1.15*(i%3),.57,y,body,t);
  if(id==='arena'){
   const h=2.8+(i%3)*.65;pillar();
   prism(b,x,y+h+.11,z,1.02,.81,.47,5,t,dark);
   band(e,x+dx*.85,y+.07,z+dz*.85,2.1,.20,t+.65,edge);
  }else if(id==='ruins'){
   // Sweep a stepped arch, with two piers on the rim.
   const W=1.18,h=2.55+(i%2)*.45;
   for(const sign of [-1,1])support(b,x-sign*dz*W,z+sign*dx*W,h,.34,y,body,t);
   for(let j=0;j<10;j++){const q0=j*Math.PI/10,q1=(j+1)*Math.PI/10;
    for(const k of [-1,1]){
     const P=(a,r)=>p3(x+dx*k*.20+dz*Math.cos(a)*r,y+h+Math.sin(a)*r,z+dz*k*.20-dx*Math.cos(a)*r);
     face(b,P(q0,.95),P(q0,1.34),P(q1,1.34),P(q1,.95),j%2?edge:body);
    }
   }
   prism(e,x,y+h+1.40,z,.27,0,.59,4,t,light);
  }else if(id==='swamp'){
   const h=1.9+(i%4)*.66,s=1.13+(i%3)*.39;
   prism(b,x,y,z,.54,.37,h,7,t,mix(body,edge,.26),-dx*.27,-dz*.27);
   const X=x-dx*.27,Z=z-dz*.27;
   ellipsoid(b,X,y+h,Z,s,.46,s,body,t,9,5,.08);
   ellipsoid(b,X,y+h+.23,Z,s*.95,.65,s*.95,i%2?edge:mix(body,edge,.63),t,9,5,.07);
   for(let j=0;j<5;j++){const u=t+j*TAU/5;
     ellipsoid(e,X+Math.cos(u)*s*.54,y+h+.71,Z+Math.sin(u)*s*.54,.15,.085,.15,light,u,6,3);
   }
  }else if(id==='desert'){
   if(i%2===0){
    prism(b,x,y,z,1.10,.83,.40,4,Math.PI/4,body);
    prism(b,x,y+.4,z,.71,.50,4.25,4,Math.PI/4,body);
    prism(e,x,y+4.65,z,.50,.04,.95,4,Math.PI/4,edge);
   }else for(let j=0;j<3;j++)prism(b,x,y+j*.50,z,1.28-j*.30,1.28-j*.30,.50,4,Math.PI/4,j%2?body:dark);
  }else if(id==='porcelain'){
   const h=3.4+(i%3)*.61;
   prism(b,x,y,z,.95,.70,h*.63,5,t,body,-dx*.40,-dz*.40);
   prism(b,x-dx*.40,y+h*.63,z-dz*.40,.70,.04,h*.37,5,t,edge,-dx*.51,-dz*.51);
   prism(e,x+dz*.71,y,z-dx*.71,.36,.02,h*.54,5,t,light,-dx*.5,-dz*.5);
  }else if(id==='furnace'){
   const h=1.65+(i%3)*.58;
   prism(b,x,y,z,1.13,.97,.32,6,t,dark);
   prism(b,x,y+.32,z,.88,.72,h,6,t,body);
   prism(e,x,y+h+.33,z,.67,.66,.092,6,t,edge);
   prism(e,x,y+h+.45,z,.40,0,.64,6,t,light);
  }else{
   const h=2.65+(i%3)*.55,alt=i%2*.46;
   prism(b,x,y,z,.85,.61,.28,6,t,dark);
   prism(b,x,y+.53+alt,z,.09,.66,h*.46,5,t,body,-dx*.21,-dz*.21);
   prism(b,x-dx*.21,y+.53+alt+h*.46,z-dz*.21,.66,.03,h*.57,5,t,edge,-dx*.54,-dz*.54);
   prism(e,x-dx*.31,y+1.0+alt,z-dz*.31,.21,0,.58,4,t,light);
  }
  const stops=id==='ruins'?[[-dz*1.18,dx*1.18,.46],[dz*1.18,-dx*1.18,.46]]:
   [[0,0,{arena:.89,swamp:.54,desert:1.03,porcelain:.9,furnace:.98,abyss:.71}[id]]];
  pieces.push({x,z,stops,body:[startB,b.p.length/3],edge:[startE,e.p.length/3]});
 }
 return {a,b,e,floor,pieces};
}
