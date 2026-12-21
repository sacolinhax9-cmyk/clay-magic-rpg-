// Original meshes for the Clareira Solar lab. References: Penn State turfgrass
// anatomy (leaves from a crown), GDC Ghost of Tsushima (individual animated
// geometry), EZ-Tree (hierarchical branching) and Aardman model making
// (blended and pressed clay). No external art or dependency.
const PI=Math.PI, TAU=2*PI, {sin,cos,abs,pow,imul,hypot}=Math;
const sat=x=>Math.max(0,Math.min(1,x));
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>a.length===3?[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]:[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
const mul=(a,s)=>a.length===3?[a[0]*s,a[1]*s,a[2]*s]:[a[0]*s,a[1]*s];
const tone=(a,s)=>[sat(a[0]*s),sat(a[1]*s),sat(a[2]*s)];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), unit=a=>mul(a,1/(hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const L=unit([-.63,.61,.58]);
const hash=(x,z,salt=0)=>{
 let h=imul(x+0x54c953,0x9e3779b1)^imul(z-0x586a7d,0x85ebca77)^imul(salt+1,0xc2b2ae3d);
 h=imul(h^(h>>>16),0x7feb352d);h=imul(h^(h>>>15),0x846ca68b);return ((h^(h>>>16))>>>0)/4294967296;
};
export const grassGrid=(quality,accelerated)=>{
 if(typeof quality==='boolean')quality=quality?2:1;
 return (accelerated?[13,23,40]:[11,17,31])[quality];
};
// A deterministic blue-noise-inspired seed per stratum, with a continuous warp
// to avoid visible rows. Adjacent chunks evaluate the same world-space sites.
const site=(i,j)=>{
 const a=(i+(hash(i,j,1)-.5)*.79)+(j&1)*.41,b=j+(hash(i,j,2)-.5)*.98;
 return [a+.33*sin(a*.117+b*.273),b+.27*cos(a*.315-b*.179)];
};
export function partition(i,j){
 const center=site(i,j);let polygon=[[-2,-2],[2,-2],[2,2],[-2,2]];
 // Clip with the perpendicular bisectors of local sites; same vertices on
 // both sides of every cell boundary regardless of generation order.
 for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){
  if(a===i&&b===j)continue;
  const other=site(a,b),dx=other[0]-center[0],dz=other[1]-center[1],d=(dx*dx+dz*dz)*.5;
  const next=[];
  for(let k=0;k<polygon.length;k++){
   const A=polygon[k],B=polygon[(k+1)%polygon.length],ae=d-A[0]*dx-A[1]*dz,be=d-B[0]*dx-B[1]*dz;
   if(ae>=0)next.push(A);
   if((ae>=0)!==(be>=0))next.push(mix(A,B,ae/(ae-be)));
  }
  polygon=next;
 }
 return {center,polygon};
}
/** Grass roots are not points placed on a surface texture. Voronoi cells
 * reserve space per plant and the local leaf footprints use those sectors. */
export function makeGrassCell(i,j,step,H,shade,trail=0){
 const {center,polygon}=partition(i,j),[x,z]=mul(center,step);
 const box=polygon.map(v=>mul(add(v,center),step));
 const gold=sat(.36+sin(x*.27+z*.28)*.36+sin(z*.49-x*.12)*.16+trail*.36);
 const teal=sat(.47+sin(x*.27-z*.36)*.46)*(1-trail);
 const stem=mix(mix([.231,.479,.129],[.141,.447,.253],teal*.76),[.51,.452,.158],gold*.67);
 const leaf=mix(mix([.65,.81,.255],[.37,.738,.404],teal*.72),[.88,.800,.350],gold*.76);
 const raised=[], basal=[];
 const light=.25+.75*sat(shade(x,z));
 for(let k=0;k<box.length;k++){
  const A=box[k],B=box[(k+1)%box.length],v=hash(i,j,9+k),t=hash(i,j,20+k);
  if(hypot(A[0]-B[0],A[1]-B[1])<step*.032)continue;
  const point=(r,t,h)=>{
   const u=lerp(x,lerp(A[0],B[0],t),r),v=lerp(z,lerp(A[1],B[1],t),r);
   return [u,H(u,v)+h,v];
  };
  const lowPoint=(r,t,h,raise=0)=>{
   // Adjacent leaf margins meet close to the same height. The center stays
   // domed, so the clay leaf keeps its volume without exposing brown seams
   // when the camera looks across the surface.
   const e=sat(Math.min(t*6,(1-t)*6,(1-r)*6));
   return point(r,t,.020+(h-.020)*(.075+.925*e*e*(3-2*e))+raise);
  };
  const d=hash(i,j,32+k),flip=d>.50, bend=t=>flip?1-t:t;
  const c0=tone(mix(stem,[.20,.35,.25],(1-light)*.42),.82+.18*light), c1=tone(mix(leaf,[.26,.44,.30],(1-light)*.45),(.80+.20*light)*(.90+.12*v));
  const ink=mix(c0,[.091,.17,.102],.51);
  // Interlocked thin lower leaves. The root of the incoming leaf is hidden
  // under its neighbour at the outside edge. Both sides have different
  // heights, so a very small overlap in plan does not mean interpenetration.
  const points=[.004,.30,.64,.9995], split=[.89,.78,.40,.073].map((a,h)=>sat(a+(d-.5)*(h===1?.30:.11)));
  const heights=[.012,.026+v*.012,.030+v*.010,.024+(d-.5)*.003];
  for(let dir=0;dir<2;dir++){
   const profile=points.map((r,n)=>{
    const left=dir===0?.001:split[n]-.013,right=dir===0?split[n]+.015:.999;
    const bump=dir===0?0:.008+(.5-abs(.5-r))*.024;
    return {r,lo:Math.min(bend(left),bend(right)),hi:Math.max(bend(left),bend(right)),h:heights[n]+bump,fold:(.003+v*.003)*(1-r*.59)};
   });
   basal.push({point:dir===0?lowPoint:(r,t,h)=>lowPoint(r,t,h+.002+r*.006,.004),profile,c0:dir?tone(c0,.96):c0,c1:mix(c0,c1,dir?.42:.54),ink:tone(c0,.76),basal:true,reverse:dir===1});
  }
  if(hash(i,j,4+k)>.18){
   const center=.45+(t-.5)*.32, width=.17+.17*v, lean=(v-.5)*.32;
   const Y=(.100+.082*t)*(1-trail*.28);
   const profile=[[.012,center,.25,.045],[.25,center-lean*.19,1,Math.max(.081,Y*.66)],[.51,center+lean*.31,.63,Math.max(.092,Y*.94)],[.79+v*.155,center+lean,.004,Math.max(.079,Y*.87)]].map(([r,q,w,h])=>({
     r,lo:q-width*w*.5,hi:q+width*w*.5,h,fold:w*.011
   }));
   raised.push({point,profile,c0,c1,ink,basal:false,reverse:false});
   // A new tiller is offset onto the free side of some crowns. Similar
   // angles and distinct spacing give several blades without tangles.
   const younger=hash(i,j,54+k);
   if(younger>.61&&hypot(A[0]-B[0],A[1]-B[1])>step*.48){
    const side=center+lean*.2>.50?-1:1, q=side===1?.80:.20, tilt=side*(.017+.044*d);
    const h=(.082+.037*younger)*(1-trail*.17),w=.105+.048*v;
    const p=[[.017,q,.19,.046],[.22,q+tilt*.12,1,h*.74],[.43,q+tilt*.57,.69,h],[.63+.13*v,q+tilt,.005,h*.89]].map(([r,q,b,h])=>({
     r,lo:q-w*b*.5,hi:q+w*b*.5,h,fold:.007*b
    }));
    raised.push({point,profile:p,c0,c1:mix(c1,[.85,.84,.41],.11),ink,basal:false,reverse:false});
   }

  }
 }
 return {box,center:[x,z],basal,raised};
}
export function sculptGrass(mesh,blade,high,inside=null,border=null){
 const {point,profile,c0,c1,ink,basal,reverse}=blade;
 const rows=basal?(high?[profile[0],profile[1],profile[3]]:[profile[0],profile[3]]):
  high?profile:[{...profile[0],h:.047},profile[2],profile[3]];
 const heavy=high&&!basal;
 const rings=rows.map(({r,lo,hi,h,fold},k)=>{
  const u=k/(rows.length-1), t=reverse?1-u:u, analytic=heavy&&mesh.inkShader;
  const wide=heavy&&!analytic?[-1,-.73,.10,.77,1]:basal?(high?[-1,.06,1]:[-1,1]):[-1,.10,1];
  const rootDrop=basal&&mesh.groundBasal&&k===0?.023:0;
  const points=wide.map(w=>{const p=point(r,lerp(lo,hi,(w+1)*.5),h+fold*(1-abs(w))+.003*w*sin(u*3.8));p[1]-=rootDrop;return p;});
  const co=mix(c0,c1,basal?.32+t*.54:t*.97);
  const col=heavy?(analytic?[tone(co,.91),tone(co,1.12),tone(co,.91)]:
   [mix(ink,co,.08+t*.13),tone(co,.91),tone(co,1.12),co,mix(ink,co,.17+t*.24)]):
   basal?(high?[tone(co,.86),tone(co,1.09),tone(co,.93)]:[tone(co,.96),tone(co,1.06)]):[tone(co,.73),tone(co,1.10),tone(co,.82)];
  return {points,col,inks:analytic?(k===rows.length-1?[4,4,4]:[1,4,7]):null,wind:basal?(rootDrop?0:.00026+.00009*u):(.005+.012*u)*u**2.8};
 });
 const len=rings[0].points.length, scalar=inside||border?null:mesh.ribbon?.(rings,basal);
 if(scalar===true)return rings;
 function between(A,B,t,wind=1){
  return {p:mix(A.p,B.p,t),c:mix(A.c,B.c,t),w:lerp(A.w,B.w,t)*wind,i:Math.round(lerp(A.i,B.i,t))};
 }
 function tri(a,b,c){
  if(!inside&&!border){mesh.tri(a.p,b.p,c.p,a.c,b.c,c.c,a.w,b.w,c.w,a.i,b.i,c.i);return;}
  let face=[a,b,c];
  if(border)for(const [axis,edge,sign] of border){
   if(!face.length)return;
   const out=[];
   for(let j=0;j<face.length;j++){
    const A=face[j],B=face[(j+1)%face.length],u=(A.p[axis]-edge)*sign,v=(B.p[axis]-edge)*sign;
    if(u>=0)out.push(A);
    if((u>=0)!==(v>=0))out.push(between(A,B,u/(u-v)));
   }
   face=out;
  }
  if(inside){
   const out=[];
   for(let j=0;j<face.length;j++){
    const A=face[j],B=face[(j+1)%face.length],a=inside(A.p[0],A.p[2],.012),b=inside(B.p[0],B.p[2],.012);
    if(!a)out.push(A);
    if(a!==b){
     let left=0,right=1;
     for(let k=0;k<7;k++){const m=(left+right)*.5,P=mix(A.p,B.p,m);if(inside(P[0],P[2],.012)===a)left=m;else right=m;}
     out.push(between(A,B,a?right:left,.12));
    }
   }
   face=out;
  }
  for(let j=1;j<face.length-1;j++){
   const [a,b,c]=[face[0],face[j],face[j+1]];
   mesh.tri(a.p,b.p,c.p,a.c,b.c,c.c,a.w,b.w,c.w,a.i,b.i,c.i);
  }
 }
 const nodes=rings.map(({points,col,wind,inks})=>points.map((p,j)=>({p,c:col[j],w:wind,i:inks?.[j]??0})));
 for(let k=0;k<rings.length-1;k++){
  const a=nodes[k],b=nodes[k+1],last=!basal&&k===rings.length-2;
  for(let j=0;j<len-1;j++){
   tri(a[j],a[j+1],b[j]);
   if(!last)tri(a[j+1],b[j+1],b[j]);
  }
 }
 return rings;
}
export function clayWood(mesh, nodes, c, n, phase, wind=0, bark=false) {
 const rings=nodes.map(([p,r],i)=>{
  const D=unit(sub(nodes[Math.min(i+1,nodes.length-1)][0],nodes[Math.max(i-1,0)][0]));
  const A=unit(cross(D,abs(D[1])>.92?[0,0,1]:[0,1,0])), B=cross(D,A);
  return Array.from({length:n},(_,j)=>{
   const a=j*TAU/n, V=unit(add(mul(A,cos(a)),mul(B,sin(a))));
   const rib=1+.11*sin(a*3+phase)+.06*cos(a*5-phase+i*.55);
   const P=add(p,mul(V,r*rib)), l=sat(.52+.64*dot(L,V));
   const mottled=.97+.068*sin(a*5+phase+i*.45)+.039*cos(a*8-phase);
   return {P,N:V,C:tone(mix(tone(c,.54),tone(c,1.22),l),mottled),W:wind*(i/(nodes.length-1))**2};
  });
 });
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
  const h=(j+1)%n,a=rings[k][j],b=rings[k][h],d=rings[k+1][j],e=rings[k+1][h];
  surface(mesh,a,b,e);surface(mesh,a,e,d);
 }
 const end=rings.at(-1), center={P:nodes.at(-1)[0],N:unit(sub(nodes.at(-1)[0],nodes.at(-2)[0])),C:c,W:wind};
 for(let j=0;j<n;j++)surface(mesh,center,end[j],end[(j+1)%n]);
 if(!bark)return;
 for(let k=0;k<rings.length-2;k++)for(let j=0;j<n;j++){
  const seed=hash(k,j,Math.round(phase*200));
  if(seed<.23)continue;
  const A=rings[k][j],B=rings[k][(j+1)%n],C=rings[k+1][j],D=rings[k+1][(j+1)%n];
  // Sample the actual triangle rather than a bilinear patch, for no
  // flickering when the raised clay grain touches the trunk mesh.
  const patch=(u,v,lift,shade)=>{
   v=Math.max(.012,Math.min(.988,v));
   const [M,v0,v1,v2]=u<=v?[B,1-v,v-u,u]:[C,1-u,u-v,v];
   const Q=A.P.map((q,i)=>q*v0+M.P[i]*v1+D.P[i]*v2);
   const N=unit(A.N.map((q,i)=>q*v0+M.N[i]*v1+D.N[i]*v2));
   const co=A.C.map((q,i)=>q*v0+M.C[i]*v1+D.C[i]*v2);
   return {P:add(Q,mul(N,lift)),N,C:tone(co,shade),W:lerp(A.W,C.W,u)};
  };
  const low=.06+(seed*.57)%1,hi=Math.min(.98,low+.32+seed*.30);
  const t=.25+.49*hash(j,k,35),sway=(hash(j,k,73)-.5)*.27;
  const rows=[];
  for(let q=0;q<5;q++){
   const f=q*.25,y=lerp(low,hi,f),breadth=.018+sin(PI*f)*(.12+seed*.11),mid=t+sway*sin(f*4.2)+f*.032;
   rows.push([patch(y,mid-breadth,.002,.80),patch(y,mid,.006+.014*sin(PI*f),1.10),patch(y,mid+breadth*.75,.002,.90)]);
  }
  for(let a=0;a<4;a++)for(let b=0;b<2;b++){
   const p=rows[a][b],q=rows[a][b+1],r=rows[a+1][b],s=rows[a+1][b+1];
   surface(mesh,p,q,s);surface(mesh,p,s,r);
  }
  if(seed>.93&&k<4){
   const u0=.34+seed*.22,v0=.46+seed*.04;
   // A tiny oval knot with two imperfect ridges, part of the sculpted bark.
   for(let r=0;r<2;r++){
    const knots=[],rx=.071+r*.052,rz=.19+r*.10;
    for(let q=0;q<=10;q++){
     const a=(-.08+.91*q/10)*TAU;
     const u=u0+sin(a)*rx,v=v0+cos(a)*rz+.31*sin(a)*rx;
     knots.push([patch(u,v,.002,.78+r*.07),patch(u+sin(a)*.009,v+cos(a)*.027,.008,1.09)]);
    }
    for(let q=0;q<10;q++){
     const [a,b]=knots[q],[c,d]=knots[q+1];surface(mesh,a,b,c);surface(mesh,b,d,c);
    }
   }
  }
 }

}
function surface(mesh,a,b,c){mesh.tri(a.P,b.P,c.P,a.C,b.C,c.C,a.W,b.W,c.W,a.N,b.N,c.N);}
const shadeClay=(l,body)=>mix(tone(body,.70),tone(body,1.27),.88*l+.12*sat((l-.26)*2.4));
/** Clay crown built as one surface from a blended field of differently
 * squeezed masses. A pad has a real dimpled silhouette and no visible seam
 * between the pieces that form it. */
