import {valeGrade,valeLakeRadius,VALE_CAMP,valeRoadDistance} from './vale-layout.js?v=capim-tr3';
import {valeCoast,sectorAt} from './vale-sectors.mjs?v=so-mapa96';
const {sin,cos,hypot,floor,min,max}=Math;
const rand=(i,j,s=0)=>{let n=Math.imul(i+419,0x9e3779b1)^Math.imul(j+59,0x85ebca77)^Math.imul(s+2,0x27d4eb2d);n=Math.imul(n^(n>>>16),0xc2b2ae35);n=Math.imul(n^(n>>>13),0x27d4eb2d);return ((n^(n>>>16))>>>0)/4294967296;};
// One jittered root per cell, including under the canopy and along paths.
export const step=.26;
export const meadow=(x,z)=>sectorAt(x,z)==='woodland'&&valeCoast(x,z)&&valeLakeRadius(x,z)>1.01&&hypot(x-VALE_CAMP.x,z-VALE_CAMP.z)>1.25;
export const gold=(x,z)=>.48+.24*sin(.28*x+.15*z+sin(.39*z))+.19*cos(.37*z-.17*x)+.11*sin(.91*x+.73*z);
export function* field(){
 for(let j=-56;j<=963;j++)for(let i=-963;i<=56;i++){
  const x=(i+.5*(j&1)+.67*(rand(i,j,1)-.5))*step,z=(j+.67*(rand(i,j,2)-.5))*step;
  if(!meadow(x,z))continue;
  const rank=rand(i,j,3),straw=gold(x,z)+.37*(rand(i,j,4)-.5)>.57;
  const path=min(1,valeRoadDistance(x,z)*.43);
  yield {x,z,y:valeGrade(x,z)-.032,rank,straw,radius:.36,
   height:(.44+.19*rank+.045*sin(.8*x+.7*z))*(.37+.63*path),yaw:rand(i,j,5)*6.283185};
 }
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
// The Blender export uses normalized 16-bit corner colors.
export function clayTuft(array){
 const j=new DataView(array).getUint32(12,true);
 const d=JSON.parse(new TextDecoder().decode(new Uint8Array(array,20,j))),bin=array.slice(28+j);
 const mesh=d.meshes[0].primitives[0],a=mesh.attributes;
 return {p:access(bin,d,a.POSITION),n:access(bin,d,a.NORMAL),
  c:Float32Array.from(access(bin,d,a.COLOR_0),v=>v/65535),size:4,i:access(bin,d,mesh.indices)};
}
// Folded fans keep the five tips in the middle distance, three at the horizon.
function fan(level){
 const p=[],n=[],c=[],i=[];
 for(let k=-2;k<=2;k++){
  if(!level&&Math.abs(k)===2)continue;
  const t=Math.abs(k),h=[1,.75,.46][t],x=[.064,.365,.38][t]*Math.sign(k||1);
  const w=level?.13:.25,b=p.length/3;
  const add=(u,y,v,side,shade)=>{
   p.push(u,y,v);n.push(side,.48,.64);
   c.push((.044+.69*y*y)*shade,(.134+.72*y)*shade,(.006+.067*y)*shade);
  };
  add(k*.034-w,0,0,-.5,1);add(k*.034+w,0,0,.5,.75);add(x,h,0,-.3,1);
  if(!level)i.push(b,b+1,b+2);
  else{
   add(x*.38-.06,h*.61,.025,-.6,1);add(x*.38+.06,h*.61,.025,.6,.79);
   i.push(b,b+1,b+3,b+3,b+1,b+4,b+3,b+4,b+2);
   if(level===2){
    add(x*.38,h*.61,.074,-.7,1.23);
    i.splice(-3,3,b+3,b+5,b+2,b+5,b+4,b+2);
   }
  }
 }
 return {p:new Float32Array(p),n:new Float32Array(n),c:new Float32Array(c),i:new Uint16Array(i),size:3};
}
export const CAPIM_VS=`
precision highp float;
attribute vec3 p,n;
attribute vec4 c;
attribute vec4 root,pose,tint;
uniform mat4 vp;
uniform highp vec3 eye;

uniform float tempo;
uniform vec4 foot,trail;
varying mediump vec3 pigment,normal;
varying highp vec3 world;
varying mediump float tuftKey;
void main(){

 vec3 raw=vec3(p.x*root.w,p.y*pose.z,p.z*root.w);
 float f=clamp(p.y,0.,1.);
 float weight=f*f*f*(f*(f*6.-15.)+10.);
 vec3 v=vec3(raw.x*pose.x+raw.z*pose.y,raw.y,-raw.x*pose.y+raw.z*pose.x);
 // Two travelling waves. The base stays anchored even during contact.
 float wave=sin(tempo*2.23-dot(root.xz,vec2(.72,.48)))+.35*sin(tempo*3.64+root.z*1.24);
 vec2 bend=vec2(.125,.054)*wave;
 vec2 delta=root.xz-foot.xy;
 if(dot(delta,delta)<25. && abs(root.y-foot.z)<.82){
   vec2 path=trail.xy-foot.xy;
   float t=clamp(dot(delta,path)/max(.0001,dot(path,path)),0.,1.);
   vec2 side=delta-path*t;
   float reach=(1.-smoothstep(.08,.91,length(side)))*(1.-.86*t*t);
   bend+=reach*(.34*side/max(.21,length(side))+.23*trail.zw);
   v.y*=1.-.31*weight*reach;
 }
 v.xz+=bend*pose.z*weight;
 v.xz*=min(1.,pose.w*inversesqrt(max(.000001,dot(v.xz,v.xz))));
 world=root.xyz+v;
 vec3 q=n/vec3(root.w,pose.z,root.w);
 normal=normalize(vec3(q.x*pose.x+q.z*pose.y,q.y,-q.x*pose.y+q.z*pose.x));
 vec3 straw=vec3(c.g*1.17,c.g*.91,c.g*.36);
 pigment=mix(c.rgb,straw,tint.w)*tint.rgb;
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
 float light=.77+.26*facing;
 float bounce=.115*smoothstep(-.4,.9,n.y);
 vec3 c=pigment*mix(vec3(.90,.98,1.05),vec3(1.04,1.015,.88),facing)*(light+bounce);
 float d=distance(world,eye),haze=.08*smoothstep(42.,112.,d)+.32*smoothstep(110.,215.,d);
 c=mix(c,fog,haze);
 c=mix(c,c*vec3(.64,.29,.42)+vec3(.075,.009,.025),night);
 gl_FragColor=vec4(c,1.);
}`;
export async function loadBosqueGrass(renderer){
 const gl=renderer.gl,inst=gl.getExtension('ANGLE_instanced_arrays');
 if(!inst)throw Error('ANGLE_instanced_arrays não disponível');
 const r=await fetch(new URL('../assets/vale/grama-clay.glb',import.meta.url));
 if(!r.ok)throw Error('Grama Clay indisponível');
 const datasets=[fan(0),fan(1),fan(2),clayTuft(await r.arrayBuffer())];
 const prog=gl.createProgram();
 function shader(type,body){const o=gl.createShader(type);gl.shaderSource(o,body);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o;}
 const vs=shader(gl.VERTEX_SHADER,CAPIM_VS),fs=shader(gl.FRAGMENT_SHADER,CAPIM_FS);
 gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.deleteShader(vs);gl.deleteShader(fs);
 const L=Object.fromEntries(['foot','trail','vp','eye','fog','tempo','scars[0]','scarCount','night','lodMix'].map(k=>[k,gl.getUniformLocation(prog,k)])),
 A=Object.fromEntries(['p','n','c','root','pose','tint'].map(k=>[k,gl.getAttribLocation(prog,k)]));
 const buf=(arr,type=gl.ARRAY_BUFFER)=>{const b=gl.createBuffer();gl.bindBuffer(type,b);gl.bufferData(type,arr,gl.STATIC_DRAW);return b;};
 // pow(color*tint,.455) == pow(color,.455)*pow(tint,.455); do it once, off the GPU hot path.
 const gamma=x=>Math.pow(max(0,x),.455);
 const color=m=>m.c.map((v,i)=>m.size===4&&i%4===3?v:gamma(v));
 const meshes=datasets.map(m=>({p:buf(m.p),n:buf(m.n),c:buf(color(m)),i:buf(m.i,gl.ELEMENT_ARRAY_BUFFER),count:m.i.length,size:m.size}));
 function* buildSteps(plan){
   const tiles=new Map(), stats={green:0,capim:0,groups:0,bytes:0,drawCalls:0,triangles:0};
   const size=24,fine=6,worldBounds=()=>[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
   function bounds(bb,p){
    const r=max(p.radius,.57);
    bb[0]=min(bb[0],p.x-r);bb[1]=min(bb[1],p.y-.004);bb[2]=min(bb[2],p.z-r);
    bb[3]=max(bb[3],p.x+r);bb[4]=max(bb[4],p.y+p.height+.08);bb[5]=max(bb[5],p.z+r);
   }
   let processed=0;
   for(const p of field()){
    if(++processed%12500===0)yield {done:processed,total:660000};
    if(plan.treeBlocked(p.x,p.z,.035))continue;
    stats[p.straw?'capim':'green']++;
    const a=floor(p.x/size),b=floor(p.z/size),key=[a,b].join(':');
    let q=tiles.get(key);if(!q){q={x:(a+.5)*size,z:(b+.5)*size,size,bounds:worldBounds(),sub:new Map(),count:0};tiles.set(key,q);}
    const x=floor(p.x/fine),z=floor(p.z/fine),slot=x+':'+z;
    let t=q.sub.get(slot);if(!t){t={x:(x+.5)*fine,z:(z+.5)*fine,size:fine,bounds:worldBounds(),instances:[]};q.sub.set(slot,t);}
    bounds(q.bounds,p);bounds(t.bounds,p);q.count++;
    const shade=plan.canopyShade(p.x,p.z),light=(.91+.13*p.rank)*(1-.49*shade);
    t.instances.push(p.x,p.y,p.z,.83+.26*p.rank,cos(p.yaw),sin(p.yaw),p.height,.52,light,light,light,p.straw?1:0);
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
   stats.total=stats.green+stats.capim;
   let masks=new Float32Array(36);
   function attr(k,b,n,step=0,offset=0){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(A[k]);gl.vertexAttribPointer(A[k],n,gl.FLOAT,false,step,offset);}
   let last,tx,tz;
   function draw({walker,vp,eye,fog,night=0,time=0,frustum,scars=[]}){
    stats.drawCalls=stats.triangles=0;
    if(!vp||!eye||!fog)return;
    // Deterministic planted buffers are uploaded at boot; only normal tile culling uses the camera.
    const planes=projectionPlanes(vp);
    const canSee=g=>inCamera(g,planes);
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
      const m=meshes[level],off=cell.offset??0;
      gl.uniform1f(L.lodMix,mix);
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
       const transitions=[[6,9,3],[11,15,2],[19,26,1]];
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
