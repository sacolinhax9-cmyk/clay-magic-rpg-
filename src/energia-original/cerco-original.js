// Rendering-only adapter for the original Codex v55 lab's Cerco Arcano.
import {effects,out,amber,pink} from './magia.js';
import {symmetricTips} from './selos-simetricos.js';
const TAU=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>(x=clamp(x))*x*(3-2*x);
const V=(p,q,s=1)=>p.map((x,i)=>x+s*q[i]);
export const CHARGE=1.05, TRAVEL=.115, BEAM_DURATION=3;
const END=CHARGE+BEAM_DURATION, FADE=.22, FINISH=END+1.32;
const R=.52,DIST=3.05,LENGTH=DIST+.045, Y=.75, escape=[0,0,4.2];
const heading=.63, dir=[Math.cos(heading),0,Math.sin(heading)], dirs=[dir,dir.map(x=>-x)];
export function axes(target,t=0,reduced=false) {
 const theta=reduced?0:TAU*.46*Math.min(END,Math.max(0,t));
 const c=Math.cos(theta),s=Math.sin(theta);
 return dirs.map(([x,,z],side)=>{
  const d=[x*c-z*s,0,x*s+z*c];
  return {d,side,t:[-d[2],0,d[0]],start:V([target[0],Y,target[2]],d,-DIST)};
 });
}
export function targetAt(shot,t){
 return shot.dodgeAt==null?shot.target:V(shot.target,escape,ease((t-shot.dodgeAt)/.20));
}
export function beamHits(shot,t,reduced=false){
 if(t<CHARGE||t>=END)return false;
 const p=targetAt(shot,t), reach=LENGTH*ease((t-CHARGE)/TRAVEL), radius=R+.24;
 return axes(shot.target,t,reduced).some(a=>{
  const x=p[0]-a.start[0],z=p[2]-a.start[2];
  const f=Math.min(reach,Math.max(0,x*a.d[0]+z*a.d[2]));
  return Math.hypot(x-f*a.d[0],z-f*a.d[2])<=radius;
 });
}


