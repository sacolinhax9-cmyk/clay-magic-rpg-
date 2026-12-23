import { blank, vertex } from './gl.js?v=vale-vivo2-fix1';
import { color, cross, identity, mat, matTRS, mul, norm, sub } from './math.js';

const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
const warm=color('aa7553');
const settleTime=1.42;
const eps=1e-6;

function reaches(a,b,window){
  if(!window)return true;
  let lo=0,hi=1;
  const dep=window.depthPlane,r=window.range;
  const limits=[window.sideA,window.sideB];
  if(dep&&r)limits.push([dep[0],dep[1],dep[2],dep[3]-r[0]],[-dep[0],-dep[1],-dep[2],r[1]-dep[3]]);
  for(const p of limits){
    if(!p)continue;
    const u=dot(a,p)+p[3],v=dot(b,p)+p[3];
    if(u < -eps && v < -eps)return false;
    if(u < -eps)lo=Math.max(lo,u/(u-v));
    if(v < -eps)hi=Math.min(hi,u/(u-v));
    if(hi-lo<=eps)return false;
  }
  return true;
}

export function splitSceneryMesh(data, indices, point, n, window, contactOnly=false) {
  const halves=[blank(),blank()],rim=[];
  if(data.materials)for(const b of halves)b.materials=[];
  const along=new Map();
  let madeContact=false;
  const key=p=>p.map(x=>Math.round(x/eps)).join(',');
  const distinct=(a,b)=>Math.hypot(...sub(a,b))>eps;
  for(const b of halves)b.scenery=true;
  const read=i=>[data.p.slice(i*3,i*3+3),data.n.slice(i*3,i*3+3),data.c.slice(i*3,i*3+3),data.uv.slice(i*2,i*2+2)].map(x=>Array.from(x));
  const count=indices?.length??data.p.length/3;
  for(let k=0;k<count;k+=3) {
    const ids=[0,1,2].map(i=>indices?indices[k+i]:k+i);
    const ds=ids.map(i=>{
      const q=i*3,p=data.p;
      const d=(p[q]-point[0])*n[0]+(p[q+1]-point[1])*n[1]+(p[q+2]-point[2])*n[2];
      return Math.abs(d)<=eps?0:d;
    });
    if(contactOnly&&(ds.every(d=>d>0)||ds.every(d=>d<0)))continue;
    const t=ids.map(read);
    const hits=[], seam=[];
    const pos=ds.some(d=>d>0),neg=ds.some(d=>d<0);
    for(let i=0;i<3;i++) {
      const j=(i+1)%3;
      if(ds[i]===0)seam.push(t[i][0]);
      if(ds[i]*ds[j]<0){
        const f=ds[i]/(ds[i]-ds[j]);
        hits[i]=t[i].map((a,l)=>mix(a,t[j][l],f));
        seam.push(hits[i][0]);
      }
    }
    if(seam.length===2&&distinct(...seam)){
      if(pos&&neg){
        rim.push(...seam);
        madeContact ||= reaches(...seam,window);
      }else if(pos||neg){
        // A cut can land exactly on an exported seam. Only accept if adjacent
        // triangles have area on both sides; same-side tangency is not a cut.
        const k=seam.map(key).sort().join('|'),prev=along.get(k)??0;
        const mask=prev|(pos?1:2);
        along.set(k,mask);
        if(mask===3&&prev!==3){
          rim.push(...seam);
          madeContact ||= reaches(...seam,window);
        }
      }
    }
    if(contactOnly){
      if(madeContact)return true;
      continue;
    }
    for(let h=0;h<2;h++){
      if((h===0&&!neg&&pos)||(h===1&&!pos))continue;
      const clip=[];
      for(let i=0;i<3;i++){
        if(h===0?ds[i]<=0:ds[i]>=0)clip.push(t[i]);
        if(hits[i])clip.push(hits[i]);
      }
      for(let i=1;i<clip.length-1;i++){
        halves[h].materials?.push(data.materials[k/3]);
        for(const v of [clip[0],clip[i],clip[i+1]])vertex(halves[h],...v);
      }
    }
  }
  if(!madeContact||halves.some(b=>b.p.length<9))return contactOnly?false:null;
  const u=norm(cross(Math.abs(n[1])>.85?[1,0,0]:[0,1,0],n)), v=cross(n,u);
  const center=point.map((_,i)=>rim.reduce((a,b)=>a+b[i],0)/rim.length);
  if(data.openCutMesh)return {halves,center};
  const angles=rim.map(p=>{const d=sub(p,center);return [dot(d,u),dot(d,v),p];}).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const hull=[];
  for(const [s,list] of [[0,angles],[1,[...angles].reverse()]]) {
    const start=hull.length;
    for(const p of list){
      while(hull.length>=start+2 && orient(hull.at(-2),hull.at(-1),p)<=1e-8)hull.pop();
      hull.push(p);
    }
    if(s||hull.length>1)hull.pop();
  }
  if(hull.length<3)return {halves,center}; // Thin/open scenery has no fillable volume.
  for(let h=0;h<2;h++)for(let i=0;i<hull.length;i++){
    const a=hull[i],b=hull[(i+1)%hull.length], normal=n.map(x=>h?-x:x);
    const col=warm.map(x=>x*(.90+.1*Math.sin(i*2.9)));
    const vs=h?[center,b[2],a[2]]:[center,a[2],b[2]];
    halves[h].materials?.push(-1);
    for(const p of vs)vertex(halves[h],p,normal,col,[.7,0]);
  }
  return {halves,center};
}

