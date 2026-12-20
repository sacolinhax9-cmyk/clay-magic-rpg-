import {buildGuard} from './guard.mjs?v=rastros-v16';
// All ornament and contour points are model-space geometry, on both faces.
export const TAU=2*Math.PI;
export const V=(x,y,z)=>[x,y,z];
export const faces=[], sigils=[], bladeShell=[], hiltShell=[];
const obsidian=[35,16,67], steel=[77,42,132], bevel=[135,65,222];
const silver=[193,136,255], shadow=[29,13,51], bronze=[132,59,174], leather=[45,20,62];
const poly=(p,rgb,emit=0,shine=0)=>faces.push({p,rgb,emit,shine});
const path=(p,width,color='232,189,255',glow=.15,bias=.009)=>sigils.push({p,width,color,glow,bias});
// Reference silhouette: broad ricasso, two flowing shoulders, long narrow blade.
export const rows=[
 [-1.125,.128,.106],[-1.06,.181,.120],[-.91,.202,.126],[-.77,.253,.139],
 [-.657,.314,.146],[-.591,.263,.133],[-.520,.221,.125],[-.399,.191,.120],
 [-.292,.171,.115],[-.22,.172,.111],[-.154,.207,.115],[-.130,.294,.126],
 [-.067,.245,.118],[.033,.211,.111],[.161,.182,.102],[.325,.155,.091],
 [.447,.147,.085],[.524,.171,.092],[.565,.224,.103],[.619,.163,.092],
 [.695,.147,.084],[.976,.145,.081],[1.370,.139,.079],[1.760,.133,.075],
 [2.125,.128,.071],[2.472,.114,.062],[2.749,.086,.045],[2.945,.050,.026],
 [3.08,.020,.012],[3.14,0,0]
];
export const profile=[[-1,0],[-.955,.102],[-.83,.400],[-.65,.66],[-.32,.94],[-.15,1],[0,.71],[.15,1],[.32,.94],[.65,.66],[.83,.400],[.955,.102],[1,0]];
const palette=[silver,bevel,[115,49,191],obsidian,[122,51,201],[78,24,130],[60,19,106],[122,51,201],obsidian,[115,49,191],bevel,silver];
function slice([y,w,z],side){return profile.map(([u,t])=>V(w*u,y,side*z*t));}
function section(y){
  const j=Math.max(1,rows.findIndex(r=>r[0]>=y));
  const a=rows[j-1],b=rows[j], k=(y-a[0])/(b[0]-a[0]);
  return [y,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
}
function onFace(y,u,side,offset=.007){
  const [,w,z]=section(y);
  const j=Math.max(1,profile.findIndex(p=>p[0]>=u));
  const a=profile[j-1],b=profile[j], f=(u-a[0])/(b[0]-a[0]);
  return V(w*u,y,side*(z*(a[1]+(b[1]-a[1])*f)+offset));
}
const glyphs=[
 [[0,-1],[-1,0],[0,1],[1,0],[0,-1]],
 [[-1,-.65],[0,.25],[1,-.65],[0,.98],[0,-1]],
 [[-1,.70],[0,-.88],[1,.70],[0,.39],[-1,.70]],
 [[0,-1],[0,1],[-1,.39],[0,-.26],[1,.39]],
 [[-1,.65],[0,0],[1,.65],[0,-.97],[0,0]],
];
// Clip the inlay to the actual facets, so it hugs the blade even in profile.
const facetMap=new Map([[-1,[]],[1,[]]]);
function edgeCross(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);}
function clipBand(tri,polygon,side,tone,layer,sh){
  const [a,b,c]=tri,det=edgeCross(a,b,c);
  if(Math.abs(det)<1e-9)return;
  const sign=Math.sign(det);
  for(let k=0;k<3&&polygon.length;k++){
    const A=tri[k],B=tri[(k+1)%3], next=[];
    for(let i=0;i<polygon.length;i++){
      const p=polygon[i],q=polygon[(i+1)%polygon.length];
      const fp=sign*edgeCross(A,B,p),fq=sign*edgeCross(A,B,q);
      if(fp>=0)next.push(p);
      if((fp>=0)!==(fq>=0)){
        const f=fp/(fp-fq);
        next.push([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]);
      }
    }
    polygon=next;
  }
  if(polygon.length<3)return;
  poly(polygon.map(p=>{
    const u=edgeCross(a,p,c)/det, v=edgeCross(a,b,p)/det;
    return V(p[0],p[1],a[2]+u*(b[2]-a[2])+v*(c[2]-a[2])+layer*side);
  }),tone,.025,sh);
}
function inlay(side,pts,tone=[135,91,189]){
  for(let i=1;i<pts.length;i++){
    const [y,u,r]=pts[i-1], [yy,uu,rr]=pts[i];
    const cuts=[y,...rows.map(q=>q[0]).filter(k=>k>y&&k<yy),yy];
    for(let j=1;j<cuts.length;j++){
      const edges=(sign,scale,bias)=>[cuts[j-1],cuts[j]].map(k=>{
        const f=(k-y)/(yy-y);
        return onFace(k,u+(uu-u)*f+(bias+sign*scale)*(r+(rr-r)*f),side);
      });
      // A broad dark groove, a narrow shaded bottom, and a catchlight on one cut lip.
      const layers=[
        [1.30,0,[39,26,60],.0028,.07],
        [.68,-.03,tone,.0047,.10],
        [.115,u<0?.84:-.84,[179,98,249],.0055,.20],
      ].map(([scale,bias,rgb,z,sh])=>{
        const l=edges(-1,scale,bias),r=edges(1,scale,bias);
        return [[l[0],r[0],r[1],l[1]],rgb,z,sh];
      });
      for(const tri of facetMap.get(side)){
        if(Math.min(...tri.map(p=>p[1]))>=cuts[j]||Math.max(...tri.map(p=>p[1]))<=cuts[j-1])continue;
        for(const [polygon,rgb,z,sh] of layers)clipBand(tri,polygon,side,rgb,z,sh);
      }
    }
  }
}
// Map each small engraving segment back to the true blade triangle.
function scribe(points,side,width,color,glow){
  const flat=points.map(([u,y])=>onFace(y,u,side,0));
  const xy=[];
  for(let i=1;i<flat.length;i++){
    const a=flat[i-1],b=flat[i], count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.027));
    for(let j=0;j<count;j++)xy.push([a[0]+(b[0]-a[0])*j/count,a[1]+(b[1]-a[1])*j/count]);
  }
  xy.push(flat.at(-1).slice(0,2));
  const mapped=xy.map(p=>{
    for(const [a,b,c] of facetMap.get(side)){
      if(p[1]<a[1]-1e-8||p[1]>Math.max(b[1],c[1])+1e-8)continue;
      const det=edgeCross(a,b,c);
      if(Math.abs(det)<1e-9)continue;
      const u=edgeCross(a,p,c)/det,v=edgeCross(a,b,p)/det;
      if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)return V(p[0],p[1],a[2]+u*(b[2]-a[2])+v*(c[2]-a[2])+.006*side);
    }
    return null;
  });
  if(mapped.every(Boolean))path(mapped,width,color,glow);
}
for(const side of [-1,1]){
  rows.slice(1).forEach((r,i)=>{
    const a=slice(rows[i],side), b=slice(r,side);
    for(let j=0;j<palette.length;j++){
      const e=Math.min(j,palette.length-1-j);
      const sh=e===0?.64:e<3?.38:.14;
      const rgb=palette[j];
      const one=[a[j],a[j+1],b[j+1]],two=[a[j],b[j+1],b[j]];
      facetMap.get(side).push(one,two);
      const k=1;
      for(const [p,refl] of [[one,rgb],[two,rgb.map(v=>v*k)]]){
        const [g,h,l]=p;
        if(Math.hypot(g[0]-h[0],g[1]-h[1],g[2]-h[2])<1e-9 || Math.hypot(h[0]-l[0],h[1]-l[1],h[2]-l[2])<1e-9)continue;
        if(Math.hypot(l[0]-g[0],l[1]-g[1],l[2]-g[2])<1e-9)continue;
        const winding=side>0?p:[g,l,h];
        bladeShell.push({p:winding,rgb:refl,emit:0,shine:sh});poly(winding,refl,0,sh);
      }
    }
  });
  for(const x of [-1,1]){
    const fold=(points)=>points.map(([y,u,t])=>[y,x*u,t*.55]);
    inlay(side,fold([[-1.04,.11,.08],[-.77,.38,.08],[-.58,.72,.087],[-.43,.58,.080],
      [-.275,.31,.090],[-.12,.53,.12],[.03,.58,.10],[.25,.39,.087],[.49,.13,.065],[.568,0,.035]]),[180,80,250]);
    inlay(side,fold([[.61,.46,.09],[.82,.55,.085],[1.3,.56,.064],[2.52,.50,.060],
      [2.88,.38,.055],[3.10,.05,.016]]),[160,63,232]);
  }
  const ys=[-.38,.21,.91,1.44,1.96,2.39];
  ys.forEach((y,i)=>scribe(glyphs[i%glyphs.length].map(([x,h])=>[x*.235,y+h*(i<2?.065:.086)]),side,.81,'229,130,255',.115));
  for(const [a,b] of [[1.03,1.31],[1.57,1.81],[2.09,2.24],[2.55,2.81]])scribe([[0,a],[0,b]],side,.59,'181,77,255',.085);
}
// Seal the blade root inside the forged throat, without changing the front outline.
const rootBlade=[...slice(rows[0],1),...slice(rows[0],-1).slice(1,-1).reverse()];
const rootCenter=V(0,rows[0][0],0);
for(let i=0;i<rootBlade.length;i++){
  const p=[rootCenter,rootBlade[(i+1)%rootBlade.length],rootBlade[i]];
  bladeShell.push({p,rgb:shadow,emit:0,shine:.08});
  poly(p,shadow,0,.08);
}
function lathe(rows,n,palette,offset=0,shine=.2){
  const s=rows.map(([y,r,rz])=>Array.from({length:n},(_,i)=>{
    const a=TAU*i/n+offset;return V(r*Math.cos(a),y,(rz??r)*Math.sin(a));
  }));
  const bands=typeof palette[0]!=='number';
  const tone=k=>bands?palette[k%palette.length]:palette;
  const emit=(p,rgb)=>{
    hiltShell.push({p,rgb,emit:0,shine});poly(p,rgb,0,shine);
  };
  const bottom=V(0,rows[0][0],0),top=V(0,rows.at(-1)[0],0);
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    emit([bottom,s[0][i],s[0][j]],tone(0));
    emit([top,s.at(-1)[j],s.at(-1)[i]],tone(rows.length-2));
    for(let k=1;k<s.length;k++){
      const [a,b,c,d]=[s[k-1][i],s[k][i],s[k][j],s[k-1][j]];
      emit([a,b,c],tone(k-1));emit([a,c,d],tone(k-1));
    }
  }
}
// The grip, collars and pommel are individually closed solids with overlapping seats.
// Small forged studs set flush into the socket, not sprinkled across the blade.
function stud(x,y,z,r,side){
  const ring=(radius,depth)=>[0,1,2,3,4,5,6,7].map(i=>
    V(x+radius*Math.cos(i*TAU/8),y+radius*Math.sin(i*TAU/8),side*depth));
  const base=ring(r,z-.013), lip=ring(r*.92,z+.001), face=ring(r*.61,z+.015);
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    poly([base[i],base[j],lip[j],lip[i]],shadow,0,.15);
    poly([lip[i],lip[j],face[j],face[i]],i<4?bevel:silver,0,.60);
    poly([face[i],face[j],V(x,y,side*(z+.017))],bronze,0,.52);
  }
}
const guard=buildGuard();faces.push(...guard.shell);sigils.push(...guard.lines);
lathe([[-1.46,.088,.079],[-1.36,.118,.104],[-1.25,.181,.131],
  [-1.12,.244,.185],[-.96,.243,.177],[-.78,.206,.158],[-.666,.143,.122]],
  12,[shadow,steel,bevel,obsidian,steel,bevel],Math.PI/12,.26);
