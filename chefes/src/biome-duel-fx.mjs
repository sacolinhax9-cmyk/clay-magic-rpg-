import {skillEffects} from "./skills-fx.mjs?v=21";
import {TRAVEL} from "./novas.mjs?v=21";
import {blank,tri,crystal,ellipsoid,discRing} from './gl.js?v=vale-vivo2-fix1';
import {mat,matTRS,TAU} from './math.js';
const white=[1,1,1];
function band(b,x,z,w,h){
 const a=[x-w,0,z-h],c=[x+w,0,z-h],d=[x+w,0,z+h],f=[x-w,0,z+h];
 tri(b,a,d,c,white);tri(b,a,f,d,white);
}
// Model one impact cluster in clay for each arena. Reuse it along the
// damaged strip or ring so that particles never hide the safe center.
function sculpt(b,key,color){
 if(key==='matriarca'){
  for(let i=-1;i<=1;i++){
   const x=i*.27,h=i?.34:.59;
   ellipsoid(b,x,h/2,0,.07,h/2,.07,'b2dc81',0,6,4);
   ellipsoid(b,x,h,0,.22,.17,.21,i?'80d84f':'f1ff9d',0,7,4);
   ellipsoid(b,x+.08,h+.26,.06,.055,.06,.055,color,0,5,3);
  }
 }else if(key==='colosso'||key==='fornalha'){
  for(let i=-1;i<=1;i++){
   const h=i?.31:.62,x=i*.27;
   ellipsoid(b,x,h*.35,0,.24,h*.61,.23,key==='colosso'?'ce8038':'75313a',i,5,4);
   crystal(b,x,h*.57,0,.13,color);
   ellipsoid(b,x*.88,h+.32,.09,.07,.1,.08,color,i,5,3);
  }
 }else if(key==='imperatriz'){
  for(let i=-1;i<=1;i++)crystal(b,.27*i,0,.06*i,i?.16:.31,i?'a9edff':'4fc1ff');
 }else{
  for(let i=0;i<4;i++){
   const a=i*TAU/4,x=Math.sin(a)*.24,z=Math.cos(a)*.24;
   crystal(b,x,0,z,.11,i%2?color:'eee1ff');
  }
  crystal(b,0,.18,0,.23,key==='artesao'?'692988':'be7fff');
 }
}
// Two thin ribbons trace the swing. Their width peaks just behind the tip.
function crescent(b){
 const at=(t,k)=>{
  const a=(t-.5)*3.22,r=1-k*.21*Math.sin(Math.PI*t)**.6*t;
  return [Math.sin(a)*r,.22*(t-.5)+k*.045*Math.sin(Math.PI*t),Math.cos(a)*r];
 };
 for(let j=0;j<30;j++){
  const t=j/30,u=(j+1)/30;
  tri(b,at(t,0),at(u,0),at(u,1),white);
  tri(b,at(t,0),at(u,1),at(t,1),white);
 }
}
// One shared fan of tapered streaks per impact, with a ballistic envelope.
function sparks(b){
 for(let i=0;i<26;i++){
  const a=2.4*i,r=.54+.46*Math.cos(i*12.73)**2;
  const h=.26+.74*Math.sin(i*1.43)**2;
  const p=(l,w)=>[r*l*Math.sin(a)+w*Math.cos(a),l*h,r*l*Math.cos(a)-w*Math.sin(a)];
  tri(b,p(.36,0),p(.84,-.038),p(1,0),white);
  tri(b,p(.36,0),p(.84,.038),p(1,0),white);
 }
}
export function createDuelFX(renderer,H){
 const cache=new Map();
 function mesh(id,build){
  if(!cache.has(id)){const b=blank();build(b);cache.set(id,renderer.mesh(b));}
  return cache.get(id);
 }
 function surface(q,edge){
  if(q.half)return mesh('box'+edge,b=>{
   if(!edge)return band(b,0,0,1,1);
   for(const i of [-1,1]){
    band(b,.947*i,0,.053,1);band(b,0,.987*i,.90,.013);
   }
  });
  // Finite set of ratios, shared across casts at all distances.
  const inner=+(q.inner/q.r).toFixed(5);
  return mesh('ring'+inner+edge,b=>{
   if(!edge)return discRing(b,inner,1,white,56);
   discRing(b,.955,1,white,56);
   if(inner)discRing(b,inner,inner+.045,white,56);
  });
 }
 return e=>{
  const m=e.bossCombat?.move;
  if(!m?.skill||!e.alive||e.dying)return;
  const {color,key}=m.skill;
  const elapsed=m.t-m.wind,scale=e.scale||3.2;
  // Charge spirals tighten before release, then snap outward. Echo the
  // motion once in reverse for paired slashes and closing attacks.
  const echo=['mirror','ruling','pincer','loom','anvil'].includes(m.kind);
  const back=echo&&elapsed>.18;
  const delta=back?m.t-m.events.at(-1).at:elapsed;
  if(TRAVEL[m.kind])skillEffects(e,m,mesh,renderer,H);
  else if(delta<.18&&(!back||delta>-.16)){
   const arc=mesh('slash',crescent);
   const sign=back?-1:1,release=Math.max(0,Math.min(1,(delta+.16)/.34));
   const charge=Math.max(0,Math.min(1,1+delta/m.wind));
   const radius=scale*(.72-.31*charge+.4*release);
   const alpha=Math.min(1,charge*4)*(1-release**3);
   const pitch=key==='colosso'||key==='fornalha'?.64:.13;
   const yaw=m.angle+sign*(delta*2.7+(release-.48)*3);
   const y=H(e.x,e.z)+scale*(.18+.4*charge-.26*release);
   for(let i=0;i<2;i++){
    const r=radius*(1-.09*i);
    renderer.draw(arc,matTRS(e.x,y+i*.09,e.z,pitch,yaw-sign*i*.42,sign*.34,r,r,r),
     {tint:i?color:white,tintAmt:1,glow:i?.44:.72,alpha:alpha*(i?.72:.38+.6*release)});
   }
  }
  for(const q of m.events){
   const age=m.t-q.at;
   if(age>.31)continue;
   const progress=Math.min(1,m.t/q.at),fade=1-Math.max(0,age)/.31;
   const y=H(q.x,q.z)+.135,depth=q.half||q.r;
   const draw=(g,h,tint,alpha,glow)=>renderer.draw(g,mat(q.x,y+h,q.z,q.angle,q.r,1,depth),
    {tint,tintAmt:1,alpha:alpha*fade,glow});
   draw(surface(q,false),0,color,.16+.29*progress**3,.18);
   draw(surface(q,true),.012,[.32,.012,.055],1,.015);
   draw(surface(q,true),.025,age>=0?white:[1,.37,.14],.42+.5*progress,.18+.36*progress);
   if(age<-.12)continue;
   if(age>=0){
    const t=1-fade,spread=.28+.72*(1-fade**3);
    // Preserve the safe inner radius. No radial spray over a hollow area.
    const flash=q.inner?surface(q,true):mesh('pulse',b=>discRing(b,.88,1,white,40));
    const expand=q.inner?1:spread;
    renderer.draw(flash,mat(q.x,y+.09,q.z,q.angle,q.r*expand,1,depth*expand),
      {alpha:fade**2,tint:white,tintAmt:1,glow:.8});
    if(!q.inner){
     renderer.draw(mesh('burst',sparks),mat(q.x,y+.08,q.z,q.angle,q.r*spread,.6+1.48*4*t*fade,depth*spread),
       {alpha:Math.min(1,fade*2),tint:age<.064?white:color,tintAmt:1,glow:.84});
    }
   }
   const rise=age<0?.14*(age+.12)/.12:.14+.86*Math.min(1,age/.055)*Math.min(1,fade*1.55);
   const cluster=mesh(key,b=>sculpt(b,key,color));
   const count=q.half?Math.min(9,Math.ceil(2*q.half)):q.inner?12:m.events.length>5?3:5;
   for(let j=0;j<count;j++){
    const a=q.angle+TAU*j/count,r=q.inner?(q.r+q.inner)/2:q.r*.58;
    const along=q.half*((2*j+1)/count-1);
    const x=q.x+(q.half?along*Math.sin(q.angle):r*Math.sin(a));
    const z=q.z+(q.half?along*Math.cos(q.angle):r*Math.cos(a));
    const size=Math.min(1.1,q.r*.93);
    renderer.draw(cluster,mat(x,H(x,z)+.08,z,a,size,rise*(1.35+.37*(j%3)),size),
      {alpha:.98*Math.min(1,fade*3),glow:.22});
   }
  }
 };
}
