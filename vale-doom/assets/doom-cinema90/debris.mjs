import {clamp,smooth,IMPACT} from './geometry.mjs?v=tempestade70';

// Use the actual projected depth for occlusion. Only the last leg converges
// on the projected horizon, so turning the camera still changes depth order.
export function capture(clock,start,end,returnAt=null){
 const u=clamp((clock-start)/(end-start));
 if(returnAt!==null && clock>=IMPACT){
  return {u:0,pull:0,thin:1,stretch:1,alpha:smooth(returnAt,returnAt+.32,clock)};
 }
 const late=u*u*u;
 return {u,pull:late,thin:1-.94*smooth(.04,.99,u),
  stretch:1+2.45*smooth(.24,.75,u)*(1-smooth(.77,1,u)),
  alpha:1-smooth(.90,1,u)};
}
export function suckedPoint(q,core,c){
 if(c.u===0)return q;
 return [q[0]+(core.x-q[0])*c.pull,q[1]+(core.y-q[1])*c.pull,q[2],q[3]];
}
export function absorbCenter(q,core,c,big=false){
 const out=suckedPoint(q,core,c);
 const d=Math.hypot(out[0]-core.x,out[1]-core.y);
 const front=q[2]<core.depth;
 const rimAlpha=c.u<=.48||!front||core.r<.5
  ?1:smooth(core.r*.80,core.r*1.04,d);
 const relief=big&&front&&core.r>.5&&c.alpha>.03 ? .29+.71*smooth(core.r*.54,core.r*1.53,d):1;
 return {q:out,alpha:c.alpha*rimAlpha*relief,angle:Math.atan2(core.y-out[1],core.x-out[0])};
}
