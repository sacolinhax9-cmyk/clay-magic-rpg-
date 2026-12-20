import {FINAL_PAM} from './soundtrack.mjs?v=ritmo89';
import {TAU,smooth,clamp} from './geometry.mjs';

// Discrete charge beats and short-lived strokes around the rim. The silhouette
// stays red; only the energy at the edge shifts to violet during the crescendo.
const accentTimes=[0,4.02,7.82,9.77,10.43,11.24,11.64,12.17,FINAL_PAM];
export function atomicPose(time){
 const charge=smooth(6.8,11.45,time)*(1-smooth(12.75,13.28,time));
 const peak=smooth(9.7,11.64,time);
 let pulse=0;
 for(const beat of accentTimes){
  const age=time-beat;
  if(age>=0&&age<.55)pulse=Math.max(pulse,smooth(0,.022,age)*(1-smooth(.05,.48,age)));
 }
 return {charge,peak,pulse,shadow:smooth(11.63,12.51,time)*(1-smooth(12.64,12.94,time)),
  collapse:smooth(11.72,12.52,time), flare:smooth(FINAL_PAM,FINAL_PAM+.07,time)*(1-smooth(12.74,13.17,time))};
}

export function atomicEdge(g,x,y,r,base,time,a,reduced){
 if(r<=.4||a.charge<=.008)return;
 g.save();g.translate(x,y);g.lineCap='round';g.lineJoin='round';
 const color=(red,green,blue,alpha)=>`rgba(${red},${green},${blue},${clamp(alpha)})`;
 const speed=reduced?0:time*.85;
 const flicker=reduced?.18:a.pulse;
 const n=reduced?5:11;
 for(let i=0;i<n;i++){
  const angle=i/n*TAU+speed;
  const L=.12+(i%4)*.064;
  const radius=r*(1.11+(i%3)*.15)+base*.085*(1-a.collapse);
  const stroke=(big)=>{
   g.beginPath();
   for(let j=0;j<=5;j++){
    const arc=angle+j/5*L;
    const rr=radius*(1+((j*7+i*5)%7-3)*.009+(j===2?.053:0));
    const u=Math.cos(arc)*rr, v=Math.sin(arc)*rr;
    j?g.lineTo(u,v):g.moveTo(u,v);
   }
   g.lineWidth=big?Math.max(2,r*.065):Math.max(.8,r*.012);
   g.strokeStyle=big?color(156,49,255,a.charge*(.17+.22*flicker)):
    color(228,192,255,a.charge*(.44+.38*flicker));
   g.stroke();
  };
  stroke(true);stroke(false);
 }
 g.restore();
}

export function atomicRelease(g,x,y,r,time,a,reduced){
 if(a.flare<.005)return;
 const radius=r*(.34+Math.max(0,time-FINAL_PAM)*3.75);
 g.save();
 const fill=g.createRadialGradient(x,y,0,x,y,radius);
 fill.addColorStop(0,`rgba(255,216,245,${a.flare*(reduced?.24:.83)})`);
 fill.addColorStop(.36,`rgba(219,121,255,${a.flare*(reduced?.15:.61)})`);
 fill.addColorStop(1,'#a03dff00');
 g.fillStyle=fill;g.fillRect(x-radius,y-radius,radius*2,radius*2);
 g.restore();
}
