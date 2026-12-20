import {OPEN} from './sequence.mjs?v=pam86';
import {smooth,clamp} from './geometry.mjs';
export function cutPose(clock){
 const start=OPEN-.202, end=OPEN+.026;
 const age=clock-start;
 if(clock<start||clock>=end)return {active:false,alpha:0};
 return {
  active:true,
  head:smooth(0,.100,age),
  tail:smooth(.076,.207,age),
  alpha:smooth(0,.026,age)*(1-smooth(.126,.228,age))
 };
}
export function drawOpeningCut(g,x,y,base,clock,reduced){
 const cut=cutPose(clock);
 if(!cut.active||cut.alpha<.006||cut.head<=cut.tail)return;
 const half=base*2.32, dx=half*2, tilt=-base*.12;
 const l=-half+dx*cut.tail, r=-half+dx*cut.head;
 const a=clamp(cut.alpha*(reduced?.76:1));
 const h=Math.min(base*.021,2.35)*a;
 const trace=(width)=>{
  g.beginPath();g.moveTo(l,tilt*cut.tail);
  g.lineTo(l+(r-l)*.42,tilt*(cut.tail+(cut.head-cut.tail)*.42)-width);
  g.lineTo(r,tilt*cut.head);
  g.lineTo(l+(r-l)*.42,tilt*(cut.tail+(cut.head-cut.tail)*.42)+width);
  g.closePath();g.fill();
 };
 g.save();g.translate(x,y-tilt*.5);
 g.fillStyle=`rgba(216,191,255,${a*.32})`;trace(h*2.4);
 g.fillStyle=`rgba(255,255,255,${a})`;trace(h);
 g.restore();
}
