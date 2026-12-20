import {add,mul,sub,norm,cross,dot,len,quat,turn,TAU,seed,ease} from './gravity.mjs?v=foco108';

export const WIND=norm([-.82,.57,.39]);
// Roots move rigidly with the stone; gaseous layers gain lift and are dragged by the air.
export function surfaceFlow(omega,offset,rise=1){
 const spin=cross(omega,offset);
 return add(add(mul(spin,.72),mul(WIND,.76*rise)),[0,1.03*rise,0]);
}
// An emitted parcel is ejected from the position the surface had when it was born.
// Drag progressively replaces tangent speed with the ambient wind; velocity is continuous.
export function tailParcel(center,rot,omega,local,age,t,id){
 const rate=len(omega);
 const emitted=turn(quat(omega,-age*rate),turn(rot,local));
 const inertia=(1-Math.exp(-2.65*age))/2.65;
 const side=norm(cross(WIND,[0,1,0]));
 const swirl=(.19+.14*seed(id+90))*age*Math.sin(t*4.2-age*8+id*1.27);
 return add(center,add(emitted,add(mul(cross(omega,emitted),inertia*.92),
  add(mul(WIND,age*4.8+(age-inertia)*2.7),add(mul(side,swirl),[0,age*.54+age*age*.38,0])))));
}
export function wakeSources(rot,radius){
 const out=[];
 for(let i=0;i<36;i++){
  const y=1-2*(i+.5)/36,r=Math.sqrt(1-y*y),a=i*2.399963;
  const local=mul([r*Math.cos(a),y,r*Math.sin(a)],radius*(.66+.24*seed(i+434)));
  const world=turn(rot,local), weight=ease(.04,.72,dot(norm(world),WIND));
  if(weight>.015)out.push({i,local,weight});
 }
 return out;
}
export function coronaNodes(rot,r,t){
 const out=[];
 for(let i=0;i<42;i++){
  const a=i/42*TAU;
  const vary=.94+.067*Math.sin(a*5+t*2.9)+.032*Math.sin(a*11-t*5.1);
  const y=r*(.14*Math.sin(a*3+t*2.1)+.07*Math.sin(a*7-t*1.35));
  const local=[Math.cos(a)*r*vary,y,Math.sin(a)*r*vary];
  out.push(turn(rot,local));
 }
 return out;
}

export function createHeatLens(doc){
 const copy=doc.createElement?.('canvas'), screen=doc.createElement?.('canvas');
 if(!copy||!screen)return null;
 const a=copy.getContext('2d'),b=screen.getContext('2d');
 if(!a||!b)return null;
 return function refraction(ctx,source,dpr,p,q,r,t,strength){
  if(strength<.03||r<5)return;
  // Localized backdrop only; downsample to keep texture bandwidth low on phones.
  const x=Math.max(1,Math.floor(Math.min(p[0]-r*1.32,q[0]-r*.82)));
  const y=Math.max(1,Math.floor(Math.min(p[1]-r*1.28,q[1]-r*.85)));
  const w=Math.min(Math.floor(source.width/dpr)-x-1,Math.ceil(Math.max(p[0]+1.32*r,q[0]+.82*r)-x));
  const h=Math.min(Math.floor(source.height/dpr)-y-1,Math.ceil(Math.max(p[1]+1.28*r,q[1]+.85*r)-y));
  if(w<6||h<6)return;
  const scale=Math.min(.80,265/Math.max(w,h));
  const u=Math.max(4,Math.round(w*scale)),v=Math.max(4,Math.round(h*scale));
  if(copy.width!==u||copy.height!==v){copy.width=screen.width=u;copy.height=screen.height=v;}
  a.clearRect(0,0,u,v);a.drawImage(source,x*dpr,y*dpr,w*dpr,h*dpr,0,0,u,v);
  b.globalCompositeOperation='source-over';b.clearRect(0,0,u,v);
  const step=3;
  for(let row=0;row<v;row+=step){
   const f=(row/scale+y-p[1])/r;
   const wave=3.6*Math.sin(f*23+t*14)+2.1*Math.sin(f*41-t*12+.66)+1.32*Math.sin(f*16+t*19);
   const dx=strength*scale*wave*(.63+.37*Math.sin(f*11-t*6)**2);
   const height=Math.min(step,v-row);
   b.drawImage(copy,0,row,u,height,dx,row,u,height);
  }
  a.clearRect(0,0,u,v);
  const px=(p[0]-x)*scale,py=(p[1]-y)*scale,rr=r*scale;
  const g=b.createRadialGradient(px,py,.60*rr,px,py,rr*1.45);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.38,'rgba(0,0,0,.96)');g.addColorStop(.63,'rgba(0,0,0,.76)');g.addColorStop(1,'rgba(0,0,0,0)');
  a.fillStyle=g;a.fillRect(0,0,u,v);
  // Add a second patch in the hot wake beyond the edge of the corona.
  const tx=(q[0]-x)*scale,ty=(q[1]-y)*scale;
  const qg=b.createRadialGradient(tx,ty,0,tx,ty,rr*.91);
  qg.addColorStop(0,'rgba(0,0,0,.38)');qg.addColorStop(1,'rgba(0,0,0,0)');
  a.fillStyle=qg;a.fillRect(0,0,u,v);
  b.globalCompositeOperation='destination-in';b.drawImage(a.canvas,0,0);b.globalCompositeOperation='source-over';
  ctx.save();ctx.globalAlpha=.67*strength;ctx.drawImage(b.canvas,x,y,w,h);ctx.restore();
 };
}
