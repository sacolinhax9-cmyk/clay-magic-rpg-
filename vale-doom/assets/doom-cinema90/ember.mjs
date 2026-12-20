import {TAU,clamp,smooth} from './geometry.mjs';
const dot=(g,x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();};
const alpha=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+clamp(a)+')';
export function drawEmber(g,P,clock,q,reduced=false){
 const closing=smooth(-.24,-.105,q.age)*(1-smooth(-.056,0,q.age));
 const a=Math.max(q.star,closing);if(a<.008)return;
 const [x,y,d,s]=P(0,q.height,0);if(d<1)return;
 const r=clamp(s*.055,1.1,2.75)*(closing>.01?.69:1);
 const b=reduced?1:.94+.06*Math.sin(clock*23);
 const glow=g.createRadialGradient(x,y,0,x,y,r*5.7);
 glow.addColorStop(0,alpha(255,238,203,a*.88));glow.addColorStop(.24,alpha(255,122,100,a*.33));
 glow.addColorStop(1,'#ff354800');
 g.fillStyle=glow;g.fillRect(x-r*5.7,y-r*5.7,r*11.4,r*11.4);
 if(q.star>.02&&!reduced)for(let i=6;i>=1;i--){
  const f=i/7,j=clock-i*.031,y0=1.82+5.23*smooth(.16,2.26,j);
  const [tx,ty]=P(Math.sin(i*2.39+j*18)*.018*f,y0-f*.19,Math.cos(i*2.39+j*18)*.022*f);
  dot(g,tx,ty,Math.max(.33,r*(.46-f*.34)),alpha(255,161,121,a*(1-f)*.64));
 }
 // The seed itself is a tiny faceted solid pivoting on a world anchor,
 // rather than a big glowing circle stuck to the screen.
 const a0=reduced?0:clock*5.4, sn=Math.sin(a0),co=Math.cos(a0);
 const size=r*b/s, bob=Math.sin(a0*.77)*.022;
 const mesh=[[0,size*1.31,0],[-size,0,0],[0,.012,size],[size,0,0],[0,-.012,-size],[0,-size*1.24,0]].map(
  ([X,Y,Z])=>P(X*co-Z*sn,q.height+Y+bob,X*sn+Z*co));
 const faces=[[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];
 const palette=['255,255,245','255,231,192','255,193,137','246,102,101'];
 const z=([m,n,k])=>mesh[m][2]+mesh[n][2]+mesh[k][2];
 for(const [i,face] of faces.map((v,i)=>[i,v]).sort((m,n)=>z(n[1])-z(m[1]))){
  const vv=face.map(k=>mesh[k]);if(vv.some(p=>p[2]<1))continue;
  g.beginPath();vv.forEach(([X,Y],j)=>j?g.lineTo(X,Y):g.moveTo(X,Y));g.closePath();
  g.fillStyle='rgba('+palette[i%palette.length]+','+a+')';g.fill();
 }
}