const gripRows=[[-2.751,.105,.093],[-2.61,.095,.086],[-2.36,.091,.083],[-2.12,.096,.085],[-1.83,.090,.080],[-1.58,.095,.082],[-1.37,.105,.093]];
lathe(gripRows,16,leather,.13,.023);
for(const turn of [-1,1])for(let i=0;i<132;i++){
  const p=(t,edge)=>{
    const a=turn*TAU*t*4.35+(turn===1?0:1.6), y=-2.68+t*1.28+edge*.050;
    const j=gripRows.findIndex(r=>r[0]>=y), lo=gripRows[j-1],hi=gripRows[j];
    const f=(y-lo[0])/(hi[0]-lo[0]);
    const rise=(turn===1?.010:.004)+(Math.abs(edge)>.50?0:.003);
    return V(Math.cos(a)*(lo[1]+(hi[1]-lo[1])*f+rise),y,Math.sin(a)*(lo[2]+(hi[2]-lo[2])*f+rise));
  };
  const a=i/132,b=(i+1)/132;
  poly([p(a,-.54),p(a,.54),p(b,.54),p(b,-.54)],turn===1?[109,76,138]:[81,54,105],0,.18);
}
for(const y of [-2.69,-1.40])lathe([
  [y-.060,.106],[y-.048,.129],[y-.030,.145],[y-.017,.145],
  [y-.005,.130],[y+.011,.131],[y+.024,.145],[y+.037,.141],[y+.053,.111]
],16,[steel,bevel,silver,shadow,bronze,silver,bevel,steel],Math.PI/16,.42);
// A faceted finial ends in a diamond-shaped point, rather than a wide crown.
lathe([[-3.085,.004,.003],[-3.028,.066,.037],[-2.942,.139,.069],[-2.879,.178,.094],[-2.829,.110,.085],
 [-2.754,.078,.070],[-2.684,.083,.072]],4,[steel,silver,bevel,obsidian,bronze,shadow],0,.40);
