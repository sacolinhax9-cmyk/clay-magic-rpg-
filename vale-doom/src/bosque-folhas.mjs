import {partition} from './bosque-massinha.mjs?v=campo-permanente1';
import {grassMask} from './clareira-viva.mjs?v=campo-permanente1';

const clamp=(v)=>Math.min(1,Math.max(0,v));
const soft=(a,b,t)=>a+(b-a)*t;
const color=(a,b,t)=>a.map((v,i)=>soft(v,b[i],t));
const hash=(i,j,k)=>{
 let z=Math.imul(i+367,982451653)^Math.imul(j+619,375016001)^Math.imul(k+1,19491001);
 z=Math.imul(z^(z>>>15),1597334677);return ((z^(z>>>16))>>>0)/4294967296;
};
export function fieldHeight(H,divs){
 if(!divs)return H;
 const s=500/divs, heights=new Map();
 const sample=(i,j)=>{
   const key=i*8192+j;let h=heights.get(key);
   if(h===undefined){h=H(-250+i*s,-250+j*s);heights.set(key,h);}
   return h;
 };
 return (x,z)=>{
   const a=(x+250)/s,b=(z+250)/s,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
   const B=sample(i+1,j),C=sample(i,j+1);
   return u+v<=1 ? sample(i,j)*(1-u-v)+B*u+C*v : sample(i+1,j+1)*(u+v-1)+B*(1-v)+C*(1-u);
 };
}
export function sculptFieldTile(i,j,H,mask,shade,terrainDivs){
 const n=10,side=8/n,x0=i*8,z0=j*8,height=fieldHeight(H,terrainDivs);
 const p=[], c=[], uv=[], indices=[], far=[];
 const edges=[[0,x0,1],[0,x0+8,-1],[2,z0,1],[2,z0+8,-1]];
 const contains=([x,z])=>grassMask(x,z,H(x,z));
 const probes=[0,2,4,6,8], inside=probes.every(x=>probes.every(z=>contains([x0+x,z0+z])));
 const rocks=mask.overlapsRect(x0-.8,z0-.8,x0+8.8,z0+8.8,.045);
 let trim=false, clip=[];
 function add(v){
  const ix=p.length/3;p.push(v.x,v.y,v.z);c.push(...v.c);uv.push(v.u,v.w);return ix;
 }
 function packPoly(a,b,c,ds,farOnly=false){
  let poly=[a,b,c];
  for(const [axis,edge,sign] of clip){
   const key=axis===0?'x':'z',curr=poly;poly=[];
   for(let l=0;l<curr.length;l++){
    const a=curr[l],b=curr[(l+1)%curr.length],u=(a[key]-edge)*sign,v=(b[key]-edge)*sign;
    if(u>=0)poly.push(a);
    if((u>=0)!==(v>=0)){
     const t=u/(u-v);
     poly.push({x:soft(a.x,b.x,t),y:soft(a.y,b.y,t),z:soft(a.z,b.z,t),c:color(a.c,b.c,t),u:soft(a.u,b.u,t),w:soft(a.w,b.w,t)});
    }
   }
  }
  if(poly.length<3)return;
  if(!inside&&poly.some(v=>!contains([v.x,v.z])))return;
  if(trim&&(poly.some(v=>mask.blocked(v.x,v.z,.027))||poly.some((v,l)=>{
    const u=poly[(l+1)%poly.length];return mask.crosses(v.x,v.z,u.x,u.z,.027);
  })))return;
  const v=poly.map(add);
  for(let j=1;j<v.length-1;j++){if(!farOnly)indices.push(v[0],v[j],v[j+1]);if(ds)far.push(v[0],v[j],v[j+1]);}
 }
 function blade(vertices,triangles,distant,floor=false){
  if(trim||clip.length||!inside){
   for(let q=0;q<triangles.length;q+=3)packPoly(...triangles.slice(q,q+3).map(v=>vertices[v]),distant?.includes(q));
   if(floor)packPoly(vertices[0],vertices[1],vertices[3],true,true);
   return;
  }
  const a=vertices.map(add);
  for(const i of triangles)indices.push(a[i]);
  if(distant)for(const t of distant)far.push(a[triangles[t]],a[triangles[t+1]],a[triangles[t+2]]);
  if(floor)far.push(a[0],a[1],a[3]);
 }
 for(let a=-2;a<n+2;a++)for(let b=-2;b<n+2;b++){
  const ia=i*n+a,ib=j*n+b,{center,polygon}=partition(ia,ib);
  const x=center[0]*side,z=center[1]*side;
  const box=polygon.map(([u,v])=>[x+u*side,z+v*side]);
  clip=edges.filter(([axis,value,k])=>box.some(v=>(v[axis===0?0:1]-value)*k<0));
  if(clip.some(([axis,value,k])=>box.every(v=>(v[axis===0?0:1]-value)*k<=0)))continue;
  if(!inside&&!contains([x,z]))continue;
  trim=rocks&&mask.overlapsRect(x-1.5*side,z-1.5*side,x+1.5*side,z+1.5*side,.04);
  if(trim&&mask.blocked(x,z)&&box.every(v=>mask.blocked(...v)))continue;
  const sunny=shade(x,z);
  const gold=clamp(.38+Math.sin(x*.37+z*.19)*.33+Math.sin(z*.38-x*.29)*.17);
  const teal=clamp(.52+.37*Math.cos(z*.24-x*.28));
  const dark=color(color([.230,.346,.101],[.115,.336,.192],teal),[.346,.341,.133],gold);
  const tip=color(color([.62,.74,.24],[.36,.66,.31],teal),[.81,.743,.28],gold*.86);
  const shadow=color(dark,[.115,.22,.15],(1-sunny)*.9);
  for(let k=0;k<box.length;k++){
   const A=box[k],B=box[(k+1)%box.length],r=hash(ia,ib,k);
   if(Math.hypot(A[0]-B[0],A[1]-B[1])<side*.045)continue;
   const pt=(rho,lambda,h,c,u,w)=>{
    const px=soft(x,soft(A[0],B[0],lambda),rho),pz=soft(z,soft(A[1],B[1],lambda),rho);
    return {x:px,y:height(px,pz)+h,z:pz,c,u,w};
   };
   // Low, matte foliage, in the shadow of the upright grass. No outline on
   // its seams: the raised blade is what defines each visible stroke.
   const low=color(shadow,tip,.26+.18*r),toe=color(shadow,tip,.09);
   blade([pt(.004,.48,.012,shadow,.5,0),pt(.996,.002,.034,toe,.5,.005),
          pt(.69,.46,.063+r*.033,low,.5,.06),pt(.997,.998,.035,toe,.5,.005)],
         [0,1,2, 0,2,3, 1,3,2],null,true);
   // Bend two blades in separate angular lanes; vary heights without
   // allowing their ribbons to wander through one another.
   for(let k2=0;k2<2;k2++){
    const q=hash(ia,ib,k*3+k2+21);
    const lane=k2===0?.25:.72, offset=(q-.5)*.12;
    const root=.16+.25*q+(k2?.14:0), mid=Math.min(.88,root+.20+.055*r), end=Math.min(.985,mid+.19+.07*q);
    const h=(k2?.095:.146)+q*(k2?.087:.107), width=.064+.048*r;
    const hi=color(shadow,tip,.7+.28*q),lit=color(hi,[.91,.90,.48],.18*r);
    blade([pt(root,lane-width*.30,-.011,shadow,0,0),pt(root,lane+width*.30,-.011,shadow,1,0),
      pt(mid,lane+offset-width,h*.76,hi,0,.57),pt(mid,lane+offset,h*.81,lit,.5,.63),pt(mid,lane+offset+width,h*.76,hi,1,.57),
      pt(end,lane+offset*1.7,h,lit,.5,1)],
      [0,1,3, 0,3,2, 1,4,3, 2,3,5, 3,4,5],k2===0&&q>.43?[3,9]:null);
   }
  }
 }
 return {p,c,uv,indices,far};
}
