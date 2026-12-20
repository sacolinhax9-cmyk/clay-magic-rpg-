import {clamp} from './math.js';

export const METEOR_IMPACT_AT=1.25;
export const METEOR_LIFE=2.10;
export const METEOR_CORE=2.05;
export const METEOR_WAVE_SECONDS=.48;
export const METEOR_WAVE_MAX=4.5;

// Shared by the damage front and visible shock ring; start fast and ease as
// the energy dissipates, with a hard maximum radius.
export function meteorWaveRadius(t,radius=METEOR_WAVE_MAX,impactAt=METEOR_IMPACT_AT,core=METEOR_CORE){
  const p=clamp((t-impactAt)/METEOR_WAVE_SECONDS,0,1);
  return core+(radius-core)*(1-(1-p)**2);
}
