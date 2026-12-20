import {TAU,clamp,smooth} from './geometry.mjs?v=cinema90';
import {OPEN} from './sequence.mjs?v=cinema90';

const mix=(a,b,t)=>a+(b-a)*t;
const WORLD_UP=7.05;
const colors=[[255,103,89],[255,193,142],[255,233,206],[218,72,113]];
const spin=(x,y,z,a,b)=>[
 x*Math.cos(a)-z*Math.sin(a),
 y*Math.cos(b)+(x*Math.sin(a)+z*Math.cos(a))*Math.sin(b),
 (x*Math.sin(a)+z*Math.cos(a))*Math.cos(b)-y*Math.sin(b)
];
function point(mode,i,time,base){
 const s=i*.61803398875%1, j=i*.38196601125%1;
 if(mode==='burst'){
  const y=1-2*(i+.5)/76, r=Math.sqrt(1-y*y), a=TAU*s;
  const v=6.6+i%11*.51, d=.24+v*time-1.2*time*time;
  return [Math.cos(a)*r*d,base+y*d-.75*time*time,Math.sin(a)*r*d];
 }
 if(mode==='implode'){
  const u=clamp(time), a=TAU*s+u*(2.8+i%5*.25);
  const r=mix(3.35+.68*j,.24,u*u);
  return [Math.cos(a)*r,base+(j-.5)*2.8*r/3.4,Math.sin(a)*r];
 }
 const u=clamp(time), a=TAU*s+(1.22+u*1.42)*(i%2?1:-1);
 const radius=mix(4.6+.86*j,2.58+.37*Math.cos(j*TAU),smooth(0,.73,u))+.83*smooth(.74,1,u);
 const tilt=i%2 ? .53 : -.60;
 return [Math.cos(a)*radius,base+Math.sin(a)*radius*Math.sin(tilt)+(j-.5)*.75,Math.sin(a)*radius*Math.cos(tilt)];
}
export function impactStrength(age){
 return age<0||age>1.1?0:Math.exp(-age*3.6)*(1-smooth(.45,1.1,age));
}
export function volumeGeometry(clock,q,calm=false){
 const d=clock-OPEN, age=q.age;
 let mode,time,opacity,base=WORLD_UP,count;
 if(age>=0&&age<1.18){mode='burst';time=age;opacity=1-smooth(.25,1.18,age);count=76;}
 else if(age>=-1.30&&age<0){mode='implode';time=1+age/1.30;opacity=smooth(0,.28,time);count=42;}
 else if(d>=0&&d<1.16){mode='open';time=(d+.19)/1.35;opacity=smooth(0,.11,d)*(1-smooth(.40,1.16,d));base=q.height;count=56;}
 else return [];
 const items=[];
 for(let i=0;i<count;i+=(calm?3:1)){
  const delayed=mode==='open'?(i%9)*.022:0;
  if(time<delayed)continue;
  const at=Math.max(0,time-delayed), prev=Math.max(0,at-(mode==='burst'?.046:.038));
  const p=point(mode,i,at,base), tail=point(mode,i,prev,base);
  const size=(mode==='burst'?.077:.048)+(i%7)*.012;
  const verts=[[0,size*1.5,0],[-size,0,0],[0,0,size],[size,0,0],[0,0,-size],[0,-size*1.5,0]].map(
   a=>spin(...a,i*.81+at*(3.1+i%4),i*.39+at*4).map((v,k)=>v+p[k]));
  items.push({p,tail,verts,opacity,color:colors[i%colors.length]});
 }
 return items;
}
const faces=[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];
const rgba=(c,a)=>'rgba('+c.join(',')+','+clamp(a)+')';
export function projectVolume(items,P){
 const packets=items.map(f=>({...f,px:P(...f.p),tx:P(...f.tail),mesh:f.verts.map(v=>P(...v))}));
 return packets.filter(f=>f.px[2]>1&&f.mesh.every(v=>v[2]>1)).sort((a,b)=>b.px[2]-a.px[2]);
}
export function drawVolume(g,packets,coreDepth,front){
 for(const {px,tx,mesh,opacity,color} of packets){
  if((px[2]<coreDepth)!==front)continue;
  if(tx[2]>1&&Math.hypot(px[0]-tx[0],px[1]-tx[1])>1){
   const grad=g.createLinearGradient(tx[0],tx[1],px[0],px[1]);
   grad.addColorStop(0,rgba(color,0));grad.addColorStop(1,rgba(color,opacity*.68));
   g.strokeStyle=grad;g.lineWidth=clamp(px[3]*.044,.8,4);
   g.beginPath();g.moveTo(tx[0],tx[1]);g.lineTo(px[0],px[1]);g.stroke();
  }
  const ordered=faces.map((f,i)=>({v:f.map(j=>mesh[j]),light:i%4})).sort((a,b)=>depth(b.v)-depth(a.v));
  for(const {v,light} of ordered){
   const ink=color.map((k,j)=>Math.round(light===0?mix(k,255,.66):light===1?mix(k,255,.24):k*(light===2?.86:.67)));
   g.fillStyle=rgba(ink,opacity);g.beginPath();g.moveTo(v[0][0],v[0][1]);g.lineTo(v[1][0],v[1][1]);g.lineTo(v[2][0],v[2][1]);g.closePath();g.fill();
  }
 }
}
const depth=v=>v[0][2]+v[1][2]+v[2][2];
export function drawPressure(g,P,age,calm){
 const gain=impactStrength(age);
 if(gain<.01)return;
 const [x,y,d,s]=P(0,WORLD_UP,0);
 if(d<1)return;
 const r=clamp(s*(3.60+age*9.1),2,360);
 const grad=g.createRadialGradient(x,y,0,x,y,r);
 grad.addColorStop(0,rgba([255,236,217],gain*(calm?.27:.96)));
 grad.addColorStop(.19,rgba([255,210,174],gain*(calm?.20:.88)));
 grad.addColorStop(.67,rgba([243,77,74],gain*.35));
 grad.addColorStop(1,rgba([243,77,74],0));
 g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
 const ignition=gain*Math.exp(-age*12);
 // A small, immediate ignition point grown in world units. Visible on the
 // initial frame of the terminal cue; the momentum and dust follow it.
 if(ignition>.014){
  const w=clamp(s*(2.60+age*5.0),2,135), h=w*(.24+age*1.9);
  g.save();g.translate(x,y);g.rotate(-.165);
  const rays=g.createLinearGradient(-w,0,w,0);
  for(const [u,c,a] of [[0,[243,98,82],0],[.20,[255,136,92],.64],[.45,[255,250,222],1],[.55,[255,250,222],1],[.80,[255,136,92],.64],[1,[243,98,82],0]])rays.addColorStop(u,rgba(c,a*ignition*(calm?.40:1)));
  g.fillStyle=rays;g.beginPath();g.moveTo(-w,0);
  g.quadraticCurveTo(-w*.24,-h*.22,0,-h);
  g.quadraticCurveTo(w*.24,-h*.22,w,0);
  g.quadraticCurveTo(w*.23,h*.20,0,h);
  g.quadraticCurveTo(-w*.23,h*.20,-w,0);g.fill();g.restore();
 }
 for(let axis=0;axis<(calm?1:3);axis++){
  const size=2.18+age*(9.8+axis*.55);
  const points=Array.from({length:47},(_,i)=>{
   const a=i*TAU/46;
   const v=spin(Math.cos(a)*size,0,Math.sin(a)*size,axis*.9,axis*.63-.52);
   return P(v[0],v[1]+WORLD_UP,v[2]);
  });
  g.strokeStyle=rgba(axis===0?[255,223,177]:[255,120,118],gain*(axis===0?.77:.39));
  g.lineWidth=axis===0?clamp(s*.075,1.40,4.4):1.25;g.beginPath();
  let pen=false;
  for(const p of points){
   if(p[2]<1){pen=false;continue;}
   if(pen)g.lineTo(p[0],p[1]);else g.moveTo(p[0],p[1]);
   pen=true;
  }
  g.stroke();
 }
}
