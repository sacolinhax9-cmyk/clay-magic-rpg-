import {TAU,clamp} from './geometry.mjs?v=cinema90';

export const angularRate = radius => 3.05 * (1.35 / radius) ** 1.5;
const ink=(c,a)=>'rgba('+c+','+clamp(a)+')';

// One flat disk in the world. Render its nearer and farther halves on
// opposite sides of the shadow; the upper/lower arches are lensed images.
export function diskView(P,[x,y,depth,s],height,r,extent){
 const a=P(1,height,0), b=P(0,height,1);
 const phi=Math.atan2(b[2]-depth,a[2]-depth);
 const offset=r/s;
 const forward=sign=>phi+sign*Math.PI*.5;
 const point=(angle,rad)=>P(Math.cos(angle)*rad*offset,height,Math.sin(angle)*rad*offset);
 const end=point(forward(1),2.8*extent), vx=end[0]-x,vy=end[1]-y, len=Math.hypot(vx,vy)||1;
 const ex=vx/len,ey=vy/len;
 const distant=point(phi,2.4);
 const inclination=((distant[1]-y)*ex-(distant[0]-x)*ey)/(r*2.4);
 return {phi,point,ex,ey,inclination,tilt:Math.abs(inclination)};
}
export function lensedPoint(x,y,r,v,angle,rad,secondary=false){
 const phase=angle-v.phi, arc=Math.max(0,Math.cos(phase));
 const tilt=clamp(v.tilt,0,1);
 const u=Math.sin(phase)*rad;
 // Light from the far side appears above the shadow; a much narrower,
 // fainter image of the underside shows up below it.
 const bias=clamp(.5-v.inclination*2.2);
 const side=secondary?1-bias:bias;
 const bend=1.02+side*.08+(.036+side*(.163+.28*tilt))*(rad-1.29);
 const vv=(secondary?1:-1)*bend*arc;
 return [x+r*(v.ex*u-v.ey*vv),y+r*(v.ey*u+v.ex*vv)];
}
export function makeAccretion(P,center,height,r,p,t,clock,motion=false,light=false){
 if(r<1||p.disk<.025)return null;
 const extent=.79+.21*p.disk, view=diskView(P,center,height,r,extent);
 const inner=1.30, outer=3.38*extent;
 const angular=t0=>view.phi+t0;
 const sides={
  back:(a,k)=>view.point(angular(a),k),
  front:(a,k)=>view.point(angular(Math.PI+a),k),
  lens:(a,k)=>lensedPoint(center[0],center[1],r,view,angular(a),k),
  underside:(a,k)=>lensedPoint(center[0],center[1],r,view,angular(a),k,true)
 };
 return {view,sides,r,opacity:p.disk,inner,outer,t,clock:motion?0:clock,light};
}

export function drawAccretion(g,m,front){
 if(!m)return;
 const {r,inner,outer,opacity,view,clock,sides,light}=m;
 const steps=light?18:32;
 const sample=(fn,a,b,radius,n)=>{
  for(let i=0;i<=n;i++){
   const [x,y]=fn(a+(b-a)*i/n,radius);
   i?g.lineTo(x,y):g.moveTo(x,y);
  }
 };
 const lane=(fn,start,end,r0,r1,color)=>{
  g.beginPath();
  for(let i=0;i<=steps;i++){
   const pos=start+(end-start)*i/steps;
   const [x,y]=fn(pos,r0);i?g.lineTo(x,y):g.moveTo(x,y);
  }
  for(let i=steps;i>=0;i--){
   const pos=start+(end-start)*i/steps;const [x,y]=fn(pos,r1);g.lineTo(x,y);
  }
  g.closePath();g.fillStyle=color;g.fill();
 };
 const focal=sides.front(Math.PI/2,(inner+outer)/2), opposite=sides.front(-Math.PI/2,(inner+outer)/2);
 const tilt=clamp(view.tilt,0,1);
 const grad=(dark,base,bright,alpha)=>{
  const d=g.createLinearGradient(focal[0],focal[1],opposite[0],opposite[1]);
  d.addColorStop(0,ink(bright,alpha));
  d.addColorStop(.49,ink(base,alpha*.87));
  d.addColorStop(1,ink(dark,alpha*(.49+.40*tilt)));
  return d;
 };
 const a=-Math.PI/2,b=Math.PI/2, upper=clamp(.5-view.inclination*2.2);
 g.save();
 const draw=(key,strength)=>{
  const fn=sides[key], lensed=key==='lens'||key==='underside', a0=lensed?a+.006:a,b0=lensed?b-.006:b;
  for(const [lo,hi,d,c,l,alpha] of [
   [.00,1.00,'112,14,39','210,28,61','248,61,78',.61],
   [.02,.89,'143,23,56','242,63,74','255,109,81',.88],
   [.05,.69,'172,35,58','255,113,90','255,172,121',.93],
   [.085,.38,'220,52,72','255,158,110','255,215,145',.99],
   [.112,.268,'255,110,98','255,208,153','255,248,216',.96],
   [.42,.445,'97,11,47','174,24,65','225,68,69',.61],
   [.62,.638,'118,16,55','191,34,64','252,107,91',.51]
  ])lane(fn,a0,b0,inner+(outer-inner)*lo,inner+(outer-inner)*hi,grad(d,c,l,alpha*strength*opacity));
  for(let i=0;i<(light?11:22);i++){
   const rad=inner+(outer-inner)*((i*.618034+.07)%1);
   const worldAngle=i*2.39996-angularRate(rad)*clock;
   const local=worldAngle-view.phi-(key==='front'?Math.PI:0);
   const angle=Math.atan2(Math.sin(local),Math.cos(local));
   const fade=Math.min(.26,(13-i%6)*.027);
   const first=Math.max(a,angle-fade),last=Math.min(b,angle+.04);
   if(last<=first)continue;
   g.beginPath();sample(fn,first,last,rad,6);
   // The projected velocity is toward the observer on one side only.
   const boost=.46+.5*(.5-.5*Math.sin(worldAngle-view.phi))*(1-.5*tilt);
   g.strokeStyle=ink(i%3===0?'255,241,206':'255,155,126',boost*opacity*strength);
   g.lineWidth=Math.max(.55,r*(.009+.006*(i%3)));g.lineCap='round';g.stroke();
  }
 };
 if(front){draw('front',1);}
 else {draw('back',.56);}
 if(front){draw('lens',.30+.56*upper);draw('underside',.30+.56*(1-upper));}
 g.restore();
}
