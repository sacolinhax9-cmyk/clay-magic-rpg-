import {VALE_AREAS,clearingTurf} from './vale-layout.js?v=clareira98';
import {blank,vertex,ellipsoid} from './gl.js?v=clareira98';
import {color,createRng} from './math.js';

const tips=['a5ca54','c2d964','81ad42','a8c441','d8dc75'].map(color);
const roots=['436c2e','537b31','315d36'].map(color);
const mid=['729d3c','8db14b','5c913f'].map(color);
const spring=['a9dc54','d4e97a','91c940','bade55','d6ec82'].map(color);
const springRoot=['3f7c32','518639','316737'].map(color);
const springMid=['76aa3f','97c344','579741'].map(color);
export function meadowBlades(ground,{solar=0}={}){
 const {x,z}=VALE_AREAS.core,{rand}=createRng(904381);
 const out=[];
 const step=solar===2?.60:solar===1?.67:.72;
 for(let dz=-27;dz<=27;dz+=step)for(let dx=-27;dx<=27;dx+=step){
   const u=x+dx+step*rand(), v=z+dz+step*rand(), patch=clearingTurf(u,v);
   if(patch<=0||rand()>patch)continue;
   const n=5+Math.floor(rand()*3);
   const sun=.5+.5*Math.sin(u*.27+Math.sin(v*.16)*1.4);
   for(let i=0;i<n;i++){
    const a=rand()*Math.PI*2, r=Math.sqrt(rand())*.37, q=Math.cos(a), s=Math.sin(a);
    const bx=u+q*r,bz=v+s*r;
    if(clearingTurf(bx,bz)<=0)continue;
    const wave=solar?.83+.27*(.5+.5*Math.sin(u*.43+Math.sin(v*.31))):1;
    const h=(.17+rand()*.34+(i===2?.13:0))*wave, w=.027+rand()*.037;
    const k=Math.floor(rand()*3), sw=rand(), luminous=sun*.68+sw*.32;
    out.push({x:bx,y:ground(bx,bz)-.018,z:bz,h,w,q,s,root:(solar?springRoot:roots)[k],mid:(solar?springMid:mid)[k],tip:(solar?spring:tips)[Math.min(4,Math.floor(luminous*5))]});
   }
 }
 return out;
}
export function ribbon(v,shift=0){
 const {x,y,z,w,h,q,s}=v;
 return [
  [x-s*w*.65,y,z+q*w*.65],
  [x+s*w*.65,y,z-q*w*.65],
  [x+q*h*.14+s*w*.88+shift*.29,y+h*.53,z+s*h*.14-q*w*.88],
  [x+q*h*.14-s*w*.88+shift*.29,y+h*.53,z+s*h*.14+q*w*.88],
  [x+q*h*.40+shift,y+h,z+s*h*.40+shift*.32],
 ];
}
// Keep the roots at the sampled ground height; only the blades flex.
export function meadowBreeze(x,z,time){
 return .072*Math.sin(x*.22+z*.19-time*1.6)+.027*Math.sin(z*.37-time*2.15);
}
export function buildClayMeadow(renderer,ground,style){
 const stems=blank();
 const list=meadowBlades(ground,style);
 for(const b of list){
  const r=ribbon(b),weights=[0,0,.53,.53,1],pal=[b.root,b.root,b.mid,b.mid,b.tip];
  const n=[b.s*.27,.92,-b.q*.27];
  for(const k of [0,1,2,0,2,3,3,2,4])vertex(stems,r[k],n,pal[k],[0,weights[k]]);
 }
 return {stems:renderer.mesh(stems),blossoms:buildMeadowFlowers(renderer,ground,style)};
}
export function buildMeadowFlowers(renderer,ground,style){
 const blossoms=blank();
 const {rand}=createRng(9772),{x,z}=VALE_AREAS.core;
 for(let i=0;i<140;i++){
  const a=rand()*Math.PI*2,d=6+19*rand(),cx=x+Math.cos(a)*d,cz=z+Math.sin(a)*d;
  const bloom=Math.sin(cx*.64+Math.cos(cz*.19))*.55+Math.cos(cz*.71)*.45;
  if(clearingTurf(cx,cz)<.84||bloom<.34)continue;
  for(let j=0;j<2;j++){
   const px=cx+(rand()-.5)*.8,pz=cz+(rand()-.5)*.8,y=ground(px,pz),h=.19+rand()*.15;
   ellipsoid(blossoms,px,y+h*.48,pz,.027,h*.62,.028,'538e3b',0,5,3);
   const tone=style?.solar?(i%4===0?'e1d4ff':i%5===0?'ffd258':'fff8da'):(i%5===0?'fff0c3':'f7c555');
   for(let n=0;n<4;n++){const b=n*Math.PI/2;ellipsoid(blossoms,px+Math.cos(b)*.063,y+h,pz+Math.sin(b)*.063,.059,.027,.058,tone,b,5,3);}
   ellipsoid(blossoms,px,y+h+.026,pz,.049,.032,.048,'e2a447',0,5,3);
  }
 }
 return blossoms.p.length?renderer.mesh(blossoms):null;
}
