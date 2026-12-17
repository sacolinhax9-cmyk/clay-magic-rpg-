// A bounded software depth raster of the already-skinned player. This avoids
// GPU readbacks / a second world render and only runs if a cast overlaps her.
const MIN_CLIP=.27, GRID_WIDTH=92, GRID_HEIGHT=106;
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
export function approximatePlayerBox(o,project,viewport){
 if(!o?.base)return null;
 const b=o.base;
 const pts=[];
 for(const x of [-1.02,1.02])for(const y of [-.14,2.39])for(const z of [-1.02,1.02]){
  const p=project(b[0]+x,b[1]+y,b[2]+z);
  if(!p||p[2]<MIN_CLIP)return null;
  pts.push(p);
 }
 const x0=clamp(Math.floor(Math.min(...pts.map(p=>p[0]))),0,viewport[0]),x1=clamp(Math.ceil(Math.max(...pts.map(p=>p[0]))),0,viewport[0]);
 const y0=clamp(Math.floor(Math.min(...pts.map(p=>p[1]))),0,viewport[1]),y1=clamp(Math.ceil(Math.max(...pts.map(p=>p[1]))),0,viewport[1]);
 if(x1-x0<4||y1-y0<4)return null;
 const middle=project(b[0],b[1]+.96,b[2]), floor=project(...b),head=project(b[0],b[1]+1.72,b[2]);
 const tall=Math.max(24,Math.min(y1-y0,Math.abs(floor[1]-head[1])));
 const wide=Math.max(12,tall*.66);
 return {x0,y0,x1,y1,w:x1-x0,h:y1-y0,depth:middle[2],mid:middle,bodyW:wide,bodyH:tall};
}
export function makePlayerRaster(){
 let arr=new Float32Array(0),front=new Float32Array(0);
 return function rasterize(o,vp,box,viewport){
  const a=o?.positions,idx=o?.indices,m=o?.model;
  if(!box||!a?.length||!idx?.length||!m)return null;
  // Keep a near-enough actual sample for small mobile silhouettes. The grid
  // is cropped to the model, not the fullscreen Canvas.
  const w=Math.min(GRID_WIDTH,Math.max(16,Math.round(box.w*.83)));
  const h=Math.min(GRID_HEIGHT,Math.max(16,Math.round(box.h*.83)));
  if(front.length<w*h)front=new Float32Array(w*h);
  front.fill(Infinity,0,w*h);
  if(arr.length<a.length)arr=new Float32Array(a.length);
  const mul=(k,j)=>vp[k]*m[j]+vp[k+4]*m[j+1]+vp[k+8]*m[j+2]+vp[k+12]*m[j+3];
  const [cx,cy,cw]=[0,1,3].map(k=>[0,4,8,12].map(j=>mul(k,j)));
  const fx=viewport[0]*.5,fy=viewport[1]*.5,sx=w/box.w,sy=h/box.h;
  for(let i=0;i<a.length;i+=3){
    const x=a[i],y=a[i+1],z=a[i+2],d=cw[0]*x+cw[1]*y+cw[2]*z+cw[3];
    arr[i+2]=d>MIN_CLIP?1/d:0;
    if(d<=MIN_CLIP)continue;
    arr[i]=(fx*(1+(cx[0]*x+cx[1]*y+cx[2]*z+cx[3])/d)-box.x0)*sx;
    arr[i+1]=(fy*(1-(cy[0]*x+cy[1]*y+cy[2]*z+cy[3])/d)-box.y0)*sy;
  }
  for(let i=0;i<idx.length;i+=3){
   const ai=idx[i]*3,bi=idx[i+1]*3,ci=idx[i+2]*3;
   const aw=arr[ai+2],bw=arr[bi+2],cw=arr[ci+2];
   if(!aw||!bw||!cw)continue;
   const ax=arr[ai],ay=arr[ai+1],bx=arr[bi],by=arr[bi+1],cx=arr[ci],cy=arr[ci+1];
   const lx=clamp(Math.ceil(Math.min(ax,bx,cx)-.5),0,w),hx=clamp(Math.floor(Math.max(ax,bx,cx)-.5),-1,w-1);
   const ly=clamp(Math.ceil(Math.min(ay,by,cy)-.5),0,h),hy=clamp(Math.floor(Math.max(ay,by,cy)-.5),-1,h-1);
   if(lx>hx||ly>hy)continue;
   const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
   if(Math.abs(d)<1e-7)continue;
   const va=1/d,v0=(by-cy)*va,v1=(cx-bx)*va,t0=(cy-ay)*va,t1=(ax-cx)*va;
   for(let y=ly;y<=hy;y++){
    let wa=v0*(lx+.5-cx)+v1*(y+.5-cy),wb=t0*(lx+.5-cx)+t1*(y+.5-cy);
    let k=y*w+lx;
    for(let x=lx;x<=hx;x++,k++,wa+=v0,wb+=t0){
     if(wa<-.003||wb<-.003||wa+wb>1.003)continue;
     const z=1/(wa*aw+wb*bw+(1-wa-wb)*cw);
     if(z<front[k])front[k]=z;
    }
   }
  }
  return {box,w,h,front,depthAt(x,y){
   const u=Math.floor((x-box.x0)*sx),v=Math.floor((y-box.y0)*sy);
   return u>=0&&u<w&&v>=0&&v<h?front[v*w+u]:Infinity;
  }};
 };
}
function clusterAround(anchor,point,radius,project,focal,buffer){
 const q=project(anchor[0]+point[0],anchor[1]+point[1],anchor[2]+point[2]);
 if(!q||q[2]<MIN_CLIP)return;
 const r=Math.max(1,focal*radius/Math.max(.65,q[2]));
 buffer.push({x:q[0],y:q[1],r,z:q[2],radius});
}
const segment=(a,b,n,fn)=>{for(let i=0;i<=n;i++){const t=i/n;fn(a.map((x,j)=>x+(b[j]-x)*t),t);}};
export function locateField(f,{project,focal,scale,cercoRays,calm}){
 const anchor=[f.x,f.y,f.z],p=(x,y,z)=>project(f.x+x,f.y+y,f.z+z);
 const center=p(0,.9,0);if(!center||center[2]<MIN_CLIP)return null;
 const shapes=[];
 const put=(q,r)=>clusterAround(anchor,q,r,project,focal,shapes);
 const r=f.id==='energyCerco'?1:scale;
 if(f.id==='energyCerco'){
  for(const a of cercoRays??[]){
   put(a.start,1.04);
   const age=f.t-1.05;
   if(age>=0&&age<3){
    const reach=clamp(age/.115,0,1);
    const e=reach*reach*(3-2*reach);
    const end=a.start.map((x,j)=>x+a.d[j]*3.095*e);
    segment(a.start,end,6,q=>put(q,.57));
   }
  }
  if(f.t>1.05)put([0,.72,0],.68);
  if(f.t>4.75)put([0,.44,0],1.25);
 }else{
  const age=f.t-f.charge,hit=age>=.12;
  // Ring heights/spacings follow the Codex cast's true axes. The conservative
  // outer bounds keep nearby luminous wisps in front when they can be closer.
  for(let i=0;i<(f.n||1);i++){
   const y=r*(1.52+i*.40);
   if(f.t>.12+i*.13)put([0,y,0],r*1.16);
  }
  if(age>=0&&age<f.hold+.44){
   const travel=clamp(age/.12,0,1);
   segment([0,1.52*r,0],[0,(1.52-1.48*travel)*r,0],5,q=>put(q,r*.93));
  }
  if(hit){put([0,.04*r,0],r*1.86);put([0,.42*r,0],r*.9);}
 }
 if(!shapes.length)put([0,.65,0],.9*r);
 const extent=[Math.min(...shapes.map(s=>s.x-s.r*1.5)),Math.min(...shapes.map(s=>s.y-s.r*1.5)),Math.max(...shapes.map(s=>s.x+s.r*1.5)),Math.max(...shapes.map(s=>s.y+s.r*1.5))];
 return {
  overlaps(box){
   // Include pieces of a large impact that pass the body's silhouette to
   // either side. Body dimensions are actual projected units, not a fixed mask.
   return !!(box&&extent[0]<box.mid[0]+box.bodyW&&extent[2]>box.mid[0]-box.bodyW&&
     extent[1]<box.mid[1]+box.bodyH&&extent[3]>box.mid[1]-box.bodyH&&
     (center[2]>box.depth-.25||shapes.some(s=>s.z>box.depth)));
  },
  nearestAt(x,y){
   let nearest=Infinity,seen=false;
   for(const s of shapes){
    const u=(x-s.x)/s.r,v=(y-s.y)/s.r,k=u*u+v*v;
    if(k>1.25)continue;
    // Estimate the foremost part of the energy volume on this screen ray,
    // not just the distance to its center: a ring can cross in front.
    const depth=s.z-Math.sqrt(Math.max(0,1-k))*.57*s.radius;
    nearest=Math.min(nearest,depth);seen=true;
   }
   return seen?nearest:center[2]+.02;
  },
 };
}
export function makeMask(ctxFactory=()=>document.createElement('canvas')){
 const canvas=ctxFactory(),c=canvas.getContext('2d',{alpha:true});
 let img=null;
 return function erase(ctx,raster,field){
  if(!raster||!field)return 0;
  const {front,w,h,box}=raster;
  if(!img||img.width!==w||img.height!==h){
   canvas.width=w;canvas.height=h;
   img=c.createImageData(w,h);
  }
  const arr=img.data;let count=0;
  for(let j=0,i=0;j<h;j++){
   const y=box.y0+(j+.5)*box.h/h;
   for(let k=0;k<w;k++,i++){
    let a=0;
    if(Number.isFinite(front[i])){
     const x=box.x0+(k+.5)*box.w/w,depth=field.nearestAt(x,y);
     a=Math.round(255*clamp((depth-front[i]-.035)/.14,0,1));
    }
    arr[i*4+3]=a;if(a)count++;
   }
  }
  if(!count)return 0;
  c.putImageData(img,0,0);ctx.save();
  ctx.globalCompositeOperation='destination-out';ctx.imageSmoothingEnabled=true;
  ctx.drawImage(canvas,box.x0,box.y0,box.w,box.h);ctx.restore();
  return count;
 };
}
