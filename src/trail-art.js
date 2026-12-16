import { branch, ellipsoid } from './scenery.js';
import { tuft } from './biome-decoration.js';
import { TAU, createRng } from './math.js';

// Decorations sit on the same two triangles as the visible road surface.
// Sampling the analytic height alone can leave small props floating on slopes.
export function trailMargins(trails,chunk,H,regionAt,regions) {
  const {rnd}=createRng(1427);
  const schemes={
    swamp:['44655a','76d6bc'], desert:['a75a3f','ffc47a'],
    porcelain:['6c91ac','f2fcff'], furnace:['50323a','eb794b'],
    abyss:['49365d','e495de'], woods:['486846','bcdb68'],
    ruins:['76557e','e7aecc'], ridge:['b96d44','ffbe4c']
  };
  function floor(x,z){
    const s=Math.max(Math.abs(x),Math.abs(z))<36?1.5:2;
    const a=Math.floor(x/s)*s,b=Math.floor(z/s)*s,u=(x-a)/s,v=(z-b)/s;
    if(u+v<1) return H(a,b)*(1-u-v)+H(a+s,b)*u+H(a,b+s)*v;
    return H(a+s,b+s)*(u+v-1)+H(a+s,b)*(1-v)+H(a,b+s)*(1-u);
  }
  for(const route of trails) for(let i=1;i<route.length;i++) {
    const [ax,az]=route[i-1],dx=route[i][0]-ax,dz=route[i][1]-az;
    const length=Math.hypot(dx,dz);
    for(let p=1.4;p<length;p+=rnd(2.5,4.3)){
      const off=rnd(1.62,2.4)*(rnd(0,1)<.5?-1:1);
      const x=ax+(dx*p-dz*off)/length,z=az+(dz*p+dx*off)/length;
      const {id}=regionAt(x,z);
      if(!schemes[id] || Math.hypot(x-regions[id].x,z-regions[id].z)<regions[id].r+1) continue;
      const y=floor(x,z), b=chunk(x,z), [stone,tip]=schemes[id];
      const r=rnd(.15,.36), a=rnd(0,TAU);
      ellipsoid(b,x,y+.025,z,r,r*.5,.7*r,stone,a,7,4);
      if(p<2 || r>.29) {
        const w=Math.cos(a)*.18;
        branch(b,[x,y,z],[x+w,y+.46,z+.04],.034,.019,stone,5);
        ellipsoid(b,x+w,y+.46,z+.04,.094,.13,.086,tip,a,6,4);
      }
      const climate={woods:'swamp',ruins:'abyss',ridge:'desert'}[id]||id;
      tuft(b,x+.13,y,z-.11,rnd(.46,1.02),climate);
    }
  }
}
