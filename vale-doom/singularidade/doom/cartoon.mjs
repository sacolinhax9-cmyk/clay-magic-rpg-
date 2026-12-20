import {clamp,smooth} from './geometry.mjs';
const rgba=(hex,a)=>hex+Math.round(clamp(a)*255).toString(16).padStart(2,'0');
function polygon(g,pts,ink){g.fillStyle=ink;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
function glow(g,x,y,r,a){const ink=g.createRadialGradient(x,y,0,x,y,r);ink.addColorStop(0,rgba('#fff5bc',a));ink.addColorStop(.18,rgba('#ff8757',a*.75));ink.addColorStop(1,'#ff294e00');g.fillStyle=ink;g.fillRect(x-r,y-r,r*2,r*2)}
export function drawSeal(g,x,y,s,q){
 if(q.squeeze<.005&&q.line<.005&&q.age<0)return;
 if(q.age<0&&q.squeeze>.005){
  const r=Math.max(.8,s*q.radius*.69),a=smooth(0,.33,q.squeeze);
  glow(g,x,y,Math.max(5,r*5),a*.32);
  if(q.line>.006){
   const len=s*(.24+3.50*q.line);
   polygon(g,[[x-len,y],[x,y-2.5*q.line],[x+len,y],[x,y+2.5*q.line]],rgba('#ff6246',q.line));
   polygon(g,[[x-len*.72,y],[x,y-.95*q.line],[x+len*.72,y],[x,y+.95*q.line]],rgba('#ffe5cd',q.line*.78));
  }
  return;
 }
}
