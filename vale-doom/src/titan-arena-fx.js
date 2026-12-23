import { createEarthWave } from './earth-wave.js?v=vale-vivo2-fix1';
import {blank, crystal, ellipsoid, tri} from './gl.js?v=vale-vivo2-fix1';
import {clamp, color, mat, mix} from './math.js';

export function createTitanBoulderMesh(renderer) {
  const boulder = blank();
  ellipsoid(boulder,0,0,0,.89,.42,.67,'95664d',.3,10,4,.23);
  ellipsoid(boulder,.17,.13,-.13,.67,.36,.54,'ad7858',1.4,9,4,.18);
  crystal(boulder,-.32,.3,.16,.29,'e5a06a');
  crystal(boulder,.24,.26,-.19,.23,'c18961');
  return renderer.mesh(boulder);
}

// Arena VFX are built once; the simulation owns target positions and time.
export function createTitanArenaFX(renderer, world, floor, gripAt) {
  const wave = createEarthWave(renderer,world,floor);
  const rock = createTitanBoulderMesh(renderer);
  const outline = blank();
  // y=0, x/z [-1,1]: use real half width and length from the attack.
  const slab = (x0,x1,z0,z1) => {
    const a=[x0,0,z0], b=[x1,0,z0], c=[x0,0,z1], d=[x1,0,z1];
    const clr=color('f3ae73');
    tri(outline,a,c,b,clr); tri(outline,b,c,d,clr);
  };
  slab(-1,1,-1,1);
  const lane = renderer.mesh(outline);
  const torn = blank();
  const dirt=color('684132');
  for(let i=0;i<9;i++){
    const ang=i*2.399, r=.55+.42*(1+Math.sin(i*1.7))*.5;
    const dx=Math.cos(ang),dz=Math.sin(ang);
    tri(torn,[dx*.31,0,dz*.31],[dx*r,0,dz*r],[Math.cos(ang+.17)*.70,0,Math.sin(ang+.17)*.70],dirt);
  }
  const tornGround=renderer.mesh(torn);
  const boulderScale=.86;

  function circle(x,z,r,tint,opacity,progress) {
    const y=floor(x,z)+.105;
    renderer.draw(world.dangerDiscMesh,mat(x,y,z,0,r,1,r),{glow:.52,tint,tintAmt:1,alpha:opacity*.48});
    renderer.draw(world.groundRingMesh,mat(x,y+.015,z,0,r,1,r),{glow:.75,tint,tintAmt:1,alpha:opacity});
    const p=r*mix(.32,.95,progress);
    renderer.draw(world.groundRingMesh,mat(x,y+.02,z,0,p,1,p),{glow:.62,tint,tintAmt:1,alpha:opacity*.65});
  }
  function drawGround(attacks, time) {
    for(const a of attacks){
      const recovering=a.phase==='recover'||a.phase==='recovery';
      const p=clamp(a.progress??0,0,1);
      if(a.kind==='titan-boulder'||a.kind==='titan-sweep'){
        const tint=a.kind==='titan-sweep'?[1,.55,.2]:a.locked?[1,.21,.13]:[1,.69,.22];
        if(!a.boulderStopped)circle(a.x,a.z,a.r,tint,recovering?.72*(1-p):.85,recovering?1:p);
        if(a.kind==='titan-boulder'&&a.dig){
          const {x,y,z,rot}=a.dig;
          const lifted=a.phase!=='windup'||p>.42;
          const f=recovering?1-p*.7:1;
          renderer.draw(world.dangerDiscMesh,mat(x,y+.055,z,rot,.66,1,.53),
            {tint:[.24,.105,.07],tintAmt:1,alpha:(lifted?.78:.3)*f});
          renderer.draw(tornGround,mat(x,y+.075,z,rot,lifted?.99:.78,1,.83),
            {tint:[.26,.12,.07],tintAmt:1,alpha:(lifted?.92:.41)*f});
        }
        continue;
      }
      if(!Number.isFinite(a.toX+a.toZ+a.fromX+a.fromZ+a.width))continue;
      const vx=a.toX-a.fromX,vz=a.toZ-a.fromZ,d=Math.hypot(vx,vz);
      if(d<.03)continue;
      const angle=Math.atan2(vx,vz), w=a.width;
      if(a.kind==='titan-fissure'){wave.ground(a);continue;}
      const tint=[1,.27,.16];
      const alpha=recovering?.52*(1-p):.68;
      // Subdivide the warning so hills do not bury it or leave it floating.
      const n=Math.min(14,Math.max(4,Math.ceil(d/.8)));
      for(let i=0;i<n;i++){
        const f=(i+.5)/n,x=a.fromX+vx*f,z=a.fromZ+vz*f,y=floor(x,z)+.14;
        const scaleZ=d/(2*n)+.015;
        const lit=(a.phase==='active'||recovering)&&f<=p;
        renderer.draw(lane,mat(x,y,z,angle,w,1,scaleZ),
          {tint,tintAmt:1,glow:lit?1:.45,alpha:alpha*(lit?.74:.36)});
        const edge=w-.05;
        for(const sign of [-1,1]){
          const ex=x+Math.cos(angle)*edge*sign,ez=z-Math.sin(angle)*edge*sign;
          renderer.draw(lane,mat(ex,floor(ex,ez)+.155,ez,angle,.055,1,scaleZ),
            {tint,tintAmt:1,glow:.69,alpha:alpha*.95});
        }
        if(i%2===0){
          renderer.draw(lane,mat(x,y+.023,z,angle+.77,.055,1,.34),
            {tint:[1,.76,.40],tintAmt:1,glow:.75,alpha:alpha*.8});
          renderer.draw(lane,mat(x,y+.023,z,angle-.77,.055,1,.34),
            {tint:[1,.76,.40],tintAmt:1,glow:.75,alpha:alpha*.8});
        }
      }
    }
  }
  function drawSolid(attacks, time=0) {
    for(const a of attacks) {
      if(a.kind==='titan-fissure'){wave.solid(a);continue;}
      if(a.kind!=='titan-boulder')continue;
      const p=a.projectile;
      if(p){
        renderer.draw(rock,mat(p.x,p.y,p.z,p.rotation??0,boulderScale,boulderScale,boulderScale),{spec:.38,glow:.08});
      }else if(a.phase==='windup'&&a.dig){
        const w=clamp(a.progress??0,0,1), {x,y,z,rot}=a.dig;
        const g=w>=.42?gripAt?.(a.owner,time):null;
        const k=clamp((w-.42)*16,0,1), blend=k*k*(3-2*k);
        const px=g?mix(x,g.x,blend):x, py=g?mix(y+.10,g.y,blend):y+.10, pz=g?mix(z,g.z,blend):z;
        const turn=rot+(g?Math.atan2(Math.sin(a.owner.rot-rot),Math.cos(a.owner.rot-rot))*blend:0);
        renderer.draw(rock,mat(px,py,pz,turn,boulderScale,boulderScale,boulderScale),{spec:.28});
        const tear=clamp((w-.43)*3.2,0,1);
        if(tear>0&&tear<1)for(let i=0;i<9;i++){
          const t=i*2.399, d=.32+tear*(.48+(i%4)*.11);
          const dx=x+Math.cos(t)*d,dz=z+Math.sin(t)*d;
          const dy=floor(dx,dz)+.14+Math.sin(tear*Math.PI)*(.18+(i%4)*.105);
          renderer.draw(rock,mat(dx,dy,dz,t+tear*3,.17*(1-.64*tear)),{tint:[.84,.64,.47],tintAmt:.18,spec:.15});
        }
      }else if(!a.boulderStopped&&(a.phase==='recover'||a.phase==='recovery')){
        const f=clamp(a.progress??0,0,1);
        for(let i=0;i<6;i++){
          const t=i*2.399, d=(.22+f*1.65)*(i%3*.16+.69);
          const x=a.x+Math.cos(t)*d,z=a.z+Math.sin(t)*d;
          renderer.draw(rock,mat(x,floor(x,z)+.13+Math.sin(f*Math.PI)*(.35+i*.045),z,i+f*4,.20*(1-f)),{spec:.25});
        }
      }
    }
  }
  return {drawGround, drawSolid};
}
