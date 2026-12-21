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
 attribute vec2 p;varying vec2 uv;
 void main(){uv=p;gl_Position=vec4(p,0.,1.);}
`,`
 precision mediump float;varying vec2 uv;uniform vec3 f,r,u;uniform float aspect,zoom;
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
 attribute vec3 p,color;attribute float bend;
 uniform mat4 vp;uniform float t;varying vec3 C,W;
 void main(){
  vec3 q=p;float wave=sin(t*1.45+p.x*.8+p.z*.57)*.55+sin(t*2.25+p.z*.98-p.x*.27)*.24;
  q.x+=bend*wave;q.z+=bend*.53*wave;
  gl_Position=vp*vec4(q,1.);C=color;W=q;
 }
`,`
 precision mediump float;varying vec3 C,W;uniform vec3 eye;uniform float aerial;
 void main(){
  float d=length(W-eye);vec3 fog=vec3(.47,.70,.80);
  float fade=smoothstep(26.,102.,d)*(.75-aerial*.53);
  vec3 c=mix(C,fog,fade);
  if(aerial<.5){
   float beam=pow(max(0.,cos((W.x+W.y*1.03+W.z*.17)*.48)),22.);
   float glint=beam*smoothstep(6.,20.,d)*(1.-smoothstep(31.,65.,d))*smoothstep(.2,2.7,W.y)*(1.-smoothstep(9.,15.,W.y))*.12;
   c=mix(c,vec3(1.,.96,.68),glint);
  }
  gl_FragColor=vec4(c,1.);
 }
