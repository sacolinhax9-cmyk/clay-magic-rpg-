import { clamp, matTRS, smooth } from './math.js';
import { nexusMotion, walkTorso } from './locomotion.js';
import { meleePose } from './melee-pose.js';
import { blank, crystal, ellipsoid } from './gl.js?v=vale-vivo2-fix1';

const combos = [
  {lead:1, twist:.93, pitch:.34, load:.29, drop:.09, lay:.13, reach:.25, power:.72},
  {lead:-1, twist:1.09, pitch:.22, load:.18, drop:.025, lay:.17, reach:.28, power:.66},
  {lead:1, twist:.72, pitch:.50, load:.41, drop:.16, lay:.075, reach:.34, power:.95},
];
const quiet=Object.freeze({pitch:0,yaw:0,roll:0,bob:0,plant:0,lead:1,step:0,load:0,hit:0,flare:0});
const zone=(t,inAt,peak,minHold,outAt)=>smooth(inAt,peak,t)*(1-smooth(minHold,outAt,t));
export function mageActionPose(id, progress, combo=0) {
  const t=clamp(Number.isFinite(progress)?progress:0,0,1);
  if(id==='melee'){
    const s=meleePose(id,t), b=combos[combo]||combos[0];
    return {
      pitch:-b.load*s.load+b.pitch*s.hit+(.12+.22*b.pitch)*s.follow,
      yaw:b.lead*b.twist*s.turn,
      roll:b.lead*(b.lay*s.load-.14*s.hit-.11*s.follow),
      bob:-b.drop*s.load-(combo===2?.115:.044)*s.hit+.023*s.follow,
      plant:s.weight,lead:b.lead,step:b.reach*s.step,load:.49*s.load,
      hit:b.power*s.hit+.19*s.follow,flare:.16*s.hit,
    };
  }
  if(id==='spell'){
    const gather=zone(t,0,.23,.25,.44), release=zone(t,.29,.46,.55,1);
    return {...quiet,pitch:-.29*gather+.36*release,yaw:-.42*gather+.31*release,
      roll:-.13*gather+.11*release,bob:-.047*gather+.061*release,plant:.66*Math.max(gather,release),
      step:.12*release,load:.31*gather,hit:.38*release,flare:.24*release};
  }
  if(id==='dash'){
    const dive=zone(t,0,.18,.34,.69), catchup=zone(t,.34,.63,.67,1);
    return {...quiet,pitch:.48*dive-.17*catchup,yaw:-.18*dive,roll:-.21*dive+.12*catchup,
      bob:-.10*dive-.038*catchup,plant:.50*dive+.22*catchup,step:.23*catchup,hit:.21*dive};
  }
  if(id==='exile'){
    const hook=zone(t,0,.29,.34,.54), pull=zone(t,.39,.59,.65,1);
    return {...quiet,pitch:.30*hook-.34*pull,yaw:.38*hook-.52*pull,roll:.17*hook-.15*pull,
      bob:.034*hook-.072*pull,plant:.72*Math.max(hook,pull),lead:-1,
      step:.15*hook,load:.32*pull,hit:.39*hook,flare:.14*pull};
  }
  if(id==='ultimate'){
    const bind=zone(t,0,.24,.28,.47), rise=zone(t,.24,.49,.55,.76), land=zone(t,.58,.77,.79,1);
    return {...quiet,pitch:.26*bind-.37*rise+.39*land,yaw:.10*bind-.19*rise,
      roll:-.095*bind+.11*land,bob:-.15*bind+.10*rise-.13*land,
      plant:.8*Math.max(bind,rise,land),step:.11*land,load:.49*rise,hit:.68*land,flare:.34*rise+.22*land};
  }
  return quiet;
}

export function mageHemPose(p,m){
  const liftIn=m.air?smooth(0,.11,p.gaitAirAge??.11):0;
  const settle=!m.air&&p.landFrom?1-smooth(0,.10,p.landAge??.10):0;
  const s=(p.moving??0)*(1-liftIn)*(1-settle);
  const run=m.run*s,airborne=liftIn+settle;
  const turn=clamp((p.gaitTurn||0)*.14+(p.pivot?.sign||0)*m.pivot*.036,-.060,.060);
  const phase=p.phase??0;
  return [(.088+.013*Math.cos(phase*2-1.48))*s+.060*run+.043*airborne,
    .078*s+.024*run+.051*airborne+.017*m.squash,
    turn+(.014*s+.010*run)*Math.sin(phase-.94),
    .012*s+.022*run+.059*m.rise+.017*m.reach+.019*m.spring];
}

