// Discrete, phase-offset dust clumps in three-dimensional infall streams.
// The camera projects every grain before near/far passes are painted.
import {TAU,clamp,smooth} from './geometry.mjs?v=cinema90';

const tilt=[.37,-.78,.60,-.46,.87,.28];
const azimuth=[.24,1.46,2.71,3.88,5.13,5.73];
const speeds=[.78,.67,.88,.72,.96,.76];
const tint=['255,132,88','255,189,134','255,230,198'];
const wrap=x=>x-Math.floor(x);
const hash=i=>wrap(Math.sin(i*31.758+17.13)*43758.5453);
const mix=(a,b,t)=>a+(b-a)*t;
const sin=Math.sin,cos=Math.cos;

export function dustWorld(t,q,light=false,calm=false){
 const opacity=q.open*(1-smooth(.56,.99,q.squeeze));
 if(q.age>=0||opacity<.006)return [];
 const groups=light?4:6, grains=calm?9:light?17:27, time=calm?5.52:t;
 const out=[];
 for(let i=0;i<groups;i++){
  const co=cos(tilt[i]),si=sin(tilt[i]),C=cos(azimuth[i]),S=sin(azimuth[i]);
  for(let j=0;j<grains;j++){
   const k=i*53+j+1, u=wrap((time+.8)*(.095+i*.008)+hash(k)*1.49);
   const w=hash(k+819), lane=hash(k+451), h=hash(k+602);
   const density=smooth(.009,.17,u)*(1-smooth(.74,1,u));
   const progress=smooth(0,1,u);
   const r=mix(10.80+i*.65,2.05,progress)*(1-.89*q.squeeze)+(.24+u*.12)*(lane-.50);
   const a=azimuth[i]+time*speeds[i]+u*5.45+.48*(w-.5)+.21*sin(j*37.8)+q.squeeze*(.9+.19*i);
   const x=cos(a)*r,z=sin(a)*r*co,y=q.height+sin(a)*r*si+(.45+u*.33)*(h-.5);
   const heat=smooth(.43,.90,progress);
   const alpha=density*opacity*(.20+.77*w)*(.49+.51*heat);
   const size=(.036+w*.094)*(1-.70*q.squeeze);
   const streak=calm?0:(w>.67?.055+w*.063:.012)*(1-.65*q.squeeze);
   const aa=a-streak;
   const tx=cos(aa)*r,tz=sin(aa)*r*co;
   out.push({x:x*C-z*S,y,z:x*S+z*C,tx:tx*C-tz*S,ty:y+(sin(aa)-sin(a))*r*si,tz:tx*S+tz*C,
    heat,size,alpha,tint:heat>.65?2:w>.61?1:0});
  }
 }
 return out;
}

export function projectDust(P,t,q,light=false,calm=false){
 const center=P(0,q.height,0)[2];
 const far=[],near=[];
 for(const a of dustWorld(t,q,light,calm)){
  const p=P(a.x,a.y,a.z),end=P(a.tx,a.ty,a.tz);
  if(p[2]<1.15||end[2]<1.15||![...p,...end].every(Number.isFinite))continue;
  const depth=p[2], front=depth<center;
  (front?near:far).push({...a,p,end,depth,front});
 }
 const sort=(a,b)=>b.depth-a.depth;
 return {far:far.sort(sort),near:near.sort(sort)};
}

export function drawDust(g,list,core,light=false){
 if(!list?.length)return;
 g.save();
 g.lineCap='round';g.globalCompositeOperation='screen';
 for(const d of list){
  const [x,y,,s]=d.p;const [tx,ty]=d.end;
  const xyc=Math.hypot(x-core.x,y-core.y),r=core.r;
  const atEdge=xyc>r*.82&&xyc<r*1.18;
  // In front of the horizon stay faint, but visibly cross it at the nearest depths.
  const a=d.alpha*(d.front?(xyc<r*.93?.40:1):.72)*(atEdge?1.12:1);
  if(a<.009)continue;
  const col=tint[d.tint], width=clamp(d.size*s,.45,light?4.1:5.5);
  if(Math.hypot(x-tx,y-ty)>width*1.30){
   g.strokeStyle='rgba('+col+','+clamp(a*.54)+')';
   g.lineWidth=width*.78;
   g.beginPath();g.moveTo(tx,ty);g.lineTo(x,y);g.stroke();
  }
  if(!light&&d.heat>.48&&a>.13){
   g.fillStyle='rgba('+col+','+clamp(a*.19)+')';
   g.beginPath();g.arc(x,y,width*1.83,0,TAU);g.fill();
  }
  g.fillStyle='rgba('+col+','+clamp(a*.78)+')';
  g.beginPath();g.arc(x,y,width*.64,0,TAU);g.fill();
 }
 g.restore();
}