`);
function loc(p,names){return Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]));}
const su=loc(sky,['f','r','u','aspect','zoom']), lu=loc(land,['vp','t','eye','aerial']);
const sa=gl.getAttribLocation(sky,'p'), pa=gl.getAttribLocation(land,'p'), ca=gl.getAttribLocation(land,'color'), ba=gl.getAttribLocation(land,'bend');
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
 return stones.some(({x:a,z:b,r})=>Math.abs(x-a)<r+pad&&Math.abs(z-b)<r+pad&&((x-a)/(r+pad))**2+((z-b)/(r*.72+pad))**2<1);
}

class Mesh{
 data=[];
 tri(a,b,c,co,c2=co,c3=co,wa=0,wb=0,wc=0){this.data.push(...a,...co,wa,...b,...c2,wb,...c,...c3,wc);}
 quad(a,b,c,d,co){this.tri(a,b,c,co);this.tri(a,c,d,co);}
 upload(){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.data),gl.STATIC_DRAW);const s={b,count:this.data.length/7};this.data=[];return s;}
}
function stalk(out,x,z,y,a,l,w,lean,c,d,wind=1,ink=false){
 const X=cos(a),Z=sin(a), e=lean;
 const left=[x+Z*w,y,z-X*w],right=[x-Z*w,y,z+X*w];
 const middle=[x+X*e*.33,y+l*.63,z+Z*e*.33];
 const m1=[middle[0]+Z*w*.62,middle[1],middle[2]-X*w*.62];
 const m2=[middle[0]-Z*w*.62,middle[1]-.009,middle[2]+X*w*.62];
 const end=[x+X*e,y+l,z+Z*e];
 out.tri(left,right,middle,mul(c,.78),c,d,0,0,l*.063*wind);
 out.tri(left,middle,m1,mul(c,.72),d,mul(d,.70),0,l*.063*wind,l*.063*wind);
 out.tri(right,m2,middle,c,d,mul(d,1.10),0,l*.063*wind,l*.063*wind);
 if(ink){
  const inner=mix(m1,m2,.15), ai=l*.063*wind, bi=l*.18*wind, edge=mix(d,[.105,.18,.105],.56);
  out.tri(m1,inner,end,edge,edge,mul(d,.87),ai,ai,bi);
  out.tri(inner,m2,end,mul(d,.88),d,mul(d,1.09),ai,ai,bi);
 }else out.tri(m1,m2,end,mul(d,.86),d,mul(d,1.13),l*.063*wind,l*.063*wind,l*.18*wind);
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
function lawnTile(tx,tz,high){
 const m=new Mesh(), n=gpu?(high?57:31):(high?43:20), side=8/n;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const x=tx+(i+.5)*side+rand(-.38,.38)*side,z=tz+(j+.5)*side+rand(-.38,.38)*side;
  if(insideStone(x,z,.02))continue;
  const p=path(x,z), trail=1-clamp((p-.66)/.85,0,1);
  const golden=clamp(.47+.37*sin(x*.44+z*.17)+.22*sin(z*.63+x*.07)+trail*.27,0,1);
  const lagoon=clamp(.5+sin(x*.54-z*.4)*.64,0,1)*(1-trail);
  const base=mix(mix([.17,.42,.085],[.068,.39,.25],lagoon*.85),[.52,.40,.115],golden*.62);
  const tip=mix(mix([.65,.84,.24],[.29,.72,.43],lagoon*.9),[1.,.80,.28],golden);
  const light=.15+.85*sunlight(x,z), a=rand(0,TAU),y=H(x,z);
  for(let k=0;k<(high?3:2);k++){
   const ang=a+k*2.39;
   const l=rand(.082,.19)*(1-.25*trail), w=rand(.010,.019)*(high?1:1.65), e=rand(.073,.146)*(high?1:1.52);
   if(!insideStone(x+cos(ang)*e,z+sin(ang)*e,.015))
    stalk(m,x+rand(-.023,.023),z+rand(-.023,.023),y,ang,l,w,e,daylight(mul(base,rand(.88,1.12)),light),daylight(mul(tip,rand(.79,1.03)),light),.82,high);

  }
  const mat=mix(mix([.24,.44,.094],[.08,.37,.20],lagoon*.8),[.63,.52,.15],golden*.62);
  for(let k=0;k<(high?11:9);k++){
   const a1=a+k*2.399+rand(-.065,.065), e1=side*rand(1.02,1.79), l1=rand(.035,.080), w1=side*rand(.185,.254);
   const ox=x+rand(-.24,.24)*side,oz=z+rand(-.24,.24)*side,X=cos(a1),Z=sin(a1),yy=H(ox,oz);
   if(insideStone(ox+X*e1,oz+Z*e1,.022)||insideStone(ox+X*e1*.5,oz+Z*e1*.5,.022))continue;
   const p0=[ox-Z*w1*.65,yy+.008,oz+X*w1*.65],p1=[ox+Z*w1*.65,yy+.012,oz-X*w1*.65];
   const midX=ox+X*e1*.52,midZ=oz+Z*e1*.52,midY=H(midX,midZ)+l1;
   const p2=[midX+Z*w1,midY,midZ-X*w1],p3=[midX-Z*w1,midY+.012,midZ+X*w1];
   const end=[ox+X*e1,H(ox+X*e1,oz+Z*e1)+l1*.63,oz+Z*e1], c=daylight(mul(mat,rand(.86,1.15)),light), ct=mix(c,daylight(tip,light),.18);
   m.tri(p0,p1,p2,mul(c,.77),c,ct,0,0,.007);
   m.tri(p0,p2,p3,mul(c,.77),ct,c,0,.007,.007);
   m.tri(p3,p2,end,c,ct,mul(ct,1.08),.007,.007,.016);
  }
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
function tree(m,x,z,L,w,id){
 const y=H(x,z), co=id%3===0?[.53,.27,.15]:[.47,.22,.125], dx=rand(-.80,.80),dz=rand(-.66,.66);
 const a=[x,y-.14,z], b=[x+dx*.38,y+L*.47,z+dz*.42], c=[x+dx,y+L*.81,z+dz], d=[x+dx*.87,y+L*.94,z+dz];
 const mid=[x+dx*.63,y+L*.65,z+dz*.66];
 branch(m,a,b,w,w*.63,co,8);branch(m,b,mid,w*.63,w*.42,mul(co,1.06),8);
 branch(m,mid,c,w*.42,w*.26,co,8);branch(m,c,d,w*.26,.017,co,7);
 for(let rt=0;rt<5;rt++){
  const a1=rt*TAU/5+id*1.2, xx=x+cos(a1)*w*2.8,zz=z+sin(a1)*w*2.8;
  branch(m,[x,y+w*.48,z],[xx,H(xx,zz),zz],w*.34,.014,mul(co,.82),5);
 }
 const foliage=[[.075,.42,.31],[.11,.50,.32],[.18,.53,.225],[.065,.36,.36]][id%4];
 const far=z>43, clusters=8;
 for(let k=0;k<clusters;k++){
  const aa=k*2.399+id*.81, h=k===0?.92:.51+k*.051, spread=k===0?.026:rand(.12,.21)*(1.27-h);
  const rad=L*rand(.088,.126), yy=y+L*h, xx=x+dx*h+cos(aa)*L*spread, zz=z+dz*h+sin(aa)*L*spread;
  const node=[x+dx*h*.64,yy-L*(k===0?.10:rand(.13,.24)),z+dz*h*.64];
  const elbow=[node[0]*.52+xx*.48,node[1]+L*.08,node[2]*.52+zz*.48];
  const end=[xx,yy+.08,zz], bw=w*rand(.23,.43);
  branch(m,node,elbow,bw,bw*.62,co,6);branch(m,elbow,end,bw*.625,.019,co,5);
  for(let j=0;j<3;j++){
   const aj=aa+j*2.39+rand(-.39,.39), jd=j===0?.15:rand(.55,.98), bx=xx+cos(aj)*rad*jd,bz=zz+sin(aj)*rad*jd,by=yy+rad*(j===0?.32:rand(-.46,.52));
   const br=rad*rand(.58,.88), bh=br*rand(1.05,1.69);
   if(j)branch(m,elbow,[bx,by-.23,bz],bw*.40,.013,mul(co,.96),5);
   const warmth=clamp(.42+h*.33+(-cos(aj)+sin(aj))*.20,0,1);
   bush(m,bx,by,bz,br,bh,mix(mul(foliage,.72),mix(foliage,[.43,.66,.24],.46),warmth),gpu?(far?39:67):(far?17:35),.034+by*.002);
  }
 }
 crowns.push([x-SUN[0]/SUN[1]*L*.75,z-SUN[2]/SUN[1]*L*.75,L*.29,L*.26]);
 obstacles.push([x,z,w*1.18]);
}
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
 obstacles.push([x,z,r*.68]);stones.push({x,z,r:r*.86});
}
function scenery(){
 const m=new Mesh();
 let id=0;
 for(const [x,z,h,w] of [[-11.4,5,11,.38],[12,7,10,.36],[10.8,13.6,12,.30],[-7,12,10,.29],[-4,19,11.9,.24],[16,15,12.8,.39],[-17,15,13.4,.34],[7.1,22,8.4,.30],[-15,24,13.2,.36],[17,26,12.6,.30],[1,35,10,.29],[-9,29,13,.33]])tree(m,x,z,h,w,id++);
 for(let i=0;i<96;i++){
  const x=rand(-62,58),z=rand(6,89);
  if(z<30&&Math.abs(x)<19 || z<50&&path(x,z)<2.1 || obstacles.some(([a,b])=>Math.hypot(a-x,b-z)<2.1))continue;
  tree(m,x,z,rand(6.2,13.9),rand(.20,.38),id++);
 }
 for(const [x,z,r] of [[-3,10,1.45],[9,15,1.65],[-7,22,2.25],[12,24,2.18],[-9,15,2.2],[7.5,32,1.44]]){
  for(let j=0;j<4;j++){const xx=x+rand(-.8,.8),zz=z+rand(-.8,.8);bush(m,xx,H(xx,zz)+r*.44,zz,r*.69,r*.63,[.26,.58,.13],185,.031);}
 }
 for(const [x,z,r] of [[-2.5,6,1.01],[9.5,10,.79],[-12,11,1.2],[.6,23,.66],[-17,21,1.29],[14,31,.88]])rock(m,x,z,r);
 const red=[[.89,.036,.022],[1.,.22,.07],[.24,.12,.042]], ivory=[[.80,.90,.74],[1.,1.,.91],[.96,.74,.14]], rose=[[.52,.18,.39],[1.,.63,.69],[1.,.84,.23]];
 for(const [x,z,p,n,s] of [[1,3.8,ivory,95,1],[-2.8,7,red,96,1.13],[5.2,5,rose,82,.87],[4.6,12.7,red,93,1.02],[-6.1,14.2,ivory,67,1],[8.5,19,red,81,1],[-10.8,21,ivory,65,1],[14.9,10,red,72,.95],[1,26,ivory,51,1]]){
  for(let i=0;i<n;i++){const a=rand(0,TAU),d=Math.sqrt(rng())*rand(1.,2.6),xx=x+cos(a)*d,zz=z+sin(a)*d*.68;if(path(xx,zz)>1.12&&!insideStone(xx,zz,.22))flower(m,xx,zz,p,s);}
 }

 return m.upload();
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
 const {eye,f,r,u,w,h,tan,pix,depth}=softFrame,F=h*.5/tan, data=mesh.b.vertices, near=.078;
 const proj=(a)=>[w*.5+F*a[0]/a[2],h*.5-F*a[1]/a[2],1/a[2]];
 function tri(A,B,C,R,G,Bb){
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
    depth[at]=z;const p=at*4;pix[p]=R;pix[p+1]=G;pix[p+2]=Bb;
   }
  }
 }
 for(let i=0;i<data.length;i+=21){
  const [xx,yy,zz]=[data[i]-eye[0],data[i+1]-eye[1],data[i+2]-eye[2]],z0=xx*f[0]+yy*f[1]+zz*f[2];if(z0 < -1.7||z0>111)continue;
  const v=[];
  for(let k=0;k<=14;k+=7){
   const q=i+k,b=data[q+1]-eye[1],c=data[q+2]-eye[2],a=data[q]-eye[0]+(wind?data[q+6]*sin(phase*1.45+data[q]*.8+data[q+2]*.57)*.55:0);
   v.push([a*r[0]+c*r[2],a*u[0]+b*u[1]+c*u[2],a*f[0]+b*f[1]+c*f[2]]);
  }
  if(v.every(a=>a[2]<near))continue;
  let clipped=v;
  if(v.some(a=>a[2]<near)){
   clipped=[];
   for(let j=0;j<3;j++){
    const a=v[j],b=v[(j+1)%3],ia=a[2]>=near,ib=b[2]>=near;
    if(ia)clipped.push(a);
    if(ia!==ib)clipped.push(mix(a,b,(near-a[2])/(b[2]-a[2])));
   }
  }
  const d=(v[0][2]+v[1][2]+v[2][2])/3, fade=smooth(26,102,d)*(up?.22:.75), lum=1-fade;
  const beam=up?0:Math.max(0,cos((data[i]+data[i+1]*1.03+data[i+2]*.17)*.48))**22*smooth(6,20,d)*(1-smooth(31,65,d))*smooth(.2,2.7,data[i+1])*(1-smooth(9,15,data[i+1]))*.12;
  const co=[.47,.70,.80].map((q,k)=>255*((q*fade+lum*(data[i+3+k]+data[i+10+k]+data[i+17+k])/3)*(1-beam)+[1,.96,.68][k]*beam));
  for(let j=1;j<clipped.length-1;j++)tri(clipped[0],clipped[j],clipped[j+1],...co);
 }
}
function flush(){ctx.putImageData(softFrame.image,0,0);}
const forest=scenery(), tiles=new Map();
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
 if(ctx){raster(mesh);return;}
 gl.bindBuffer(gl.ARRAY_BUFFER,mesh.b);
 gl.vertexAttribPointer(pa,3,gl.FLOAT,false,28,0);
 gl.vertexAttribPointer(ca,3,gl.FLOAT,false,28,12);
 gl.vertexAttribPointer(ba,1,gl.FLOAT,false,28,24);
 gl.drawArrays(gl.TRIANGLES,0,mesh.count);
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
 
 const dpr=Math.min(devicePixelRatio||1,ctx?.70:mobile?1.25:1.5),w=Math.max(1,Math.floor(canvas.clientWidth*dpr)),h=Math.max(1,Math.floor(canvas.clientHeight*dpr));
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
 const visible=[];
 for(let tz=-24;tz<88;tz+=8)for(let tx=-64;tx<64;tx+=8){
  const dx=tx+4-eye[0],dz=tz+4-eye[2],d=Math.hypot(dx,dz);
  if(up&&d>19||!up&&(d>(gpu?74:62)||dot([dx,0,dz],f)<-6||Math.abs(dot([dx,0,dz],r))>Math.max(0,dot([dx,0,dz],f))*tan*aspect+10))continue;
  visible.push({tx,tz,d,tag:tx+','+tz,high:d<(up?15:17)});
 }
 visible.sort((a,b)=>a.d-b.d);
 tick++;
 let work=0, missing=0;
 for(const v of visible){
  let m=tiles.get(v.tag);
  if(!m){m={floor:groundTile(v.tx,v.tz)};tiles.set(v.tag,m);}
  m.used=tick;
  if(!m[v.high]&&work<(!note.hidden?9:2)){
   seed=Math.imul(v.tx+99,73321)^Math.imul(v.tz+101,531809)^77059;
   m[v.high]=lawnTile(v.tx,v.tz,v.high);work++;
  }
  draw(m.floor);
  const grass=m[v.high]??m[!v.high];if(grass)draw(grass);
  if(!m[v.high])missing++;
 }
 if(tiles.size>visible.length+(gpu?12:7)){
  const hidden=[...tiles].filter(([,m])=>m.used!==tick).sort((a,b)=>a[1].used-b[1].used);
  for(const [k,m] of hidden.slice(0,tiles.size-visible.length-(gpu?12:7))){
   for(const obj of [m.floor,m.true,m.false])if(obj)gl.deleteBuffer(obj.b);tiles.delete(k);
  }
 }
 draw(forest);if(ctx)flush();
 for(const a of [pa,ca,ba])gl.disableVertexAttribArray(a);
 if(!missing){note.hidden=true;canvas.dataset.ready='true';}
 canvas.dataset.mode=up?'top':'walk';canvas.dataset.position=x.toFixed(2)+','+z.toFixed(2);
 need=false;if(wind||vx||vz||missing){need=true;frame=requestAnimationFrame(render);}
}
wake();