function crystal(y,s,z,dir,hero=false){
  const count=hero?4:8, cols=hero?[[243,157,255],[164,40,251],[110,23,210],[219,77,255]]
    :[[169,113,217],[111,67,156],[82,53,122],[151,93,203]];
  const bearing=Array.from({length:count},(_,i)=>{
    const a=(i+(hero?0:.5))*TAU/count;return [Math.sin(a),Math.cos(a)];
  });
  const ring=(xy,d)=>bearing.map(([x,h])=>V(x*s*.74*xy,y+h*s*xy,d*dir));
  const mount=ring(1.26,z-.075),shoulder=ring(1.20,z-.017),rim=ring(1.12,z+.019),seat=ring(1.01,z+.032);
  const crown=ring(.96,z+.030),table=ring(.45,z+s*.35);
  for(let i=0;i<count;i++){
    const j=(i+1)%count;
    poly([mount[i],mount[j],shoulder[j],shoulder[i]],i%2===0?steel:shadow,0,.26);
    poly([shoulder[i],shoulder[j],rim[j],rim[i]],i%2===0?steel:bevel,0,.51);
    poly([rim[i],rim[j],seat[j],seat[i]],i%2===0?silver:bronze,0,.37);
    poly([seat[i],seat[j],crown[j],crown[i]],shadow,0,.13);
    poly([crown[i],crown[j],table[j]],cols[i%4],hero?.12:.06,.27);
    poly([crown[i],table[j],table[i]],cols[(i+3)%4],hero?.13:.06,.25);
    poly([table[i],table[j],V(0,y,dir*(z+s*.355))],cols[(i+1)%4],hero?.24:.06,.36);
  }
  if(hero){
    // The four facets are framed by raised metal tabs over the setting.
    for(let i=0;i<count;i++){
      const l=(i+count-1)%count,r=(i+1)%count;
      const blend=(a,b,t,d)=>V(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,d*dir);
      const a=blend(rim[i],rim[l],.19,z+.021),b=blend(rim[i],rim[r],.19,z+.021);
      const p=blend(crown[i],table[i],.18,z+.047),m=blend(rim[i],p,.55,z+.069);
      poly([a,b,m],shadow,0,.14);poly([a,m,p],silver,0,.74);poly([m,b,p],bronze,0,.49);
    }
    path([table[count-1],table[0]].map(([x,y,z])=>V(x,y,z+.004*dir)),.66,'245,218,255',.12);
  }
}
for(const s of [-1,1]){
  crystal(-.982,.255,.200,s,true);
  for(const d of [-1,1])stud(d*.245,-.984,.165,.039,s);
  crystal(-.553,.098,.128,s);
  crystal(-2.901,.092,.081,s);
}
