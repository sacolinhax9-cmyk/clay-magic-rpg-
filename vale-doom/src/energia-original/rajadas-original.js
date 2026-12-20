// Codex laboratory v55 visual port. The drawing code below is the original
// v55 Rajadas Arcanas implementation. Only its DOM, fake stage/dummy, replay
// UI, and fixed lab camera are replaced by the game's projection and clock.
import {destruction} from './impacto.js?v=1';
import {effects,smooth,out,ice,lilac} from './magia.js?v=1';
import {symmetricTips} from './selos-simetricos.js';
const levels=Array.from({length:5},(_,i)=>({
 name:['Pulso','Feixe','Ruptura','Corrente Arcana','Sobrecarga'][i],
 hold:.6+.5*i,note:i===0?'Um selo e uma rajada larga.':(i+1)+' selos, a mesma rajada larga.',
 build:1.02+.13*i,power:i/4,rgb:[101,200,255]
}));
const travelTime=.12,fadeTime=.32;
const TAU=Math.PI*2,s=Math.sin,c=Math.cos,clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const rgba=(rgb,a=1)=>'rgba('+rgb.join(',')+','+clamp(a)+')';
export function createRajadasOriginal({ctx,rings}){
const pattern=[0,1,2,4,5],ringColors=[[132,90,251],[79,162,255],[99,235,255],[223,253,255]];
const circleY=i=>1.52+rings[pattern[i]][0]*.89;

if(!ctx||rings?.length!==6||!pattern.every(i=>Number.isFinite(rings[i][0])&&rings[i][1].length>0))throw Error('Selo incompleto');
const beamRadius=.76*Math.max(...rings[pattern[0]][1].map(([, , points])=>Math.max(...points.map(([x,,z])=>Math.hypot(x,z)))));
rings=rings.map(([height,traces])=>[height,symmetricTips(traces)]);
const radii=pattern.map(i=>Math.max(...rings[i][1].flatMap(row=>row[2].map(([x,,z])=>Math.hypot(x,z)))));
let unit=1,calm=false,visualScale=1,projectWorld,viewWorld;
const project=(x,y,z)=>projectWorld(x*visualScale,y*visualScale,z*visualScale);
const view=(x,y,z)=>viewWorld(x*visualScale,y*visualScale,z*visualScale);
function stroke(points,color,weight){if(points.length<2)return;ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();ctx.moveTo(...points[0]);for(let k=1;k<points.length;k++)ctx.lineTo(...points[k]);ctx.stroke()}
function solid(coords,color,edge){const p=coords.map(q=>project(...q));ctx.beginPath();ctx.moveTo(...p[0]);for(const q of p.slice(1))ctx.lineTo(...q);ctx.closePath();ctx.fillStyle=color;ctx.fill();if(edge){ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.stroke()}}
function circle(r,y,x=0,z=0){const path=[];for(let j=0;j<=48;j++){const a=j/48*TAU;path.push(project(x+r*c(a),y,z+r*s(a)))}return path}
const {glint,trail,shard}=effects(ctx,p=>project(...p),()=>unit);
const polar=(r,y,a)=>[r*c(a),y,r*s(a)];
const releaseTime=1.24;
function seal(i,t,elapsed,release,pump){
 const y=circleY(i), [,traces]=rings[pattern[i]];
 // Two pens chase one another around the circumference. Each tier locks
 // into place before the next one finishes inscribing its runes.
 const birth=clamp((elapsed-.12-i*.13)/.75);
 const death=clamp((release-.09-i*.075)/.64);
 if(!birth||death===1)return;
 const written=calm?1:smooth(birth/.88), lift=calm?0:smooth(death);
 const open=calm?1:out(birth*1.6)+.065*s(Math.PI*smooth((birth-.28)/.72));
 const rad=.76*open*(1+.13*smooth(death*4)-1.12*lift);
 const height=y-.34*(1-open)+lift*.61;
 const a=i*.55+(i%2?1:-1)*(t*.72+(calm?0:1.3*(open-1)+lift*2.4));
 const sa=s(a),ca=c(a),opacity=smooth(birth*5)*(1-smooth(death));
 const batch=ringColors.map(()=>new Path2D());
 for(const [ink,,points] of traces){
  const path=batch[ink];
  let pen=false;
  for(const [u,v,z] of points){
   if(written<1&&((Math.atan2(z,u)+Math.PI)%Math.PI)>Math.PI*written){pen=false;continue}
   const q=project((u*ca-z*sa)*rad,height+v*open,(u*sa+z*ca)*rad);
   if(!pen)path.moveTo(...q);else path.lineTo(...q);
   pen=true;
  }
 }
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=opacity;
 ctx.strokeStyle='#542ace50';ctx.lineWidth=3.4+Math.min(unit/28,2);ctx.stroke(batch[0]);
 batch.forEach((p,j)=>{ctx.strokeStyle=rgba(ringColors[j],.68+pump*.26);ctx.lineWidth=Math.max(.9,unit*.013+(j===2?.38:0));ctx.stroke(p)});
 ctx.globalAlpha=1;
 if(!calm){
  const r=radii[i]*rad,lock=smooth((birth-.64)/.36);
  if(birth<1)for(let j=0;j<2;j++){
   const at=f=>polar(r,height+.02,a+Math.PI*(j+written*(1-.42*f)));
   trail(at,ice,.042,opacity*(1-lock));glint(at(0),ice,.24,opacity*(1-lock),1.35);
  }
  if(lock>0&&lock<1)stroke(circle(r+.29*lock,height),rgba(ice,(1-lock)*.95),1.5);
  if(death>0){
   glint([0,height,0],lilac,.89,Math.sin(Math.PI*death)*.7);
   stroke(circle(r,height),rgba(ice,opacity),1.9);
  }
 }
 ctx.restore();
}
function invocation(t,release,n){
 if(calm)return;
 ctx.save();ctx.globalCompositeOperation='lighter';
 if(t<.82){
  const w=smooth(t/.82),head=out(t/.61),power=1-w;
  for(let i=0;i<3;i++){
   const at=f=>{
    const h=Math.max(0,head-f*.68);
    return polar(.42+h*.69,.04+h*1.54,i*TAU/3+h*3.9+t*2.2);
   };
   trail(at,i?ice:lilac,.042,power,32);
   glint(at(0),ice,.21,power,1.25);
  }
  stroke(circle(.39+out(t/.82)*1.24,.025),rgba(ice,power*.83),1.7);
 }
 if(release>0){
  // Fragments keep their tangential velocity as the central light lifts.
  for(let j=0;j<42+n*8;j++){
   const i=j%n,h=clamp((release-i*.075-.05*(j%6))/.94);
   if(h<=0||h>=1)continue;
   const at=k=>polar(radii[i]*.72*(1-k*.68)+s(j*82)*.25*k,circleY(i)+k*(.45+j%6*.19),j*2.4+k*(i%2?1:-1)*1.85);
   const alpha=Math.sin(Math.PI*h);
   shard(at(h),at(h-.045-j%4*.015),j%3?ice:lilac,.009+j%3*.006,alpha);
   if(j%5===0)glint(at(h),ice,.095,alpha,.92);
  }
  const f=clamp(release/.81);
  stroke(circle(beamRadius+out(f)*.97,.035),rgba(ice,(1-f)*.53),1.4);
 }
 ctx.restore();
}
function core(x,y,z,r,rgb,alpha){
 const [u,v]=project(x,y,z),rad=Math.max(1,unit*r),g=ctx.createRadialGradient(u,v,0,u,v,rad);
 g.addColorStop(0,rgba([242,253,255],alpha));g.addColorStop(.3,rgba(rgb,alpha*.65));g.addColorStop(1,rgba(rgb,0));
 ctx.fillStyle=g;ctx.fillRect(u-rad,v-rad,2*rad,2*rad);
}
// Nested, capped tube meshes, with translucent outer shells and flowing 3D filaments.
const SEGMENTS=24,ROWS=12;
function plasmaPoint(r,u,a,top,t){
 const x=.018*s(u*13+t*12),z=.016*c(u*15-t*11);
 return [x+r*c(a),top+(.042-top)*u,z+r*s(a)];
}
function bolt(p,age,t,top){
 const sustain=travelTime+p.hold;
 if(age<0||age>sustain+fadeTime)return;
 const reach=clamp(age/travelTime),fade=1-clamp((age-sustain)/fadeTime);
 const R=beamRadius*(calm?1:1-smooth(1-fade)*.995);
 ctx.save();ctx.globalCompositeOperation='lighter';
 const shells=[
  [1,[41,100,234],.13],[.92,[50,127,252],.19],[.76,[35,112,255],.25],
  [.52,[58,159,255],.46],[.32,[150,227,255],.62],[.16,[240,251,255],.89]
 ];
 for(const [scale,col,opacity] of shells){
  const mesh=Array.from({length:ROWS+1},(_,j)=>Array.from({length:SEGMENTS},(_,i)=>{
   const f=j/ROWS,u=f*reach,a=i/SEGMENTS*TAU;
   const shape=(.982+.018*s(Math.PI*f))*(1+(1-scale)*(.055*s(a*4+u*18-t*19)+.027*s(a*7-u*13-t*10)));
   return plasmaPoint(R*scale*shape,u,a,top,t);
  }));
  for(let j=0;j<ROWS;j++)for(let i=0;i<SEGMENTS;i++){
   const k=(i+1)%SEGMENTS;
   const q=[mesh[j][i],mesh[j][k],mesh[j+1][k],mesh[j+1][i]];

   const strand=.72+.16*c(i/SEGMENTS*TAU*4+j*.61-t*13)+.12*s(j*.82+t*23);
   solid(q,rgba(col,opacity*fade*strand));
  }
  for(const j of [0,ROWS]){
   solid(mesh[j],rgba(col,opacity*fade*.72));
  }
 }
 for(let k=0;k<7+Math.round(p.power*9);k++){
  const q=[];for(let j=0;j<=28;j++){
   const u=j/28*reach,angle=k*2.399+u*(4.5+k%4)+t*(k%2?2.3:-2.9);
   q.push(project(...plasmaPoint(R*(.48+.33*s(k*1.7+u*4+t*3)),u,angle,top,t)));
  }
  stroke(q,rgba(k%3?[71,165,255]:[193,237,255],fade*(.13+p.power*.11)),Math.max(.55,unit*(.009+k%3*.004)));
 }
 ctx.restore();
 core(0,top,0,R*1.25,p.rgb,fade*(.49+.23*p.power));
}
const [fullFX,calmFX]=[false,true].map(calm=>destruction({ctx,unit:()=>unit,view,project,polar,stroke,solid,circle,rgba,glint,shard,calm}));
return function draw(frame){
 const n=clamp(Math.trunc(frame.n)||1,1,5),elapsed=Math.max(0,frame.t||0);
 const ref=levels[n-1],p={...ref,hold:frame.hold??ref.hold,build:frame.charge??ref.build};
 if(elapsed>p.build+travelTime+p.hold+releaseTime+(n-1)*.075)return false;
 visualScale=frame.visualScale??1;calm=!!frame.calm;
 projectWorld=frame.project;viewWorld=frame.view;
 unit=(typeof frame.unit==='function'?frame.unit():frame.unit)*visualScale;
 const fx=calm?calmFX:fullFX;
 const shot=true,t=calm?0:elapsed;
 const age=elapsed-p.build,sustain=travelTime+p.hold,charging=shot&&age<0,top=circleY(0);
 const hit=Boolean(shot&&age>=travelTime);
 const energ=shot?charging?clamp(elapsed/p.build):1-clamp((age-sustain)/fadeTime):0;
 const contact=age-travelTime;
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 try{
  if(hit){
   fx.crater(p,contact);
   fx.pressure(p,contact);
   fx.debris(p,contact,false);
  }
 if(shot){
  const release=age-sustain;
  invocation(elapsed,release,n);
  for(let i=0;i<n;i++)seal(i,t,elapsed,release,energ);
 }
 if(charging){
  core(0,top,0,beamRadius*(.38+energ*(.78+.73*p.power)),p.rgb,.19+.75*energ);
  if(!calm)for(let i=0;i<4+Math.round(p.power*12);i++){
   const a=i*2.399+t*(1+p.power),r=(1-energ*.86)*(.55+(i%5)*.09);
   const y=top+.04+(n-1)*.23*((i%5)/4)*(1-energ);
   stroke([project(c(a)*r,y,s(a)*r),project(c(a-.23)*r*.84,y-.07,s(a-.23)*r*.84)],rgba(p.rgb,.34+.46*energ),1+1.3*p.power);
  }
 }
 if(shot&&age>=0){
  bolt(p,age,t,top);
  if(hit&&age<=sustain+fadeTime)core(0,.47,0,beamRadius*.92,p.rgb,energ*(.37+.09*s(t*15)));
 }
 if(hit)fx.jets(p,contact);
 if(hit)fx.debris(p,contact,true);
 }finally{ctx.restore();}
 return true;
};
}
