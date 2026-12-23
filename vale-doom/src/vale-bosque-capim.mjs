import {valeGrade,valeIsForest,valeSetpieceReserved,valeRoadDistance} from './vale-layout.js?v=clareira98';
import {valeCoast,sectorAt} from './vale-sectors.mjs?v=so-mapa96';
const {sin,cos,hypot,floor,min,max}=Math;
export const BOSQUE_UNIT=6.5, STEP=.089*BOSQUE_UNIT, TILE=27, MODEL_RADIUS=.074;
const rand=(i,j,s=0)=>{let n=Math.imul(i+419,0x9e3779b1)^Math.imul(j+59,0x85ebca77)^Math.imul(s+2,0x27d4eb2d);n=Math.imul(n^(n>>>16),0xc2b2ae35);n=Math.imul(n^(n>>>13),0x27d4eb2d);return ((n^(n>>>16))>>>0)/4294967296;};
export const site=(i,j)=>[(i+.5*(j&1)+.45*(rand(i,j,1)-.5)+.22*sin(.16*i+.19*j))*STEP,(.865*j+.45*(rand(i,j,2)-.5)+.19*sin(.15*j-.24*i))*STEP];
const inForest=(x,z)=>sectorAt(x,z)==='woodland'&&valeCoast(x,z)&&valeIsForest(x,z);
export function isBosqueGrass(x,z){return inForest(x,z)&&!valeSetpieceReserved(x,z)&&valeRoadDistance(x,z)>=2.7;}
export function planBosque(ground,solids=[], {rect={minX:-250,maxX:18,minZ:-18,maxZ:250}}={}){
 const obs=new Map(),grid=new Map(),points=[];
 const key=(x,z,s)=>floor(x/s)+':'+floor(z/s);
 const stat={green:0,capim:0,minGap:Infinity,minH:Infinity,maxH:-Infinity};
 for(const p of solids){const [x,z,r,poly]=p;if(!Number.isFinite(r)||r<=0)continue;const k=key(x,z,6);if(!obs.has(k))obs.set(k,[]);obs.get(k).push([x,z,r,poly]);}
 function clear(x,z,r){
  if(!isBosqueGrass(x,z))return false;
  // Test cardinal footprint points too, to keep all leaves on this side of the biome or track.
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[.707,-.707],[-.707,.707],[-.707,-.707]])if(!isBosqueGrass(x+dx*r,z+dz*r))return false;
  const a=floor(x/6),b=floor(z/6);
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(const [u,v,k,poly] of obs.get(i+':'+j)??[]){
   if((x-u)**2+(z-v)**2>=(k+r)**2)continue;
   if(!poly)return false;
   let inside=true;for(let a=0;a<poly.length;a++){const A=poly[a],B=poly[(a+1)%poly.length],dx=B[0]-A[0],dz=B[1]-A[1],ax=x-A[0],az=z-A[1];
    inside=inside&&(dx*az-dz*ax>=0);const t=max(0,min(1,(dx*ax+dz*az)/(dx*dx+dz*dz||1)));
    if((ax-dx*t)**2+(az-dz*t)**2<(r+.085)**2)return false;
   }
   if(inside)return false;
  }
  return true;
 }
 function add(p){
  const id=key(p.x,p.z,STEP*1.42);let q=grid.get(id);if(!q)grid.set(id,q=[]);q.push(p);points.push(p);
  p.y=ground(p.x,p.z)-.037;
  stat.minH=min(stat.minH,p.y);stat.maxH=max(stat.maxH,p.y);stat[p.straw?'capim':'green']++;
 }
 const j0=floor(rect.minZ/(STEP*.865))-1,j1=Math.ceil(rect.maxZ/(STEP*.865))+1,i0=floor(rect.minX/STEP)-2,i1=Math.ceil(rect.maxX/STEP)+2;
 const siteCache=new Map(),get=(i,j)=>{const k=i+':'+j;let v=siteCache.get(k);if(!v){v=site(i,j);siteCache.set(k,v);}return v;};
 const inside=(x,z)=>x>rect.minX&&x<rect.maxX&&z>rect.minZ&&z<rect.maxZ;
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  const [x,z]=get(i,j), [u,v]=[x/BOSQUE_UNIT,z/BOSQUE_UNIT];
  if(!inside(x,z)||!inForest(x,z))continue;
  const life=.5+.5*sin(u*1.8+cos(v*1.14))*cos(v*1.44);
  if(rand(i,j,12)<.023+.028*(1-life))continue;
  let d=Infinity;
  for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++){if(a===i&&b===j)continue;const [px,pz]=get(a,b);d=min(d,hypot(x-px,z-pz));}
  const radius=d*(.458+.018*rand(i,j,3));
  if(!clear(x,z,radius))continue;
  const p=.5+.5*sin(.81*u+sin(.75*v))*cos(.91*v-.32*u);
  add({x,z,radius,straw:false,type:floor(rand(i,j,5)*5),yaw:rand(i,j,6)*Math.PI*2,height:(.59+.35*rand(i,j,7)+.25*life)*2.45,tint:[.70+.38*p,.90+.12*life,.66+.47*(1-p)],rank:rand(i,j,70)});
 }
 const square=STEP*1.42;
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  const A=get(i,j),B=get(i+1,j);
  for(const [side,E] of [[0,get(i+(j&1),j+1)],[1,get(i+(j&1),j-1)]]){
   const ox=(A[0]+B[0]+E[0])/3,oz=(A[1]+B[1]+E[1])/3,u=ox/BOSQUE_UNIT,v=oz/BOSQUE_UNIT;
   if(!inside(ox,oz)||rand(i,j,8+side)>.19+.53*(.5+.5*sin(1.11*u+.73*v+sin(.92*v))*cos(.91*v-.42*u))||!inForest(ox,oz))continue;
   const ix=floor(ox/square),iz=floor(oz/square),local=[];
   for(let a=ix-1;a<=ix+1;a++)for(let b=iz-1;b<=iz+1;b++)local.push(...(grid.get(a+':'+b)??[]));
   let best=null;
   for(const [dx,dz] of [[0,0],[-.039,-.0195],[.039,-.0195],[0,.0325]]){
    const x=ox+dx,z=oz+dz;let r=.033*BOSQUE_UNIT;
    for(const p of local)r=min(r,hypot(p.x-x,p.z-z)-p.radius-.0018*BOSQUE_UNIT);
    if(r>=.0105*BOSQUE_UNIT&&(!best||best.radius<r)&&clear(x,z,r))best={x,z,radius:r};
   }
   if(!best)continue;
   const f=rand(i,j,33+side);
   add({...best,straw:true,type:floor(rand(i,j,17+side)*5),yaw:rand(i,j,24+side)*Math.PI*2,height:(.69+.31*f)*2.45,tint:[2.93+.53*f,.85+.22*f,.24+.13*f],rank:rand(i,j,72+side)});
  }
 }
 return {points,stat};
}
const bands=[[0,.046,115,154,36],[.046,.168,22,43,15],[.168,1,7,15,7]];
export const grassBand=rank=>rank<.046?0:rank<.168?1:2;
export function visibleGrassTile(group,eye,frustum){
 const dx=group.x-eye[0],dz=group.z-eye[2],pad=(group.size??TILE)*.715+.6;
 if(hypot(dx,dz)>bands[group.band??0][3]+pad+4.0)return false;
 if(!frustum)return true;
 const f=dx*frustum.fx+dz*frustum.fz;
 return f>=-pad&&Math.abs(dx*frustum.fz-dz*frustum.fx)<=pad*(1+frustum.tan)+max(0,f)*frustum.tan;
}
export function projectionPlanes(m){
 const out=[];
 for(let a=0;a<3;a++)for(const f of [-1,1])out.push([m[3]+f*m[a],m[7]+f*m[4+a],m[11]+f*m[8+a],m[15]+f*m[12+a]]);
 return out;
}
function inCamera(g,planes){
 const [a,b,c,x,y,z]=g.bounds;
 return !planes.some(([i,j,k,d])=>i*(i>0?x:a)+j*(j>0?y:b)+k*(k>0?z:c)+d<0);
}
function access(bin,d,id){
 const a=d.accessors[id],v=d.bufferViews[a.bufferView],W={SCALAR:1,VEC3:3,VEC4:4}[a.type],Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
 if(!W||!Type||(v.byteStride&&v.byteStride!==W*Type.BYTES_PER_ELEMENT))throw Error('Formato inesperado de tufo');
 return new Type(bin,(v.byteOffset||0)+(a.byteOffset||0),a.count*W);
}
export function parseBosqueTufts(array){
 const h=new DataView(array);if(h.getUint32(0,true)!==0x46546c67)throw Error('GLB capim inválido');
 const j=h.getUint32(12,true),d=JSON.parse(new TextDecoder().decode(new Uint8Array(array,20,j))),bin=array.slice(28+j);
 const m=new Map();
 for(const n of d.nodes){if(n.mesh===undefined)continue;const k=Number(n.name.match(/([1-5])$/)?.[1])-1,p=d.meshes[n.mesh].primitives[0],a=p.attributes;
  m.set(k,{p:access(bin,d,a.POSITION),n:access(bin,d,a.NORMAL),c:access(bin,d,a.COLOR_0),i:Uint16Array.from(access(bin,d,p.indices)),size:d.accessors[a.COLOR_0].type==='VEC4'?4:3});
 }
 if(m.size!==5)throw Error('Faltam tufos exportados do Blender');return m;
}
export const CAPIM_VS=`
precision highp float;
attribute vec3 p,n;
attribute vec4 c;
attribute vec4 root,pose,tint;
uniform mat4 vp;
uniform highp vec3 eye;
uniform vec2 fade;
uniform float tempo;
uniform vec4 foot,trail;
varying mediump vec3 pigment,normal;
varying highp vec3 world;
varying mediump float tuftKey;
void main(){
 float dist=length(root.xz-eye.xz),keep=1.-smoothstep(fade.x+tint.w,fade.y+tint.w,dist);
 vec3 raw=vec3(p.x*root.w,p.y*pose.z,p.z*root.w);
 float f=clamp((p.y-.010)/.195,0.,1.);
 float weight=f*f*f*(f*(f*6.-15.)+10.);
 vec3 v=vec3(raw.x*pose.x+raw.z*pose.y,raw.y,-raw.x*pose.y+raw.z*pose.x);
 // Two travelling waves. The base stays anchored even during contact.
 float wave=sin(tempo*2.23-dot(root.xz,vec2(.72,.48)))+.35*sin(tempo*3.64+root.z*1.24);
 vec2 bend=vec2(.019,.008)*wave;
 vec2 delta=root.xz-foot.xy;
 if(dot(delta,delta)<25. && abs(root.y-foot.z)<.82){
   vec2 path=trail.xy-foot.xy;
   float t=clamp(dot(delta,path)/max(.0001,dot(path,path)),0.,1.);
   vec2 side=delta-path*t;
   float reach=(1.-smoothstep(.08,.91,length(side)))*(1.-.86*t*t);
   bend+=reach*(.068*side/max(.21,length(side))+.05*trail.zw);
   v.y*=1.-.31*weight*reach;
 }
 v.xz+=bend*pose.z*weight;
 v.xz*=min(1.,pose.w*inversesqrt(max(.000001,dot(v.xz,v.xz))));
 world=root.xyz+v*keep;
 vec3 q=n/vec3(root.w,pose.z,root.w);
 normal=normalize(vec3(q.x*pose.x+q.z*pose.y,q.y,-q.x*pose.y+q.z*pose.x));
 pigment=c.rgb*tint.rgb;
 tuftKey=fract(sin(dot(mod(root.xz,64.),vec2(12.9898,78.233)))*43758.5453);
 gl_Position=vp*vec4(world,1.);
}`;
export const CAPIM_FS=`
precision mediump float;
varying mediump vec3 pigment,normal;
varying highp vec3 world;
varying mediump float tuftKey;
uniform highp vec3 eye;
uniform vec3 fog;
uniform float night,lodMix;
uniform vec3 scars[12];
uniform int scarCount;
void main(){
 if(abs(lodMix)>.0001){
  float noise=tuftKey;
  if((lodMix>0.&&noise>lodMix)||(lodMix<0.&&noise<=-lodMix))discard;
 }
 for(int i=0;i<12;i++){if(i>=scarCount)break;vec3 h=scars[i];if(distance(world.xz,h.xy)<h.z*.92)discard;}
 vec3 n=normalize(normal);
 float facing=smoothstep(-.10,.75,dot(n,normalize(vec3(-.52,.79,.34))));
 float light=.55+.34*facing;
 float bounce=.115*smoothstep(-.4,.9,n.y);
 vec3 c=pigment*mix(vec3(.90,.98,1.05),vec3(1.04,1.015,.88),facing)*(light+bounce);
 float d=distance(world,eye),haze=.08*smoothstep(42.,112.,d)+.32*smoothstep(110.,215.,d);
 c=mix(c,fog,haze);
 c=mix(c,c*vec3(.64,.29,.42)+vec3(.075,.009,.025),night);
 gl_FragColor=vec4(c,1.);
}`;
// Broad, tapered outer leaves retain the tuft silhouette across all LODs.
// Root positions stay fixed. Blade coordinates use the Blender model scale.
export function outerLeaves(m,k,far){
 const p=far?[]:[...m.p],n=far?[]:[...m.n],c=far?[]:[...m.c],i=far?[]:[...m.i];
 const count=5;
 for(let j=0;j<count;j++){
  const a=j*Math.PI*2/count+.13*sin(k+j),x=cos(a),z=sin(a);
  const start=p.length/3;
  for(const side of [-1,1,0]){
   const r=side?-.007:.062+.005*cos(j*4+k);
   p.push(x*r-z*side*.039,side?.009:.161+.021*sin(j*7+k),z*r+x*side*.039);
   n.push(-x*.64,.76,-z*.64);
   c.push(...(side?[.035,.115,.016]:[.28,.61,.067]));
   if(m.size===4)c.push(1);
  }
  i.push(start,start+1,start+2);
 }
 return {p:new Float32Array(p),n:new Float32Array(n),c:new Float32Array(c),i:new Uint16Array(i),size:m.size};
}
export async function loadBosqueGrass(renderer){
 const gl=renderer.gl,inst=gl.getExtension('ANGLE_instanced_arrays');
 if(!inst)throw Error('ANGLE_instanced_arrays não disponível');
 const datasets=await Promise.all(['capim-fundo.glb','capim-facetas.glb','capim-horizonte.glb','capim-bosque.glb'].map(async file=>{
  const r=await fetch(new URL('../assets/vale/'+file,import.meta.url),{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('Modelo '+file+' indisponível');return parseBosqueTufts(await r.arrayBuffer());
 }));
 const prog=gl.createProgram();
 function shader(type,body){const o=gl.createShader(type);gl.shaderSource(o,body);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o;}
 const vs=shader(gl.VERTEX_SHADER,CAPIM_VS),fs=shader(gl.FRAGMENT_SHADER,CAPIM_FS);
 gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.deleteShader(vs);gl.deleteShader(fs);
 const L=Object.fromEntries(['foot','trail','vp','eye','fog','fade','tempo','scars[0]','scarCount','night','lodMix'].map(k=>[k,gl.getUniformLocation(prog,k)])),
 A=Object.fromEntries(['p','n','c','root','pose','tint'].map(k=>[k,gl.getAttribLocation(prog,k)]));
 const buf=(arr,type=gl.ARRAY_BUFFER)=>{const b=gl.createBuffer();gl.bindBuffer(type,b);gl.bufferData(type,arr,gl.STATIC_DRAW);return b;};
 // pow(color*tint,.455) == pow(color,.455)*pow(tint,.455); do it once, off the GPU hot path.
 const gamma=x=>Math.pow(max(0,x),.455);
 const color=m=>m.c.map((v,i)=>m.size===4&&i%4===3?v:gamma(v));
 const meshes=datasets.map((data,level)=>new Map([...data].map(([k,m])=>[k,outerLeaves(m,k,level===0)]).map(([k,m])=>[k,{p:buf(m.p),n:buf(m.n),c:buf(color(m)),i:buf(m.i,gl.ELEMENT_ARRAY_BUFFER),count:m.i.length,size:m.size}])));
 function* buildSteps(plan){
   const tiles=new Map(), stats={...plan.stat,groups:0,bytes:0,drawCalls:0,triangles:0};
   const size=24,fine=6,worldBounds=()=>[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
   function bounds(bb,p){
    const r=max(p.radius,.44);
    bb[0]=min(bb[0],p.x-r);bb[1]=min(bb[1],p.y-.004);bb[2]=min(bb[2],p.z-r);
    bb[3]=max(bb[3],p.x+r);bb[4]=max(bb[4],p.y+.26*max(2.18,p.height));bb[5]=max(bb[5],p.z+r);
   }
   function* plants(){
    let index=0;
    for(const p of plan.points)yield [p,plan.limits?plan.limits[index++]*.01:p.radius];
    for(const p of plan.gaps??[])yield [p,p.radius];
   }
   let processed=0;
   for(const [p,limit] of plants()){
    if(++processed%12500===0)yield {done:processed,total:(plan.stat.total??processed)+(plan.gaps?.length??0)};
    if(plan.treeBlocked?.(p.x,p.z,limit)){stats.treeBlocked=(stats.treeBlocked??0)+1;continue;}
    if(!limit)continue;
    const a=floor(p.x/size),b=floor(p.z/size),key=[a,b,p.type].join(':');
    let q=tiles.get(key);if(!q){q={x:(a+.5)*size,z:(b+.5)*size,size,type:p.type,bounds:worldBounds(),sub:new Map(),count:0};tiles.set(key,q);}
    const x=floor(p.x/fine),z=floor(p.z/fine),slot=x+':'+z;
    let t=q.sub.get(slot);if(!t){t={x:(x+.5)*fine,z:(z+.5)*fine,size:fine,bounds:worldBounds(),instances:[]};q.sub.set(slot,t);}
    bounds(q.bounds,p);bounds(t.bounds,p);q.count++;
    const shade=plan.canopyShade?.(p.x,p.z)??0,tone=p.tint.map((v,i)=>gamma(v)*(1-shade*(i===2?.54:i===1?.66:.70)));
    t.instances.push(p.x,p.y,p.z,limit*(.92+.08*p.rank)/MODEL_RADIUS,cos(p.yaw),sin(p.yaw),max(2.18,p.height),limit,...tone,(p.rank-.5)*7.6);
   }
   const groups=[];
   let uploaded=0;
   for(const q of tiles.values()){
    if(++uploaded%12===0)yield {upload:uploaded,total:tiles.size};
    const all=new Float32Array(q.count*12),children=[];let start=0;
    for(const {instances,...g} of [...q.sub.values()].sort((a,b)=>a.z-b.z||a.x-b.x)){
      all.set(instances,start);children.push({...g,count:instances.length/12,offset:start*4});
      start+=instances.length;
    }
    q.sub.clear();stats.bytes+=all.byteLength;groups.push({...q,sub:null,children,buffer:buf(all)});
   }
   tiles.clear();
   stats.groups=groups.length;
   stats.gapTufts=plan.gaps?.length??0;
   let masks=new Float32Array(36);
   function attr(k,b,n,step=0,offset=0){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(A[k]);gl.vertexAttribPointer(A[k],n,gl.FLOAT,false,step,offset);}
   let last,tx,tz;
   function draw({walker,vp,eye,fog,night=0,time=0,frustum,scars=[]}){
    stats.drawCalls=stats.triangles=0;
    if(!vp||!eye||!fog)return;
    // Deterministic planted buffers are uploaded at boot; only normal tile culling uses the camera.
    const planes=projectionPlanes(vp);
    const canSee=g=>visibleGrassTile(g,eye,frustum)&&inCamera(g,planes);
    if(!groups.some(canSee))return;
    gl.useProgram(prog);gl.uniformMatrix4fv(L.vp,false,vp);gl.uniform3fv(L.eye,eye);gl.uniform3fv(L.fog,fog);
    const x=walker?.x??1000,z=walker?.z??1000;
    const dt=time-(last?.time??time);
    if(!last||dt<=0||dt>.35||hypot(x-last.x,z-last.z)>3){tx=x;tz=z;}
    const follow=1-Math.exp(-dt/.18);
    tx+=(x-tx)*follow;tz+=(z-tz)*follow;
    const scale=max(.48,hypot(x-tx,z-tz));
    gl.uniform4f(L.foot,x,z,walker?.y??0,0);
    gl.uniform4f(L.trail,tx,tz,(x-tx)/scale,(z-tz)/scale);
    last={x,z,time};
    gl.uniform1f(L.tempo,time);gl.uniform1f(L.night,night);
    const cuts=min(12,scars.length);gl.uniform1i(L.scarCount,cuts);
    for(let i=0;i<cuts;i++){const q=scars[i];masks.set([q.x,q.z,q.mask],i*3);}
    if(cuts)gl.uniform3fv(L['scars[0]'],masks);
    for(const k of ['root','pose','tint'])inst.vertexAttribDivisorANGLE(A[k],1);
    function renderTile(cell,g,level,mix=0){
      const m=meshes[level].get(g.type),off=cell.offset??0;
      gl.uniform1f(L.lodMix,mix);gl.uniform2f(L.fade,133,156);
      attr('p',m.p,3);attr('n',m.n,3);attr('c',m.c,m.size);attr('root',g.buffer,4,48,off);attr('pose',g.buffer,4,48,off+16);attr('tint',g.buffer,4,48,off+32);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);inst.drawElementsInstancedANGLE(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,cell.count);
      stats.drawCalls++;stats.triangles+=m.count/3*cell.count;
    }
    try{
     for(const g of groups){
      if(!canSee(g))continue;
      const dx=max(g.bounds[0]-eye[0],0,eye[0]-g.bounds[3]),dz=max(g.bounds[2]-eye[2],0,eye[2]-g.bounds[5]);
      if(hypot(dx,dz)>=28){
       // Coalesce adjacent visible 6 m cells into indexed-instance ranges.
       // Keeps the horizon populated while avoiding partially visible 24 m blocks.
       let run=null;
       for(const t of g.children){
        if(canSee(t)){if(run)run.count+=t.count;else run={offset:t.offset,count:t.count};}
        else if(run){renderTile(run,g,0);run=null;}
       }
       if(run)renderTile(run,g,0);
       continue;
      }
      for(const t of g.children){
       if(!canSee(t))continue;
       const d=hypot(t.x-eye[0],t.z-eye[2]);
       // Retain full Blender detail on one of five interspersed variants.
       const transitions=g.type===0?[[6.2,9.5,3],[11,15.8,2],[23,29,1]]:[[6.2,9.5,2],[16,22,1]];
       let chosen=false;
       for(const [a,b,k] of transitions){
        if(d<=a){renderTile(t,g,k);chosen=true;break;}
        if(d<b){const f=(d-a)/(b-a);renderTile(t,g,k,-f);renderTile(t,g,k-1,f);chosen=true;break;}
       }
       if(!chosen)renderTile(t,g,0);
      }
     }
    }finally{
     for(const k of ['root','pose','tint'])inst.vertexAttribDivisorANGLE(A[k],0);
     for(const k of Object.values(A))gl.disableVertexAttribArray(k);
     gl.useProgram(renderer.program);
    }
   }
   return {draw,stats,groups};
 }
 return {
  build(plan){const it=buildSteps(plan);let v;do{v=it.next();}while(!v.done);return v.value;},
  async buildAsync(plan,onProgress=()=>{}){const it=buildSteps(plan);let v;do{v=it.next();if(!v.done){onProgress(v.value);await new Promise(resolve=>setTimeout(resolve,0));}}while(!v.done);return v.value;}
 };
}
export function encodeBosquePlan(plan){
 const W=24,buf=new ArrayBuffer(12+plan.points.length*W),d=new DataView(buf);
 d.setUint32(0,0x43424731);d.setUint32(4,plan.points.length,true);d.setUint32(8,plan.stat.green,true);
 for(const [i,v] of plan.points.entries()){
  const o=12+i*W;d.setFloat32(o,v.x,true);d.setFloat32(o+4,v.y,true);d.setFloat32(o+8,v.z,true);
  d.setUint16(o+12,Math.round(v.radius*10000),true);d.setUint16(o+14,Math.round(v.height*10000),true);
  d.setUint16(o+16,Math.round(v.yaw/(Math.PI*2)*65535),true);
  d.setUint8(o+18,v.type);d.setUint8(o+19,v.straw?1:0);
  for(let j=0;j<3;j++)d.setUint8(o+20+j,Math.round(v.tint[j]*64));
  d.setUint8(o+23,Math.round(v.rank*255));
 }
 return buf;
}
export function parseBosquePlan(buf,lazy=false){
 const W=24,d=new DataView(buf),magic=d.getUint32(0),n=d.getUint32(4,true),green=d.getUint32(8,true);
 if((magic!==0x43424731&&magic!==0x43424732)||buf.byteLength!==12+n*W||n>700000||green>n)throw Error('Malha estática do Bosque inválida');
 const column=magic===0x43424732,inBytes=new Uint8Array(buf),tmp=new Uint8Array(W),row=column?new DataView(tmp.buffer):d;
 const values=function*(){
  for(let i=0;i<n;i++){
   let o=12+i*W;
   if(column){for(let j=0;j<W;j++)tmp[j]=inBytes[12+j*n+i];o=0;}
   yield {x:row.getFloat32(o,true),y:row.getFloat32(o+4,true),z:row.getFloat32(o+8,true),radius:row.getUint16(o+12,true)/10000,height:row.getUint16(o+14,true)/10000,yaw:row.getUint16(o+16,true)*(2*Math.PI/65535),type:row.getUint8(o+18),straw:row.getUint8(o+19)!==0,tint:[row.getUint8(o+20)/64,row.getUint8(o+21)/64,row.getUint8(o+22)/64],rank:row.getUint8(o+23)/255};
  }
 };
 return {points:lazy?values():[...values()],stat:{green,capim:n-green,total:n}};
}
export async function loadBosquePlan(){
 const r=await fetch(new URL('../assets/vale/capim-bosque-plan.bin.gz?v=capim-tr3',import.meta.url),{signal:AbortSignal.timeout(85000)});if(!r.ok)throw Error('Posições pré-montadas do Bosque indisponíveis');
 let b=await r.arrayBuffer();const magic=new Uint8Array(b,0,2);
 if(magic[0]===31&&magic[1]===139)b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const plan=parseBosquePlan(b,true);
 const [widths,extra]=await Promise.all(['capim-limites.bin?v=bosque55','capim-lacunas.bin?v=bosque56'].map(file=>fetch(new URL('../assets/vale/'+file,import.meta.url),{signal:AbortSignal.timeout(12000)}).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)));
 if(widths?.byteLength===plan.stat.total)plan.limits=new Uint8Array(widths);
 if(plan.limits&&extra&&extra.byteLength%5===0&&extra.byteLength<=700000){
  const view=new DataView(extra),gaps=[];
  for(let i=0;i<view.byteLength;i+=5){
   const x=view.getInt16(i,true)/16,z=view.getInt16(i+2,true)/16,cm=view.getUint8(i+4);
   if(cm>=2&&cm<=36&&isBosqueGrass(x,z))gaps.push(gapTuft(x,z,cm));
  }
  plan.gaps=gaps;
 }

 return plan;
}
// Offline-selected gaps on a 1/8 world grid. No placement search during gameplay.
export function gapTuft(x,z,cm){
 const rank=rand(x*8,z*8,92);
 return {x,z,y:valeGrade(x,z)-.037,radius:cm*.01,rank,type:1,
  yaw:rank*6.2831853,height:2.3+.22*rank,tint:[.86+.23*rank,.98,.79]};
}
