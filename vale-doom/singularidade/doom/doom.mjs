import {director,lensStone} from './director.mjs?v=camera93';
import {makeAirflow,drawAirflow} from './airflow.mjs?v=atmosfera92';
import {drawLensing} from './lensing.mjs?v=cinema90';
import {prepareOutputClock} from './output-clock.mjs?v=cinema90';
import {projectDust,drawDust} from './infall.mjs?v=materia95';
import {volumeGeometry,projectVolume,drawVolume,drawPressure} from './volume.mjs?v=cinema90';
import {drawOpeningCut} from './opening-cut.mjs?v=ritmo89';
import {atomicPose} from './atomic.mjs?v=ritmo89';
import {MUSIC_START,MUSIC_END,IMPACT_ON_AUDIO,sceneAt,musicAt} from './soundtrack.mjs?v=ritmo89';
import {TAU,clamp,smooth,camera,effect,fragment,structure,panel,IMPACT,END} from './geometry.mjs?v=camera93'
import {slabs,uproots,catPose,rooted} from './catastrophe.mjs?v=cinema90';
import {corePose,drawCore} from './core.mjs?v=cinema90';
import {stormState,cinematic,windPoint,fracture,shockAtGround} from './storm.mjs?v=cinema90';
import {twistState,distortedProjection} from './twist.mjs?v=espiral72';
import {OPEN,INTRO,BLAST_AT,SEQUENCE_END,sequence,scattering,tidal,cameraBeat} from './sequence.mjs?v=cinema90';
import {drawSeal} from './cartoon.mjs?v=cinema90';
import {drawEmber} from './ember.mjs?v=cinema90';
import {drawCosmic,onCosmicReady,frameIndex,FRAMES} from './cosmic.mjs?v=quadros77';
const $=id=>document.getElementById(id), c=$('view'), g=c.getContext('2d');
let W=1,H=1,yaw=.21,pitch=.242,distance=19,zoom=19,t=5.70,clock=4.12,palette=1,paused=true,staticCore=false,dirty=true,last=0,label='',drag=null,tremor=!motionDisabled();
let selectedFrame=null;
const soundtrack=$('soundtrack'), outputClock=prepareOutputClock(soundtrack.src);
let mediaTime=musicAt(clock), mediaFailed=false, playTicket=0;
onCosmicReady(()=>{dirty=true;});
const illustrated=new URLSearchParams(location.search).get('disco')==='ilustrado';
let swallowDebris=new URLSearchParams(location.search).get('destrocos')!=='v73';
let refinedCore=new URLSearchParams(location.search).get('nucleo')!=='v72';
function motionDisabled(){return matchMedia('(prefers-reduced-motion: reduce)').matches;}
const softDevice=typeof navigator.deviceMemory==='number'&&navigator.deviceMemory<=2;
let filmCamera=true;
let manualLight=new URLSearchParams(location.search).get('leve')==='1',autoLight=false,lag=0;
const frameSamples=[];
const inLight=()=>manualLight||autoLight||softDevice;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let rng=9282;
function rnd(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}
const dust=Array.from({length:126},(_,i)=>({delay:.35+rnd()*9.35,life:1.3+rnd()*2.15,radius:1.0+rnd()*16,angle:rnd()*TAU,y:.05+rnd()*1.7,spin:rnd()*5-2.5,size:.055+rnd()*(i<35?.43:.12),c:i%5}));
const houses=Array.from({length:20},(_,i)=>({id:i,a:i*.67+rnd()*.2,d:i<9?3+rnd()*5:24+rnd()*14,w:.8+rnd()*.95,h:1+rnd()*1.4,c:i%3}));
const turf=Array.from({length:1020},()=>[rnd()*52-26,rnd()*52-26,rnd(),rnd()]);
const trees=Array.from({length:78},()=>[rnd()*78-39,rnd()*78-39,.65+rnd()*1.8]).filter(([x,z])=>Math.hypot(x,z)>9);
const forest=uproots.concat(trees.map(([x,z,h],i)=>({x,z,h,id:i+12,r:.47,start:3.72+Math.min(4.60,Math.hypot(x,z)*.14)+(i%5)*.20})));
const peaks=Array.from({length:64},(_,i)=>[i/64*TAU,2+rnd()*5,61+rnd()*13]);
const rgba=(r,b,c,a)=>'rgba('+r+','+b+','+c+','+clamp(a)+')';
function path(points){g.beginPath();for(let i=0;i<points.length;i++) {const [x,y]=points[i];i?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();}
function poly(pts,color){g.fillStyle=color;path(pts);g.fill()}
function orb(x,y,r,stops){if(r<=0)return;const paint=g.createRadialGradient(x,y,0,x,y,r);for(const [p,color] of stops)paint.addColorStop(p,color);g.fillStyle=paint;g.fillRect(x-r,y-r,r*2,r*2)}
function circle(x,y,r,color){if(r<=0)return;g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
function world(P,e){
 const f=e.force,k=e.weather;
 const tone=(a,b)=>rgba(...a.map((v,i)=>v+(b[i]-v)*palette),1);

 const horizon=H*.6+H*pitch*.29;
 const land=g.createLinearGradient(0,horizon-15,0,H);land.addColorStop(0,tone([71,104,56],[59,30,49]));land.addColorStop(.48,tone([83,107,46],[89,44,43]));land.addColorStop(1,tone([47,72,43],[67,30,32]));
 g.fillStyle=land;g.fillRect(0,horizon,W,H-horizon);
 const far=peaks.map(([a,y,r])=>P(Math.cos(a)*r,y,Math.sin(a)*r)).filter(p=>p[2]>8&&p[0]>-W&&p[0]<2*W).sort((a,b)=>a[0]-b[0]);
 if(far.length)poly([[0,horizon+4],...far.map(([x,y])=>[x,clamp(y,horizon-H*.18,horizon+4)]),[W,horizon+4],[W,horizon+27],[0,horizon+27]],tone([88,119,133],[77,41,67]));
 const lake=[];for(let i=0;i<44;i++){const a=i/44*TAU;lake.push(P(-8+Math.cos(a)*5.3,.024,-4+Math.sin(a)*9.2));}
 if(lake.every(p=>p[2]>1)) {
 poly(lake,k.drain>.8?'#211722':'#3e2c39');g.save();path(lake);g.clip();
 g.save();g.globalAlpha=1-k.drain;poly(lake,tone([63,130,157],[69,64,92]));g.restore();
 for(let i=0;i<20;i++){
 const w=(t*(.33+f*.75)+i*.46+t*k.gust*.52)%8, z=-12+i*.83;
 const x=-16+w-Math.sin(t*3+i)*f*.9;
 const a=P(x,.038,z),b=P(x+2.4+f*2.1,.039,z+f*.62);
 g.strokeStyle=rgba(226,128,173,(.12+f*.2)*(1-k.drain));g.lineWidth=1.25+f*.75;
 g.beginPath();g.moveTo(a[0],a[1]);g.quadraticCurveTo((a[0]+b[0])*.5,(a[1]+b[1])*.5+Math.sin(t*7+i)*f*3,b[0],b[1]);g.stroke();
 }g.restore();}

 groundStrata(P,e); pits(P); drawFractures(P,k);

 for(let i=0,step=inLight()?2:1;i<turf.length;i+=step){
  const [x,z,shade,j]=turf[i];
  if(k.ruin>.3 && j<k.ruin*.997)continue;
  if(Math.hypot(x,z)<13&&t>3.05&&slabs.some(v=>t>v.start+.12&&Math.hypot(x-v.x,z-v.z)<v.r*.77))continue;
  if(((x+8)/5.1)**2+((z+4)/9.0)**2<1)continue;
  const p=P(x,0,z);if(p[2]<1.1||p[0]<-4||p[0]>W+4||p[1]<horizon-2||p[1]>H+4)continue;
  const s=Math.min(8,p[3]*(.022+shade*.047));
  g.fillStyle=j>.947?'#83609b':j>.9?'#b95b6b':shade>.45?tone([99,133,57],[113,55,45]):tone([46,72,37],[52,28,33]);
  const d=Math.hypot(x,z), bend=f*(1-smooth(12,32,d))*(1.25+k.gust)*(.6+.4*Math.sin(t*8+d*1.3+j*5));
  const gust=shockAtGround(d,e.age);
  const lead=(d>.1?(bend-gust)*1.9:0);
  const tip=P(x-x*lead/(d||1)*s/p[3],.08+shade*.04,z-z*lead/(d||1)*s/p[3]);
  if(s>=1.3){g.beginPath();g.moveTo(p[0]-s*.34,p[1]);g.lineTo(tip[0],tip[1]);g.lineTo(p[0]+s*.28,p[1]);g.fill();}
  else g.fillRect(p[0],p[1]-s*.7,Math.max(1,s*.49),s);
 }
 const props=[];
 for(const v of forest){const p=P(v.x,0,v.z);if((rooted(v)||t<=v.start)&&p[2]>1.4)props.push({...v,p,tree:true});}

 for(const v of houses){const x=Math.cos(v.a)*v.d,z=Math.sin(v.a)*v.d,p=P(x,0,z);if(p[2]>2)props.push({p,x,z,...v})}
 props.sort((a,b)=>b.p[2]-a.p[2]);
 for(const v of props){
  const {x,z,p,h,w,c,tree}=v;
  if(tree){
   const scale=p[3],d=Math.hypot(x,z),strength=(f+.16*e.charge*(1-e.open))*(1-smooth(16,45,d)),
    hit=shockAtGround(d,e.age),
    bend=(strength*(.49+k.gust*.88+.37*Math.sin(t*7.5+d+z*.11))-hit*.88)/(d||1);
   const left=[],right=[];
   for(let i=0;i<=7;i++){
    const u=i/7,X=x-x*bend*u*u,Z=z-z*bend*u*u,w=.073-.037*u;
    left.push(P(X-w,h*.78*u,Z));right.push(P(X+w,h*.78*u,Z));
   }
   const top=P(x-x*bend,h*.80,z-z*bend);
   if([...left,...right].every(q=>q[2]>.85))poly([...left,...right.reverse()],'#462321');
   if(top[2]>.85){circle(top[0],top[1],h*scale*.30,tone([48,96,50],[99,53,45]));
    const branch=P(x-x*bend-h*.17,h*.82,z-z*bend+h*.07);
    if(branch[2]>.85)circle(branch[0],branch[1],h*scale*.23,tone([67,117,54],[119,64,49]));
   }continue;
  }
  const st=structure(v,t), sunk=h*(1-.88*st.collapse);
  if(st.collapse>.979){
   const rubble=[P(x-w*1.18,0,z+w*.62),P(x-w*.54,h*.14,z+w*.45),P(x+w*.30,h*.23,z-w*.15),P(x+w*1.11,0,z-w*.72),P(x+w*.67,0,z+w*.8)];
   if(rubble.every(p=>p[2]>.82))poly(rubble,'#56303b');
   continue;
  }
  const shove=shockAtGround(v.d,e.age)*(v.d>=21?.14:.22);
 const vx=Math.cos(st.a)*(shove-st.sway)*w, vz=Math.sin(st.a)*(shove-st.sway)*w;
  const a=P(x-w,0,z+w*.62),b=P(x+w,0,z+w*.62),d=P(x+w,0,z-w*.62);
  const A=P(x-w+vx,sunk,z+vz+w*.62),B=P(x+w+vx,sunk,z+vz+w*.62),D=P(x+w+vx,sunk*(1-.28*st.collapse),z+vz-w*.62);
  const E=P(x-w+vx,h+w*.65,z+vz),F=P(x+w+vx,h+w*.65,z+vz),G=P(x-w+vx,h,z+vz-w*.62);
  const notch1=P(x+w*.22,sunk*(1-.40*st.wall),z+w*.62),notch2=P(x-w*.22,sunk*(1-.54*st.wall),z+w*.62);
  poly([a,b,B,notch1,notch2,A],['#a75c4d','#8c534b','#ad6652'][c]);poly([b,d,D,B],'#5e333d');
  g.save();g.globalAlpha=1-st.peel;poly([A,B,F,E],'#603142');poly([E,F,D,G],'#452736');poly([B,D,F],'#834b49');g.restore();
  if(st.near&&st.peel>.04){g.strokeStyle=rgba(54,15,28,st.peel);g.lineWidth=Math.max(1,p[3]*.05);g.beginPath();g.moveTo(notch1[0],notch1[1]);g.lineTo(notch1[0]-p[3]*.23,notch1[1]+p[3]*.4);g.lineTo(notch1[0],notch1[1]+p[3]*.7);g.stroke();}
  for(let k=-1;k<=1;k+=2){const j=P(x+k*w*.43+vx*.62,sunk*.59,z+w*.625+vz*.62);g.fillStyle='#4b2734';g.fillRect(j[0]-j[3]*.12,j[1]-j[3]*.15,j[3]*.24,j[3]*.3);g.fillStyle=rgba(255,146,95,(.42+f*.18)*(1-st.wall));g.fillRect(j[0]-j[3]*.09,j[1]-j[3]*.115,j[3]*.16,j[3]*.22);}
 }
}
function skyClouds(P,q){
 const shade=1-q.night;
 if(shade<.01)return;
 // World-anchored clouds drift horizontally, independent of mouse input.
 for(let i=0;i<16;i++){
  const a=i*TAU/16+.09, d=51+2.5*(i%5);
  const [x,y,depth,scale]=P(Math.cos(a)*d+clock*.23,15.3+i%4*3.1,Math.sin(a)*d);
  if(depth<13||x<-W*.6||x>W*1.6||y>H*.55)continue;
  const w=scale*(8+i%5*1.65),h=w*(.13+.021*(i%3));
  if(w<8)continue;
  const ink=g.createLinearGradient(x,y-h,x,y+h*1.36);
  ink.addColorStop(0,rgba(255,246,255,shade*.72));ink.addColorStop(.62,rgba(232,247,246,shade*.47));ink.addColorStop(1,rgba(155,200,225,shade*.14));
  g.fillStyle=ink;g.beginPath();
  g.moveTo(x-w,y+h*.38);
  g.quadraticCurveTo(x-w*.85,y-h*.20,x-w*.66,y-h*.27);
  g.quadraticCurveTo(x-w*.45,y-h*1.09,x-w*.07,y-h*.81);
  g.quadraticCurveTo(x+w*.14,y-h*1.49,x+w*.41,y-h*.63);
  g.quadraticCurveTo(x+w*.59,y-h*.31,x+w*.78,y-h*.28);
  g.quadraticCurveTo(x+w*.87,y-h*.13,x+w,y+h*.31);
  g.quadraticCurveTo(x+w*.40,y+h*.63,x-w*.10,y+h*.82);
  g.quadraticCurveTo(x-w*.83,y+h*.70,x-w,y+h*.38);
  g.closePath();g.fill();
 }
}
function witness(P,q){
 if(!filmCamera&&clock>BLAST_AT+.16)return;
 const portrait=W/H<.8;
 const px=filmCamera?(portrait?.58:1.18):3.4,pz=3.9, [x,y,depth,scale]=P(px,0,pz);
 if(depth<1.1)return;
 const r=Math.min(filmCamera?Math.min(92,H*.11):34,scale*(filmCamera?1.06:.79)), pull=smooth(5.7,12.7,clock), leaning=Math.sin(t*5)*.09+pull*.19;
 g.save();g.translate(x,y);g.rotate(-leaning);g.globalAlpha=filmCamera?1-(smooth(-.09,.22,q.age)*(1-smooth(.48,2.18,q.age))):1-smooth(BLAST_AT-.07,BLAST_AT+.16,clock);
 g.fillStyle='#171528';g.beginPath();g.ellipse(0,r*.035,r*.57,r*.11,0,0,TAU);g.fill();
 poly([[-r*.39,-r*.17],[-r*.23,-r*.98],[r*.34,-r*.93],[r*.48,-r*.06],[0,-r*.17]],palette>.55?'#381d32':'#354057');
 poly([[-r*.4,-r*.41],[-r*.22,-r*.96],[r*.18,-r*1.11],[r*.32,-r*.97],[r*.56,-r*.48],[r*.34,-r*.51],[r*.21,-r*.78],[-r*.09,-r*.75]],palette>.55?'#763648':'#5e6490');
 poly([[-r*.29,-r*.98],[-r*.20,-r*1.35],[r*.06,-r*1.48],[r*.31,-r*1.10],[r*.19,-r*.96]],palette>.55?'#763648':'#5e6490');
 circle(r*.046,-r*1.115,r*.115,'#231524');circle(r*.091,-r*1.14,Math.max(.8,r*.034),'#ffd5ad');
 g.restore();
}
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
function tidalProjection(p,core,f){
 const C=tidal(f.x,f.y,f.z,t);
 // As the blast begins, release stretched props rather than instantly restoring their silhouettes.
 const keep=1-smooth(0,.235,t-IMPACT);
 C.u*=keep; C.pull*=keep;
 C.stretch=1+(C.stretch-1)*keep; C.thin=1-(1-C.thin)*keep;
 C.visual=1-.69*smooth(IMPACT-.63,IMPACT-.15,t)*C.u;
 const dx=core.x-p[0],dy=core.y-p[1], d=Math.hypot(dx,dy);
 const pull=Math.min(C.pull,Math.max(0,1-core.r*1.04/Math.max(.01,d)));
 return [C,{q:[p[0]+dx*pull,p[1]+dy*pull,p[2],p[3]],angle:Math.atan2(dy,dx),alpha:1}];
}
function spillTrail(p,C,absorb){
 if(C.u<.29||absorb.alpha<.03)return;
 const [x,y]=p, a=absorb.angle, l=Math.min(72,6+54*C.pull);
 const tx=x-Math.cos(a)*l,ty=y-Math.sin(a)*l;
 const ink=g.createLinearGradient(tx,ty,x,y);ink.addColorStop(0,'#ffb09900');ink.addColorStop(1,rgba(255,156,134,absorb.alpha*.48));
 g.save();g.strokeStyle=ink;g.lineWidth=clamp(p[3]*.05,.6,2.3);
 g.beginPath();g.moveTo(tx,ty);g.lineTo(x,y);g.stroke();g.restore();
}
function flying(P,depth,front,force,core){
 const list=[];
 for(const d of dust){
  const f=fragment(d,t), raw=P(f.x,f.y,f.z);
  if(f.alpha<.01||raw[2]<.9||((raw[2]<depth)!==front))continue;
  const [C,a]=swallowDebris&&t<IMPACT?tidalProjection(raw,core,f):[null,null];
  if(a&&a.alpha<.012)continue;
  list.push([d,f,a?a.q:raw,C,a]);
 }
 list.sort((a,b)=>b[2][2]-a[2][2]);
 for(const [d,f,p,C,a] of list){
  const [x,y,,s]=p;const z=Math.max(.6,d.size*s);const rot=f.angle;
  if(a)spillTrail(p,C,a);
  g.save();g.globalAlpha=f.alpha*force*(a?.alpha??1);g.translate(x,y);
  if(a&&C.u>0){
   g.rotate(a.angle);g.scale(C.stretch*C.visual,C.thin*C.visual);
  }else g.rotate(rot);
  if(d.size>.18){poly([[-z*.6,-z*.27],[z*.34,-z*.45],[z*.63,.16*z],[-z*.39,z*.51]],['#ad634a','#8a4b39','#69464f','#c86c46','#985746'][d.c]);poly([[-z*.6,-z*.27],[z*.34,-z*.45],[z*.44,-z*.29],[-z*.48,-z*.09]],'#cf8e6d');}
  else{g.lineCap='round';g.strokeStyle=['#d2987d','#f5b599','#b36962','#e57b6f','#d594a1'][d.c];g.lineWidth=Math.max(.7,z*.64);g.beginPath();g.moveTo(-z*1.8,z*.15);g.quadraticCurveTo(0,-z*.6,z,z*.05);g.stroke();}
  g.restore();
 }
}
function roofDebris(P,depth,front,core){
 const parts=[];
 for(const v of houses){
  const spec={...v,x:Math.cos(v.a)*v.d,z:Math.sin(v.a)*v.d};
  for(let i=0;i<4;i++){
   const f=panel(spec,i,t);
   const raw=P(f.x,f.y,f.z);
   if(f.alpha<.01||raw[2]<.8||(raw[2]<depth)!==front)continue;
   const [C,a]=swallowDebris&&t<IMPACT+.235?tidalProjection(raw,core,f):[null,null];
   if(a&&a.alpha<.012)continue;
   parts.push([a?a.q:raw,f,v,i,C,a]);
  }
 }
 parts.sort((a,b)=>b[0][2]-a[0][2]);
 for(const [q,f,v,i,C,a] of parts){
  const [x,y,,s]=q;
  const z=Math.min(68,v.w*s*(i===3?.43:.49));
  if(a)spillTrail(q,C,a);
  g.save();g.globalAlpha=f.alpha*(a?.alpha??1);g.translate(x,y);
  if(a&&C.u>0){g.rotate(a.angle);g.scale(C.stretch*C.visual,C.thin*C.visual);}
  else g.rotate(f.spin);
  poly([[-z,-z*.29],[z*.84,-z*.42],[z*.72,z*.33],[-z*.29,z*.46]],['#793542','#a3594c','#694053','#ae6050'][i]);
  poly([[-z,-z*.29],[z*.84,-z*.42],[z*.78,-z*.26],[-z*.88,-z*.11]],'#d18c71');
  g.restore();
 }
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
  for(let j=0;j<=96;j++){const a=j/96*TAU,p=P(Math.cos(a)*r,.08+i*.05,Math.sin(a)*r);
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
function pits(P){
 const colors=['#4e2928','#623331','#572c2e','#3e2328'];
 for(const v of slabs){
  const d=catPose(v,t).peel;
  if(d<.035)continue;
  const rim=v.vertices.map(([x,z])=>P(v.x+x,.035,v.z+z)), bottom=v.vertices.map(([x,z])=>P(v.x+x*.73,-d*(.51+v.r*.27),v.z+z*.73));
  if(rim.some(p=>p[2]<.8)||bottom.some(p=>p[2]<.8))continue;
  poly(rim,'#23151d');for(let k=0;k<rim.length;k++){const i=(k+1)%rim.length;poly([rim[k],rim[i],bottom[i],bottom[k]],colors[(k+v.id)%4]);}
  for(let k=0;k<3;k++){const [x,z]=v.vertices[(k*2+v.id)%v.vertices.length],a=P(v.x+x*.82,.067,v.z+z*.82),b=P(v.x+x*(1.1+d*.12),.071,v.z+z*(1.1+d*.12)),c=P(v.x+x*(1.36+d*.31)-z*.15,.072,v.z+z*(1.36+d*.31)+x*.15);
   if(Math.min(a[2],b[2],c[2])<1)continue;
   poly([a,b,c,[b[0]+2+d*3,b[1]-1]],'#29141d');
  }
 }
}
function catastrophe(P,depth,front,e,core){
 const objects=[];
 for(const [type,list] of [['rock',slabs],['tree',forest]])for(const v of list){
  if(t<=v.start||(type==='tree'&&rooted(v)))continue;
  const f=catPose(v,t,type==='tree');
  const p=P(f.x,f.y,f.z);
  if(p[2]<1.5||p[0]<-140||p[0]>W+140||p[1]<-170||p[1]>H+150||(p[2]<depth)!==front)continue;
  const [C,a]=swallowDebris&&t<IMPACT+.235?tidalProjection(p,core,f):[null,null];
  if(a&&a.alpha<.015)continue;
  objects.push({v,f,p,type,C,a});
 }
 objects.sort((a,b)=>b.p[2]-a.p[2]);
 for(const {v,f,p,type,C,a} of objects){
  const cos=Math.cos(f.angle),sin=Math.sin(f.angle),ct=Math.cos(f.twist),st=Math.sin(f.twist);
  const at=(lx,b,c)=>{const j=lx*Math.cos(f.spin)-c*Math.sin(f.spin),k=lx*Math.sin(f.spin)+c*Math.cos(f.spin), vx=j*ct-b*st, vy=j*st+b*ct;
   const dst=P(f.x+vx*cos-k*sin,f.y+vy,f.z+vx*sin+k*cos);
   if(!a)return dst;
   const ca=Math.cos(a.angle),sa=Math.sin(a.angle),dx=dst[0]-p[0],dy=dst[1]-p[1];
   const size=(1-.29*smooth(.25,1,C.u))*C.visual;
   const u=(dx*ca+dy*sa)*(1+(C.stretch-1)*.65)*size,v=(-dx*sa+dy*ca)*C.thin*size;
   return [a.q[0]+u*ca-v*sa,a.q[1]+u*sa+v*ca,dst[2],dst[3]];};
  if(a)spillTrail(a.q,C,a);
  g.save();g.globalAlpha=a?.alpha??1;
  if(type==='rock'){
   const lift=smooth(v.start,v.start+1.85,t);
   const scale=1-.27*lift;
   const top=v.vertices.map(([x,z],i)=>at(x*scale,.06+Math.sin(i*3.5+v.id)*.16*lift,z*scale));
   const low=v.vertices.map(([x,z])=>at(x*.76*scale,-(.29+v.r*.19)*scale,z*.76*scale));
   if(top.some(q=>q[2]<.9)||low.some(q=>q[2]<.9)){g.restore();continue;}
   const faces=top.map((q,i)=>{const j=(i+1)%top.length;return [q,top[j],low[j],low[i]]});
   faces.sort((a,b)=>b[0][2]+b[1][2]-a[0][2]-a[1][2]);
   for(const [i,face] of faces.entries())poly(face,['#39242b','#5a3336','#824642','#a36550'][((i+v.id)%4)]);
   poly(top,v.id%2?'#8d4644':'#a95f4d');
   for(let i=0;i<3;i++){
    const corner=top[(v.id+i*2)%top.length],next=top[(v.id+i*2+1)%top.length];
    const inner=at(-.19*scale,.068,.25*scale);
    const inner2=[(next[0]+inner[0])*.51,(next[1]+inner[1])*.51];
    poly([corner,inner,inner2,next],['#734047','#c27b63','#9a5151'][(v.id+i)%3]);
   }
  }else{
   const base=at(0,0,0),reach=at(0,v.h*.83,0), x=reach[0],y=reach[1],r=Math.min(68,v.h*p[3]*.32)*(C?Math.sqrt(C.thin):1);
   if(Math.min(base[2],reach[2])<.9){g.restore();continue;}
   poly([[base[0]-r*.18,base[1]],[base[0]+r*.17,base[1]],[x+r*.07,y],[x-r*.06,y]],'#552b27');
   for(let j=0;j<4;j++){const a=j*TAU/4,edge=at(Math.sin(a)*.61,-.05,Math.cos(a)*.61);poly([base,edge,[base[0]+r*.16,base[1]-r*.14]],'#835044');}
   g.save();g.translate(x,y);if(C){g.rotate(a.angle);g.scale((1+.68*(C.stretch-1))*C.visual,Math.sqrt(C.thin)*C.visual);}
   circle(0,0,r,'#65352b');circle(-r*.44,r*.05,r*.67,'#9b4a38');circle(r*.4,-r*.26,r*.54,'#a15742');g.restore();
  }
  g.restore();
 }
}
function groundStrata(P,e){
 const m=e.twist.amount;
 if(m<.018)return;
 g.save();g.lineCap='round';
 // Long seams in the terrain make the differential rotation legible on mobile.
 for(let i=0;i<11;i++){
  const a=i/11*TAU+.14;
  let last;
  for(let j=0;j<=32;j++){
   const u=j/32,d=1.8+u*(38+(i%3)*4),k=a+.022*Math.sin(u*21+i);
   const q=P(Math.cos(k)*d,.016,Math.sin(k)*d);
   if(last&&last[2]>1.1&&q[2]>1.1&&Math.min(last[1],q[1])<H*1.1){
    const opacity=m*(.20+.13*e.weather.gust)*(1-u*.56);
    g.beginPath();g.moveTo(last[0],last[1]);g.lineTo(q[0],q[1]);
    g.lineWidth=clamp(q[3]*(.30+.26*e.twist.grip),1,20);
    g.strokeStyle=rgba(43,13,23,opacity*1.76);g.stroke();
    g.lineWidth*=.29;g.strokeStyle=rgba(223,103,96,opacity*.43);g.stroke();
   }
   last=q;
  }
 }
 g.restore();
}
function drawFractures(P,k){
 if(k.ruin<.015)return;
 for(let i=0;i<12;i++){
  const start=smooth(.04+(i%4)*.072,.30+(i%4)*.072,k.ruin);
  if(start<=.01)continue;
  let last;
  for(let j=0;j<=21;j++){
   const u=j/21,p=P(...fracture(i,t,u));
   if(last&&last[2]>.93&&p[2]>.93){
    g.beginPath();g.moveTo(last[0],last[1]);g.lineTo(p[0],p[1]);
    g.strokeStyle=rgba(29,10,19,start*.92);
    g.lineWidth=clamp(p[3]*(.12+k.ruin*.39)*(1-u*.82),1,18);g.stroke();
    if(j%3!==0 && k.pull>.12){g.translate(1,1);g.lineWidth*=.25;g.strokeStyle=rgba(255,104,108,k.gust*.56*(1-u));g.stroke();g.translate(-1,-1);}
   }
   last=p;
  }
 }
}
function stormWind(P,depth,front,e){
 const k=e.weather;
 if(k.gust<.022 && k.dust<.022)return;
 g.save();g.lineCap='round';
 if(k.gust>=.022)for(let i=0;i<(motion.matches||inLight()?10:24);i++){
  const n=13;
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
function flybyStone(P,wall,film,front){
 if(film.flyby<.01)return;
 const a=lensStone(clock), [x,y,z,s]=P(a.x,a.y,a.z);
 if(z<1.1||(z<wall)!==front)return;
 const r=Math.min(Math.min(W,H)*.16,s*.38);
 if(r<1||x<-r||x>W+r||y<-r||y>H+r)return;
 g.save();g.translate(x,y);g.rotate(a.spin);g.globalAlpha=film.flyby;
 poly([[-r,-.31*r],[-.26*r,-.88*r],[.58*r,-.66*r],[.89*r,.10*r],[.37*r,.70*r],[-.63*r,.59*r]],'#392439');
 poly([[-r,-.31*r],[-.26*r,-.88*r],[.58*r,-.66*r],[.16*r,-.08*r],[-.50*r,.05*r]],'#ad6264');
 poly([[.16*r,-.08*r],[.58*r,-.66*r],[.89*r,.1*r],[.37*r,.70*r]],'#68414e');
 g.restore();
}
function paint(){
 const q=sequence(clock), a=atomicPose(mediaTime-MUSIC_START),light=inLight(),calm=motion.matches;t=q.t;palette=staticCore?1:q.skyRed;
 const e={...effect(t),weather:stormState(t),twist:twistState(t)};
 if(q.intro){e.force*=q.night;e.weather.gust*=q.night;e.twist.amount=0;}
 const cp=corePose(staticCore?5.70:Math.max(t,1.86)), movie=filmCamera&&!staticCore&&!calm;
 const k=cinematic(t,!filmCamera&&tremor&&!staticCore), hit=cameraBeat(q,!filmCamera&&tremor&&!staticCore);
 const film=director(clock,q,movie,tremor);
 const room=movie?Math.max(8.4,distance+film.dolly):distance;
 const p=camera(W,H,yaw+film.yaw+k.yaw+hit.yaw,pitch+film.pitch+k.pitch+hit.pitch,room+k.dolly+hit.dolly,film.roll+k.roll+hit.roll,film.rig), [x,y,depth,s]=p(0,staticCore?7.05:q.height,0);
 c.dataset.camera=movie?'director-93':'free';
 const steady=1+.095*smooth(2.87,8.85,t)+.014*Math.sin(t*4.0)*smooth(2.12,2.87,t);
 if(!staticCore){
  cp.body=steady*q.scale;
  cp.hold=0;cp.spark=0;cp.iris=1;
  cp.disk=Math.max(cp.disk,.96)*(1-smooth(.12,.87,q.squeeze));
  cp.siphon*=.58*(1-q.squeeze);
  cp.corona=(.47+.29*q.overshoot+.19*e.force)*(1-smooth(.28,1,q.squeeze));
 }
 const warped=distortedProjection(p,e.twist);
 const cs=camera(W,H,yaw,pitch,distance)(0,7.05,0)[3];
 const base=Math.min(W*.133,H*.192,(staticCore||movie?s:cs)*2.58), r=base*cp.body, core={x,y,r:r*(1+cp.rim),depth};
 const airMode=!illustrated&&refinedCore;
 const airflow=airMode&&(staticCore||q.age<0)?makeAirflow(p,[x,y,depth,s],staticCore?7.05:q.height,r,cp,staticCore?5.7:t,calm,light):null;
 const dust=staticCore?{near:[],far:[]}:projectDust(p,t,q,light,calm);
 c.dataset.orbitFx=staticCore?'off':'infall-95';
 const volume=staticCore?[]:projectVolume(volumeGeometry(clock,q,light||calm),p);
 const sky=g.createLinearGradient(0,0,0,H), mix=(a,b)=>rgba(...a.map((v,i)=>v+(b[i]-v)*palette),1);
 const ash=staticCore?0:smooth(.54,2.06,q.age);
 const skyTone=(day,red,cold)=>mix(day,red.map((v,i)=>v+(cold[i]-v)*ash));
 sky.addColorStop(0,skyTone([71,151,211],[91,10,43],[60,37,68]));
 sky.addColorStop(.58,skyTone([150,204,225],[190,24,60],[130,71,99]));
 sky.addColorStop(1,skyTone([236,215,173],[248,73,74],[169,101,113]));
 g.fillStyle=sky;g.fillRect(0,0,W,H);
 if(!staticCore)skyClouds(p,q);
 if(!staticCore&&!illustrated&&refinedCore&&a.charge>.01){
  const strength=(.13+.13*a.peak+.11*a.pulse)*a.charge;
  orb(x,y,base*(3.4-2.0*a.collapse),[[0,rgba(238,119,77,strength*.52)],[.44,rgba(215,74,56,strength*.32)],[1,'#f3755000']]);
 }
 if(!staticCore){
  orb(x,y,Math.hypot(W,H)*.58,[[0,(illustrated?rgba(226,117,110,.30*e.force):rgba(221,21,75,.52*e.force))],[.52,(illustrated?rgba(182,113,128,.11*e.force):rgba(153,20,53,.25*e.force))],[1,'#9d173a00']]);
  world(warped,e);groundShock(p,e);const ground=p(0,0,0);orb(ground[0],ground[1],Math.min(W,H)*.48,[[0,rgba(255,41,66,.20*e.force+(q.intro?.34*smooth(.22,.64,clock)*(1-smooth(1.19,2.55,clock)):0))],[1,'#f3204600']]);stormWind(p,depth,false,e);flying(warped,depth,false,e.force,core);roofDebris(warped,depth,false,core);catastrophe(warped,depth,false,e,core);witness(warped,q);
 }
 flybyStone(p,depth,film,false);
 drawDust(g,dust.far,core,light||calm);
 drawVolume(g,volume,depth,false);
 if(staticCore||q.age<0){
  if(illustrated)drawCosmic(g,x,y,base*(staticCore?1.1:.90),t,cp,motion.matches,selectedFrame);
  else {
   c.dataset.material=!staticCore&&refinedCore?drawLensing(g,x,y,r,t,q,light||calm):'off';
   drawAirflow(g,airflow,false);
   drawCore(g,x,y,base,t,airMode?{...cp,disk:0}:cp,calm,refinedCore);
   drawAirflow(g,airflow,true);
   c.dataset.disk=airflow?'airflow-92':'off';
  }
 }
 if(!staticCore){
  g.save();g.beginPath();g.rect(0,0,W,H);
  if(r>.2){g.moveTo(x+r*(1+cp.rim),y);g.arc(x,y,r*(1+cp.rim),0,TAU);}
  g.clip('evenodd');stormWind(p,depth,true,e);g.restore();
  g.save();
  // The horizon stays a clean black silhouette. Curves, trails and pulled
  // debris trace its edge instead of crossing over like a projection artefact.
  if(r>.4){
   g.beginPath();g.rect(0,0,W,H);g.moveTo(x+r*.99,y);g.arc(x,y,r*.99,0,TAU);g.clip('evenodd');
  }
  flying(warped,depth,true,e.force,core);roofDebris(warped,depth,true,core);
  catastrophe(warped,depth,true,e,core);
  g.restore();
  drawDust(g,dust.near,core,light||calm);
  flybyStone(p,depth,film,true);
  impactDust(p,e);
  drawEmber(g,p,clock,q,motion.matches);
  drawOpeningCut(g,x,y,base,clock,motion.matches);
  drawSeal(g,x,y,base,q);
  blastFragments(p,e);
  drawVolume(g,volume,depth,true);
  drawPressure(g,p,q.age,motion.matches);
 }
 if(!staticCore&&!illustrated&&refinedCore&&a.shadow>.014){g.fillStyle=rgba(12,5,24,a.shadow*.25*(1-smooth(0,.09,q.age)));g.fillRect(0,0,W,H);}
 const v=g.createRadialGradient(W*.5,H*.46,Math.min(W,H)*.25,W*.5,H*.46,Math.hypot(W,H)*.57);v.addColorStop(0,'#0f061000');v.addColorStop(1,'#16091196');g.fillStyle=v;g.fillRect(0,0,W,H);
 $('time').value=String(mediaTime);const phase=!staticCore&&q.intro?q.stage:staticCore?(t<.51?'Fenda':t<1.57?'Abertura':t<9.44?'Sucção':t<10.42?'Disco engolido':t<IMPACT?'Núcleo comprimido':t<IMPACT+.88?'Onda de choque':'Núcleo dissipado'):(q.age<0&&q.age>-.15?'Compressão máxima':q.age<0&&q.squeeze>.12?'Colapso em curso':q.age>=0&&q.age<1.15?'Explosão do DOOM':t>=2.85&&t<7.1?'Torção do cenário':e.stage);if(label!==phase){label=phase;$('status').textContent=label;}
}
function resize(){
 const b=c.getBoundingClientRect(),lite=inLight();
 const ratio=Math.min(lite?1.2:1.65,devicePixelRatio||1,Math.sqrt((lite?820000:1450000)/Math.max(1,b.width*b.height)));
 W=Math.max(1,b.width);H=Math.max(1,b.height);c.width=Math.round(W*ratio);c.height=Math.round(H*ratio);g.setTransform(ratio,0,0,ratio,0,0);dirty=true;
}
function seekMusic(value){
 mediaTime=clamp(value,0,MUSIC_END);clock=sceneAt(mediaTime);dirty=true;
}
function stopMusic(){
 ++playTicket;paused=true;outputClock.stop();soundtrack.pause();sync();
}
let startingOutput=false, impactSeen=false, openSeen=false;
function playMusic(){
 const ticket=++playTicket;paused=false;impactSeen=false;openSeen=mediaTime>=MUSIC_START;delete c.dataset.impactFrame;delete c.dataset.openFrame;sync();dirty=true;
 const isCurrent=()=>ticket===playTicket;
 outputClock.stop();soundtrack.pause();startingOutput=false;
 function playFallback(){
  if(!isCurrent())return;
  try{
   soundtrack.currentTime=mediaTime;
   soundtrack.play().then(()=>{if(isCurrent()){mediaFailed=false;sync();}}).catch(()=>{if(isCurrent()){mediaFailed=true;sync();}});
  }catch{mediaFailed=true;sync();}
 }
 if(!outputClock.ready){playFallback();return;}
 startingOutput=true;
 outputClock.start(mediaTime,isCurrent,MUSIC_END).then(()=>{
  if(isCurrent()){startingOutput=false;mediaFailed=false;sync();}
 }).catch(()=>{
  if(isCurrent()){startingOutput=false;playFallback();}
 });
}
soundtrack.addEventListener('ended',()=>{
 if(paused||mediaFailed)return;
 seekMusic(MUSIC_END);stopMusic();
});
soundtrack.addEventListener('error',()=>{mediaFailed=true;sync();});
function frame(now){
 const interval=last?Math.max(0,now-last):0;
 const dt=Math.min(.046,interval/1000);
 last=now;
 if(!paused){
  if(outputClock.active){
   const at=outputClock.time;
   c.dataset.audioClock='output';seekMusic(outputClock.ended?MUSIC_END:at);
  }
  else if(startingOutput){}
  else if(mediaFailed){c.dataset.audioClock='sem-audio';seekMusic(mediaTime+dt);}
  else if(!soundtrack.paused&&!soundtrack.seeking&&soundtrack.readyState>=2){c.dataset.audioClock='media';seekMusic(soundtrack.currentTime);}
  if(mediaTime>=MUSIC_END)stopMusic();
 }
 if(Math.abs(distance-zoom)>.02){distance+=(zoom-distance)*Math.min(1,dt*13);dirty=true;}
 if(dirty){
  if(!paused&&!openSeen&&mediaTime>=MUSIC_START){c.dataset.openFrame=String(mediaTime);openSeen=true;}
  if(!paused&&!impactSeen&&mediaTime>=IMPACT_ON_AUDIO){c.dataset.impactFrame=String(mediaTime);impactSeen=true;}
  const drawStarted=performance.now();
  paint();dirty=false;
  if(!paused){
   const work=performance.now()-drawStarted;
   if(interval>0&&interval<200)frameSamples.push([interval,work]);
   if(frameSamples.length>=85){
    const ordered=frameSamples.map(v=>v[0]).sort((a,b)=>a-b);
    c.dataset.frameP90=ordered[Math.floor(ordered.length*.90)].toFixed(1);
    const byCost=frameSamples.map(v=>v[1]).sort((a,b)=>a-b);
    c.dataset.renderP90=byCost[Math.floor(byCost.length*.90)].toFixed(1);
    frameSamples.length=0;
   }
   if(work>22){lag++;}else if(work<12){lag=Math.max(0,lag-1);}
   if(lag>=12&&!autoLight){autoLight=true;c.dataset.quality='adaptada';}
  }
 }requestAnimationFrame(frame);
}
function sceneMode(){selectedFrame=null;staticCore=false;$('core').setAttribute('aria-pressed','false');}
$('play').onclick=()=>{sceneMode();seekMusic(0);playMusic();};
$('replay-impact').onclick=()=>{sceneMode();seekMusic(IMPACT_ON_AUDIO-1.36);playMusic();};
$('pause').onclick=()=>{
 if(!paused){stopMusic();dirty=true;return;}
 if(mediaTime>=MUSIC_END-.01)seekMusic(0);
 sceneMode();playMusic();
};
$('mute').onclick=()=>{
 soundtrack.muted=!soundtrack.muted;outputClock.mute(soundtrack.muted);
 $('mute').textContent=soundtrack.muted?'Ativar trilha':'Silenciar trilha';
 $('mute').setAttribute('aria-pressed',String(soundtrack.muted));
};
$('near').onclick=()=>{zoom=zoom===19?11:19;$('near').setAttribute('aria-pressed',String(zoom===11));};
$('film').onclick=()=>{filmCamera=!filmCamera;$('film').setAttribute('aria-pressed',String(filmCamera));dirty=true;};
$('shake').setAttribute('aria-pressed',String(tremor));
$('shake').onclick=()=>{tremor=!tremor;$('shake').setAttribute('aria-pressed',String(tremor));dirty=true};
motion.addEventListener('change',()=>{tremor=!motion.matches;$('shake').setAttribute('aria-pressed',String(tremor));dirty=true});
$('next-frame').hidden=!illustrated;
$('compare-core').hidden=illustrated;
$('next-frame').onclick=()=>{
 if(clock<INTRO||clock>=BLAST_AT)seekMusic(musicAt(7.65));
 selectedFrame=((selectedFrame??frameIndex(sequence(clock).t,motion.matches))+1)%FRAMES;
 $('next-frame').textContent='Quadro '+(selectedFrame+1)+'/12 →';
 stopMusic();dirty=true;
};
function showCoreVersion(){
 const button=$('compare-core');
 button.textContent=refinedCore?'Ver núcleo v72':'Ver fluxo atmosférico';
 button.setAttribute('aria-pressed',String(!refinedCore));
}
$('compare-core').onclick=()=>{refinedCore=!refinedCore;showCoreVersion();dirty=true;};
showCoreVersion();
function showDebrisVersion(){
 const button=$('compare-debris');
 button.textContent=swallowDebris?'Desligar deformação':'Ligar deformação';
 button.setAttribute('aria-pressed',String(!swallowDebris));
}
$('compare-debris').onclick=()=>{swallowDebris=!swallowDebris;showDebrisVersion();dirty=true;};
showDebrisVersion();
$('core').onclick=()=>{stopMusic();staticCore=!staticCore;$('core').setAttribute('aria-pressed',String(staticCore));dirty=true};
$('time').oninput=event=>{selectedFrame=null;$('next-frame').textContent='Avançar quadro';stopMusic();seekMusic(Number(event.target.value));};
$('reset').onclick=()=>{yaw=.21;pitch=.242;zoom=19;$('near').setAttribute('aria-pressed','false');dirty=true;};
function sync(){
 $('mute').disabled=mediaFailed;$('mute').textContent=mediaFailed?'Trilha indisponível':soundtrack.muted?'Ativar trilha':'Silenciar trilha';$('pause').textContent=paused?'Continuar':'Pausar';$('pause').setAttribute('aria-pressed',String(paused));}
c.addEventListener('pointerdown',e=>{if(drag)return;drag=[e.pointerId,e.clientX,e.clientY];c.setPointerCapture(e.pointerId);});
c.addEventListener('pointermove',e=>{if(e.pointerId!==drag?.[0])return;yaw=(yaw+(e.clientX-drag[1])*.008)%TAU;pitch=clamp(pitch+(e.clientY-drag[2])*.004,-.19,.37);drag=[e.pointerId,e.clientX,e.clientY];dirty=true;});
for(const type of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(type,e=>{if(e.pointerId===drag?.[0])drag=null;});
c.addEventListener('keydown',e=>{const shifts={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.07],ArrowDown:[0,-.07]};if(!shifts[e.key])return;e.preventDefault();yaw+=shifts[e.key][0];pitch=clamp(pitch+shifts[e.key][1],-.19,.37);dirty=true;});
$('quality').setAttribute('aria-pressed',String(manualLight));
$('quality').onclick=()=>{manualLight=!manualLight;resize();$('quality').setAttribute('aria-pressed',String(manualLight));};
for(const id of ['play','replay-impact','pause','time'])$(id).disabled=false;
c.dataset.ready='true';sync();
new ResizeObserver(resize).observe(c);resize();requestAnimationFrame(frame);
