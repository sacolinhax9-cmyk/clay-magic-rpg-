import { smooth } from './math.js';

export const MELEE_CONTACT = .36;
const quiet = Object.freeze({load:0, hit:0, follow:0, turn:0, weight:0, step:0});

// The coiling, snapping and recovery intervals share the same contact frame
// as combat. A little more anticipation than follow-through retains an
// immediate read at touch-screen animation cadences.
export function meleePose(action, progress) {
  if(action!=='melee')return quiet;
  const p = Number.isFinite(progress) ? progress : 0;
  const load=smooth(0,.185,p)*(1-smooth(.185,MELEE_CONTACT,p));
  const hit=smooth(.185,MELEE_CONTACT,p)*(1-smooth(MELEE_CONTACT,.69,p));
  const follow=smooth(MELEE_CONTACT,.55,p)*(1-smooth(.58,1,p));
  const weight=smooth(0,.13,p)*(1-smooth(.68,1,p));
  const step=smooth(.10,MELEE_CONTACT,p)*(1-smooth(.60,1,p));
  return {load,hit,follow,weight,step,turn:-.48*load+.70*hit+.39*follow};
}
