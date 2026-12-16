import { clamp, cross, dot, norm, smooth, sub } from './math.js';

import { ACTION_DURATION } from './animation-preview.js';
const PULSE=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t));
const EMPTY=Object.freeze({coil:0,accent:0,carry:0,plant:0,arc:0,duet:0,pitch:0,yaw:0,roll:0,bob:0,head:0,capePitch:0,capeRoll:0,staffLateral:0,staffPitch:0,staffYaw:0,staffElbow:0,grip:0,offPitch:0,offElbow:0,offLateral:0,footSpread:0,footOffset:0,glow:0});
const PACE=Object.freeze({
  spell:[.21,.50,.58,.15], dash:[.13,.36,.48,.10], exile:[.24,.54,.69,.14], ultimate:[.32,.55,.75,.13],
});

export const HORIZON_RELEASE=PACE.ultimate[1]*ACTION_DURATION.ultimate;

// Poses are staged on the normalized action clock. Dash strikes soonest;
// Horizon deliberately holds the strong planted silhouette a little longer.
export function nexusCastPose(action, progress, returning=false) {
  if(!Object.hasOwn(PACE,action))return EMPTY;
  const t=Number.isFinite(progress)?clamp(progress,0,1):0;
  const [wind,peak,settle,lag]=PACE[action];
  const coil=PULSE(0,wind,wind,peak,t);
  const accent=PULSE(wind,peak,settle,1,t);
  const carry=PULSE(peak,Math.min(.83,settle+.10),Math.min(.86,settle+.10),1,t);
  const arc=PULSE(wind+lag,Math.min(.86,peak+lag),Math.min(.895,settle+lag),1,t);
  const plant=PULSE(0,wind,.73,1,t);
  const base={coil,accent,carry,plant,arc,duet:plant,glow:.055*coil+.16*accent};
  if(returning&&action==='exile')return {...base,
    pitch:.21*accent-.05*carry,yaw:-.27*accent,roll:-.09*accent,bob:-.062*accent,
    staffPitch:.84*accent,staffYaw:-.26*accent,staffLateral:.31*carry,
    offPitch:.70*coil-.91*accent,capePitch:-.41*arc,footSpread:.08,footOffset:.19};
  if(action==='spell')return {...base,
    // Reach forward, then pull the far end of the staff back to the hip.
    pitch:.27*coil-.23*accent+.10*carry, yaw:-.37*coil+.43*accent, roll:-.11*coil+.16*accent, bob:-.064*coil-.05*accent, head:.11*coil-.13*accent,
    capePitch:-.32*arc+.11*carry,capeRoll:-.31*arc,
    staffLateral:-.28*coil+.39*accent-.12*carry,staffPitch:-.72*coil+.62*accent,staffYaw:.21*coil-.40*accent,
    staffElbow:.12*coil-.46*accent,grip:.33*coil-.25*accent,offPitch:-1.25*coil+.20*accent,offElbow:-.56*accent,offLateral:.20*coil,
    footSpread:.063,footOffset:.21,
  };
  if(action==='dash')return {...base,
    // Crouch, drive over the lead boot and tuck the staff clear of the stride.
    pitch:.32*coil+.27*accent-.12*carry,yaw:(returning?-1:1)*(-.27*coil+.12*accent),roll:-.19*coil+.09*accent,bob:-.20*coil-.095*accent,head:-.21*coil-.17*accent,
    capePitch:-.80*arc,capeRoll:.17*arc,
    staffLateral:(returning?-1:1)*(.51*coil+.44*accent),staffPitch:.76*coil+.59*accent,staffYaw:-.24*coil+.27*accent,staffElbow:-.43*coil-.27*accent,grip:-.53*accent,
    offPitch:-.14*coil-1.44*accent,offElbow:-.35*coil,offLateral:.11*accent,
    footSpread:.039,footOffset:.31,
  };
  if(action==='exile')return {...base,
    // Dip the staff like a lever, then lift the free hand above the shoulder.
    pitch:.31*coil-.22*accent,yaw:.25*coil-.35*accent,roll:.16*coil-.17*accent,bob:-.115*coil+.057*accent,head:.09*coil-.21*accent,
    capePitch:-.37*arc+.12*carry,capeRoll:.21*arc,
    staffLateral:.19*coil+.38*accent,staffPitch:.39*coil-.76*accent+.18*carry,staffYaw:.12*coil+.26*accent,
    staffElbow:-.40*coil-.26*accent,grip:.26*coil+.24*accent,offPitch:-.21*coil-2.02*accent,offElbow:-.24*accent,offLateral:.30*accent,
    footSpread:.072,footOffset:.13,
  };
  return {...base,
    // Both feet brace. Arms open and the staff stays upright at the crest.
    pitch:.17*coil-.105*accent+.14*carry,yaw:-.22*coil+.18*accent,roll:-.095*coil+.11*accent,bob:-.089*coil+.032*accent-.052*carry,head:.11*coil-.19*accent,
    capePitch:-.61*arc,capeRoll:-.27*arc,
    staffLateral:-.35*coil+.88*accent-.28*carry,staffPitch:.33*coil-.68*accent+.23*carry,staffYaw:-.33*coil+.24*accent+.23*Math.sin(Math.PI*accent)*plant,
    staffElbow:-.36*coil+.22*accent,grip:.20*coil+.88*accent,offPitch:-.31*coil-1.16*accent,offElbow:-.21*coil+.28*accent,offLateral:.87*accent,
    footSpread:.12,footOffset:.14,
  };
}

export function nexusSupportFoot(foot,side,cast,strike,air) {
  const plant=air?0:clamp(cast.plant+strike.weight,0,1);
  const spellPlant=air?0:cast.plant;
  let forward=foot.forward, lateral=foot.lateral, lift=foot.lift, toe=foot.toe;
  if(plant){
    const attackStep=side<0?.28*strike.step:-.13*strike.weight;
    const castStep=cast.footOffset*(side<0?1:-.70)*spellPlant;
    lateral += side*(.042*(air?0:strike.weight)+cast.footSpread*spellPlant);
    forward=forward*(1-.78*plant)+attackStep+castStep;
    lift*=1-.91*plant;
    toe*=1-.80*plant;
  }
  return {forward,lateral,lift,toe};
}

// Analytic two-link knee with a forward pole. Keep the ankle target planted;
// overextension first straightens the knee, then allows mild clay stretch.
export function solveNexusKnee(hip, ankle, side, upper=.275, lower=.282) {
  const delta=sub(ankle,hip);
  const len=Math.hypot(...delta);
  if(len<.0001)return [hip[0]+side*.035,hip[1]-.06,hip[2]+upper*.90];
  const toward=delta.map(x=>x/len);
  const pole=[side*.22,0,1];
  const alongPole=dot(pole,toward);
  let bend=pole.map((x,i)=>x-alongPole*toward[i]);
  // Degenerate directional pole: keep the knee bend in the leg's side plane.
  if(Math.hypot(...bend)<.0001)bend=cross(toward,[0,1,0]);
  bend=norm(bend);
  const stretch=Math.max(1,len/(upper+lower-.004));
  upper*=stretch;lower*=stretch;
  const along=clamp((upper*upper-lower*lower+len*len)/(2*len),0,upper);
  const out=Math.sqrt(Math.max(0,upper*upper-along*along));
  return hip.map((h,i)=>h+toward[i]*along+bend[i]*out);
}

export function nexusRecoil(p) {
  return Number.isFinite(p?.motionRecoil)?clamp(p.motionRecoil,0,1):0;
}
