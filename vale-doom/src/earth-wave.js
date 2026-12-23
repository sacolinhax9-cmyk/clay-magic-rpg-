import { blank, tri, ellipsoid } from './gl.js?v=vale-vivo2-fix1';
import { color, clamp, mat, matTRS } from './math.js';

// No independent clocks or lingering particles. Each sample is rebuilt from
// the current swept capsule so interrupts, pauses and replays stay coherent.
export function createEarthWave(renderer,world,floor) {
  const small = (globalThis.innerWidth ?? 900) < 640;
  const fault=blank(), crest=blank(), debris=blank(), dust=blank();
  function stroke(x,z,u,v,w,hex) {
    const a=[x-w,0,z], b=[x+w,0,z], c=[u-w,.003,v], d=[u+w,.003,v];
    tri(fault,a,c,b,color(hex)); tri(fault,b,c,d,color(hex));
  }
  stroke(-.11,-.52,.12,.03,.086,'472534');
  stroke(.12,.03,-.11,.52,.076,'462831');
  stroke(.06,-.12,-.54,.24,.041,'633035');
  stroke(-.54,.24,-.68,.47,.024,'632a2f');
  stroke(.08,.07,.61,.42,.03,'642c30');
  for(const side of [-1,1]) stroke(side*.955,-.42,side*.955,.42,.045,'ff7442');
  for(let i=-2;i<=2;i++){
    const x=i*.372,h=.26+.13*Math.cos(i*1.8);
    ellipsoid(crest,x,h*.76,.08*Math.sin(i*3.8),.25,h,.36,
      i%2?'995136':'783838',i*.25,8,5,.14);
    ellipsoid(crest,x,h*1.47,.12,.235,h*.51,.31,
      i%2?'d78148':'e59955',i*.25,8,4,.11);
  }
  for(let i=0;i<(small?6:12);i++){
    const x=Math.sin(i*2.4)*.87;
    ellipsoid(debris,x,.48+.42*Math.sin(i*3.8),.38*Math.cos(i*1.71),
      .062,.089,.073,i%2?'804034':'eab277',i,5,3,.16);
    if(i%2===0)ellipsoid(dust,x,0,.28*Math.cos(i*1.2),.32,.22,.38,'ecc598',i,6,4);
  }
  const cracks=renderer.mesh(fault), plates=renderer.mesh(crest);
  const gravel=renderer.mesh(debris), cloud=renderer.mesh(dust);

  function paint(a,solid){
    if(a.blocked)return;
    const dx=a.toX-a.fromX,dz=a.toZ-a.fromZ,d=Math.hypot(dx,dz);
    if(d<.03)return;
    const yaw=Math.atan2(dx,dz), r=a.width, p=clamp(a.progress,0,1);
    const ready=a.phase==='windup', live=a.phase==='active';
    const travel=(a.release??1.47)-(a.windup??.78);
    const recovery=(a.duration??2.14)-(a.release??1.47);
    const seconds=ready?-1:live?p*travel:travel+p*recovery;
    const n=Math.max(12,Math.ceil(d/.57));
    const point=s=>[a.fromX+dx*s,a.fromZ+dz*s];
    if(!solid&&ready){
      for(const f of [0,1]){
        const [x,z]=point(f);
        renderer.draw(world.groundRingMesh,mat(x,floor(x,z)+.1,z,yaw,r,1,r),
          {alpha:.42+.36*p,tint:[1,.31,.11],tintAmt:1,glow:.35});
      }
    }
    if(!solid&&live){
      const [x,z]=point(p);
      renderer.draw(world.groundRingMesh,mat(x,floor(x,z)+.105,z,yaw,r,1,r),
        {alpha:.96,tint:[1,.31,.11],tintAmt:1,glow:.7});
    }
    for(let i=0;i<n;i++){
      const f=(i+.5)/n,[x,z]=point(f),y=floor(x,z);
      const age=seconds-f*travel;
      if(!solid){
        const fade=ready ? .5+.46*p:clamp(1-age/.58,0,1);
        if(fade>0)renderer.draw(cracks,mat(x,y+.083,z,yaw+(i%2)*Math.PI,r,1,d/n),
          {alpha:fade,glow:age>=0&&age<.09 ? .34 : 0});
      }
      if(age<0||age>.41)continue;
      const lift=Math.sin(Math.PI*Math.pow(age/.41,.56));
      if(solid){
        renderer.draw(plates,matTRS(x,y-.045,z,-.34*lift,yaw,.12*Math.sin(i*3.9),
          r,lift*.74,d/n),{});
      }else if(i%2===0) {
        renderer.draw(cloud,mat(x,y+.36*lift,z,yaw,r,.4+age*2,1),
          {alpha:.32*lift});
      }
    }
    if(ready)return;
    const [x,z]=point(live?p:1),y=floor(x,z);
    const s=live?1:clamp(1-p*2.6,0,1);
    if(solid&&s>0){
      renderer.draw(plates,matTRS(x,y,z,-.49,yaw,0,r,s,1.18),{});
      renderer.draw(gravel,mat(x,y+.42*s,z,yaw+seconds*5,r*s,s,s),{});
    }
  }
  return {ground:a=>paint(a,false),solid:a=>paint(a,true)};
}