/** Register exact, uncut world-space meshes. Target y is ground; dimensions are metres.
 * cut(id,{point,normal},time) and draw(time,visibility) use the game clock in seconds. */
export function createCuttablePillars(renderer,groundHeight){
  const items=[],targets=[], broken=new Map(), gravity=new Map();
  const free=m=>{if(renderer.gl)for(const k of ['n','c','p','uv','i'])if(m[k])renderer.gl.deleteBuffer(m[k]);};
  function add(x,y,z,r,height,source,external=false){
    const id=items.length;
    const target={id,x,y,z,r,height};
    targets.push(target);items.push({target,source,external,original:null});
    return id;
  }
  const valid=plane=>plane?.point?.length===3&&plane?.normal?.length===3&&
    plane.point.every(Number.isFinite)&&plane.normal.every(Number.isFinite)&&Math.hypot(...plane.normal)>.001;
  function contact(id,plane){
    const entry=items[id];
    if(!entry||broken.has(id)||gravity.has(id)||!valid(plane))return false;
    const {data,indices}=entry.source()??{};
    if(!data)return false;
    return !!splitSceneryMesh(data,indices,plane.point,norm(plane.normal),plane,true);
  }
  function cut(id,plane,time){
    const entry=items[id];
    if(!entry||broken.has(id)||!Number.isFinite(time)||!valid(plane))return false;
    const n=norm(plane.normal), {x,z}=entry.target;
    const {data,indices}=entry.source()??{};
    if(!data)return false;
    let point=plane.point;
    // Prefer the drawn plane; only move it if real mesh triangles enter
    // the narrow blade envelope during this sweep step.
    if(plane.margin>0){
      const dir=Math.sign(plane.preferredOffset)||1,m=plane.margin;
      const offsets=[0,.25*m*dir,-.25*m*dir,.5*m*dir,-.5*m*dir,.75*m*dir,-.75*m*dir,m*dir,-m*dir];
      point=null;
      for(const offset of offsets){
        const candidate=plane.point.map((v,i)=>v+n[i]*offset);
        if(splitSceneryMesh(data,indices,candidate,n,plane,true)){point=candidate;break;}
      }
    }
    if(!point)return false;
    const bits=splitSceneryMesh(data,indices,point,n,plane);
    if(!bits)return false;
    if(n[1]<0){n.forEach((v,i)=>n[i]=-v);bits.halves.reverse();}
    // Keep the original cap and actual triangles, but rebase each half around
    // its own center of mass so it can tip independently after the split.
    const parts=bits.halves.map((b,i)=>{
      const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],unique=new Map();
      for(let j=0;j<b.p.length;j++){
        const q=j%3;
        lo[q]=Math.min(lo[q],b.p[j]);hi[q]=Math.max(hi[q],b.p[j]);
      }
      const center=lo.map((v,j)=>(v+hi[j])*.5);
      for(let j=0;j<b.p.length;j+=3){
        const p=center.map((c,k)=>(b.p[j+k]-=c));
        const key=p.map(x=>Math.round(x*512)).join(',');
        if(!unique.has(key))unique.set(key,p);
      }
      const pts=[...unique.values()];
      // Dense leaves can contribute thousands of repeated vertices. Keep
      // extremal samples in 26 directions so tilted pieces still meet terrain.
      const supports=new Set();
      if(pts.length<=128)pts.forEach(p=>supports.add(p));
      else{
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
          if(!(a||b||c))continue;
          let top=pts[0],score=-Infinity;
          for(const p of pts){
            const v=a*p[0]+b*p[1]+c*p[2];
            if(v>score){top=p;score=v;}
          }
          supports.add(top);
        }
        for(let j=0;j<pts.length;j+=Math.ceil(pts.length/70))supports.add(pts[j]);
      }
      const extents=hi.map((v,j)=>v-lo[j]);
      const bulk=Math.max(.025,extents.reduce((v,d)=>v*Math.max(.08,d),1));
      const kick=Math.max(.36,Math.min(1.18,1/Math.pow(bulk,.19)));
      const groups=new Map();
      if(b.materials)for(const [triangle,id] of b.materials.entries()){
        if(!groups.has(id))groups.set(id,[]);
        groups.get(id).push(triangle*3,triangle*3+1,triangle*3+2);
      }
      const meshes=groups.size?[...groups].map(([id,ids])=>{
        const part=blank();part.scenery=true;
        for(const j of ids)vertex(part,b.p.slice(j*3,j*3+3),b.n.slice(j*3,j*3+3),b.c.slice(j*3,j*3+3),b.uv.slice(j*2,j*2+2));
        return {mesh:renderer.mesh(part),opts:data.materialOptions?.[id]};
      }):[{mesh:renderer.mesh(b)}];
      return {meshes,center,kick,support:[...supports],restSupport:pts,upper:i===1,matrix:null};
    });
    const angle=Math.hypot(n[0],n[2])>.12?Math.atan2(n[2],n[0]):x*.97+z*.31;
    broken.set(id,{start:time,parts,dir:[Math.cos(angle),Math.sin(angle)],settled:false});
    if(entry.original){free(entry.original);entry.original=null;}
    return true;
  }
  function partMatrix(part,hit,target,elapsed){
    const t=Math.min(settleTime,Math.max(0,elapsed)), s=t/settleTime;
    const ease=s*s*(3-2*s);
    const drift=(1-(1-s)**3)*(part.upper?1.02:-.68)*part.kick;
    const [dx,dz]=hit.dir;
    const cx=part.center[0]+dx*drift,cz=part.center[2]+dz*drift;
    const lean=(part.upper?1.44:-.86)*ease;
    const m=matTRS(cx,0,cz,dz*lean,.17*ease,-dx*lean);
    let floor=-Infinity;
    for(const [px,py,pz] of (t===settleTime?part.restSupport:part.support)){
      const x=cx+m[0]*px+m[4]*py+m[8]*pz;
      const z=cz+m[2]*px+m[6]*py+m[10]*pz;
      const ground=groundHeight?.(x,z)??target.y;
      floor=Math.max(floor,ground-(m[1]*px+m[5]*py+m[9]*pz));
    }
    const ballistic=part.center[1]+(part.upper?.85:.48)*part.kick*t-4.9*t*t;
    m[13]=Math.max(floor+.012,ballistic);
    return m;
  }
  function draw(time,visible,pass='all'){
    for(const entry of items) {
      const {id,x,z}=entry.target;
      const hit=broken.get(id);
      if((pass==='originals'&&hit)||(pass==='debris'&&!hit))continue;
      if(hit&&time-hit.start>=settleTime)hit.settled=true;
      if(!visible(x,z,entry.source.viewDistance??41,hit?10:7))continue;
      if(!hit){
        if(!entry.external){
          if(!entry.original){const {data,indices}=entry.source();entry.original=renderer.mesh(data,indices);}
          renderer.draw(entry.original,identity);
        }
        continue;
      }
      for(const part of hit.parts){
        const matrix=part.matrix??partMatrix(part,hit,entry.target,time-hit.start);
        if(hit.settled&&!part.matrix){part.matrix=matrix;part.support=null;part.restSupport=null;}
        for(const {mesh,opts} of part.meshes)renderer.draw(mesh,matrix,opts);
      }
    }
  }
  // External GLB props and landmarks are transformed in their own draw pass.
  // Batched foliage is detached once and rendered as an individual mesh.
  function takeGravity(id){
    const entry=items[id];if(!entry||broken.has(id))return false;
    if(gravity.has(id))return true;
    if(!entry.gravityExternal){
      const src=entry.source();
      if(!src?.data?.p?.length)return false;
      entry.gravityMesh=renderer.mesh(src.data,src.indices);
    }
    gravity.set(id,{matrix:identity,pose:null});return true;
  }
  function moveGravity(id,b){
    const entry=items[id],state=gravity.get(id);if(!entry||!state)return;
    state.pose=b;if(b.stored)return;
    if(b.quat&&b.abismoPivot){
      const [x,y,z,w]=b.quat,k=b.scale??1;
      const rotation=new Float32Array([
        (1-2*(y*y+z*z))*k,2*(x*y+z*w)*k,2*(x*z-y*w)*k,0,
        2*(x*y-z*w)*k,(1-2*(x*x+z*z))*k,2*(y*z+x*w)*k,0,
        2*(x*z+y*w)*k,2*(y*z-x*w)*k,(1-2*(x*x+y*y))*k,0,b.x,b.y,b.z,1]);
      state.matrix=mul(rotation,mat(...b.abismoPivot.map(v=>-v)));
      return;
    }
    const {x,y,z,height}=entry.target,mid=Math.min(2,height*.45);
    // Stretch in the direction of the hole, keeping the rendered model and
    // its origin together as it changes orientation.
    const placement=matTRS(b.x,b.y+mid*b.thin,b.z,b.tilt*.42,b.yaw,b.tilt,b.thin,b.elong,b.thin);
    state.matrix=mul(placement,mat(-x,-y-mid,-z));state.pose=b;
  }
  function gravityDraw(id,mesh,transform,options){
    const state=gravity.get(id);
    if(state){if(!state.pose?.stored)renderer.draw(mesh,mul(state.matrix,transform),options); }
    else if(!broken.has(id))renderer.draw(mesh,transform,options);
  }
  function drawGravity(visible){
    for(const [id,{matrix,pose}] of gravity){
      const entry=items[id];if(entry.gravityMesh&&pose&&!pose.stored&&visible(pose.x,pose.z,57,13))
        renderer.draw(entry.gravityMesh,matrix,{});
    }
  }
  function clear(){
    for(const id of gravity.keys()){
      const e=items[id];if(e.gravityMesh){free(e.gravityMesh);e.gravityMesh=null;}
    }
    gravity.clear();
    for(const h of broken.values())for(const p of h.parts)for(const m of p.meshes)free(m.mesh);
    broken.clear();
  }
  return {add,targets,contact,cut,draw,clear,takeGravity,moveGravity,gravityDraw,drawGravity,
    rehomeGravity:id=>{const e=items[id];if(e?.gravityMesh){free(e.gravityMesh);e.gravityMesh=null;}gravity.delete(id);},
    markGravityExternal:id=>{if(items[id])items[id].gravityExternal=true;},
    gravityPose:id=>gravity.get(id)?.pose??null,
    split:id=>broken.has(id),
    active:id=>broken.has(id)||gravity.has(id),
    get brokenCount(){return broken.size;},
    get fallenCount(){let c=0;for(const h of broken.values())if(h.settled)c++;return c;},
    get vertexCount(){return items.reduce((v,e)=>v+(e.original?.count??0),0);}};
}
