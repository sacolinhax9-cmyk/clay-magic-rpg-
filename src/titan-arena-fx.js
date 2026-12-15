import {blank, crystal, ellipsoid, tri} from './gl.js?v=035';
import {clamp, color, mat, mix} from './math.js';

// Arena VFX are built once; the simulation owns target positions and time.
export function createTitanArenaFX(renderer, world, floor) {
  const boulder = blank();
  ellipsoid(boulder,0,0,0,.89,.42,.67,'95664d',.3,10,4,.23);
  ellipsoid(boulder,.17,.13,-.13,.67,.36,.54,'ad7858',1.4,9,4,.18);
  crystal(boulder,-.32,.3,.16,.29,'e5a06a');
  crystal(boulder,.24,.26,-.19,.23,'c18961');
  const rock = renderer.mesh(boulder);
  const outline = blank();
  // y=0, x/z [-1,1]: use real half width and length from the attack.
  const slab = (x0,x1,z0,z1) => {
    const a=[x0,0,z0], b=[x1,0,z0], c=[x0,0,z1], d=[x1,0,z1];
    const clr=color('f3ae73');
    tri(outline,a,c,b,clr); tri(outline,b,c,d,clr);
  };
  slab(-1,1,-1,1);
  const lane = renderer.mesh(outline);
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
        circle(a.x,a.z,a.r,tint,recovering?.72*(1-p):.85,recovering?1:p);
        // Dark, irregular scar signals the chunk is coming from the arena soil.
        if(a.kind==='titan-boulder'&&!recovering&&a.phase==='windup'){
          const tx=a.owner.x+Math.sin(a.owner.rot)*1.25;
          const tz=a.owner.z+Math.cos(a.owner.rot)*1.25;
          renderer.draw(world.dangerDiscMesh,mat(tx,floor(tx,tz)+.075,tz,0,.83,1,.68),
            {tint:[.36,.14,.065],tintAmt:1,alpha:.48});
        }
        continue;
      }
      if(!Number.isFinite(a.toX+a.toZ+a.fromX+a.fromZ+a.width))continue;
      const vx=a.toX-a.fromX,vz=a.toZ-a.fromZ,d=Math.hypot(vx,vz);
      if(d<.03)continue;
      const angle=Math.atan2(vx,vz), w=a.width;
      const fx=a.kind==='titan-fissure';
      const tint=fx?[1,.52,.20]:[1,.27,.16];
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
        if(fx){
          const gap=Math.sin(i*2.4)*w*.21;
          const sx=x+Math.cos(angle)*gap,sz=z-Math.sin(angle)*gap;
          renderer.draw(lane,mat(sx,y+.025,sz,angle+.26*Math.sin(i*1.8),lit?.13:.065,1,scaleZ*1.1),
            {tint:[1,.87,.43],tintAmt:1,glow:lit?1.55:.66,alpha:alpha*.89});
        }else if(i%2===0){
          renderer.draw(lane,mat(x,y+.023,z,angle+.77,.055,1,.34),
            {tint:[1,.76,.40],tintAmt:1,glow:.75,alpha:alpha*.8});
          renderer.draw(lane,mat(x,y+.023,z,angle-.77,.055,1,.34),
            {tint:[1,.76,.40],tintAmt:1,glow:.75,alpha:alpha*.8});
        }
      }
    }
  }
  function drawSolid(attacks) {
    for(const a of attacks) {
      if(a.kind!=='titan-boulder')continue;
      const p=a.projectile;
      if(p){
        renderer.draw(rock,mat(p.x,p.y,p.z,p.rotation??0,1.1,1.1,1.1),{spec:.38,glow:.08});
      }else if(a.phase==='windup'){
        const w=clamp(a.progress??0,0,1);
        const x=a.owner.x+Math.sin(a.owner.rot)*1.25, z=a.owner.z+Math.cos(a.owner.rot)*1.25;
        const y=floor(x,z)+mix(-.22,2.05,clamp((w-.26)*1.4,0,1));
        renderer.draw(rock,mat(x,y,z,w*.38,.99),{spec:.28});
      }else if(a.phase==='recover'||a.phase==='recovery'){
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
