import { crystal,ellipsoid,vertex } from './gl.js?v=vale-vivo2-fix1';
import { branch } from './scenery.js?v=vale-vivo2-fix1';
import { VALE_AREAS,valeRoadDistance,valeReserved } from './vale-layout.js?v=pizza02';

const COLORS={
 core:['60784a','8fbf55','f6ce71'],woods:['4d3c33','376447','a4d76c'],
 arena:['784b3d','b08361','efae63'],ruins:['504762','807793','b9a7f3'],
 ridge:['864a3e','d08d56','f7cb94'],swamp:['344d49','278d79','a5e5b5'],
 desert:['a35b39','d39552','f6d087'],porcelain:['446f91','87bedc','e4f5f8'],
 furnace:['352831','654552','ff8643'],abyss:['35264d','624987','d5a1ff']
};
const angles={core:.22,woods:2.5,arena:3.1,ruins:5.0,ridge:1.1,swamp:2.4,desert:5.8,porcelain:4.1,furnace:4.4,abyss:1.2};

export function valeScenicSites(H){
 const result=[];
 for(const [id,a] of Object.entries(VALE_AREAS)){
  const chosen=[];
  for(let k=0;k<24&&chosen.length<2;k++){
   const t=angles[id]+k*2.39996,r=a.r+14+k%4*2.6;
   const x=a.x+Math.cos(t)*r,z=a.z+Math.sin(t)*r;
   if(Math.max(Math.abs(x),Math.abs(z))>222||valeReserved(x,z)||valeRoadDistance(x,z)<12||
      Object.values(VALE_AREAS).some(n=>Math.hypot(n.x-x,n.z-z)<n.r+9)||
      chosen.some(n=>Math.hypot(n.x-x,n.z-z)<16))continue;
   chosen.push({x,z});
   const treeSpots=(id==='core'||id==='woods')?[[-3,.8,id==='core'?4.2:6.5],[2,-1.8,id==='core'?3.4:5.6]].map(([u,w,h],i)=>({x:x+Math.cos(t)*u-Math.sin(t)*w,z:z+Math.sin(t)*u+Math.cos(t)*w,h,r:t+i*.72,radius:h*.09,kind:'tree'})):[];
   result.push({id,x,z,range:105,treeSpots,build:b=>sculpt(b,id,x,H(x,z),z,t,H)});
  }
 }
 return result;
}
function sculpt(b,id,x,y,z,t,H){
 const [dark,mid,light]=COLORS[id], s=Math.sin(t),c=Math.cos(t);
 const P=(u,v,w=0)=>[x+c*u-s*w,y+v,z+s*u+c*w];
 const pill=(u,v,w,a,d,e,col)=>ellipsoid(b,...P(u,v,w),a,d,e,col,-t,10,5,.065);
 const stem=(a,d,r0,r1,col,n=9)=>branch(b,P(...a),P(...d),r0,r1,col,n);
 const gem=(u,v,w,r,col)=>crystal(b,...P(u,v,w),r,col);
 const column=(u,h,r,w=0,col=mid)=>{
   const [px,,pz]=P(u,0,w),h0=H(px,pz)-y;
   pill(u,h0+.28,w,r*1.36,.63,r*1.22,dark);
   stem([u,h0-.65,w],[u+.22,h0+h,w],r,r*.74,col,8);
   pill(u+.22,h0+h,w,r*.82,.23,r*.80,light);
   return h0+h;
 };
 switch(id){
 case 'core': case 'woods':
   // Real catalogue models replace these legacy sculpted sphere trees;
   // their original anchors are exposed above as treeSpots. Low decorative
   // bushes remain part of the scenic site and keep their original design.
   for(let j=0;j<5;j++)pill(-3+j*1.4,.37,2.8,.81,.47,.74,j%2?mid:light);
   break;
 case 'arena': case 'ruins': {
   const a=column(-3.3,id==='arena'?5.8:6.5,.92),d=column(3.3,id==='arena'?6.2:4.6,.86);
   if(id==='arena'){
    stem([-3.3,a,0],[.2,(a+d)*.5+.65,0],.75,.82,dark);
    stem([.2,(a+d)*.5+.65,0],[3.3,d,0],.82,.72,mid);
    pill(.2,(a+d)*.5+.9,0,1.1,.7,.8,light);
   }else{
    gem(-3.3,a+.4,0,.74,light);gem(3.3,d+.35,0,.53,light);
    for(let j=0;j<4;j++)pill(-2+j*1.5,.34,-2,1.1,.38,.8,dark);
   }
   break;
 }
 case 'ridge': case 'swamp':
   for(const [u,w,k] of [[0,0,1],[-3.25,1,.57],[3.05,1.55,.67],[-1,-3,.34]]){
    const [px,,pz]=P(u,0,w),o=H(px,pz)-y;
    const h=(id==='swamp'?5.6:4.7)*k;
    stem([u,o-.45,w],[u+.46*k,o+h,w],.51*k,.28*k,dark,10);
    pill(u+.46*k,o+h,w,2.3*k,.40*k,1.95*k,light);
    pill(u+.46*k,o+h+.52*k,w,2.55*k,1.02*k,2.12*k,mid);
    for(let j=0;j<4;j++)pill(u+.46*k+Math.cos(j*1.57)*1.35*k,o+h+1.28*k,w+Math.sin(j*1.57)*1.1*k,.29*k,.09*k,.23*k,light);
   }
   if(id==='swamp')for(let j=0;j<9;j++){
    const u=-4+j,w=3.5+.5*Math.cos(j);
    const [px,,pz]=P(u,0,w),o=H(px,pz)-y;
    stem([u,o,w],[u+.4,o+1.05+j%3*.34,w],.055,.025,mid,5);
    pill(u+.4,o+1.1+j%3*.34,w,.13,.28,.13,light);
   }
   break;
 case 'desert':
   for(const [u,w,h] of [[-2,.4,5.6],[2.5,-.6,4.3],[5,1,2.65]]){
    const [px,,pz]=P(u,0,w),o=H(px,pz)-y;
    for(let j=0;j<6;j++)pill(u+.23*j,o+j*h/5.1,w,(2.28-j*.23),.76,(1.74-j*.17),[dark,mid,light,mid,dark,light][j]);
   }
   break;
 case 'porcelain':
 case 'abyss':
   for(const [u,w,h] of [[-3,.5,3.1],[0,-.7,4.55],[3,1,2.65]]){
    const [px,,pz]=P(u,0,w),o=H(px,pz)-y;
    pill(u,o+.32,w,2.0,.84,1.68,dark);
    if(id==='porcelain'){
     stem([u,o-.4,w],[u+.65,o+h,w],.82,.36,mid,6);
     gem(u+.65,o+h,w,1.03,light);gem(u-.85,o+1.04,w,.73,light);
     pill(u,o+.64,w,1.72,.37,1.54,light);
    }else{
     stem([u,o-.5,w],[u+.42,o+h,w],.69,.43,dark,6);
     pill(u+.3,o+h*.68,w,.76,.17,.69,mid);
     gem(u+.42,o+h+.66,w,1.23,light);
    }
   }
   break;
 case 'furnace':
   for(let j=0;j<8;j++){
    const u=-4.6+j*1.22,w=.85*Math.cos(j*1.7),h=2.5+4.2*Math.exp(-((j-3)**2)/5);
    column(u,h,.62,w,j%2?dark:mid);
   }
   // Conform the solid, hot-colored clay ribbon to the existing terrain.
   for(let j=0;j<10;j++){
    const point=(k,side)=>{
     const [xx,,zz]=P(-4+k*.85,0,2.6+Math.sin(k*.62)*.65+side*.28);
     return [xx,H(xx,zz)+.13,zz];
    };
    const q=[point(j,-1),point(j,1),point(j+1,-1),point(j+1,1)];
    for(const k of [0,1,2,2,1,3])vertex(b,q[k],[0,1,0],[1,.38+j*.022,.07],[0,0]);
   }
   break;
 }
}
