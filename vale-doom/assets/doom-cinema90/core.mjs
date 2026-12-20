import {TAU,clamp,smooth,IMPACT} from './geometry.mjs?v=abismo68';

const hill=(t,start,top,end)=>smooth(start,top,t)*(1-smooth(top,end,t));
const mod=x=>x-Math.floor(x);
export function corePose(t){
 const birth=smooth(.51,1.12,t), iris=smooth(.92,1.57,t);
 const waves=[[1.13,1.56,2.37,.17],[3.22,4.36,5.59,.14],[6.01,7.43,8.36,.25],[8.04,8.95,9.76,.34]];
 const pressure=waves.reduce((v,[a,b,c,d])=>v+d*hill(t,a,b,c),0);
 const buildup=smooth(1.40,8.92,t);
 const squeeze=smooth(9.63,10.42,t), snap=smooth(IMPACT-.080,IMPACT,t);
 const consume=smooth(9.44,10.27,t);
 const hold=smooth(10.29,10.44,t)*(1-snap);
 const ringout=hill(t,IMPACT,IMPACT+.16,IMPACT+.88);
 const body=birth*(.69+.49*buildup+pressure-.22*smooth(9.08,9.78,t))*(1-.72*squeeze)*(1-snap);
 return {body,iris,pressure,squeeze,snap,ringout,hold,
  disk:smooth(.43,1.48,t)*(1-consume)*(1-snap),
  tilt:-.175+.105*Math.sin(1.84*t)*iris+.072*pressure-.32*squeeze,
  rim:.11+.036*pressure+.11*squeeze,
  corona:(.27+.6*buildup+pressure)*(1-snap),
  speed:2.82*t,
  siphon:smooth(1.00,2.40,t)*(1-smooth(10.31,10.68,t)),
  spark:hill(t,.07,.53,1.37)};
}
export function strand(i,t,p,v,legacy=false){
 const clock=legacy?t*.248+t*t*.020:t*.371;
 const age=mod(clock*(.89+(i%7)*.04)+i*.61803399);
 const u=age-v*.255, j=clamp(u), pull=j**2.05;
 const d=.90+(2.40+(i%7)*.27)*(1-pull);
 const a=i*2.399+p.speed*.24+2.58*pull+.10*Math.sin(t*4.2+i);
 const yRatio=.58+(i%5)*.091;
 return [Math.cos(a)*d,Math.sin(a)*d*yRatio,smooth(0,.17,u)*(1-smooth(.90,1,u)),j];
}
export function diskPoint(u,lane,t,p){
 const a=Math.abs(u);
 const x=u*(3.65+p.pressure)*p.disk;
 const center=u*(.14+.82*a*a)-u*.55*(1-a);
 const y=center+lane*(.42+.15*Math.cos(t*3.3+u*5.5))*Math.pow(Math.max(0,1-a),.73);
 return [x,y*(.7+.30*p.disk)];
}

export function pointedDisk(u,lane,p){
 const a=Math.abs(u), tip=1-a;
 return [u*(4.02+p.pressure*.28)*p.disk,lane*.48*tip**1.03*(.72+.28*p.disk)];
}

