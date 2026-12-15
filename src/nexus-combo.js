import { meleePose } from './melee-pose.js';

const BUFFER_SECONDS = .57;
const CHAIN_SECONDS = .90;
const BEATS = 3;

// Only a fresh input adds one pending swing. Recovery and the original
// combat cooldown decide when it may start. There is never an attack queue.
export function createNexusCombo() {
  let pending = 0, chain = 0, next = 0;
  return {
    press() { pending = BUFFER_SECONDS; },
    update(dt) {
      pending = Math.max(0, pending-dt);
      chain = Math.max(0, chain-dt);
      if (!chain) next = 0;
    },
    get pending() { return pending > 0; },
    take() {
      if (!pending) return null;
      pending = 0;
      const beat = next;
      next = (next+1)%BEATS;
      chain = CHAIN_SECONDS;
      return beat;
    },
    reset() { pending = chain = next = 0; },
  };
}

// These pose accents are evaluated by the exact asset's existing combined
// grip/shaft deformation. No independently animated weapon is introduced.
export function nexusComboPose(action, progress, beat) {
  const base = meleePose(action, progress);
  const {load,hit,follow} = base;
  if (action !== 'melee') {
    return {...base,staffPitch:0,staffYaw:0,staffRoll:0,bodyPitch:0,bodyRoll:0,bodyBob:0};
  }
  if (beat === 1) {
    // Backhand: wind in the opposite direction, then open the grip outward.
    return {...base,turn:.32*load-.51*hit-.25*follow,
      staffPitch:.28*load-.41*hit-.19*follow,
      staffYaw:.05*load-.15*hit-.12*follow,
      staffRoll:.26*load-.49*hit-.27*follow,
      bodyPitch:-.08*load+.13*hit+.04*follow,
      bodyRoll:-.12*load+.13*hit+.09*follow, bodyBob:-.075*load-.037*hit};
  }
  if (beat === 2) {
    // Overhead: raise the head of the staff, drop it with the shoulders,
    // and finish low. Avoid the big side twists of the preceding strikes.
    return {...base,turn:-.13*load+.18*hit+.09*follow,
      staffPitch:-.66*load+.79*hit+.48*follow,
      staffYaw:.04*load-.09*hit, staffRoll:-.30*load+.11*hit+.12*follow,
      bodyPitch:-.11*load+.31*hit+.18*follow,
      bodyRoll:.04*load-.05*hit, bodyBob:-.045*load-.12*hit-.061*follow};
  }
  // Opening sweep: carries across the front, led by the hip rotation.
  return {...base,turn:-.38*load+.58*hit+.31*follow,
    staffPitch:-.20*load+.39*hit+.19*follow,
    staffYaw:.20*load-.18*hit-.17*follow, staffRoll:-.21*load+.36*hit+.23*follow,
    bodyPitch:-.15*load+.19*hit+.08*follow,
    bodyRoll:.12*load-.10*follow, bodyBob:-.065*load-.043*hit};
}