export const CERCO_FINISH=FINISH;
export function createCercoOriginal({ctx,rings:data}){
 // Accept aneis.json, a single ring's [height,traces], or just its traces.
 const traces=Array.isArray(data?.[0]?.[1])?data[0][1]:typeof data?.[0]==='number'?data[1]:data;
 const rings=symmetricTips(traces);
 const white=[255,248,246];
 let u,projection,reduced;
 const rgba=(a,b)=>`rgba(${a.join(',')},${clamp(b)})`;
 const YUP=[0,1,0];
 const muzzleColors=[amber,pink];
 const {glint,trail,shard}=effects(ctx,project,()=>u);
 function project(v){return projection(...v)}
 function path(points,close=false){
  const p=new Path2D(); points.forEach((v,i)=>{const q=project(v);if(i)p.lineTo(...q);else p.moveTo(...q)});if(close)p.closePath();return p;
 }
 function line(points,color,w=1){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke(path(points))}
 function fill(points,color){ctx.fillStyle=color;ctx.fill(path(points,true))}
 function circle(p,r,plane=[1,0,0],across=[0,0,1]) {
  return Array.from({length:41},(_,i)=>{const a=i/40*TAU;return V(V(p,plane,r*Math.cos(a)),across,r*Math.sin(a))});
 }
 function glow(p,r,col,alpha){
  const [x,y]=project(p),g=ctx.createRadialGradient(x,y,0,x,y,r*u);
  g.addColorStop(0,rgba([237,250,255],alpha));g.addColorStop(.25,rgba(col,alpha*.75));g.addColorStop(1,rgba(col,0));
  ctx.fillStyle=g;ctx.fillRect(x-r*u,y-r*u,2*r*u,2*r*u);
 }
 // During combat the two mouths coincide exactly with the collision axes.
 // Outside that window they travel on opposite sides of a spiral.
 function portal(point,side,time,calm=reduced){
  const ray=axes(point,time,calm)[side];
  if(calm)return ray;
  const enter=out(time/.59),exit=ease((time-END)/.86);
  // Carry angular velocity into the inward turn before easing to rest.
  const after=clamp((time-END)/.86);
  const twist=-1.2*(1-enter)+3.2*exit+TAU*.46*.86*after*(1-after)**2;
  const [x,,z]=ray.d,cs=Math.cos(twist),sn=Math.sin(twist);
  const d=[x*cs-z*sn,0,x*sn+z*cs];
  const r=DIST*enter*(1-exit);
  return {side,d,t:[-d[2],0,d[0]],start:V([point[0],Y+Math.sin(Math.PI*exit)*.49,point[2]],d,-r)};
 }
 function mouth(ray,time,point){
  const col=muzzleColors[ray.side];
  const born=ease((time-.27)/.56),gone=ease((time-END)/.48);
  const k=reduced?ease(time/.6)*(1-gone):born*(1-gone);
  const scale=reduced?1:k+.12*Math.sin(Math.PI*born);
  const angle=(ray.side?1:-1)*(reduced?0:time*.77+2.4*(born-1)+gone*3.8);
  const opacity=reduced?k:ease(time/.16)*(1-ease((time-END-.57)/.35));
  ctx.save();ctx.globalCompositeOperation='lighter';
  if(!reduced){
   const at=f=>portal(point,ray.side,Math.max(0,time-f*(time<CHARGE?.35:.22))).start;
   trail(at,col,.095,opacity*.87,32);
   trail(at,[255,236,206],.031,opacity*.94,24);
   glint(ray.start,col,.74,opacity*(1-k*.55),1.24);
   for(let j=0;j<3;j++){
    const edge=f=>{
     const a=angle+j*TAU/3-f*1.87,r=(1.05+.08*Math.sin(a*3+time*5))*scale;
     return V(V(ray.start,ray.t,r*Math.cos(a)),YUP,r*Math.sin(a));
    };
    trail(edge,col,.048,k,18);glint(edge(0),col,.21,k,1.1);
   }
   if(time>END){
    for(let j=0;j<28;j++){
     const h=clamp((time-END-j%5*.038)/.74);
     if(h<=0||h>=1)continue;
     const at=f=>{
      const turn=portal(point,ray.side,END+f*.86);
      const a=j*2.4+f*3.6,r=(1-f)*(.63+j%6*.099);
      return V(V(turn.start,turn.t,r*Math.cos(a)),YUP,r*Math.sin(a));
     };
     shard(at(h),at(Math.max(0,h-.054)),col,.024,Math.sin(Math.PI*h));
    }
   }
  }
  if(k>.001){
   const pts=Array.from({length:4},()=>new Path2D()),cs=Math.cos(angle)*.62*scale,sn=Math.sin(angle)*.62*scale;
   const palette=ray.side?[pink,[218,124,255],[255,186,232],white]:[amber,[255,142,69],[255,213,151],white];
   for(const [ink,,points] of rings){
    points.forEach(([x,y,z],i)=>{
     const p=V(V(V(ray.start,ray.t,x*cs-z*sn),YUP,x*sn+z*cs),ray.d,y*.26*scale);
     if(i)pts[ink].lineTo(...project(p));else pts[ink].moveTo(...project(p));
    });
   }
   pts.forEach((p,i)=>{ctx.strokeStyle=rgba(palette[i],k*(.64+i*.08));ctx.lineWidth=Math.max(.92,u*.019);ctx.stroke(p)});
   glow(ray.start,.64*scale,col,k*.42);
  }
  ctx.restore();
 }
 function closure(point,t){
  const h=clamp((t-END-.70)/.62);
  if(reduced||!h||h===1)return;
  const center=V(point,YUP,Y),alpha=Math.sin(Math.PI*Math.sqrt(h));
  ctx.save();ctx.globalCompositeOperation='lighter';
  glint(center,amber,1.42*alpha,alpha,2.25);
  line(circle(center,1.72*out(h)),rgba(pink,alpha*.76),1.8);
  for(let i=0;i<34;i++){
   const a=i*2.4,r=(.88+i%7*.19);
   const at=f=>V(center,[r*Math.cos(a)*f,(i%5-1.4)*f*.48-f*f*.42,r*Math.sin(a)*f]);
   shard(at(out(h)),at(out(h*.8)),i%2?amber:pink,.021,alpha);
  }
  ctx.restore();
 }
 function mesh(a,reach,alpha,time){
  const vertex=(f,a0,r,v)=>V(V(V(a.start,a.d,LENGTH*f),a.t,Math.cos(a0)*r*v),YUP,Math.sin(a0)*r*v);
  const seg=20,rows=9;
  for(const [radius,col,op] of [[1,a.side?[151,52,222]:[249,78,29],.14],[.82,muzzleColors[a.side],.18],[.51,a.side?[255,136,224]:[255,194,93],.27],[.25,[255,241,222],.4]]){
   const m=Array.from({length:rows+1},(_,j)=>Array.from({length:seg},(_,i)=>{
    const f=j/rows*reach,t=i*TAU/seg;
    const flow=TAU*(4.0*f-3.2*time)+a.side*.9;
    const throat=.82+.18*ease(f/.12);
    return vertex(f,t,R*radius,throat*(1+.065*Math.sin(flow)+.045*Math.sin(5*t+flow)));
   }));
   const push=q=>fill(q,rgba(col,op*alpha));
   for(let j=0;j<rows;j++)for(let i=0;i<seg;i++){const k=(i+1)%seg;push([m[j][i],m[j][k],m[j+1][k],m[j+1][i]])}
   push(m[0]);push(m[rows]);
  }
 }
 function discharge(ray,age,reach,alpha){
  const col=muzzleColors[ray.side], flash=1-clamp(age/.17), poseTime=reduced?0:age;
  glow(ray.start,.62+.31*flash,col,alpha*(.50+flash*.32));
  // Every pulse is born on the plane of the original glyph and travels inward.
  for(let i=0;i<4;i++){
   const delay=i*.059;
   if(!reduced&&age<delay)continue;
   const t=reduced?(i+.6)/5:((poseTime-delay)*5.1)%1;
   const f=t*reach, p=V(ray.start,ray.d,LENGTH*f);
   const energy=alpha*(.24+.55*(1-t));
   line(circle(p,R*(.81+.14*Math.sin(Math.PI*t)),ray.t,YUP),rgba(col,energy),Math.max(.9,2.7*(1-t)));
  }
  if(!reduced&&age<.24){
   const shock=ease(age/.24), p=V(ray.start,ray.d,.85*shock);
   line(circle(p,.18+.64*shock,ray.t,YUP),rgba([224,247,255],alpha*(1-shock)*.86),2.6);
  }
 }

 function draw({t,project:proj,unit=1,calm=false,hitAt}){
  if(!Number.isFinite(t)||t<0||t>=FINISH)return;
  projection=proj; u=unit; reduced=calm;
  const shot={hit:Number.isFinite(hitAt)&&t>=hitAt,hitAt};
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  try {
  const point=[0,0,0],a=[portal(point,0,t),portal(point,1,t)],age=t-CHARGE;
  const launch=shot&&age>=0&&age<BEAM_DURATION, alpha=launch?1-clamp((age-(BEAM_DURATION-FADE))/FADE):0, charge=shot?clamp(t/CHARGE):0;
  const impact=shot?.hit;
  const cols=[255,184,152];
  if(shot&&!reduced){
   const energy=ease(t/.5)*(1-ease((t-END)/.42));
   line(circle(V(point,YUP,.022),DIST),rgba(pink,energy*.34),1.4);
  }
  if(shot)for(const ray of a){
   if(t<CHARGE){
    const p=[ray.start[0],.02,ray.start[2]], q=[point[0],.02,point[2]];
    const tint=muzzleColors[ray.side];
    fill([V(p,ray.t,R),V(q,ray.t,R),V(q,ray.t,-R),V(p,ray.t,-R)],rgba(tint,charge*.12));
    line([p,q],rgba(tint,.18+charge*.38),1+charge);
   }
   mouth(ray,t,point);
  }
  if(shot){
   line(circle(V(point,YUP,.027),.34+.12*charge),rgba(amber,.8*(1-ease((t-END)/.4))),1.7);
   if(age>=0){
    const spot=V(point,YUP,Y);
    const ia=impact?1-clamp((t-shot.hitAt)/.42):0;
    if(impact&&ia>0){glow(spot,.8,cols,ia*.84);line(circle(V(point,YUP,.035),.32+(1-ia)*1.6),rgba(cols,ia),2)}
   }
  }
  if(shot)closure(point,t);
  if(launch&&alpha>0){
   const reach=ease(age/TRAVEL);

   ctx.save();ctx.globalCompositeOperation='lighter';
   a.forEach(ray=>mesh(ray,reach,alpha,reduced?0:t));
   a.forEach(ray=>discharge(ray,age,reach,alpha));
   if(reach>.98){
    const core=V(point,YUP,Y), wave=reduced?.5:(age*3.4)%1;
    glow(core,.48+.22*(1-wave),[255,151,173],alpha*(.40+.4*(1-wave)));
    line(circle(core,.23+.68*wave,a[0].t,YUP),rgba([255,220,191],alpha*(1-wave)*.54),1.7);
   }
   ctx.restore();
  }

  return a.map(ray=>project(ray.start));
  } finally {ctx.restore()}
 }
 return {draw,portals:(t,calm)=>[0,1].map(side=>portal([0,0,0],side,t,calm))};
}
