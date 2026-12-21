import {grassGrid,makeGrassCell,sculptGrass,clayCrown,clayWood} from './vegetacao.mjs';
const canvas=document.querySelector('#view'), note=document.querySelector('#status');
const gpu=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'low-power'});
const ctx=gpu?null:canvas.getContext('2d',{alpha:false});
if(!gpu&&!ctx){note.textContent='Este navegador não conseguiu abrir a clareira 3D.';throw Error('Canvas indisponível');}
let gl=gpu;
if(!gpu){let target;gl=new Proxy({
 createBuffer:()=>({}),bindBuffer:(_kind,b)=>target=b,bufferData:(_kind,data)=>{target.vertices=data;},
 getShaderParameter:()=>true,getProgramParameter:()=>true,getUniformLocation:()=>0,getAttribLocation:()=>0
},{get:(o,k)=>o[k]??(()=>null)});}
function program(v,f){
 const p=gl.createProgram();
 for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
  const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s);gl.deleteShader(s);
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
}
const sky=program(`
 attribute vec2 p;varying mediump vec2 uv;
 void main(){uv=p;gl_Position=vec4(p,0.,1.);}
`,`
 precision mediump float;varying mediump vec2 uv;uniform vec3 f,r,u;uniform float aspect,zoom;
 float hash(vec2 s){return fract(sin(dot(mod(s,289.),vec2(27.39,71.17)))*3473.43);}
 float n(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);}
 float cloud(vec2 p){return .51*n(p)+.25*n(p*2.14+8.)+.14*n(p*4.37)+.07*n(p*8.91)+.03*n(p*17.8);}
 void main(){
 vec3 d=normalize(f+zoom*(uv.x*aspect*r+uv.y*u));
 vec3 sun=normalize(vec3(-.63,.61,.58));
 float sy=max(0.,d.y), s=max(0.,dot(d,sun));
 vec3 c=mix(vec3(.59,.85,.93),vec3(.025,.42,.83),pow(sy,.5));
 c=mix(c,vec3(.03,.26,.64),smoothstep(.39,1.,sy)*.66);
 c+=vec3(1.,.72,.32)*(.16*pow(s,10.)+.57*pow(s,36.)+1.1*smoothstep(.998,1.,s));
 if(d.y>.012){
  vec2 p=vec2(d.x,d.z)/(d.y+.27);
  float a=cloud(p*3.4+vec2(7.1,11.8))+.16*n(p*1.4+2.);
  float b=cloud(p*3.4+vec2(7.1,11.8)+vec2(-.28,.14))+.16*n(p*1.4+2.);
  float mask=smoothstep(.548,.640,a)*smoothstep(.02,.105,sy);
  float silver=smoothstep(-.02,.105,a-b);
  vec3 shade=mix(vec3(.52,.55,.76),vec3(1.,.96,.82),clamp(.32+silver*.73+pow(s,16.)*.38,0.,1.));
  c=mix(c,shade,mask*.99);
 }
 gl_FragColor=vec4(c,1.);
 }
`);
const land=program(`
 attribute vec3 p,color,normal;attribute float bend;
 uniform mat4 vp;uniform float t,packedGrass;varying mediump vec3 C,W,N;
 varying mediump vec2 bladeInk;
 void main(){
  vec3 q=p;float wave=sin(t*1.45+p.x*.8+p.z*.57)*.55+sin(t*2.25+p.z*.98-p.x*.27)*.24;
  float amount=bend;
  bladeInk=vec2(0.);
  if(packedGrass>.5){
   float code=floor(bend*255.+.5), sw=floor(code*.125);
   float U=code-sw*8.;
   bladeInk=vec2((U-4.)/3.,step(.5,U));
   amount=sw*(.026/31.);
  }
  q.x+=amount*wave;q.z+=amount*.53*wave;
  gl_Position=vp*vec4(q,1.);C=color;W=q;N=normal;
 }
`,`
 precision mediump float;varying mediump vec3 C,W,N;varying mediump vec2 bladeInk;uniform vec3 eye;uniform float aerial;
 void main(){
  float d=length(W-eye);vec3 fog=vec3(.47,.70,.80);
  float fade=smoothstep(26.,102.,d)*(.75-aerial*.53);
  float thinLine=smoothstep(.72,.96,abs(bladeInk.x))*bladeInk.y*(1.-smoothstep(6.,17.,d));
  vec3 base=mix(C,mix(vec3(.105,.173,.074),C,.31),thinLine*.80);
  float detailed=smoothstep(.03,.8,length(N));
  if(detailed>.01){
   float facing=abs(dot(normalize(N),normalize(eye-W)));
   float ink=(1.-smoothstep(.073,.29,facing))*detailed*(1.-smoothstep(29.,67.,d));
   base=mix(base,vec3(.055,.090,.074),ink*.79);
  }
  vec3 c=mix(base,fog,fade);
  if(aerial<.5){
   float beam=pow(max(0.,cos((W.x+W.y*1.03+W.z*.17)*.48)),22.);
   float glint=beam*smoothstep(6.,20.,d)*(1.-smoothstep(31.,65.,d))*smoothstep(.2,2.7,W.y)*(1.-smoothstep(9.,15.,W.y))*.12;
   c=mix(c,vec3(1.,.96,.68),glint);
  }
  gl_FragColor=vec4(c,1.);
 }
`);
function loc(p,names){return Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]));}
const su=loc(sky,['f','r','u','aspect','zoom']), lu=loc(land,['vp','t','eye','aerial','packedGrass']);
const sa=gl.getAttribLocation(sky,'p'), pa=gl.getAttribLocation(land,'p'), ca=gl.getAttribLocation(land,'color'), ba=gl.getAttribLocation(land,'bend'), na=gl.getAttribLocation(land,'normal');
const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
let seed=738211;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};const rand=(a,b)=>a+(b-a)*rng();
const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f), mul=(a,f)=>a.map(v=>Math.min(1,v*f));
const pi=Math.PI, TAU=2*pi, sin=Math.sin, cos=Math.cos, exp=Math.exp, clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const H=(x,z)=>.59*sin(x*.082+z*.057)+.32*sin(z*.18-x*.11)+.12*cos(x*.29+z*.16)+1.65*exp(-((x+30)**2+(z-49)**2)/570);
const path=(x,z)=>Math.abs(x-(3.8+sin(z*.14)*3+sin(z*.052)*2.3));
// Directional shadows from tree crown volumes, baked into chunk vertex colors.
const crowns=[], stones=[];
const SUN=unitLight(-.63,.61,.58);
function unitLight(x,y,z){const l=Math.hypot(x,y,z);return [x/l,y/l,z/l];}
function sunlight(x,z){
 let shade=0;
 for(const [a,b,rx,rz] of crowns){
  const dx=(x-a)/rx,dz=(z-b)/rz,dist=dx*dx+dz*dz;if(dist>1.69)continue;
  const edge=clamp((1.69-dist)/1.47,0,1);
  shade=Math.max(shade,edge*edge*(3-2*edge));
 }
 return (1-shade*.88)*(.925+.075*sin(x*.21-z*.17));
}
const daylight=(c,s)=>[c[0]*(.57+.43*s),c[1]*(.72+.28*s),c[2]*(.91+.12*s)+.042*(1-s)];
function insideStone(x,z,pad=0){
 for(const {x:a,z:b,r,poly} of stones){
  if(Math.abs(x-a)>r+pad||Math.abs(z-b)>r+pad)continue;
  let inside=false, close=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [px,,pz]=poly[i],[qx,,qz]=poly[j];
   if((pz>z)!==(qz>z)&&x<(qx-px)*(z-pz)/(qz-pz)+px)inside=!inside;
   const dx=qx-px,dz=qz-pz,u=clamp(((x-px)*dx+(z-pz)*dz)/(dx*dx+dz*dz),0,1);
   if((x-px-u*dx)**2+(z-pz-u*dz)**2<pad*pad)close=true;
  }
  if(inside||close)return true;
 }
 return false;
}
function buffer(data,index=false){
 const target=index?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER,b=gl.createBuffer();
 gl.bindBuffer(target,b);gl.bufferData(target,index?new Uint16Array(data):new Float32Array(data),gl.STATIC_DRAW);return b;
}
// Generation is synchronous per tile. Reuse one staging buffer, then upload
// its used slice; the GPU copies it immediately, so no per-tile JS arrays.
const lawnLimit=65532;
const packedLawn=gpu?new ArrayBuffer(lawnLimit*16):null;
const lawnData=gpu?new Float32Array(packedLawn):new Float32Array(lawnLimit*7);
const lawnBytes=gpu?new Uint8Array(packedLawn):null;
const lawnIndex=new Uint16Array(lawnLimit*6);
const rgbByte=v=>Math.round(clamp(v,0,1)*255);
class LawnMesh {
 count=0; length=0; parts=[]; inkShader=!!gpu;
 reserve(v,e){if(this.count+v>=lawnLimit||this.length+e>lawnIndex.length)this.flush();}
 vertex(p,c,wind,ink){
  let offset=this.count++*(gpu?4:7);
  lawnData[offset]=p[0];lawnData[offset+1]=p[1];lawnData[offset+2]=p[2];
  if(gpu){
   offset*=4;
   lawnBytes[offset+12]=rgbByte(c[0]);lawnBytes[offset+13]=rgbByte(c[1]);lawnBytes[offset+14]=rgbByte(c[2]);
   lawnBytes[offset+15]=Math.round(clamp(wind/.026,0,1)*31)*8+ink;
  }else{
   lawnData[offset+3]=c[0];lawnData[offset+4]=c[1];lawnData[offset+5]=c[2];lawnData[offset+6]=wind;
  }
 }
 tri(a,b,c,co,c2,c3,wa,wb,wc,ua=0,ub=0,uc=0){
  this.reserve(3,3);const i=this.count;
  lawnIndex[this.length++]=i;lawnIndex[this.length++]=i+1;lawnIndex[this.length++]=i+2;
  this.vertex(a,co,wa,ua);this.vertex(b,c2,wb,ub);this.vertex(c,c3,wc,uc);
 }
 ribbon(rings,basal){
  const rows=rings.length,cols=rings[0].points.length;
  this.reserve(rows*cols,(rows-1)*(cols-1)*6);
  let base=this.count;
  for(const r of rings)for(let j=0;j<cols;j++)this.vertex(r.points[j],r.col[j],r.wind,r.inks?.[j]??0);
  for(let k=0;k<rows-1;k++,base+=cols)for(let j=0;j<cols-1;j++){
   const a=base+j,b=a+cols;
   lawnIndex[this.length++]=a;lawnIndex[this.length++]=a+1;lawnIndex[this.length++]=b;
   if(basal||k<rows-2){lawnIndex[this.length++]=a+1;lawnIndex[this.length++]=b+1;lawnIndex[this.length++]=b;}
  }
  return true;
 }
 flush(){
  if(!this.length)return;
  const b=gl.createBuffer(), ib=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,b);
  const data=gpu?lawnBytes.subarray(0,this.count*16):lawnData.slice(0,this.count*7);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,gpu?lawnIndex.subarray(0,this.length):lawnIndex.slice(0,this.length),gl.STATIC_DRAW);
  this.parts.push({b,packed:!!gpu,ib,count:this.length});
  this.count=0;this.length=0;
 }
 upload(){this.flush();return this.parts;}
}
function release(mesh){
 for(const o of (Array.isArray(mesh)?mesh:[mesh]))if(o){
  gl.deleteBuffer(o.b);if(o.ib)gl.deleteBuffer(o.ib);if(o.n)gl.deleteBuffer(o.n);
 }
}

