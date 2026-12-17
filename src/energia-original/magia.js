// The clock is shared by drawing, hit detection and input, even mid-cast.
export function playback(){
 const button=document.getElementById('slow');
 let base=performance.now(), time=0, rate=1;
 const clock=(now=performance.now())=>time+(now-base)*rate;
 button.onclick=()=>{
  const now=performance.now();
  time=clock(now); base=now; rate=rate===1?.35:1;
  button.setAttribute('aria-pressed',String(rate!==1));
 };
 return clock;
}
export const smooth=x=>(x=Math.max(0,Math.min(1,x)))*x*(3-2*x);
export const out=x=>1-(1-Math.max(0,Math.min(1,x)))**3;
export const ice=[103,214,255], lilac=[171,126,255], amber=[255,181,96], pink=[255,112,192];
const white=[240,252,255], TAU=Math.PI*2;
const ink=(col,a)=>'rgba('+col+','+Math.max(0,Math.min(1,a))+')';

// Sample a world-space curve backwards from its bright tip. Width and light
// fall off together, so ribbons keep their shape when the camera moves.
export function effects(ctx,project,unit){
 function glint(pos,col,r,a,flare=0){
  if(a<=.001||r<=0)return;
  const [x,y]=project(pos),size=Math.max(1,unit()*r);
  const g=ctx.createRadialGradient(x,y,0,x,y,size);
  g.addColorStop(0,ink(white,a));g.addColorStop(.14,ink(col,a*.84));
  g.addColorStop(.42,ink(col,a*.25));g.addColorStop(1,ink(col,0));
  ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2);
  if(flare){
   ctx.fillStyle=ink(white,a);
   ctx.beginPath();
   for(let i=0;i<8;i++){
    const angle=i*TAU/8,d=size*(i%2?.054:i%4?.43:flare);
    ctx.lineTo(x+d*Math.cos(angle),y+d*Math.sin(angle));
   }
   ctx.closePath();ctx.fill();
  }
 }
 function trail(sample,col,w,a,steps=20){
  if(a<.005)return;
  let p=project(sample(0));
  for(let i=1;i<=steps;i++){
   const q=project(sample(i/steps)),f=1-(i-.5)/steps;
   ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);
   ctx.lineWidth=Math.max(.55,w*unit()*f);ctx.strokeStyle=ink(col,a*f);ctx.stroke();p=q;
  }
 }
 function shard(pos,tail,col,w,a){
  if(a<.005)return;
  const [x,y]=project(pos),[tx,ty]=project(tail),dx=x-tx,dy=y-ty;
  const scale=Math.max(.65,unit()*w)/(Math.hypot(dx,dy)||1);
  const mx=x-dx*.28,my=y-dy*.28;
  ctx.fillStyle=ink(col,a);ctx.beginPath();ctx.moveTo(x,y);
  ctx.lineTo(mx+dy*scale,my-dx*scale);ctx.lineTo(tx,ty);
  ctx.lineTo(mx-dy*scale,my+dx*scale);ctx.fill();
 }
 return {glint,trail,shard};
}