export function drawCore(g,x,y,base,t,p,reduce=false,refined=false){
 if(!refined)p={...p,speed:2.05*t+.083*t*t+.80*p.squeeze};
 const r=base*p.body;
 const color=(rgb,a)=>'rgba('+rgb+','+clamp(a)+')';
 const bloom=(radius,stops)=>{
  if(radius<.4)return;
  const grad=g.createRadialGradient(0,0,0,0,0,radius);
  for(const [s,rgb,a] of stops)grad.addColorStop(s,color(rgb,a));
  g.fillStyle=grad;g.fillRect(-radius,-radius,radius*2,radius*2);
 };
 const disk=pts=>{
  g.beginPath();pts.forEach(([px,py],i)=>i?g.lineTo(px,py):g.moveTo(px,py));g.closePath();g.fill();
 };
 g.save();g.translate(x,y);
 if(p.spark>.001){
  const w=base*(.05+2.72*smooth(.09,.62,t))*(1-.67*smooth(.66,1.27,t));
  bloom(base*1.9,[[0,'255,121,152',p.spark*.78],[.35,'241,37,76',p.spark*.30],[1,'234,10,57',0]]);
  g.rotate(-.175);g.fillStyle=color('255,187,195',p.spark);
  disk([[-w,0],[0,-base*.037],[w,0],[0,base*.037]]);g.rotate(.175);
 }
 if(r>.35){
  bloom(r*4.6,[[0,'255,27,75',.87],[.24,'235,15,58',.71*p.corona],[.46,'230,7,57',.22*p.corona],[1,'230,7,57',0]]);
  g.save();g.rotate(refined?-.165+.025*Math.sin(t*1.84)*p.iris-.32*p.squeeze:p.tilt);
  // Each ribbon travels along the same curved path as its visible tail.
  if(!refined&&p.siphon>.002) for(let i=0;i<26;i++){
   const count=10, bold=i%5===0;
   for(let j=1;j<=count;j++){
    const [x0,y0]=strand(i,t,p,(j-1)/count,true);
    const [x1,y1,a,u]=strand(i,t,p,j/count,true);
    if(a<.016)continue;
    const thickness=(bold?.094:.036)*(1-.82*u)*(1-.88*j/(count+1));
    g.beginPath();g.moveTo(x0*r,y0*r);g.lineTo(x1*r,y1*r);
    g.lineWidth=Math.max(.65,r*thickness*a);g.lineCap='round';
    g.strokeStyle=color(bold?'255,77,114':i%4===0?'255,167,183':'251,49,95',a*p.siphon*(bold?.84:.52));g.stroke();
    if(bold&&j<=5){
     g.strokeStyle=color('255,172,182',a*p.siphon*.66);
     g.lineWidth=Math.max(.55,g.lineWidth*.29);g.stroke();
    }
   }
  }
  if(p.disk>.015){
   const point=refined?(u,lane)=>pointedDisk(u,lane,p):(u,lane)=>diskPoint(u,lane,t,p);
   const span=r*(refined?4.02+p.pressure*.28:3.65+p.pressure)*p.disk;
   const gradient=(stops)=>{
    const ink=g.createLinearGradient(-span,0,span,0);
    for(const [u,c] of stops)ink.addColorStop(u,c);
    return ink;
   };
   const region=(l0,l1,left=-1,right=1)=>{
    const pts=[], n=32;
    for(let j=0;j<=n;j++)pts.push(point(left+(right-left)*j/n,l0).map(x=>x*r));
    for(let j=n;j>=0;j--)pts.push(point(left+(right-left)*j/n,l1).map(x=>x*r));
    disk(pts);
   };
   g.fillStyle=refined?gradient([[0,'#ea274f00'],[.075,'#ef2d53ad'],[.19,'#f82d54'],[.50,'#ff395a'],[.81,'#f82d54'],[.925,'#ef2d53ad'],[1,'#ea274f00']]):gradient([[0,'#f5275400'],[.16,'#ea225e9f'],[.38,'#f92356'],[.62,'#ff3e60'],[.84,'#f5235788'],[1,'#f5275400']]);
   region(-1.07,1.07);
   if(refined){
    // Thin contour lines on the disk, amber near the rim, not a second ring.
    g.fillStyle=gradient([[0,'#fa365a00'],[.11,'#ff607d38'],[.25,'#ff807fde'],[.50,'#ffc189'],[.75,'#ff807fde'],[.89,'#ff607d38'],[1,'#fa365a00']]);
    region(-.92,-.74,-.94,.94);
    g.fillStyle=gradient([[0,'#9e164000'],[.13,'#8d1b52a0'],[.38,'#911237'],[.63,'#911237'],[.87,'#8d1b52a0'],[1,'#9e164000']]);
    region(.77,.94,-.96,.96);
   }
   g.fillStyle=refined?gradient([[0,'#ff6e7d00'],[.19,'#ff737d00'],[.30,'#ff9da1'],[.5,'#fff9ef'],[.70,'#ff9da1'],[.81,'#ff737d00'],[1,'#ff6e7d00']]):gradient([[0,'#ff606600'],[.16,'#ff6a7c15'],[.30,'#ff8c8e'],[.50,'#fff8e9'],[.70,'#ff8996'],[.84,'#ff656a20'],[1,'#ff606600']]);
   refined?region(-.35,.35,-.81,.81):region(-.22,.29);
   for(let i=0;i<15;i++){
    const progress=mod(p.speed*(.20+i*.004)+i*.618);
    const sign=i%2?1:-1, lane=((i%7)-3)*.26;
    const head=sign*(1-progress**1.65*.92), tail=sign*Math.min(1,Math.abs(head)+.15+progress*.19);
    g.beginPath();
    for(let j=0;j<=9;j++){
     const k=tail+(head-tail)*j/9,[px,py]=point(k,lane); j?g.lineTo(px*r,py*r):g.moveTo(px*r,py*r);
    }
    const alpha=smooth(.01,.22,progress)*(1-smooth(.69,.86,progress))*p.disk;
    g.strokeStyle=color(i%3===0?'255,242,215':'255,144,158',alpha*(refined?.42:.94));g.lineWidth=Math.max(.7,r*(.014+.009*(i%3)));g.stroke();
   }
  }
  const ry=(.18+.82*p.iris)*(1-.27*p.hold), rim=refined?.101+.092*p.squeeze:p.rim;
  // A black, readable centre, with an unstable outer rim and brighter arcs travelling along it.
  g.beginPath();
  for(let j=0;j<=72;j++){
   const a=j/72*TAU;
   const ripple=.034*Math.sin(a*5-p.speed*1.3)+.028*Math.sin(a*11+p.speed);
   const q=r*(1+rim+(refined?.105:.21)*p.corona+ripple*(refined?.18:1));
   const vx=Math.cos(a)*q,vy=Math.sin(a)*q*ry;j?g.lineTo(vx,vy):g.moveTo(vx,vy);
  }
  g.closePath();g.fillStyle=color(refined?'242,38,76':'243,32,78',refined?.89:.78);g.fill();
  g.beginPath();g.ellipse(0,0,r*(1+rim),r*(1+rim)*ry,0,0,TAU);g.fillStyle=refined?'#fffdf8':p.hold>.5?'#fffbec':'#fff4ef';g.fill();
  g.beginPath();g.ellipse(0,0,r*.984,r*.984*ry,0,0,TAU);g.fillStyle=refined?'#100f15':'#100911';g.fill();
  if(refined){
   g.save();g.clip();
   const lip=g.createRadialGradient(0,-r*.13,r*.44,0,-r*.13,r*1.13);
   lip.addColorStop(0,'#100f1500');lip.addColorStop(.77,'#1c152b00');
   lip.addColorStop(1,'#66305256');g.fillStyle=lip;g.fillRect(-r,-r,r*2,r*2);g.restore();
  }
  for(let i=0;i<(refined?3:4);i++){
   const a=(reduce?0:p.speed)*(1+i*.14)+i*1.72;
   g.beginPath();g.ellipse(0,0,r*(refined?1.155:1.21),r*(refined?1.155:1.21)*ry,0,a,a+(refined?.22:.42)+p.pressure);
   g.strokeStyle=color(i%2?'255,185,215':'255,82,125',refined?.27+.24*p.corona:.39+.36*p.corona);g.lineWidth=Math.max(.7,r*(refined?.016:.044));g.stroke();
  }
  g.restore();
 }
 if(p.ringout>.001){
  const age=t-IMPACT, outer=base*(.30+age*(reduce?3.5:7.2));
  bloom(base*(1.1+age*4.2),[[0,'255,215,224',p.ringout*(reduce?.31:.61)],[.14,'250,37,77',p.ringout*.70],[1,'238,37,88',0]]);
  g.rotate(-.175);g.beginPath();g.ellipse(0,0,outer,outer*(.62+age*.29),0,0,TAU);
  g.strokeStyle=color('255,109,148',p.ringout*.77);g.lineWidth=Math.max(.8,base*(.035+age*.16));g.stroke();
 }
 g.restore();
}