export function clayCrown(mesh,p,scale,lumps,body,angle,phase,wind,far){
 const seg=far===2?8:far?11:23, bands=far===2?5:far?7:14;
 const cs=cos(angle),sn=sin(angle),ridges=.025+.018*sin(phase);
 const space=([x,y,z])=>add(p,[x*scale[0]*cs-z*scale[2]*sn,y*scale[1],z*scale[2]*cs+x*scale[0]*sn]);
 const squash=(x,y,z)=>{
  let d=Math.sqrt((x/.86)**2+(y/.94)**2+(z/.84)**2)-1;
  for(const [a,b,c,rx,ry,rz] of lumps){
   const v=Math.sqrt(((x-a)/rx)**2+((y-b)/ry)**2+((z-c)/rz)**2)-1;
   const k=.26,t=Math.max(k-abs(d-v),0)/k;
   d=Math.min(d,v)-t*t*k*.25;
  }
  return d;
 };
 const radial=(X,Y,Z)=>{
  let lo=.20,hi=2.16;
  for(let b=0;b<(far?7:10);b++){
   const q=(lo+hi)*.5;
   if(squash(X*q,Y*q,Z*q)<0)lo=q;else hi=q;
  }
  const r=(lo+hi)*.5, n=r*(1+ridges*sin(X*11+Y*8+phase)*sin(Z*9-Y*9+phase))-.021*sin(X*33+Z*11)*sin(Y*26);
  return [X*n,Y*n,Z*n];
 };
 const rings=[];
 for(let i=0;i<=bands;i++){
  const b=PI*i/bands,h=cos(b),u=sin(b),row=[];
  for(let j=0;j<seg;j++){
   const a=j*TAU/seg,X=u*cos(a),Z=u*sin(a), local=radial(X,h,Z);
   row.push({P:space(local),local,theta:a,h});
  }
  rings.push(row);
 }
 for(let i=0;i<=bands;i++)for(let j=0;j<seg;j++){
  const v=rings[i][j];
  const side=sub(rings[i][(j+1)%seg].P,rings[i][(j+seg-1)%seg].P);
  const down=sub(rings[Math.min(i+1,bands)][j].P,rings[Math.max(0,i-1)][j].P);
  let N=i===0?[0,1,0]:i===bands?[0,-1,0]:unit(cross(side,down));
  if(dot(N,sub(v.P,p))<0)N=mul(N,-1);
  const [x,y,z]=v.local;
  const l=sat(.44+.58*dot(N,L)+.14*y+.09*sat(z+.21));
  const cool=mix(body,[.095,.333,.323],sat((.05-y)*.24)), warm=mix(cool,[.63,.729,.31],sat((l-.54)*.30));
  const qx=x-.36*sin(phase),qz=z-.32*cos(phase),R=hypot(qx*1.45,y*.84+qz*.33);
  const stamp=far?0:sat(1-R)*sat(.42+qz)*cos(49*R+5*y);
  const scars=.965+.035*sin(x*14+z*9+phase)*sin(y*14-z*9)+.026*cos(z*22+y*14+phase)+stamp*.038;
  v.N=N;v.C=tone(shadeClay(l,warm),scars);v.W=wind*(.79+.21*sat(y+.25));
 }
 for(let i=0;i<bands;i++)for(let j=0;j<seg;j++){
  const k=(j+1)%seg,a=rings[i][j],b=rings[i][k],c=rings[i+1][j],d=rings[i+1][k];
  if(i>0)surface(mesh,a,b,d);
  if(i<bands-1)surface(mesh,a,d,c);
 }
 // Raised fingertip-sized impressions follow the actual blobby surface.
 // The perimeter is pressed into the canopy, with a curved ridge in relief.
 if(!far)for(let k=0;k<27;k++){
  const az=k*2.399+phase*3,h=.21+.69*sin(k*3.159+phase*1.7),u=Math.sqrt(1-h*h);
  const N0=[u*cos(az),h,u*sin(az)],A=unit(cross(N0,[0,1,0])),B=cross(A,N0);
  const twist=.88*sin(k*6.17+phase),D=unit(add(mul(A,cos(twist)),mul(B,sin(twist)))),E=unit(cross(N0,D));
  const w=.066+.037*sin(k*2.7+angle);
  const stretch=.82+.40*sin(k*1.304+phase);
  const point=(u,v,a)=>{
   const q=unit(add(N0,add(mul(D,u*w*stretch),mul(E,v*w))));
   return space(add(radial(...q),mul(q,a*w)));
  };
  const F=unit(sub(point(0,0,0),p));
  const v=[point(-1.44,0,-.055),point(-.35,-.46,.007),point(.50,-.34,.014),point(1.40,.02,-.042),point(.31,.40,.020),point(-.53,.35,.011)];
  const middle=point(-.095,-.05,.30),light=sat(.46+.62*dot(F,L)+.12*h);
  const co=tone(shadeClay(light,body),1.04+.10*sin(k*5+phase)), dull=tone(co,.90), glow=tone(co,1.16);
  for(let j=0;j<6;j++)mesh.tri(v[j],v[(j+1)%6],middle,j<3?dull:co,co,glow,wind,wind,wind,F,F,F);
 }
}
