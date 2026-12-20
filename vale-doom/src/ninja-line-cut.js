export const LINE_CUT_COOLDOWN=8;
export const LINE_CUT_RANGE=27;
export const LINE_CUT_MIN=20;
export const SCENERY_CUT_MARGIN=.44;
export const ENEMY_CUT_MARGIN=.11;
export function limitCutStroke(r,a,b){
 const x=Math.max(r.left,Math.min(r.left+r.width,b[0]))-a[0];
 const y=Math.max(r.top,Math.min(r.top+r.height,b[1]))-a[1];
 const length=Math.hypot(x,y),max=Math.min(480,Math.min(r.width,r.height)*.68);
 const scale=length>max?max/length:1;
 return [a[0]+x*scale,a[1]+y*scale];
}
export const LINE_CUT_BOSS_DAMAGE=38;

export function project(vp,r,x,y,z){
 const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
 if(w<=.12)return null;
 return [
   r.left+(1+(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/w)*r.width/2,
   r.top+(1-(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/w)*r.height/2,w];
}

// The perspective plane projects to the precise line drawn by the player.
export function screenCut(vp,r,a,b) {
 b=limitCutStroke(r,a,b);
 const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
 if(length<LINE_CUT_MIN||!r.width||!r.height)return null;
 const nx=-dy/length,ny=dx/length;
 const u=nx*r.width/2,v=-ny*r.height/2;
 const k=nx*(r.left+r.width/2-a[0])+ny*(r.top+r.height/2-a[1]);
 const plane=[0,4,8,12].map(i=>u*vp[i]+v*vp[i+1]+k*vp[i+3]);
 const norm=Math.hypot(...plane.slice(0,3));
 if(norm<1e-6)return null;
 return {a,b,dx:dx/length,dy:dy/length,length,plane:plane.map(n=>n/norm),vp,r};
}

export function cutHits(c,player,t,range=LINE_CUT_RANGE) {
 if(Math.hypot(t.x-player.x,t.z-player.z)>range)return false;
 const {a,dx,dy,length,vp,r}=c;
 const wScale=Math.hypot(vp[0],vp[4],vp[8]);
 const along=p=>Math.max(0,Math.min(length,(p[0]-a[0])*dx+(p[1]-a[1])*dy));
 const distance=p=>{ const t=along(p);return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy); };
 let previous=null;
 for(const h of [.08,.30,.52,.74,.96]){
  const p=project(vp,r,t.x,t.y+h*t.height,t.z);
  if(!p){previous=null;continue;}
  const radius=Math.max(2,(t.r+ENEMY_CUT_MARGIN)*r.width*wScale/(2*p[2]));
  if(distance(p)<=radius)return true;
  if(previous){
   const x=p[0]-previous[0],y=p[1]-previous[1],len2=x*x+y*y;
   const side=q=>(q[0]-a[0])*dy-(q[1]-a[1])*dx;
   const s=side(previous),q=side(p);
   if(s*q<0){
    const u=s/(s-q),Q=[previous[0]+u*x,previous[1]+u*y];
    if(distance(Q)<=radius)return true;
   }
   if(len2>1e-6)for(const tip of [a,c.b]){
    const u=Math.max(0,Math.min(1,((tip[0]-previous[0])*x+(tip[1]-previous[1])*y)/len2));
    if(Math.hypot(tip[0]-previous[0]-u*x,tip[1]-previous[1]-u*y)<=radius)return true;
   }
  }
  previous=p;
 }
 return false;
}
export function planeNear(plane,point){
 const normal=plane.slice(0,3);
 const d=normal.reduce((s,n,i)=>s+n*point[i],plane[3]);
 return {normal,point:point.map((x,i)=>x-d*normal[i])};
}

// A finite perspective wedge travels along the original camera frustum.
// Store the cast camera; rotating later won't steer where the cut goes.
export const CUT_TRAVEL=54;
export const CUT_SECONDS=5;
export const cutDepth=(c,x,y,z)=>c.vp[3]*x+c.vp[7]*y+c.vp[11]*z+c.vp[15];
export function launchCut(c,eye,player) {
 const start=Math.max(1.8,cutDepth(c,player.x,player.y+.8,player.z)-2.8);
 return {...c,eye:[...eye],origin:{x:player.x,z:player.z},start,depth:start,
   age:0,hit:new Set(),seenPillars:new Set()};
}
export function cutSection(c,depth){
 const vp=c.vp, r=c.r, sx=vp[0]**2+vp[4]**2+vp[8]**2, sy=vp[1]**2+vp[5]**2+vp[9]**2;
 return [c.a,c.b].map(s=>{
  const x=(2*(s[0]-r.left)/r.width-1)/sx,y=(1-2*(s[1]-r.top)/r.height)/sy;
  return [0,1,2].map((_,i)=>{const j=i*4;return c.eye[i]+depth*(vp[j+3]+x*vp[j]+y*vp[j+1]);});
 });
}
export function advanceCut(c,dt,targets) {
 const prev=c.depth;
 c.age=Math.min(CUT_SECONDS,c.age+dt);
 const t=c.age/CUT_SECONDS;
 c.depth=c.start+(0.65*(-Math.expm1(-8.5*t))/(-Math.expm1(-8.5))+.35*t)*CUT_TRAVEL;
 return targets.filter(t=>{
  const d=cutDepth(c,t.x,t.y+t.height*.50,t.z);
  const vp=c.vp, tolerance=Math.hypot(vp[3],vp[11])*(t.r+ENEMY_CUT_MARGIN)+Math.abs(vp[7])*t.height*.5;
  t.depth=d;
  return d+tolerance>=prev&&d-tolerance<=c.depth&&cutHits(c,c.origin,t,CUT_TRAVEL+17);
 }).sort((a,b)=>a.depth-b.depth);
}

// Bundle the finite cut surface for the actual scenery triangles. No tagging
// by mesh type: even baked ruins and branches use these same world planes.
export function sceneryCut(c, strength=1) {
 const {r,a,b,dx,dy,vp}=c;
 const side=(point,sign)=>{
  const x=sign*dx*r.width/2,y=-sign*dy*r.height/2;
  const w=sign*(dx*(r.left+r.width/2-point[0])+dy*(r.top+r.height/2-point[1]));
  const p=[0,4,8,12].map(i=>x*vp[i]+y*vp[i+1]+w*vp[i+3]);
  const n=Math.hypot(...p.slice(0,3))||1;
  return p.map(x=>x/n);
 };
 return {
  plane:c.plane,depthPlane:[vp[3],vp[7],vp[11],vp[15]],
  sideA:side(a,1),sideB:side(b,-1),
  range:[c.start,c.depth],strength,width:.145
 };
}

const planeDistance=(p,x,y,z)=>p[0]*x+p[1]*y+p[2]*z+p[3];
export function propCutWindow(c,prevDepth,props) {
 const s=sceneryCut(c);
 return props.flatMap(p=>{
  const y=p.y+p.height*.50,r=p.r*1.45+.16,h=p.height*.62+.18;
  const span=n=>Math.hypot(n[0],n[2])*r+Math.abs(n[1])*h;
  const at=n=>planeDistance(n,p.x,y,p.z);
  const depth=at(s.depthPlane),pad=span(s.depthPlane);
  if(depth+pad<prevDepth||depth-pad>c.depth||
     Math.abs(at(s.plane))>span(s.plane)+SCENERY_CUT_MARGIN||
     at(s.sideA)<-span(s.sideA)-.18||at(s.sideB)<-span(s.sideB)-.18)return [];
  return [{
    ...p,depth,
    plane:{
      ...planeNear(c.plane,[p.x,y,p.z]),
      sideA:[...s.sideA.slice(0,3),s.sideA[3]+.18],
      sideB:[...s.sideB.slice(0,3),s.sideB[3]+.18],
      depthPlane:s.depthPlane,range:[prevDepth-.06,c.depth+.06],
      margin:SCENERY_CUT_MARGIN,preferredOffset:at(s.plane)
    }
  }];
 }).sort((a,b)=>a.depth-b.depth);
}