export function createMageMotion(renderer, assets) {
  const {gl,U}=renderer;
  const bootMesh=blank();
  ellipsoid(bootMesh,0,.043,.031,.053,.043,.096,'472e2d',0,10,6,0);
  ellipsoid(bootMesh,0,.097,-.010,.043,.064,.052,'694136',0,10,6,0);
  const boot=renderer.mesh(bootMesh);
  const legMesh=blank();
  ellipsoid(legMesh,0,.51,0,.036,.52,.038,'623c36',0,8,5,0);
  const leg=renderer.mesh(legMesh);
  const wispMesh=blank();
  crystal(wispMesh,0,-.06,0,.075,'c794ff');
  const wisp=renderer.mesh(wispMesh);
  return (p,time,action,progress=0)=>{
    const m=p.ninja?.motion??nexusMotion(p,time), a=mageActionPose(action,progress,p.visualCombo);
    if(assets.wizard){
      assets.wizard(p,time,action,progress,a);
      gl.bindTexture(gl.TEXTURE_2D,assets.mageTex);
    }else{
    const plant=m.air?0:a.plant, stride=1-.77*plant, step=m.air?0:a.step;
    const left=a.lead===1?step:-.10*plant, right=a.lead===-1?step:-.10*plant;
    const unit=1.62;
    const walk=p.ninja?{pitch:p.ninja.spine[0]*.27,yaw:p.ninja.spine[1]*.33,roll:p.ninja.spine[2]*.28,lateral:0}:action?null:walkTorso(p);
    const hem=p.ninja?[.03+.09*Math.max(0,-m.left.forward,-m.right.forward),.06+.20*Math.max(m.left.lift,m.right.lift),0,.014+.08*p.y]:mageHemPose(p,m);
    const limit=(v,M)=>p.ninja?.isStaff?Math.max(-M,Math.min(M,v)):v;
    gl.uniform4f(U.uHeroBody,limit(m.pitch+a.pitch,.27),limit(m.yaw+a.yaw,.36),limit(m.roll+a.roll,.21),(m.bob+a.bob)/unit);
    gl.uniform1f(U.uAnim,p.phase);
    gl.uniform1f(U.uMove,p.ninja?0:m.ground);
    renderer.draw(assets.mage,matTRS(p.x,p.y,p.z,0,p.rot,0,unit,unit,unit),{
      walkBody:walk?[walk.pitch,walk.yaw,walk.roll,walk.lateral/unit]:null, walkShoulder:walk?.shoulder||0,
      mageHem:hem,staffPose:p.ninja?.isStaff,ninjaArms:p.ninja?.arms,player:5,textured:1,tint:[1,.35,.28],attack:a.load,strike:a.hit,
      tintAmt:p.hitFlash>0?.65:0,glow:Math.max(a.flare,p.invuln>.15?.25:0),
    });
    const cos=Math.cos(p.rot),sin=Math.sin(p.rot);
    for(const [side,foot,stepZ] of [[-1,m.left,left],[1,m.right,right]]){
      const x=side*(.088+.018*plant)*unit+foot.lateral;
      // Match the short proportions of the sculpted Mago; otherwise the
      // shared full-size stride throws both boots out from under the robe.
      const z=(foot.forward*stride+stepZ)*.69;
      const tilt=foot.planted?0:foot.toe;
      const lift=foot.lift*stride+Math.abs(Math.sin(tilt))*.10*unit;
      const px=p.x+cos*x+sin*z,pz=p.z-sin*x+cos*z;
      const dx=side*.056*unit-x,dz=-z*.93,dy=Math.max(.12,.53-lift);
      // Undo the small cloth trail before estimating the hem above this foot.
      // The fabric occludes the upper boot and shin, even when the stride
      // carries them beyond the silhouette of the sculpted robe.
      const hemZ=z/unit+hem[0]*.54;
      const hemFront=smooth(-.015,.164,hemZ), hemBack=1-smooth(-.125,.105,hemZ);
      const mageLegClip=p.y+unit*(.013+hemFront*hem[1]+hemBack*hem[3]);
      const tint={tint:[1,.35,.28],tintAmt:p.hitFlash>0?.65:0,mageLegClip};
      if(p.y+lift+.06<mageLegClip)renderer.draw(leg,matTRS(px,p.y+lift+.075,pz,Math.atan2(Math.hypot(dx,dz),dy),p.rot+Math.atan2(dx,dz),0,
        unit,Math.hypot(dx,dy,dz),unit),tint);
      renderer.draw(boot,matTRS(px,p.y+lift,pz,tilt,p.rot,0,unit,unit,unit),tint);
    }
    }
    // Orbiting sculpted arcane wisp crystal that dances faster on sprint & flares during spells/combos
    const wispSpeed = action ? 6.5 : 2.2 + m.run * 2.8;
    const wispAng = time * wispSpeed;
    const wispRad = 0.56 + a.flare * 0.28 + m.run * 0.1;
    const wx = p.x + Math.cos(wispAng) * wispRad;
    const wy = p.y + 1.28 + Math.sin(time * 4.2) * 0.14 + a.load * 0.25;
    const wz = p.z + Math.sin(wispAng) * wispRad;
    const wScale = 0.85 + a.flare * 0.7 + a.hit * 0.45;
    renderer.draw(wisp, matTRS(wx, wy, wz, 0.25, wispAng * 1.4, 0, wScale, wScale, wScale), {
      glow: 0.72 + a.flare * 1.1,
      tint: p.darkCasting ? [0.72, 0.24, 1.0] : [0.85, 0.68, 1.0],
      tintAmt: p.darkCasting ? 0.85 : 0.35,
    });
  };
}
