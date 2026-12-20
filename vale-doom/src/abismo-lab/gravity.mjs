export const ARENA=10, CEILING=17.4, TAU=Math.PI*2, DT=1/100, COUNT=28;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,u)=>a+(b-a)*u;
export function ease(a,b,t){const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
export const seed=k=>{const x=Math.sin(k*127.1+311.7)*43758.5453123;return x-Math.floor(x)};
export const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(v,k)=>v.map(x=>x*k);
export const len=v=>Math.hypot(...v),norm=v=>mul(v,1/(len(v)||1)),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const cap=(v,h)=>mul(v,Math.min(1,h/(len(v)||1)));
const CORE=Object.freeze([0,CEILING,0]), kinds=['soil','wood','stone','stone','pillar','moss','soil','stone','wood','pillar','moss'];
export const terraY=(x,z)=>{const r=Math.hypot(x,z);return r<11?0:(Math.sin(x*.27)+Math.cos(z*.22))*.50*ease(11,24,r)-.46*ease(28,41,r);};
export const quat=(axis,angle)=>{const a=norm(axis),s=Math.sin(angle/2);return [...mul(a,s),Math.cos(angle/2)]};
export const qinv=q=>[-q[0],-q[1],-q[2],q[3]];
export const qmul=(a,b)=>{const x=a.slice(0,3),y=b.slice(0,3);return [...add(add(mul(x,b[3]),mul(y,a[3])),cross(x,y)),a[3]*b[3]-dot(x,y)]};
export const turn=(q,v)=>{const x=q.slice(0,3),u=mul(cross(x,v),2);return add(v,add(mul(u,q[3]),cross(x,u)))};

/* Fragments are approximated by their oriented ellipsoidal support.
   Only existing fragment meshes are rendered; pressure is not an object. */
const baseHit=(kind,r)=>kind==='wood'?[1.29,.38,.53].map(x=>x*r)
 :kind==='pillar'?[.70,1.06,.71].map(x=>x*r):[.99,.66,.89].map(x=>x*r);
const sizeAt=(p,n,q)=>{const l=turn(qinv(q),n);return Math.hypot(...l.map((x,i)=>x*p.hit[i]))};
const sumHit=(a,b,n,qa=a.pose,qb=b.pose)=>sizeAt(a,n,qa)+sizeAt(b,n,qb);
const rest=(a,b)=>a.kind==='wood'||b.kind==='wood'?.25:.39;
export function impulseFor(closing,inverseMassA,inverseMassB,restitution){
 return closing<0?-(1+restitution)*closing/(inverseMassA+inverseMassB):0;
}
// The particle is the only focus. Softening keeps acceleration finite at its center.
export function fieldAt(focus,p,strength=1){
 const d=sub(focus,p), r=len(d);
 return mul(d,Math.min(15,690/(r*r+24))*strength/(r||1));
}
const pieceI=p=>p.mass*.36*p.hitR*p.hitR;
function inverseCluster(s){
 let xx=.19,yy=.19,zz=.19,xy=0,xz=0,yz=0;
 for(const b of s.locked){
  const [x,y,z]=turn(s.rot,b.local),m=b.mass,i=pieceI(b);
  xx+=i+m*(y*y+z*z); yy+=i+m*(x*x+z*z); zz+=i+m*(x*x+y*y);
  xy-=m*x*y;xz-=m*x*z;yz-=m*y*z;
 }
 const aa=yy*zz-yz*yz,bb=xz*yz-xy*zz,cc=xy*yz-xz*yy;
 const dd=xx*zz-xz*xz,ee=xy*xz-xx*yz,ff=xx*yy-xy*xy;
 const inv=1/(xx*aa+xy*bb+xz*cc);
 return ([x,y,z])=>[(aa*x+bb*y+cc*z)*inv,(bb*x+dd*y+ee*z)*inv,(cc*x+ee*y+ff*z)*inv];
}
// Hit friction is bounded by the normal impulse and opposes contact slip.
export function slipImpulse(v,n,j,rA,rB,uA,uB,iA,iB,friction=.31){
 const tang=sub(v,mul(n,dot(v,n))),speed=len(tang);
 return speed<1e-6||j<=0?[0,0,0]:mul(tang,-Math.min(friction*j,speed/(uA+uB+rA*rA*iA+rB*rB*iB))/speed);
}

export function createPull(input=null,focus=CORE){
 const CORE=focus;
 const props=input??Array.from({length:COUNT},(_,i)=>{
  const rad=i<2?5.5+i:8+seed(i+241)*14, a=i*2.39996323, kind=kinds[i%kinds.length];
  const x=Math.cos(a)*rad,z=Math.sin(a)*rad;
  const radius=.68+seed(i+510)*.57, hit=baseHit(kind,radius), hitR=Math.max(...hit), mass=radius**3*(kind==='wood'?.57:1);
  const init=[x,terraY(x,z)+.62*radius,z];
  // Distant and heavy pieces break loose later; the whole lift grows out from the focus.
  const arm=i<2?.45+i*.42:.30+len(sub(CORE,init))*.065+rad*.095+mass*.34+seed(i+73)*1.78+(i>9?(i-9)*.18:0);
  const tangent=norm(cross([.13,1,.19],norm(sub(CORE,init))));
  const kick=mul(tangent,(i%5?-1:1)*(1.27+1.06*seed(i+315)));
  const pose=quat([0,1,0],a);
  return {i,kind,rad,arm,radius,hitR,hit,mass,init,p:[...init],v:[0,0,0],pose,freeAxis:norm([.35+seed(i+22),.3,seed(i+5)-.7]),state:'ground',cool:0,kick,w:[0,0,0],spun:(i%3===0?-1:1)*(.28+seed(i+18)*.65)};
 });
 const COUNT=props.length;
 const s={t:0,props,center:CORE,rot:[0,0,0,1],omega:[0,0,0],L:[0,0,0],locked:[],joins:[],impacts:[],hitCount:0,lastJoin:-1,compaction:0,settled:false};
 const EPS=.000001;
 const lenSq=p=>dot(p,p);
 function emit(p,n,j,kind,mass){
  if(j<.40)return;
  const power=clamp(Math.sqrt(j*j/Math.max(.25,mass))*.29,.14,1.45);
  s.impacts.push({p,normal:n,t:s.t,power,kind});s.hitCount++;
 }
 function stick(b,parent,j,n){
  b.state='locked';b.local=turn(qinv(s.rot),sub(b.p,CORE));b.localPose=qmul(qinv(s.rot),b.pose);
  b.parent=parent?.i??null;
  s.L=add(s.L,add(mul(cross(sub(b.p,CORE),b.v),b.mass),mul(b.w,pieceI(b))));
  b.lv=parent?cap(turn(qinv(s.rot),sub(b.v,cross(s.omega,sub(b.p,CORE)))),2.1):[0,0,0];
  s.locked.push(b); s.joins.push({id:b.i,parent:b.parent,t:s.t,p:[...b.p],distance:len(sub(b.p,parent?.p??CORE)),threshold:parent?sumHit(b,parent,n):b.hitR+.12});
  s.lastJoin=s.t;emit(parent?add(parent.p,mul(n,sizeAt(parent,n,parent.pose))):b.p,n,j,'join',b.mass);
 }
 function compact(dt){
  const n=s.locked.length;if(!n)return;
  // Gravity holds the core in place, while fragments settle into cavities.
  const f=ease(Math.min(3,COUNT-1),COUNT,n),source=ease(0,1.9,s.t-s.lastJoin);
  s.compaction=mix(.16+.59*f,1, n===COUNT?source:0);s.settled=n===COUNT&&s.t-s.lastJoin>3.3;
  if(s.settled){for(const b of s.locked)b.lv=[0,0,0];return;}
  // Estimated radius from the sum of actual collision volumes, never rendered.
  const packed=Math.cbrt(s.locked.reduce((v,b)=>v+b.hit[0]*b.hit[1]*b.hit[2],0)/.57);
  const shell=packed*mix(1.43,1.01,s.compaction);
  const starts=s.locked.map(b=>b.local);
  for(const b of s.locked){
   const r=len(b.local),dir=norm(b.local),ext=sizeAt(b,dir,b.localPose);
   const outside=Math.max(0,r+ext-shell), weight=b.parent===null?1.55:1;
   const pull=weight*(.30+1.55*s.compaction)*r+outside*(4.5+14*s.compaction);
   b.lv=mul(add(b.lv,mul(dir,-pull*dt)),Math.exp(-dt*(3.9+2.2*s.compaction)));
   b.local=add(b.local,mul(b.lv,dt));
  }
  // Resolve bead contacts by inverse mass, including after impacts while loose.
  // The small compliance leaves ragged interfaces between the existing rocks.
  for(let k=0;k<4;k++)for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
   const a=s.locked[i], b=s.locked[j], delta=sub(b.local,a.local),d2=lenSq(delta);
   if(d2>=(a.hitR+b.hitR)**2||d2<EPS)continue;
   const d=Math.sqrt(d2),axis=mul(delta,1/d);
   const r=sumHit(a,b,axis,a.localPose,b.localPose)*.94;
   if(d>=r)continue;
   const u=1/a.mass,v=1/b.mass, shift=Math.min(.022,(r-d)*.52)/(u+v);
   a.local=add(a.local,mul(axis,-shift*u));b.local=add(b.local,mul(axis,shift*v));
  }
  for(let i=0;i<n;i++){
   const b=s.locked[i], measured=mul(sub(b.local,starts[i]),1/dt);
   b.lv=cap(mul(measured,.78),1.6);
  }
 }
 function step(dt=DT){
  s.t+=dt; const now=s.t;
  compact(dt);
  const inverseI=inverseCluster(s);
  const ideal=cap(inverseI(s.L),1.04);
  s.omega=add(s.omega,mul(sub(ideal,s.omega),Math.min(1,dt*5.4)));
  const rate=len(s.omega);
  if(rate>1e-6)s.rot=norm(qmul(quat(s.omega,rate*dt),s.rot));
  for(const b of s.locked){b.p=add(CORE,turn(s.rot,b.local));b.pose=qmul(s.rot,b.localPose)}
  const free=[];
  for(const b of props){
   if(b.state==='locked'||now<b.arm)continue;
   if(b.state==='ground'){b.state='air';b.v=[...b.kick];b.w=mul(b.freeAxis,.24*b.spun);}
   free.push(b);b.cool=Math.max(0,b.cool-dt);
   const dist=len(sub(CORE,b.p)), flight=ease(b.arm,b.arm+.72,now);
   // Gravity (not a desired velocity) moves every body. Gas/air drag and field braking dissipate energy.
   const damping=.61+1.25*(1-ease(2.5,7.7,dist))+(b.cool>0?.42:0);
   const pull=fieldAt(CORE,b.p,flight*(b.i<2?1.24:1)*(1+.15*ease(0,COUNT,s.locked.length)));
   b.v=cap(mul(add(b.v,mul(pull,dt)),Math.exp(-damping*dt)),10.2);
   b.p=add(b.p,mul(b.v,dt));
   b.w=mul(b.w,Math.exp(-.29*dt));
   const roll=len(b.w);if(roll>1e-6)b.pose=norm(qmul(quat(b.w,roll*dt),b.pose));
  }
  for(let i=0;i<free.length;i++)for(let j=i+1;j<free.length;j++){
   const a=free[i],b=free[j],delta=sub(b.p,a.p),d2=lenSq(delta);
   if(d2<EPS||d2>=(a.hitR+b.hitR)**2)continue;
   const d=Math.sqrt(d2),n=mul(delta,1/d),r=sumHit(a,b,n);
   if(d>=r)continue;
   const u=1/a.mass,w=1/b.mass,ar=sizeAt(a,n,a.pose),br=sizeAt(b,n,b.pose);
   const pa=mul(n,ar),pb=mul(n,-br);
   const relative=sub(add(b.v,cross(b.w,pb)),add(a.v,cross(a.w,pa)));
   const separation=Math.min(.125,(r-d)*.59)/(u+w);
   a.p=add(a.p,mul(n,-separation*u));b.p=add(b.p,mul(n,separation*w));
   const jn=impulseFor(dot(relative,n),u,w,rest(a,b));
   if(jn){
    const ia=1/pieceI(a),ib=1/pieceI(b),jt=slipImpulse(relative,n,jn,ar,br,u,w,ia,ib);
    const imp=add(mul(n,jn),jt);
    a.v=add(a.v,mul(imp,-u));b.v=add(b.v,mul(imp,w));
    a.w=cap(add(a.w,mul(cross(pa,imp),-ia)),4.6);b.w=cap(add(b.w,mul(cross(pb,imp),ib)),4.6);
    if(a.cool===0&&b.cool===0){emit(add(a.p,mul(n,sizeAt(a,n,a.pose))),n,jn,'bounce',a.mass*b.mass/(a.mass+b.mass));a.cool=b.cool=.19}
   }
  }
  for(const b of free){
   if(!s.locked.length){
    if(len(sub(b.p,CORE))<=b.hitR+.12)stick(b,null,len(b.v)*b.mass,norm(b.v));continue;
   }
   let parent=null,depth=0,n=null;
   for(const a of s.locked){
    const delta=sub(b.p,a.p),d2=lenSq(delta);if(d2<EPS||d2>=(a.hitR+b.hitR)**2)continue;
    const d=Math.sqrt(d2),axis=mul(delta,1/d),overlap=sumHit(a,b,axis)-d;
    if(overlap>depth){parent=a;depth=overlap;n=axis}
   }
   if(!parent)continue;
   const off=sub(parent.p,CORE),disp=turn(s.rot,parent.lv||[0,0,0]);
   const surface=add(cross(s.omega,off),disp),relative=sub(b.v,surface);
   const vn=dot(relative,n), tangent=len(sub(relative,mul(n,vn)));
   const arm=cross(off,n), rotational=dot(arm,inverseI(arm)), u=1/b.mass;
   const j=impulseFor(vn,u,rotational,rest(b,parent));
   // Glancing/high-energy impacts rebound; slow or direct ones weld.
   const glancing=tangent>Math.max(2.1,-vn*1.25), heavy=(-vn>5.55+.70/(b.mass+.2))&&b.cool===0;
   if(vn<0 && ((glancing&&tangent>3.20)||heavy)){
    b.p=add(b.p,mul(n,Math.min(depth*.74,.125)));
    const br=sizeAt(b,n,b.pose),ia=1/pieceI(b),jt=slipImpulse(relative,n,j,br,0,u,rotational,ia,0);
    const impact=add(mul(n,j),jt);
    b.v=add(b.v,mul(impact,u));b.w=cap(add(b.w,mul(cross(mul(n,-br),impact),ia)),4.6);
    s.L=sub(s.L,cross(add(off,mul(n,sizeAt(parent,n,parent.pose))),impact));
    if(b.cool===0){emit(add(parent.p,mul(n,sizeAt(parent,n,parent.pose))),n,j,'bounce',b.mass);b.cool=.25}
    continue;
   }
   if(vn<.40){stick(b,parent,Math.max(0,-vn)/(u+rotational),n);continue}
   b.p=add(b.p,mul(n,Math.min(depth*.59,.115)));
  }
  s.impacts=s.impacts.filter(e=>now-e.t<1.06);
  return s;
 }
 return {s,step};
}