const ZERO=[0,0,0];
class Mesh{
 data=[];
 constructor(normals=false){this.normals=normals?[]:null;}
 tri(a,b,c,co,c2=co,c3=co,wa=0,wb=0,wc=0,na=ZERO,nb=ZERO,nc=ZERO){
  this.data.push(...a,...co,wa,...b,...c2,wb,...c,...c3,wc);
  if(this.normals)this.normals.push(...na,...nb,...nc);
 }
 quad(a,b,c,d,co){this.tri(a,b,c,co);this.tri(a,c,d,co);}
 upload(){
  const s={b:buffer(this.data),n:this.normals?buffer(this.normals):null,count:this.data.length/7};
  this.data=[];if(this.normals)this.normals=[];return s;
 }
}
function groundTile(x,z){
 const m=new Mesh(), size=8,N=8;
 for(let i=0;i<N;i++)for(let j=0;j<N;j++){
  const a=x+i,b=z+j, v=(cx,cz)=>[cx,H(cx,cz)-.032,cz];
  const c=[.26,.162,.077]; // earth, not a green substitute
  m.quad(v(a,b),v(a+1,b),v(a+1,b+1),v(a,b+1),daylight(c,sunlight(a+.5,b+.5)));
 }
 return m.upload();
}
function lawnTile(tx,tz,lod){
 const m=new LawnMesh(),n=grassGrid(lod,!!gpu),side=8/n,high=lod===2;
 // Each tile owns the precise square. At LOD changes the cells in the
 // halo are clipped to it, so grids with different spacing cannot leave seams.
 const boundaries=[[0,tx,1],[0,tx+8,-1],[2,tz,1],[2,tz+8,-1]];
 for(let i=-2;i<n+2;i++)for(let j=-2;j<n+2;j++){
  const ix=tx/8*n+i,iz=tz/8*n+j;
  const x=(ix+.5)*side,z=(iz+.5)*side;
  const trim=stones.some(a=>Math.abs(x-a.x)<a.r+side*1.8&&Math.abs(z-a.z)<a.r+side*1.8)?insideStone:null;
  const trail=1-clamp((path(x,z)-.61)/.88,0,1);
  const light=sunlight(x,z), cell=makeGrassCell(ix,iz,side,H,()=>light,trail);
  if(trim&&insideStone(...cell.center,0)&&cell.box.every(([x,z])=>insideStone(x,z,0)))continue;
  const edge=i<2||j<2||i>=n-2||j>=n-2;
  let border=null;
  if(edge){
   if(boundaries.some(([axis,pos,side])=>cell.box.every(p=>(p[axis===0?0:1]-pos)*side<=0)))continue;
   border=boundaries.filter(([axis,pos,side])=>cell.box.some(p=>(p[axis===0?0:1]-pos)*side<0));
   if(!border.length)border=null;
  }
  for(const blade of cell.basal)sculptGrass(m,blade,high,trim,border);
  if(lod>0)for(const blade of cell.raised)sculptGrass(m,blade,high,trim,border);
  else if(cell.raised.length)sculptGrass(m,cell.raised[(ix+iz*3>>>0)%cell.raised.length],false,trim,border);
 }
 return m.upload();
}
function branch(m,a,b,w0,w1,co,sides=7) {
 const d=unit(sub(b,a)),k=unit(cross(d,Math.abs(d[1])>.90?[1,0,0]:[0,1,0])),j=cross(d,k);
 const circ=(v,w,i)=>v.map((q,t)=>q+w*(k[t]*cos(i*TAU/sides)+j[t]*sin(i*TAU/sides)));
 for(let i=0;i<sides;i++)m.quad(circ(a,w0,i),circ(a,w0,i+1),circ(b,w1,i+1),circ(b,w1,i),mul(co,.71+.37*(.5+.5*cos((i+.5)*TAU/sides-1.2))));
}
function leaflet(m,x,y,z,w,h,a,c,wind){
 const sx=cos(a),sz=sin(a), tt=rand(-.63,.63);
 const q=[x+w*.16*sz,y+h*.13,z-w*.16*sx],a0=[x-sx*w,y-h*.21,z-sz*w],a1=[x+sz*w*.34,y+h,z-sx*w*.34],a2=[x+sx*w,y+h*.19,z+sz*w],a3=[x+sz*w*tt,y-h*.77,z-sx*w*tt];
 m.tri(a0,a1,q,mul(c,.76),mul(c,1.16),c,wind,wind,wind);m.tri(a1,a2,q,mul(c,1.16),c,c,wind,wind,wind);
 m.tri(a2,a3,q,c,mul(c,.73),c,wind,wind,wind);m.tri(a3,a0,q,mul(c,.73),mul(c,.84),c,wind,wind,wind);
}
function bush(m,x,y,z,r,h,co,n,wind){
 for(let l=0;l<n;l++){
  const a=rand(0,TAU), d=rand(-1,1), rr=Math.sqrt(1-d*d)*rand(.34,1.0), cx=x+r*rr*cos(a),cz=z+r*rr*sin(a),cy=y+d*h*rand(.64,1);
  const base=mul(co,rand(.65,1.28)*(.97+d*.25)), w=r*rand(.080,.20)*(gpu?1:1.27);
  leaflet(m,cx,cy,cz,w,w*rand(.57,1.52),rand(0,TAU),base,wind);
 }
}
const obstacles=[];
const leafColors=[
 [[.110,.405,.270],[.30,.58,.315],[.52,.65,.25]],
 [[.172,.405,.192],[.37,.59,.248],[.67,.67,.266]],
 [[.088,.342,.330],[.22,.505,.44],[.46,.643,.42]],
];
function tree(m,x,z,L,w,id){
 const y=H(x,z),type=id%3,far=z>37||Math.abs(x)>24;
 const co=[[.49,.274,.160],[.52,.322,.204],[.45,.248,.169]][type];
 const dx=rand(-1.55,1.55),dz=rand(-.99,.99),turn=rand(0,TAU);
 const C=h=>[x+dx*(h*h+.16*sin(h*8)),y+h*L,z+dz*h*h+w*.34*sin(h*8)];
 const stem=type===1?[[0,1.55],[.048,1.20],[.21,.94],[.36,.74],[.50,.55],[.65,.37],[.79,.16],[.89,.025]]:
 [[0,1.65],[.05,1.26],[.21,1],[.36,.74],[.53,.57],[.71,.37],[.87,.17],[.99,.025]];
 clayWood(m,stem.map(([h,r])=>[C(h),w*r]),co,far?7:12,turn,.008,!far);
 for(let j=0;j<(far?4:6);j++){
  const a=turn+j*2.399, reach=w*rand(1.9,3.65);
  const fx=x+cos(a)*reach,fz=z+sin(a)*reach, kx=x+cos(a)*reach*.60,kz=z+sin(a)*reach*.60;
  clayWood(m,[[[x,y+w*.60,z],w*.44],[[kx,H(kx,kz)+w*.16,kz],w*.21],[[fx,H(fx,fz)-.028,fz],.008]],mul(co,.82),far?5:8,turn+j);
 }
 // Distinct branching habits: tall and narrow, open umbrella, and leaning oval.
 // The individual secondary branches land inside coherent foliage masses.
 const colors=leafColors[type], number=far?5:type===1?7:6;
 for(let k=0;k<number;k++){
  const ang=turn+k*2.399+rand(-.25,.25), i=k/(number-1), top=k===number-1;
  const bottom=type===1?.56:type===2?.48:.51;
  const h=bottom+i*(.91-bottom)+rand(-.016,.017);
  const stemC=C(h-(type===1?.132:.129));
  const spread=top?L*.033:L*(type===1?.260:type===2?.185:.142)*rand(.78,1.16)*(1-.47*i);
  const end=add3(C(h),[cos(ang)*spread,L*rand(-.022,.036),sin(ang)*spread]);
  const elbow=add3(mix(stemC,end,.61),[cos(ang-.9)*spread*.19,-L*(type===2?.035:.020),sin(ang-.9)*spread*.19]);
  const bw=w*(.50-.23*i)*rand(.88,1.12);
  clayWood(m,[[stemC,bw],[elbow,bw*.63],[end,.016]],co,far?5:8,ang,.008);
  const sx=L*rand(.079,.115)*(type===1?1.38:type===2?1.13:1.0)*(top?1.12:1);
  const sy=sx*(type===0?1.07:type===2?.79:.65), sz=sx*rand(.74,.95);
  const glow=clamp(.43+i*.38+(-cos(ang)+sin(ang))*.17,0,1);
  const body=mix(mix(colors[0],colors[1],glow),colors[2],glow*.33);
  const lumps=[];
  for(let q=0;q<(far?4:6);q++){
   const a=ang+q*2.399+rand(-.22,.22), r=rand(.49,.70), d=rand(.48,.85);
   lumps.push([cos(a)*d,rand(-.57,.68),sin(a)*d,r*rand(.73,1.08),r*rand(.79,1.15),r*rand(.81,1.14)]);
  }
  // The thin branches under individual pads form a visible fork before
  // disappearing into the olive/teal clay crown.
  if(!far)for(let q=0;q<2;q++){
   const a=ang+(q===0?-1.0:1.25);
   const Q=add3(end,[cos(a)*sx*.54,-sy*.12,sin(a)*sz*.54]);
   clayWood(m,[[elbow,bw*.48],[mix(elbow,Q,.58),bw*.29],[Q,.010]],mul(co,.98),6,a,.010);
  }
  clayCrown(m,add3(end,[0,sy*.39,0]),[sx,sy,sz],lumps,body,ang,turn+k*1.87,.021,far);
 }

 crowns.push([x-SUN[0]/SUN[1]*L*.71,z-SUN[2]/SUN[1]*L*.71,L*(type===1?.32:.25),L*.25]);
 obstacles.push([x,z,w*1.24]);
}
const add3=(a,b)=>a.map((v,i)=>v+b[i]);
function flower(m,x,z,palette,scale){
 const y=H(x,z), hh=rand(.19,.41)*scale, xx=x+rand(-.055,.055), zz=z+rand(-.05,.05), pet=rand(.029,.056)*scale, a=rand(0,TAU);
 const leaf=[.16,.37,.10], cc=palette[0],highlight=palette[1];
 branch(m,[x,y,z],[xx,y+hh,zz],.010,.006,leaf,4);
 for(let i=0;i<5;i++){
  const ang=a+i*TAU/5, aa=ang-.55,ab=ang+.55;
  const q=[xx,y+hh,zz],p1=[xx+cos(aa)*pet,y+hh+pet*.33,zz+sin(aa)*pet],p2=[xx+cos(ang)*pet*1.37,y+hh+pet*.61,zz+sin(ang)*pet*1.37],p3=[xx+cos(ab)*pet,y+hh+pet*.41,zz+sin(ab)*pet];
  m.tri(q,p1,p2,mul(cc,.55),cc,highlight,.04,.05,.05);
  m.tri(q,p2,p3,mul(cc,.58),highlight,cc,.04,.05,.05);
 }
 const yy=y+hh+.008,m0=[xx,yy+pet*.25,zz];
 for(let k=0;k<5;k++)m.tri(m0,[xx+cos(k*TAU/5)*pet*.31,yy,zz+sin(k*TAU/5)*pet*.31],[xx+cos((k+1)*TAU/5)*pet*.31,yy,zz+sin((k+1)*TAU/5)*pet*.31],palette[2],palette[2],palette[2],.04,.04,.04);
}
function rock(m,x,z,r){
 const y=H(x,z), ring=Array.from({length:8},(_,i)=>{const w=rand(.87,1.04)*r, a=i*TAU/8, xx=x+w*cos(a),zz=z+w*sin(a)*.75;return [xx,H(xx,zz)-.065,zz];});
 const upper=ring.map(([u,v,w])=>[x+(u-x)*rand(.35,.67),v+r*rand(.32,.64),z+(w-z)*rand(.54,.71)]);
 for(let i=0;i<ring.length;i++){
  const j=(i+1)%8, pale=mul([.77,.62,.40],rand(.53,.95));m.quad(ring[i],ring[j],upper[j],upper[i],pale);m.tri([x-r*.12,y+r*.68,z+r*.08],upper[i],upper[j],mul(pale,1.25));
 }
 obstacles.push([x,z,r*.68]);stones.push({x,z,r:r*1.05,legacy:r*.86,poly:ring});
}
function scenery(){
 const groups=new Map();
 function region(x,z){
  const i=Math.floor(x/14),j=Math.floor(z/14),key=i+','+j;
  if(!groups.has(key))groups.set(key,{x:i*14+7,z:j*14+7,m:new Mesh(true)});
  return groups.get(key).m;
 }
 let id=0;
 for(const [x,z,h,w] of [[-11.4,5,11,.38],[12,7,10,.36],[10.8,13.6,12,.30],[-7,12,10,.29],[-4,19,11.9,.24],[16,15,12.8,.39],[-17,15,13.4,.34],[7.1,22,8.4,.30],[-15,24,13.2,.36],[17,26,12.6,.30],[1,35,10,.29],[-9,29,13,.33]])tree(region(x,z),x,z,h,w,id++);
 for(let i=0;i<96;i++){
  const x=rand(-62,58),z=rand(6,89);
  if(z<30&&Math.abs(x)<19 || z<50&&path(x,z)<2.1 || obstacles.some(([a,b])=>Math.hypot(a-x,b-z)<2.1))continue;
  const h=rand(6.2,13.9),w=rand(.20,.38),state=seed;
  tree(region(x,z),x,z,h,w,id++);seed=state;
 }
 // The new foliage has its own randomness; preserve the previous layout
 // of the bushes, flowers and rocks, which are outside this graphics pass.
 seed=gpu?664208945:2666326735;
 for(const [x,z,r] of [[-3,10,1.45],[9,15,1.65],[-7,22,2.25],[12,24,2.18],[-9,15,2.2],[7.5,32,1.44]]){
  for(let j=0;j<4;j++){const xx=x+rand(-.8,.8),zz=z+rand(-.8,.8);bush(region(xx,zz),xx,H(xx,zz)+r*.44,zz,r*.69,r*.63,[.26,.58,.13],185,.031);}
 }
 for(const [x,z,r] of [[-2.5,6,1.01],[9.5,10,.79],[-12,11,1.2],[.6,23,.66],[-17,21,1.29],[14,31,.88]])rock(region(x,z),x,z,r);
 const red=[[.89,.036,.022],[1.,.22,.07],[.24,.12,.042]], ivory=[[.80,.90,.74],[1.,1.,.91],[.96,.74,.14]], rose=[[.52,.18,.39],[1.,.63,.69],[1.,.84,.23]];
 for(const [x,z,p,n,s] of [[1,3.8,ivory,95,1],[-2.8,7,red,96,1.13],[5.2,5,rose,82,.87],[4.6,12.7,red,93,1.02],[-6.1,14.2,ivory,67,1],[8.5,19,red,81,1],[-10.8,21,ivory,65,1],[14.9,10,red,72,.95],[1,26,ivory,51,1]]){
  for(let i=0;i<n;i++){const a=rand(0,TAU),d=Math.sqrt(rng())*rand(1.,2.6),xx=x+cos(a)*d,zz=z+sin(a)*d*.68;if(path(xx,zz)>1.12&&!stones.some(({x:a,z:b,legacy:r})=>((xx-a)/(r+.22))**2+((zz-b)/(r*.72+.22))**2<1))flower(region(xx,zz),xx,zz,p,s);}
 }

 return Array.from(groups.values(),o=>({x:o.x,z:o.z,mesh:o.m.upload()}));
}
const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
function viewproj(eye,f,r,u,aspect,tan) {
 const near=.065,far=116,A=-(far+near)/(far-near),B=-2*far*near/(far-near);
 const rx=1/(aspect*tan),uy=1/tan;
 return new Float32Array([r[0]*rx,u[0]*uy,-f[0]*A,f[0],r[1]*rx,u[1]*uy,-f[1]*A,f[1],r[2]*rx,u[2]*uy,-f[2]*A,f[2],-dot(r,eye)*rx,-dot(u,eye)*uy,dot(f,eye)*A+B,-dot(f,eye)]);
}
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const skyTex=document.createElement('canvas');skyTex.width=284;skyTex.height=170;
const skyCtx=ctx?skyTex.getContext('2d'):null;
let lastSky='';
function noise2(x,y){
 const ix=Math.floor(x),iy=Math.floor(y), f=smooth(0,1,x-ix),g=smooth(0,1,y-iy);
 function hash(a,b){let n=Math.imul(a,1597334677)^Math.imul(b,3812015801);n=Math.imul(n^(n>>>16),2246822519);return ((n^(n>>>13))>>>0)/4294967296;}
 const a=hash(ix,iy)*(1-f)+hash(ix+1,iy)*f,b=hash(ix,iy+1)*(1-f)+hash(ix+1,iy+1)*f;
 return a*(1-g)+b*g;
}
function shadeSky(f,r,u,aspect,tan,W,H){
 const key=[...f.map(k=>k.toFixed(2)),aspect.toFixed(2)].join();
 if(key!==lastSky){
  lastSky=key;
  const w=skyTex.width,h=skyTex.height, pix=skyCtx.createImageData(w,h), sun=unit([-.63,.61,.58]);
  const cloud=(a,b)=>.51*noise2(a,b)+.25*noise2(a*2.14+8,b*2.14+8)+.14*noise2(a*4.37,b*4.37)+.07*noise2(a*8.91,b*8.91)+.03*noise2(a*17.8,b*17.8);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const v=(1-(j+.5)*2/h)*tan,hx=((i+.5)*2/w-1)*tan*aspect;
   const d=unit([f[0]+r[0]*hx+u[0]*v,f[1]+r[1]*hx+u[1]*v,f[2]+r[2]*hx+u[2]*v]);
   const sy=Math.max(0,d[1]),s=Math.max(0,dot(d,sun)),heat=.16*s**10+.57*s**36+1.1*smooth(.998,1,s), ca=Math.sqrt(sy);
   let c=mix(mix([.59,.85,.93],[.025,.42,.83],ca),[.03,.26,.64],smooth(.39,1,sy)*.66).map((a,k)=>a+[1,.72,.32][k]*heat);
   if(sy>.012){
    const x=d[0]/(sy+.27),z=d[2]/(sy+.27);
    const a=cloud(x*3.4+7.1,z*3.4+11.8)+.16*noise2(x*1.4+2,z*1.4+2);
    const b=cloud(x*3.4+6.82,z*3.4+11.94)+.16*noise2(x*1.4+2,z*1.4+2);
    const silver=clamp(.30+smooth(-.02,.105,a-b)*.73+s**16*.38,0,1);
    c=mix(c,mix([.52,.55,.76],[1,.96,.83],silver),smooth(.548,.640,a)*smooth(.02,.105,sy));
   }
   const ix=(j*w+i)*4;for(let c0=0;c0<3;c0++)pix.data[ix+c0]=255*c[c0];pix.data[ix+3]=255;
  }
  skyCtx.putImageData(pix,0,0);
 }
 ctx.drawImage(skyTex,0,0,W,H);
}
let softFrame=null, depthBuffer=null;
function raster(mesh){
 const {eye,f,r,u,w,h,tan,pix,depth}=softFrame,F=h*.5/tan, data=mesh.b.vertices, norm=mesh.n?.vertices, near=.078;
 const proj=(a)=>[w*.5+F*a[0]/a[2],h*.5-F*a[1]/a[2],1/a[2]];
 function tri(A,B,C,co,coB=co,coC=co){
  const [ax,ay,az]=proj(A),[bx,by,bz]=proj(B),[cx,cy,cz]=proj(C);
  const loX=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),hiX=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5));
  const loY=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),hiY=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5));
  if(loX>hiX||loY>hiY)return;
  const dx=bx-ax,dy=by-ay,ex=cx-ax,ey=cy-ay,area=dx*ey-dy*ex;
  if(Math.abs(area)<.1)return;
  const ii=1/area, dbx=ey*ii,dby=-ex*ii,dcx=-dy*ii,dcy=dx*ii;
  for(let y=loY;y<=hiY;y++){
   let b0=(loX+.5-ax)*dbx+(y+.5-ay)*dby,c0=(loX+.5-ax)*dcx+(y+.5-ay)*dcy;
   let at=y*w+loX;
   for(let x=loX;x<=hiX;x++,at++,b0+=dbx,c0+=dcx){
    if(b0<0||c0<0||b0+c0>1)continue;
    const z=az+(bz-az)*b0+(cz-az)*c0;
    if(z<=depth[at])continue;
    depth[at]=z;const p=at*4;
    const b1=b0*bz/z,c1=c0*cz/z;
    pix[p]=co[3]+(coB[3]-co[3])*b1+(coC[3]-co[3])*c1;
    pix[p+1]=co[4]+(coB[4]-co[4])*b1+(coC[4]-co[4])*c1;
    pix[p+2]=co[5]+(coB[5]-co[5])*b1+(coC[5]-co[5])*c1;
   }
  }
 }
 const indices=mesh.ib?.vertices, walk=indices?.length??data.length/7;
 const cache=indices?new Array(data.length/7):null;
 function V(i){
   const q=i*7;if(cache?.[i])return cache[i];
   const b=data[q+1]-eye[1],wd=wind?data[q+6]*(sin(phase*1.45+data[q]*.8+data[q+2]*.57)*.55+sin(phase*2.25+data[q+2]*.98-data[q]*.27)*.24):0;
   const c=data[q+2]-eye[2]+wd*.53,a=data[q]-eye[0]+wd;
   const D=a*f[0]+b*f[1]+c*f[2];
   const d=norm?Math.hypot(a,b,c):D,fade=smooth(26,102,d)*(up?.22:.75), lum=1-fade;
   const beam=up||!norm?0:Math.max(0,cos((data[q]+data[q+1]*1.03+data[q+2]*.17)*.48))**22*smooth(6,20,d)*(1-smooth(31,65,d))*smooth(.2,2.7,data[q+1])*(1-smooth(9,15,data[q+1]))*.12;
   let ink=0;
   const n=i*3;
   if(norm&&Math.abs(norm[n])+Math.abs(norm[n+1])+Math.abs(norm[n+2])>.02){
    const A=Math.abs((norm[n]*a+norm[n+1]*b+norm[n+2]*c)/Math.max(.001,d));
    ink=(1-smooth(.073,.29,A))*(1-smooth(29,67,d))*.82;
   }
   const V=[a*r[0]+c*r[2],a*u[0]+b*u[1]+c*u[2],D,0,0,0];
   for(let j=0;j<3;j++)V[3+j]=255*(([.47,.70,.80][j]*fade+lum*(data[q+3+j]*(1-ink)+[.055,.090,.074][j]*ink))*(1-beam)+[1,.96,.68][j]*beam);
   if(cache)cache[i]=V;return V;
 }
 for(let i=0;i<walk;i+=3){
  const a=V(indices?indices[i]:i),b=V(indices?indices[i+1]:i+1),c=V(indices?indices[i+2]:i+2);
  if(a[2]<near&&b[2]<near&&c[2]<near||a[2]>116&&b[2]>116&&c[2]>116)continue;
  if(a[2]>=near&&b[2]>=near&&c[2]>=near){tri(a,b,c,a,b,c);continue;}
  const v=[a,b,c],clipped=[];
  for(let j=0;j<3;j++){
   const a=v[j],b=v[(j+1)%3],ia=a[2]>=near,ib=b[2]>=near;
   if(ia)clipped.push(a);
   if(ia!==ib)clipped.push(mix(a,b,(near-a[2])/(b[2]-a[2])));
  }
  for(let j=1;j<clipped.length-1;j++)tri(clipped[0],clipped[j],clipped[j+1],clipped[0],clipped[j],clipped[j+1]);
 }
}
function flush(){ctx.putImageData(softFrame.image,0,0);}
const forest=scenery(), tiles=new Map(), terrainBounds=[];
for(let tz=-24;tz<88;tz+=8)for(let tx=-64;tx<64;tx+=8){
 let lo=Infinity,hi=-Infinity;
 // Peak deviations between samples are bounded by the smooth terrain
 // gradient. Add slack for raised leaves and their bending.
 for(let i=0;i<=8;i+=2)for(let j=0;j<=8;j+=2){
  const h=H(tx+i,tz+j);lo=Math.min(lo,h);hi=Math.max(hi,h);
 }
 terrainBounds.push({tx,tz,y:(lo+hi)*.5+.15,ry:(hi-lo)*.5+.49,tag:tx+','+tz});
}
function foliagePlanes(f,r,u,frameX,frameY){
 const normals=[f];
 for(const [axis,half] of [[r,frameX],[u,frameY]])for(const side of [-1,1])
  normals.push(f.map((n,i)=>n*half+axis[i]*side));
 return normals.map(N=>({N,xz:(Math.abs(N[0])+Math.abs(N[2]))*4.04,y:Math.abs(N[1])}));
}
canvas.dataset.renderer=gpu?'webgl':'software';
let tick=0;
const mobile=matchMedia('(pointer:coarse)').matches;
const keys=new Set(), touches=new Map();
const params=new URLSearchParams(location.search);
const param=(k,def,a,b)=>params.has(k)&&Number.isFinite(+params.get(k))?clamp(+params.get(k),a,b):def;
let x=param('x',0,-21,21),z=param('z',0,-6,39),yaw=param('y',-.035,-1e6,1e6),pitch=param('p',.105,-1.22,.66),up=params.get('top')==='1',wind=params.has('wind')?params.get('wind')==='1':!!gpu&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelector('#top').setAttribute('aria-pressed',up);
document.querySelector('#compare').addEventListener('click',e=>{
 e.preventDefault();const dest=new URL(e.currentTarget.href);
 for(const [k,v] of Object.entries({x,z,y:yaw,p:pitch,top:+up,wind:+wind}))dest.searchParams.set(k,v.toFixed(5).replace(/\.00000$/,''));
 location.assign(dest);
});
let need=true, prev=0, phase=0, frame=0;
document.querySelector('#wind').setAttribute('aria-pressed',wind);
const wake=()=>{need=true;if(!frame)frame=requestAnimationFrame(render);};
function mode(v){up=v;document.querySelector('#top').setAttribute('aria-pressed',up);wake();}
document.querySelector('#start').onclick=()=>{x=0;z=0;yaw=-.035;pitch=.105;mode(false);};
document.querySelector('#top').onclick=()=>mode(!up);
document.querySelector('#wind').onclick=e=>{wind=!wind;e.currentTarget.setAttribute('aria-pressed',wind);wake();};
const keymap={ArrowLeft:'a',ArrowRight:'d',ArrowUp:'w',ArrowDown:'s'};
addEventListener('keydown',e=>{const k=keymap[e.key]||e.key.toLowerCase();if(!'wasd'.includes(k)||k.length!==1||e.altKey||e.ctrlKey||e.metaKey)return;e.preventDefault();keys.add(k);wake();});
addEventListener('keyup',e=>{keys.delete(keymap[e.key]||e.key.toLowerCase());wake();});
addEventListener('blur',()=>{keys.clear();touches.clear();});
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);touches.set(e.pointerId,b.dataset.key);wake();};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{touches.delete(e.pointerId);};
 b.onclick=e=>{if(e.detail===0){const key=b.dataset.key;keys.add(key);wake();setTimeout(()=>keys.delete(key),160);}};
}
let grip=null;
canvas.onpointerdown=e=>{if(grip)return;canvas.setPointerCapture(e.pointerId);grip=[e.pointerId,e.clientX,e.clientY];};
canvas.onpointermove=e=>{
 if(grip?.[0]!==e.pointerId)return;
 yaw+=(e.clientX-grip[1])*.004;pitch=clamp(pitch+(e.clientY-grip[2])*.004,-1.22,.66);grip=[e.pointerId,e.clientX,e.clientY];wake();
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(grip?.[0]===e.pointerId)grip=null;};
addEventListener('resize',wake);
function draw(mesh){
 if(Array.isArray(mesh)){for(const m of mesh)draw(m);return;}
 if(ctx){raster(mesh);return;}
 gl.bindBuffer(gl.ARRAY_BUFFER,mesh.b);
 let stride=mesh.packed?16:28, colorType=mesh.packed?gl.UNSIGNED_BYTE:gl.FLOAT;
 gl.vertexAttribPointer(pa,3,gl.FLOAT,false,stride,0);
 gl.vertexAttribPointer(ca,3,colorType,!!mesh.packed,stride,12);
 gl.vertexAttribPointer(ba,1,colorType,!!mesh.packed,stride,mesh.packed?15:24);
 gl.uniform1f(lu.packedGrass,+!!mesh.packed);
 if(mesh.n){
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.n);gl.enableVertexAttribArray(na);gl.vertexAttribPointer(na,3,gl.FLOAT,false,0,0);
 }else{gl.disableVertexAttribArray(na);gl.vertexAttrib3f(na,0,0,0);}
 if(mesh.ib){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ib);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);}
 else gl.drawArrays(gl.TRIANGLES,0,mesh.count);
 if(mesh.n)gl.disableVertexAttribArray(na);
}
function render(now){
 frame=0;const dt=Math.min(.05,(now-prev)*.001||0);prev=now;
 const move=k=>+(keys.has(k)||Array.from(touches.values()).includes(k));
 const vx=move('d')-move('a'),vz=move('w')-move('s');
 if(!need&&!wind&&!vx&&!vz)return;
 if(vx||vz){
  const speed=dt*3.2/Math.max(1,Math.hypot(vx,vz));
  const tx=clamp(x+(sin(yaw)*vz-cos(yaw)*vx)*speed,-21,21),tz=clamp(z+(cos(yaw)*vz+sin(yaw)*vx)*speed,-6,39);
  if(!obstacles.some(([a,b,r])=>Math.hypot(a-tx,b-tz)<r+.20)){x=tx;z=tz;}
 }
 if(wind)phase+=dt;
 
 const dpr=Math.min(devicePixelRatio||1,ctx?.67:mobile?1.20:1.5),w=Math.max(1,Math.floor(canvas.clientWidth*dpr)),h=Math.max(1,Math.floor(canvas.clientHeight*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
 const aspect=w/h,tan=aspect<1?.72:.594, p=up?-1.515:pitch;
 const f=[sin(yaw)*cos(p),sin(p),cos(yaw)*cos(p)],r=unit(cross(f,[0,1,0])), u=cross(r,f);
 const eye=[x,H(x,z)+(up?11.6:1.50),z+(up?4:0)];
 if(ctx){shadeSky(f,r,u,aspect,tan,w,h);const image=ctx.getImageData(0,0,w,h);if(depthBuffer?.length!==w*h)depthBuffer=new Float32Array(w*h);else depthBuffer.fill(0);softFrame={eye,f,r,u,w,h,tan,image,pix:image.data,depth:depthBuffer};}
 gl.useProgram(sky);gl.uniform3fv(su.f,f);gl.uniform3fv(su.r,r);gl.uniform3fv(su.u,u);gl.uniform1f(su.aspect,aspect);gl.uniform1f(su.zoom,tan);
 gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(sa);gl.vertexAttribPointer(sa,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(sa);
 gl.enable(gl.DEPTH_TEST);gl.useProgram(land);
 gl.uniformMatrix4fv(lu.vp,false,viewproj(eye,f,r,u,aspect,tan));gl.uniform3fv(lu.eye,eye);gl.uniform1f(lu.t,phase);gl.uniform1f(lu.aerial,+up);
 for(const a of [pa,ca,ba])gl.enableVertexAttribArray(a);
 const visible=[], planes=foliagePlanes(f,r,u,tan*aspect,tan);
 for(const {tx,tz,y,ry,tag} of terrainBounds){
  const dx=tx+4-eye[0],dy=y-eye[1],dz=tz+4-eye[2],d=Math.hypot(dx,dz);
  if(d>(up?19:gpu?74:62)||planes.some(({N,xz,y})=>N[0]*dx+N[1]*dy+N[2]*dz+xz+y*ry<-.21))continue;
  const old=tiles.get(tag)?.lod;
  const near=up?10.8:10.2,mid=up?19.1:26,
   lod=d<near+(old===2?1.3:0)?2:d<mid+(old===1?.9:0)?1:0;
  visible.push({tx,tz,d,tag,lod});
 }
 visible.sort((a,b)=>a.d-b.d);
 tick++;
 let budget=9,missing=0,uncovered=0;
 for(const v of visible){
  let m=tiles.get(v.tag);
  if(!m){m={floor:groundTile(v.tx,v.tz),g:[]};tiles.set(v.tag,m);}
  m.used=tick;m.lod=v.lod;
 }
 // Cover the view with real grass first. Refine the closest tiles in later
 // frames; a panorama never needs every tile to be the expensive detail mesh.
 for(const v of visible){
  const m=tiles.get(v.tag);
  if(m.g.some(Boolean))continue;
  if(budget>0){m.g[0]=lawnTile(v.tx,v.tz,0);budget--;}else uncovered++;
 }
 let heavy=0;
 if(!uncovered)for(const v of visible){
  const m=tiles.get(v.tag);
  if(!m.g[v.lod]&&heavy<1){
   m.g[v.lod]=lawnTile(v.tx,v.tz,v.lod);heavy++;
  }
 }
 for(const v of visible){
  const m=tiles.get(v.tag),g=m.g[v.lod]??m.g[1]??m.g[0]??m.g[2];
  if(!m.g[v.lod])missing++;
  draw(m.floor);if(g)draw(g);
  // Drop now-invisible expensive meshes, but keep the lightweight base.
  for(const lod of [1,2])if(lod!==v.lod&&m.g[lod]&&(v.lod<lod||m.g[v.lod])){
   release(m.g[lod]);m.g[lod]=null;
  }
 }
 if(tiles.size>visible.length+(gpu?12:7)){
  const hidden=[...tiles].filter(([,m])=>m.used!==tick).sort((a,b)=>a[1].used-b[1].used);
  for(const [k,m] of hidden.slice(0,tiles.size-visible.length-(gpu?12:7))){
   for(const obj of [m.floor,...m.g])release(obj);tiles.delete(k);
  }
 }
 for(const f0 of forest){
  const dx=f0.x-eye[0],dz=f0.z-eye[2],forward=dx*sin(yaw)+dz*cos(yaw),side=Math.abs(dx*r[0]+dz*r[2]);
  if(up?Math.hypot(dx,dz)>28:forward< -16||forward>109||side>Math.max(0,forward)*tan*aspect+20)continue;
  draw(f0.mesh);
 }
 if(ctx)flush();
 for(const a of [pa,ca,ba])gl.disableVertexAttribArray(a);
 if(!missing){note.hidden=true;canvas.dataset.ready='true';}
 else if(!uncovered)note.hidden=true;
 canvas.dataset.mode=up?'top':'walk';canvas.dataset.position=x.toFixed(2)+','+z.toFixed(2);
 need=false;if(wind||vx||vz||missing){need=true;frame=requestAnimationFrame(render);}
}
wake();

