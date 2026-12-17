// All motion is evaluated in seconds from ground contact. A fixed seed keeps
// the fractures and trajectories identical in slow motion and from any angle.
import {out,smooth,ice} from './magia.js?v=1';
const {sin,cos,PI}=Math, tau=2*PI;
const rand=i=>{const x=sin(71.733*i+3.19)*17412.316;return x-Math.floor(x)};
const white=[227,253,255],blue=[49,121,255],fire=[255,151,69];
const clamp=x=>Math.min(1,Math.max(0,x));
const count=32;
const blocks=Array.from({length:count},(_,i)=>({
 a:tau*(i+.36*rand(i))/count,
 radius:.92+.18*rand(i+72),height:.07+.16*rand(i+109),
 width:.16+.29*rand(i+154)
}));

export function destruction({ctx,unit,view,project,polar,stroke,solid,circle,rgba,glint,shard,calm}){
 const px=x=>Math.max(.7,unit()*x);
 const line=(p,col,w)=>stroke(p.map(v=>project(...v)),col,px(w));
 function crater(p,t){
  const size=(1+p.power*.12)*(calm?1:.26+.74*out(t/.23));
  const heat=1-smooth((t-p.hold)/1.15);
  const kick=calm?0:sin(PI*clamp(t/.43));
  const rim=blocks.map(b=>polar(size*b.radius,.015,b.a));
  solid(rim,'#09091a');
  // Broken slabs with a bright inner face and a dark outward slope.
  for(let i=0;i<count;i++){
   const b=blocks[i],j=(i+1)%count,next=blocks[j];
   const peak=v=>polar(size*(v.radius+.09),size*v.height*(1+1.4*kick),v.a);
   const tip=v=>polar(size*(v.radius+v.width+.1),.006,v.a);
   const l=peak(b),r=peak(next);
   solid([l,r,tip(next),tip(b)],i%3===0?'#514770':'#352e51','#161229');
   solid([rim[i],l,r,rim[j]],rgba([55,81,145],.58+heat*.4),'#17192f');
   line([l,r],rgba(ice,.21+heat*.74),.014);
   if(i%2)continue;
   // Branching fissures run through the floor beyond the edge.
   const crack=[rim[i]];
   for(let k=1;k<=7;k++){
    const a=b.a+(rand(i*81+k)-.5)*.19;
    crack.push(polar(size*(b.radius+k*(.107+.09*rand(i+63))),.018,a));
   }
   const fork=[crack[3],polar(1.59*size,.016,b.a+.17),polar(1.86*size,.016,b.a+.22)];
   for(const path of [crack,fork]){
    line(path,'#090817',.046);
    line(path,rgba(blue,.15+.54*heat),.025);
    line(path,rgba(ice,.15+.84*heat),.009);
   }
  }
  // Molten seams remain visible after the pillar shuts off.
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=0;i<count;i++){
   const a=blocks[i].a;
   if(rand(211+i)<.32)continue;
   const split=.48+.24*rand(85+i);
   const crack=[rim[i],polar(.79*size,.02,a+.14*rand(i)),polar(split*size,.02,a-.1*rand(i+12)),polar((.13+.32*rand(i))*size,.02,a+.24*rand(i+23))];
   line(crack,rgba(blue,.18+.26*heat),.043);
   line(crack,rgba(ice,.44+.55*heat),.012);
   if(!(i%3))glint(crack[1],blue,.23,.31+heat*.4);
  }
  glint([0,0,0],blue,.91,.13+.65*heat);
  ctx.restore();
 }
 function pressure(p,t){
  if(calm)return;
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let j=0;j<3;j++){
   const f=(t-.083*j)/.59;
   if(f<0||f>=1)continue;
   const r=.47+(2.68+p.power*.43)*out(f),a=(1-f)**2;
   stroke(circle(r,.04+.08*j),rgba(blue,.4*a),px(.115));
   stroke(circle(r,.04+.08*j),rgba(white,.97*a),px(.022));
   for(let i=0;i<9;i++){
    const arc=Array.from({length:8},(_,k)=>polar(r*(1.04+rand(i)*.11),.085+.08*j,i*tau/9+k*.043+f*.45));
    line(arc,rgba(ice,.64*a),.015);
   }
  }
  ctx.restore();
 }
 function rock(pos,r,a,armor,hot){
  const [x,y,z]=pos;
  const point=(dx,dy,dz)=>[x+r*(dx*cos(a)-dy*sin(a)),y+r*(dx*sin(a)+dy*cos(a)),z+r*dz];
  const p=point(-1,-.42,0),q=point(.38,-.91,0),b=point(1,.62,0),d=point(-.33,1,0),m=point(-.16,.02,.91);
  solid([p,q,b,m],armor?'#57466f':'#201e3c','#0f1023');
  solid([p,d,m],armor?'#bfa4df':'#606186');
  solid([m,d,b],armor?'#8678a8':'#373255');
  line([p,d,b],rgba(ice,hot*.85+.14),.014);
 }
 function debris(p,t,front){
  if(calm)return;
  // Fragments from the target launch higher than pieces of the ground.
  for(let i=0;i<54+Math.round(16*p.power);i++){
   const armor=i<12,age=t-(armor?0:rand(77+i)*.105);
   if(age<0)continue;
   const a=i*2.39996,r=(armor?.066:.76)+rand(i)*.27;
   const v=(armor?1.5:1.18)+rand(i+57)*1.7;
   const h=armor?.34+.57*rand(i+43):.04;
   const speed=(armor?4:1.7)+rand(i+154)*3.15+p.power*.48;
   const g=7.8,land=(speed+Math.sqrt(speed*speed+4*g*h))/(2*g);
   const bounce=Math.min(.19,Math.max(0,age-land));
   const flight=Math.min(land,age);
   const y=h+speed*flight-g*flight*flight+g*bounce*(.19-bounce);
   const radius=(armor?.075:.032)+.068*rand(19+i);
   const pos=polar(r+v*(flight+bounce*.44),y+radius*.54,a);
   if((view(...pos)[2]>view(0,pos[1],0)[2])!==front)continue;
   rock(pos,radius,a+(flight+bounce)*(3+i%8),armor,1-smooth(age/1.3));
  }
 }
 function dust(p,t){
  // The shock front throws up dust, then warm embers rise from the rim.
  for(let i=0;i<36;i++){
   const f=(t-.07-rand(i)*.17)/(.64+.54*rand(i+39));
   if(f<=0||f>=1)continue;
   const pos=polar(1+out(f)*(.27+rand(i+82)*.98),.1+.45*f,i*2.4);
   const [x,y]=project(...pos),r=unit()*(.12+.45*f);
   const alpha=Math.sin(f*PI)*.32;
   const g=ctx.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,rgba([116,122,177],alpha));
   g.addColorStop(.55,rgba([75,75,129],alpha*.73));
   g.addColorStop(1,rgba([61,61,94],0));
   ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  const end=t-p.hold;
  if(end<0)return;
  for(let i=0;i<33;i++){
   const f=(end-rand(i)*.34)/.87;
   if(f<=0||f>=1)continue;
   const pos=polar(.27+rand(i+54)*.89,.04+f*(.4+rand(i+32)),i*2.4+.28*sin(f*5));
   glint(pos,i%3?fire:ice,.047+.038*rand(i+68),Math.sin(f*PI)*.93);
  }
 }
 function jets(p,t){
  if(calm)return;
  dust(p,t);
  const end=t-p.hold;
  const hot=1-smooth(end/.29),flash=1-smooth(t/.23);
  ctx.save();ctx.globalCompositeOperation='lighter';
  if(hot>0){
   // Narrow return strokes race down the outer skin of the column.
   for(let k=0;k<6;k++){
    const a=k*tau/6+t*1.5;
    const path=Array.from({length:14},(_,j)=>{
     const jitter=sin(j*29+t*27+k)*.094+sin(j*17-k+t*41)*.063;
     return polar((1.01+jitter+.34*(j/13)**7)*hot,1.52-j*.112,a+jitter*.72+.23*sin(j*.48+t*7));
    });
    line(path,rgba(blue,.5*hot),.061);
    line(path,rgba(white,hot*(.54+.27*cos(k+t*15))),.016);
   }
   glint([0,.09,0],ice,1.47,hot*.84);
  }
  if(flash>0)glint([0,.34,0],ice,1.58,flash,1.83);
  const life=1-smooth(end/.95);
  for(let i=0;i<116;i++){
   const spark=i>=58;
   const start=spark?rand(i)*.53:rand(i)*.085;
   const age=t-start;
   if(age<0)continue;
   const f=spark?(age%.56)/.56:age/.64;
   if(f>=1)continue;
   const a=i*2.4+rand(i),lift=rand(i+18);
   const at=u=>polar((spark?.93:.39)+u*(spark?.4+lift:.88+rand(i+33)*2.37),.06+u*(.38+lift*2.78)-u*u*(spark?1.04:1.81),a+u*.1);
   const tip=at(f),light=(1-f)*life;
   if(tip[1]<0)continue;
   const col=spark&&i%3?fire:i%2?white:ice;
   shard(tip,at(Math.max(0,f-(spark?.046:.19))),col,spark?.012:.024,light);
   if(i%4===0)glint(tip,col,.105,light);
  }
  ctx.restore();
 }
 return {crater,pressure,debris,jets};
}
