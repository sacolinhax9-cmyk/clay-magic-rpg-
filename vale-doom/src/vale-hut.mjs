import {blank,tri} from './gl.js?v=vale-vivo2-fix1';
import {color,identity} from './math.js';

export const SNOW_HUT={x:2,z:24,rotation:-.93};
export function makeSnowHut(renderer,H){
 const {x,z,rotation}=SNOW_HUT, y=H(x,z), c=Math.cos(rotation),s=Math.sin(rotation);
 const frame=blank(), lit=blank();
 frame.scenery=true;
 const point=([u,v,w])=>[x+c*u+s*w,y+v,z-s*u+c*w];
 const face=(a,b,c,d,hex,m=frame)=>{
   const C=color(hex);tri(m,point(a),point(b),point(c),C);tri(m,point(a),point(c),point(d),C);
 };
 const tr=(a,b,c,hex)=>tri(frame,point(a),point(b),point(c),color(hex));
 const box=(u0,v0,w0,u1,v1,w1,hex)=>{
  const a=[u0,v0,w0],b=[u1,v0,w0],c=[u1,v1,w0],d=[u0,v1,w0],A=[u0,v0,w1],B=[u1,v0,w1],C=[u1,v1,w1],D=[u0,v1,w1];
  face(a,b,c,d,hex);face(d,c,C,D,hex);face(A,D,C,B,hex);face(A,a,d,D,hex);face(b,B,C,c,hex);
 };
 // Raised base matches the untouched mountain slope; the roof has actual
 // geometry, drawn snow lips, and warm windows instead of a baked billboard.
 box(-2.49,-1.72,-1.95,2.49,.37,1.95,'5a6876');
 for(let i=0;i<10;i++){
  const k=.34+i*.245,hex=['814e43','9a6149','734c44'][i%3];
  box(-2.38,k,-1.86,2.38,k+.238,1.86,hex);
 }
 for(const z of [-1.865,1.865])tr([-2.38,2.78,z],[2.38,2.78,z],[0,4.25,z],'69423e');
 for(const side of [-1,1]){
  face([0,4.27,-2.11],[side*2.74,2.83,-2.11],[side*2.74,2.83,2.1],[0,4.27,2.1],'657486');
  for(let j=0;j<11;j++){
   const zz=-2.14+j*.39, w=2.72-(.035+Math.sin(j*2.28)*.07);
   face([0,4.38,zz],[side*w,2.92+Math.sin(j*2.31)*.05,zz],[side*(w-.08),2.95,zz+.41],[0,4.37,zz+.41],j%3?'afd2e8':'d3e9f3');
  }
 }
 box(1.09,3.36,-.48,1.61,4.76,.12,'687683');
 box(1.03,4.68,-.54,1.67,4.86,.2,'b7cee1');
 for(const u of [-1.33,1.31])for(const z of [-1.867,1.867]){
   const side=Math.sign(z), f=z+side*.03;
   face([u-.55,1.23,f],[u+.55,1.23,f],[u+.55,2.12,f],[u-.55,2.12,f],'3c2426');
   for(let j=0;j<4;j++){
    const x0=u-.43+(j%2)*.47, y0=1.34+Math.floor(j/2)*.37, zz=f+side*.016;
    face([x0,y0,zz],[x0+.39,y0,zz],[x0+.39,y0+.30,zz],[x0,y0+.30,zz],j%2?'ffd079':'ffe1a3',lit);
   }
 }
 face([-.40,.33,-1.899],[.40,.33,-1.899],[.40,1.92,-1.899],[-.40,1.92,-1.899],'633842');
 const model=renderer.mesh(frame), windows=renderer.mesh(lit);
 return {x,y,z,draw(){renderer.draw(model,identity,{});renderer.draw(windows,identity,{glow:.55});}};
}
