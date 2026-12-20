import {createDoomDepth,projectDoomDepth} from './doom-depth.mjs?v=doom-v62';
import {LIFT} from './doom-physics.mjs?v=vale-doom100';
import {drawLensing} from '../singularidade/doom/lensing.mjs?v=cinema90';
import {makeAirflow,drawAirflow} from '../singularidade/doom/airflow.mjs?v=atmosfera92';
import {projectDust,drawDust} from '../singularidade/doom/infall.mjs?v=materia95';
import {volumeGeometry,projectVolume,drawVolume,drawPressure} from '../singularidade/doom/volume.mjs?v=cinema90';
import {drawOpeningCut} from '../singularidade/doom/opening-cut.mjs?v=ritmo89';
import {atomicPose,atomicEdge} from '../singularidade/doom/atomic.mjs?v=ritmo89';
import {corePose,drawCore} from '../singularidade/doom/core.mjs?v=cinema90';
import {drawSeal} from '../singularidade/doom/cartoon.mjs?v=cinema90';
import {drawEmber} from '../singularidade/doom/ember.mjs?v=cinema90';
import {TAU,clamp,smooth,effect} from '../singularidade/doom/geometry.mjs?v=cinema90';
import {stormState,windPoint} from '../singularidade/doom/storm.mjs?v=cinema90';
import {sequence,scattering,cameraBeat} from '../singularidade/doom/sequence.mjs?v=cinema90';
import {MUSIC_START,sceneAt} from '../singularidade/doom/soundtrack.mjs?v=ritmo89';
// The lab's drawing code takes 3D coordinates through a projector. Keep its
// authored effects and timeline; substitute the real Vale camera and props.
export function createDoomVisual(c,renderer){
 const g=c.getContext('2d');
 const core=document.createElement('canvas'), cg=core.getContext('2d');
 let depthDraw;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let W=1,H=1,t=0,light=false,start=0,previous=0,ema=16.67;
 const coarse=matchMedia('(pointer: coarse)');
 const lowMemory=Number.isFinite(navigator.deviceMemory)&&navigator.deviceMemory<=2;
 function warm(){
  if(!depthDraw)depthDraw=createDoomDepth(renderer);
  if(lowMemory||motion.matches)return;
  try{
   const tmp=document.createElement('canvas');tmp.width=32;tmp.height=32;
   drawLensing(tmp.getContext('2d'),16,16,5,3,{open:1,age:-1,squeeze:0},false);
  }catch{}
 }
 const inLight=()=>light;
const rgba=(r,b,c,a)=>'rgba('+r+','+b+','+c+','+clamp(a)+')';
function path(points){g.beginPath();for(let i=0;i<points.length;i++) {const [x,y]=points[i];i?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();}
function poly(pts,color){g.fillStyle=color;path(pts);g.fill()}
function orb(x,y,r,stops){if(r<=0)return;const paint=g.createRadialGradient(x,y,0,x,y,r);for(const [p,color] of stops)paint.addColorStop(p,color);g.fillStyle=paint;g.fillRect(x-r,y-r,r*2,r*2)}
function circle(x,y,r,color){if(r<=0)return;g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
function blastFragments(P,e){
 if(e.age<=0)return;
 const pieces=[];
 for(let i=0;i<(motion.matches||inLight()?18:42);i++){
  const f=scattering(i+404,e.age,0,7.05,0,.62+i%9*.08), p=P(f.x,f.y,f.z);
  if(p[2]>1.1&&p[0]>-60&&p[0]<W+60&&p[1]>-60&&p[1]<H+60)pieces.push([p,f,i]);
 }
 pieces.sort((a,b)=>b[0][2]-a[0][2]);
 for(const [[x,y,,scale],f,i] of pieces){
  const r=clamp(scale*(.047+i%9*.022),.75,17);
  g.save();g.translate(x,y);g.rotate(f.spin+i*1.8);g.globalAlpha=f.alpha*(1-smooth(1.0,2.06,e.age));
  poly([[-r,-r*.28],[r*.25,-r*.8],[r*.92,-r*.12],[r*.56,r*.52],[-r*.54,r*.72]],['#783342','#a85146','#c47a58','#423040'][i%4]);
  poly([[-r,-r*.28],[r*.25,-r*.8],[r*.92,-r*.12],[r*.09,-r*.25]],'#c48774');g.restore();
 }
}
function stormWind(P,depth,front,e){
 const k=e.weather;
 if(k.gust<.022 && k.dust<.022)return;
 g.save();g.lineCap='round';
 if(k.gust>=.022)for(let i=0;i<(motion.matches||inLight()?7:16);i++){
  const n=inLight()?5:9;
  for(let j=1;j<=n;j++){
   const a=windPoint(i,t,(j-1)/n,k), b=windPoint(i,t,j/n,k);
   const p=P(a[0],a[1],a[2]),q=P(b[0],b[1],b[2]);
   const opacity=b[3]*(1-j/(n+1));
   if(opacity<.03||Math.min(p[2],q[2])<1.15||(q[2]<depth)!==front)continue;
   g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);
   g.strokeStyle=rgba(237,158,171,opacity*(i%7===0?.45:.23));
   g.lineWidth=clamp(q[3]*(i%7===0?.15:.055)*opacity,.58,11);g.stroke();
  }
 }
 if(front&&k.dust>.053)for(let i=0;i<13;i++){
  const a=i*TAU/13+.27, rad=1+k.age*(9+i%4*4);
  const p=P(Math.cos(a)*rad,.17+k.age*.78,Math.sin(a)*rad);
  if(p[2]<1.5||p[0]<-W*.3||p[0]>W*1.3)continue;
  orb(p[0],p[1],Math.min(Math.min(W,H)*.23,p[3]*(1+k.age*.73)),[[0,rgba(199,116,101,k.dust*.38)],[.55,rgba(146,75,98,k.dust*.22)],[1,'#983b5100']]);
 }
 g.restore();
}

function groundShock(P,e){
 if(e.age<=0)return;
 for(let i=0;i<3;i++){
  const age=e.age-i*.115;
  if(age<=0||age>1.95)continue;
  const r=.3+age*(i===0?22:17.5);
  const alpha=smooth(0,.09,age)*(1-smooth(.38,1.9,age))*(.54-i*.11);
  let run=[];
  const draw=()=>{if(run.length<2)return;for(const [w,a] of [[13,.19],[6,.36],[2,1]]) {
   g.strokeStyle=rgba(255,173+i*17,186+i*15,alpha*a);g.lineWidth=w;g.beginPath();
   for(let k=0;k<run.length;k++){const [x,y]=run[k];k?g.lineTo(x,y):g.moveTo(x,y)}g.stroke();
  }};
  const steps=inLight()?36:64;
  for(let j=0;j<=steps;j++){const a=j/steps*TAU,p=P(Math.cos(a)*r,.08+i*.05,Math.sin(a)*r);
   if(p[2]>.72)run.push(p);else {draw();run=[];}}
  draw();
 }
}
function impactDust(P,e){
 if(e.age<.12||e.age>3.01)return;
 for(let i=0;i<14;i++){
  const age=e.age-.10-i*.024;if(age<0)continue;
  const a=i*2.399, r=3.8+age*(3.5+i%4);
  const p=P(Math.cos(a)*r,.13+age*.29,Math.sin(a)*r);
  if(p[2]<1.1)continue;
  const intensity=smooth(0,.25,age)*(1-smooth(.54,2.75,age));
  orb(p[0],p[1],Math.min(H*.23,p[3]*(.6+age*1.28)),[[0,rgba(213,122,116,intensity*.26)],[.54,rgba(178,80,93,intensity*.14)],[1,'#983b5100']]);
 }
}

 // Tapered anime gusts sample curved paths in world space. Heads rush
 // inward continuously; each stroke becomes narrow at the far tail.
 function animeWind(P,depth,q,front,calm){
   const force=q.open*(1-smooth(.64,.98,q.squeeze));
   if(force<.01||q.age>=0)return;
   const count=calm?9:inLight()?15:23,steps=8;
   g.save();g.lineJoin='round';
   for(let i=0;i<count;i++){
    const f=(t*(.67+i%4*.084)+i*.618034)%1,a0=i*2.399963+i%4*.21;
    if(f<0)continue;
    const nodes=[];
    for(let k=0;k<=steps;k++){
     const u=k/steps, r0=20+i%5*1.7, r1=2.85+(i%4)*.34;
     const kf=clamp(f-u*(.19+i%4*.045)),pwr=kf*kf;
     const r=r0+(r1-r0)*pwr,angle=a0+1.37*pwr+t*.24;
     nodes.push(P(Math.cos(angle)*r,q.height+(Math.sin(angle*.9)+.56*Math.cos(a0))*(r*.27),Math.sin(angle)*r));
    }
    const alpha=force*smooth(.04,.20,f)*(1-smooth(.83,1,f));
    if(alpha<.035)continue;
    let started=false;
    for(let k=0;k<steps;k++){
     const p=nodes[k],n=nodes[k+1];
     if(Math.min(p[2],n[2])<1.3||((p[2]+n[2])*.5<depth)!==front){started=false;continue;}
     const dx=n[0]-p[0],dy=n[1]-p[1],d=Math.hypot(dx,dy)||1;
     const w=(u,s)=>clamp(s*.20,1.3,7.4)*Math.sin(Math.PI*(.08+.88*u));
     const a=w(k/steps,p[3]),b=w((k+1)/steps,n[3]),ox=-dy/d,oy=dx/d;
     if(!started){g.beginPath();started=true;}
     g.moveTo(p[0]+ox*a,p[1]+oy*a);g.lineTo(n[0]+ox*b,n[1]+oy*b);
     g.lineTo(n[0]-ox*b,n[1]-oy*b);g.lineTo(p[0]-ox*a,p[1]-oy*a);g.closePath();
     if(k===steps-1||Math.min(nodes[k+1][2],nodes[k+2][2])<1.3||((nodes[k+1][2]+nodes[k+2][2])*.5<depth)!==front){
      g.fillStyle=rgba(255,i%3?220:182,i%3?216:204,alpha*(front?.78:.48));g.fill();started=false;
     }
    }
   }
   g.restore();
 }
 function render(cast,vp,projection,mode,seconds,groundHeight,worldFrameMs){
  if(!cast||!g){c.hidden=true;return;}
  const now=performance.now();
  if(c.hidden){start=now;previous=now;ema=16.67;}
  ema=.92*ema+.08*Math.min(85,now-previous);previous=now;
  W=Math.max(1,innerWidth);H=Math.max(1,innerHeight);
  light=mode==='light'||mode==='leve'||lowMemory||(now-start>390&&Math.max(ema,worldFrameMs||0)>24);
  const dpr=Math.min(light?.72:coarse.matches?1.15:1.45,devicePixelRatio||1);
  const wi=Math.ceil(W*dpr),he=Math.ceil(H*dpr);
  if(c.width!==wi||c.height!==he){c.width=wi;c.height=he;}
  c.hidden=false;
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  const clock=sceneAt(seconds),q=sequence(clock),calm=motion.matches;t=q.t;
  const a=atomicPose(seconds-MUSIC_START),e={...effect(t),weather:stormState(t)};
  if(q.intro){e.force*=q.night;e.weather.gust*=q.night;}
  const fp=Math.abs(projection[5])*H*.5;
  const p=(x,y,z)=>{
    x+=cast.x;y+=cast.y;z+=cast.z;
    const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
    const wClamp=Math.max(.65,w);
    return [W*.5+(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/wClamp*W*.5,
      H*.5-(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/wClamp*H*.5,w,fp/wClamp];
  };
  const raisedP=(x,y,z)=>p(x,y+LIFT,z);
  const groundP=(x,y,z)=>p(x,y+groundHeight(cast.x+x,cast.z+z)-cast.y,z);
  const [x,y,depth,s]=raisedP(0,q.height,0);
  const ash=smooth(.54,2.06,q.age);
  const tint=q.skyRed*(1-smooth(1.5,3.55,q.age));
  if(tint>.01){
   const wash=g.createLinearGradient(0,0,0,H);
   wash.addColorStop(0,rgba(98-31*ash,3+8*ash,23+7*ash,.19*tint));
   wash.addColorStop(.62,rgba(35,0,16,.15*tint));
   wash.addColorStop(1,rgba(18,1,12,.26*tint));
   g.fillStyle=wash;g.fillRect(0,0,W,H);
  }
  // Nearby impact still has presence if the camera was turned away. The spell
  // never gets pinned to the screen or mirrored when it is behind the camera.
  if(depth<1.05||Math.abs(x-W*.5)>W*2||Math.abs(y-H*.5)>H*2)return;
  const cp=corePose(Math.max(t,1.86));
  const steady=1+.095*smooth(2.87,8.85,t)+.014*Math.sin(t*4.0)*smooth(2.12,2.87,t);
  cp.body=steady*q.scale;cp.hold=0;cp.spark=0;cp.iris=1;
  cp.disk=Math.max(cp.disk,.96)*(1-smooth(.12,.87,q.squeeze));
  cp.siphon*=.58*(1-q.squeeze);
  cp.corona=(.47+.29*q.overshoot+.19*e.force)*(1-smooth(.28,1,q.squeeze));
  const base=Math.min(W*.133,H*.192,s*2.58),r=base*cp.body;
  const lens={x,y,r:r*(1+cp.rim),depth};
  const air=q.age<0?makeAirflow(raisedP,[x,y,depth,s],q.height,r,cp,t,calm,light):null;
  const dust=projectDust(raisedP,t,q,light,calm);
  const volume=projectVolume(volumeGeometry(clock,q,light||calm),raisedP);
  c.dataset.orbitFx='infall-95';
  c.dataset.disk=air?'airflow-92':'off';
  if(a.charge>.01){
    const strength=(.13+.13*a.peak+.11*a.pulse)*a.charge;
    orb(x,y,base*(3.4-2.0*a.collapse),[[0,rgba(238,119,77,strength*.52)],[.44,rgba(215,74,56,strength*.32)],[1,'#f3755000']]);
  }
  orb(x,y,Math.hypot(W,H)*.52,[[0,rgba(221,21,75,.22*e.force)],[.52,rgba(153,20,53,.11*e.force)],[1,'#9d173a00']]);
  const ground=p(0,.04,0);
  if(ground[2]>1)orb(ground[0],ground[1],Math.min(W,H)*.48,[[0,rgba(255,41,66,.08*e.force+(q.intro?.34*smooth(.22,.64,clock)*(1-smooth(1.19,2.55,clock)):0))],[1,'#f3204600']]);
  groundShock(groundP,e);
  stormWind(raisedP,depth,false,e);
  // This canvas sits above WebGL; explicitly mask the far orbit at the
  // core's silhouette so it cannot paint over the horizon on mobile.
  g.save();
  if(r>.4){g.beginPath();g.rect(0,0,W,H);g.moveTo(x+lens.r,y);g.arc(x,y,lens.r,0,TAU);g.clip('evenodd');}
  drawDust(g,dust.far,lens,light||calm);drawVolume(g,volume,depth,false);
  drawAirflow(g,air,false);
  g.restore();
  if(q.age<0&&r>.4){
    if(!depthDraw)depthDraw=createDoomDepth(renderer);
    const tw=Math.ceil(r*9.8+12),th=Math.ceil(r*5.7+12),ratio=light?.62:Math.min(dpr,1.12);
    const px=x-tw/2,py=y-th/2,cw=Math.ceil(tw*ratio/16)*16,ch=Math.ceil(th*ratio/16)*16;
    if(core.width!==cw||core.height!==ch){core.width=cw;core.height=ch;}
    cg.setTransform(cw/tw,0,0,ch/th,0,0);cg.clearRect(0,0,tw,th);
    const mx=tw/2,my=th/2;
    c.dataset.material=drawLensing(cg,mx,my,r,t,q,true); // single GPU context in-game
    drawCore(cg,mx,my,base,t,{...cp,disk:0},calm,true);
    atomicEdge(cg,mx,my,r*(1+cp.rim),base,seconds-MUSIC_START,a,calm);
    // The soft halo fades at the crop instead of clipping into a rectangle.
    cg.save();cg.globalCompositeOperation='destination-in';
    const edge=cg.createLinearGradient(0,0,0,th);
    for(const [p,a] of [[0,0],[.15,.95],[.24,1],[.76,1],[.85,.95],[1,0]])edge.addColorStop(p,'rgba(0,0,0,'+a+')');
    cg.fillStyle=edge;cg.fillRect(0,0,tw,th);cg.restore();
    const z=projectDoomDepth(vp,cast.x,cast.y+q.height+LIFT,cast.z);
    depthDraw(core,px,py,tw,th,W,H,z);
    c.dataset.depth='world';
  }
  drawAirflow(g,air,true);
  // Back gusts disappear behind the opaque disk, front gusts sweep over it.
  g.save();g.beginPath();g.rect(0,0,W,H);
  if(r>.2){g.moveTo(x+r*1.12,y);g.arc(x,y,r*1.12,0,TAU);}
  g.clip('evenodd');animeWind(raisedP,depth,q,false,calm);g.restore();
  animeWind(raisedP,depth,q,true,calm);
  g.save();g.beginPath();g.rect(0,0,W,H);
  if(r>.2){g.moveTo(x+r*(1+cp.rim),y);g.arc(x,y,r*(1+cp.rim),0,TAU);}
  g.clip('evenodd');stormWind(raisedP,depth,true,e);g.restore();
  drawDust(g,dust.near,lens,light||calm);
  impactDust(groundP,e);
  drawEmber(g,raisedP,clock,q,calm);
  drawOpeningCut(g,x,y,base,clock,calm);
  drawSeal(g,x,y,base,q);
  blastFragments(raisedP,e);
  drawVolume(g,volume,depth,true);
  drawPressure(g,raisedP,q.age,calm);
  if(tint>.01){
   const v=g.createRadialGradient(W*.5,H*.46,Math.min(W,H)*.25,W*.5,H*.46,Math.hypot(W,H)*.57);
   v.addColorStop(0,'#0f061000');v.addColorStop(1,rgba(22,9,17,.34*tint));g.fillStyle=v;g.fillRect(0,0,W,H);
  }
  if(a.shadow>.014){g.fillStyle=rgba(12,5,24,a.shadow*.25*(1-smooth(0,.09,q.age)));g.fillRect(0,0,W,H);}
 }
 return {render,warm,beat:q=>{
  const b=cameraBeat(q,!motion.matches);if(motion.matches)return b;
  const age=q.age,open=q.impulse;
  const slam=age>=0?Math.exp(-age*5.4):0;
  const sustain=q.open*(1-q.squeeze)*.085;
  const k=Math.min(1,open*.52+slam*.96+sustain), phase=q.t*52;
  return {yaw:b.yaw+k*(Math.sin(phase)*.028+Math.sin(phase*.61)*.024),
    pitch:b.pitch+k*(.031*Math.cos(phase*.83)-.017*Math.cos(phase*1.12)),
    roll:b.roll+k*.041*Math.sin(phase*.72),dolly:b.dolly+k*.38*Math.cos(phase*.79),
    x:k*(.24*Math.sin(phase*.94)+.16*Math.sin(phase*.65)),y:k*.28*Math.cos(phase*.79)};
 },hide:()=>{c.hidden=true;}};
}
