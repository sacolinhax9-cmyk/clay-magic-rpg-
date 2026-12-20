import {impactLook,drawImpactFrame,createImpactShader} from './abismo-lab/impact-look.mjs';
import {createHeatLens} from './abismo-lab/airflow.mjs';
import {createFlames,flameSprite} from './abismo-lab/fire.mjs';
import {gasFragment,loftGas,shockPoint,plasmaState} from './abismo-lab/plasma.mjs';
import {createDoomDepth,projectDoomDepth} from './doom-depth.mjs';
import {identity} from './math.js';
import {clamp,ease,seed,norm,mul,add,sub,cross} from './abismo-lab/gravity.mjs';
import {impactSound} from './abismo-lab/thump.mjs';
export function createAbismoFX(renderer,canvas,ground){
 const doc=canvas.ownerDocument,small=doc.createElement('canvas');
 small.width=small.height=360;
 const ctx=small.getContext('2d'),sound=impactSound(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const gl=renderer.gl;let shader=null,gas=null,lens=null,depth=null,ready=false;
 // A single reusable mesh for depth-tested trails behind the actual bodies.
 const CAP=28*10*6;
 const pos=new Float32Array(CAP*3),col=new Float32Array(CAP*3);
 let ribbon=null;
 function renderPull(m,eye){
  if(!ribbon||!eye||!m.paths?.length)return;
  let n=0;
  for(const path of m.paths){
   const points=path.points;
   const fade=Math.min(1,Math.max(0,(path.until-m.age)/.21));
   if(!fade||points.length<2)continue;
   const tint=path.scoop?[1,.68,.33]:[.68,.43,.96];
   const strip=points.map((p,i)=>{
    const t=i/(points.length-1),dir=sub(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)]);
    const width=(path.scoop ? .145 : .096)*t**1.35*fade;
    const half=mul(norm(cross(dir,sub(eye,p))),width);
    return {a:sub(p,half),b:add(p,half),rgb:tint.map(v=>v*(.27+.73*t)*fade)};
   });
   for(let j=1;j<strip.length&&n+6<=CAP;j++){
    const a=strip[j-1],b=strip[j];
    for(const [point,rgb] of [[a.a,a.rgb],[a.b,a.rgb],[b.a,b.rgb],[a.b,a.rgb],[b.b,b.rgb],[b.a,b.rgb]]){
     pos.set(point,n*3);col.set(rgb,n++*3);
    }
   }
  }
  if(!n)return;
  for(const [buffer,data] of [[ribbon.p,pos],[ribbon.c,col]]){
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,n*3));
  }
  ribbon.count=n;
  const culled=gl.isEnabled(gl.CULL_FACE);
  gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);
  try{renderer.draw(ribbon,identity,{glow:.96,alpha:reduced.matches ? .30 : .62});}
  finally{gl.depthMask(true);gl.disable(gl.BLEND);if(culled)gl.enable(gl.CULL_FACE);}
 }
 function prepare(){
  if(ready)return;
  ready=true;
  try{
   const n=new Float32Array(CAP*3);for(let i=1;i<n.length;i+=3)n[i]=1;
   ribbon=renderer.mesh({p:pos,c:col,n,uv:new Float32Array(CAP*2)});
  }catch{}
  try{depth=createDoomDepth(renderer);}catch{}
  try{shader=createImpactShader(doc);shader?.(ctx,180,180,50,impactLook(.28));}catch{}
  try{gas=createFlames(doc,gasFragment);gas?.paint(0);}catch{}
  try{lens=createHeatLens(doc);}catch{}
  ctx.clearRect(0,0,360,360);
 }
 const glow=(x,y,r,col,a)=>{
  if(r<1||a<.01)return;
  const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+col+','+a+')');g.addColorStop(1,'rgba('+col+',0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
 };
 function render(m,vp,projection,eye){
  if(!m||!ready||!depth||m.phase==='done'||m.phase==='failed')return;
  const W=canvas.width,H=canvas.height;
  const P=(p)=>{
   const [x,y,z]=p, w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
   if(w<.7)return null;
   return [(1+(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/w)*W*.5,(1-(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/w)*H*.5,w,H*.5*projection[5]/w];
  };
  function sprite(world,r,draw,full=false,offsetY=0){
   const p=P(world);if(!p)return;
   const d=projectDoomDepth(vp,...world);
   const size=full?r:clamp(r*p[3],6,Math.max(W,H)*1.15);
   const x=p[0],y=p[1]+offsetY;
   if(d===null||x+size<0||y+size<0||x-size>W||y-size>H)return;
   ctx.clearRect(0,0,360,360);
   draw(180/size,p,size);
   depth(small,x-size,y-size,size*2,size*2,W,H,d);
  }
  if(m.phase==='forming'){
   renderPull(m,eye);
   sprite(m.source,Math.max(.65,m.radius*.73),(k,p)=>{
    glow(180,180,102,'150,72,255',.32);glow(180,180,58,'206,165,255',.81);
    const pulse=8+3*Math.sin(m.age*9);glow(180,180,pulse*2,'255,246,232',1);
    const recent=m.hits.slice(-8);
    for(const h of recent){
     const q=P([m.source[0]+h.p[0]*.72,m.origin[1]+h.p[1]*.72,m.source[2]+h.p[2]*.72]);
     if(q)glow(180+(q[0]-p[0])*k,180+(q[1]-p[1])*k,12+20*h.power,'255,176,78',.62);
    }
   });
  }else if(m.phase==='falling'){
   const wind=mul(norm(m.velocity),-1),nose=shockPoint(m.center,m.radius,0,0,m.age,m.omega,wind);
   const p=P(m.center),n=P(nose);
   if(!p||!n)return;
   const atmosphere=plasmaState(m.age);
   if(gas&&!gas.paint(m.age))gas=null;
   const plume=clamp(m.radius*p[3]*5.4,42,Math.max(W,H)*1.12);
   // Gas positions are simulated in world space; batch parcels into a few
   // depth bands so the nose and wake can pass in front of and behind rocks.
   const bands=[[],[],[]];
   const source=m.gas.records, stride=Math.max(1,Math.ceil(source.length/48));
   for(let i=0;i<source.length;i+=stride){
    const c=source[i],age=m.age-c.born,f=age/c.life;if(f<.009||f>=1)continue;
    const a=P(loftGas(c,age)),b=P(loftGas(c,age+.09));if(!a||!b)continue;
    const band=a[2]>p[2]+m.radius*.35?0:a[2]<p[2]-m.radius*.4?2:1;
    bands[band].push({c,a,b,f});
   }
   const shell=P([m.center[0]-wind[0],m.center[1]-wind[1],m.center[2]-wind[2]]);
   for(const [i,b] of bands.entries()){
    if(!b.length&&i!==2)continue;
    const vz=[.75,.20,-.86][i]*m.radius;
    const shift=b.length?loftGas(b[Math.floor(b.length*.5)].c,m.age-b[Math.floor(b.length*.5)].c.born):nose;
    const d=projectDoomDepth(vp,...shift);if(d===null)continue;
    const k=180/plume;
    ctx.clearRect(0,0,360,360);
    for(const {c,a,b:fwd,f} of b){
     const x=180+(a[0]-p[0])*k,y=180+(a[1]-p[1])*k;
     const wid=a[3]*c.r*(.17+.29*f)*k*1.9;
     flameSprite(ctx,gas,[x,y,3],[x+(fwd[0]-a[0])*k,y+(fwd[1]-a[1])*k],wid,wid*(1.8+f),c.i%3+(f>.44?3:0),ease(0,.06,f)*(1-ease(.51,1,f))*.78);
    }
    if(i===2&&shell){
     const x=180+(n[0]-p[0])*k,y=180+(n[1]-p[1])*k,dx=p[0]-n[0],dy=p[1]-n[1],r=p[3]*m.radius*k;
     ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));ctx.scale(.42,1);
     glow(0,0,r*1.56,'255,89,22',atmosphere.density*.62);
     glow(0,0,r*.97,'255,189,112',.72);glow(-r*.18,0,r*.48,'255,245,215',.83);ctx.restore();
    }
    depth(small,p[0]-plume,p[1]-plume,2*plume,2*plume,W,H,d);
   }
  }else if(m.hit){
   const age=m.ageImpact,look=impactLook(age,reduced.matches);
   const [x,y,z]=m.hit;
   if(look){
    // A short localized distortion reads only a small patch of the completed
    // scene. All subsequent flash frames are the original lab frame art.
    sprite([x,y+.34,z],Math.min(Math.min(W,H)*.44,(P([x,y+.34,z])?.[3]??0)*(4.8+2.4*ease(0,.58,age))), (k,p,size)=>{
     const heat=ease(.09,.18,age)*(1-ease(.26,.63,age));
     if(!reduced.matches&&heat>.02&&lens){
      ctx.save();ctx.scale(k,k);ctx.translate(size-p[0],size-p[1]);
      lens(ctx,canvas,1,p,[p[0],p[1]-size*.43,p[2]],size*.65,age,heat*.72);
      ctx.restore();
     }
     if(!shader?.(ctx,180,180,180,look))glow(180,148,140,'255,139,73',look.power*.46);
     drawImpactFrame(ctx,180,180,180,look);
    },true);
   }
   if(age<.82){
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    const a=(1-ease(.08,.82,age))*.78,r=.45+age*12;
    // Surface pressure wave matches the crater rather than remaining in screen space.
    if(m.drawRing)m.drawRing(x,ground(x,z)+.12,z,r,a);
    gl.depthMask(true);gl.disable(gl.BLEND);
   }
  }
 }
 return {prepare,render,arm:()=>sound.arm(),hit:muted=>{sound.mute(muted);sound.fire();}};
}
