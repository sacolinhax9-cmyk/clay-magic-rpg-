import { clamp, smooth, TAU } from './math.js';
import { HERO_STAFF_MELEE } from './hero-staff-transfer.js?v=locomocao63-raildo';
import { ninjaGait } from './ninja-gait-20.js';
import { landingSource, takeoffSource } from './locomotion.js?v=ritmo-original';

export const ACTION_DURATION = Object.freeze({melee:.36,spell:.55,dash:.32,exile:.50,ultimate:.82});
const movementIds = new Set(['idle','walk','run','jump','pivot','hit']);

// Playback uses the same action IDs and progress as live gameplay, without executing a skill.
export function previewFrame(id, elapsed, angle = 0, hero = 'mage') {
  const seconds=Math.max(0,elapsed);
  const run=id==='run', walk=id==='walk', jump=id==='jump';
  const t=seconds%1.72, fly=.92;
  const air=jump&&t<fly;
  const landAge=jump&&!air?t-fly:1;
  const visualRecoil=id==='hit'?recoilAt(t):0;
  const dualStaff=id==='melee'&&(hero==='mage'||hero==='nexus'||hero==='cogumela');
  const actionTime=seconds%(dualStaff?HERO_STAFF_MELEE.duration+.36:1.72);
  const visualCombo=0;
  const duration=dualStaff?HERO_STAFF_MELEE.duration:ACTION_DURATION[id]||0;
  const action=!movementIds.has(id)&&duration&&actionTime<duration?id:null;
  const pivotAge=seconds%1.92;
  const facing=angle+(id==='pivot'?Math.floor(seconds/1.92)*Math.PI:0);
  const turn=id==='pivot'?Math.PI*smooth(.52,.82,pivotAge):0;
  const pose={
    x:0,z:0,rot:facing+turn,y:air?6.28*t*(fly-t):0,vy:air?6.28*(fly-2*t):0,
    moving:walk||run?1:id==='pivot'?1-smooth(.46,.59,pivotAge)+smooth(.66,.81,pivotAge)*(1-smooth(1.03,1.34,pivotAge)):0,
    rpgPreviewElapsed:seconds,gaitRun:run?1:0,gaitAir:air,gaitAirAge:air?t:0,land:Math.max(0,1-landAge/.24),landAge,
    gaitTurn:id==='pivot'?.24*smooth(.49,.57,pivotAge)*(1-smooth(.69,.83,pivotAge)):0,
    pivot:id==='pivot'&&pivotAge>=.52&&pivotAge<.75?{age:pivotAge-.52,x:.16*Math.sin(facing),z:.16*Math.cos(facing),side:-1,sign:1,strength:.65}:null,
    phase:seconds*(run?15.9:walk?13.3:0)+(id==='pivot'?Math.min(.48,pivotAge)*12+Math.max(0,pivotAge-.71)*12:0),
    ...(walk||run?{importedGaitPhase:seconds*TAU/ninjaGait[run?'run':'walk'].duration}:{}),
    visualCombo,motionRecoil:visualRecoil,
  };
  if(air && t<.10)pose.takeoffFrom=takeoffSource({...pose,y:0,vy:0});
  if(jump && !air && landAge<.10)pose.landFrom=landingSource({...pose,gaitAirAge:fly},-6.28*fly);
  return { action, progress:action?clamp(actionTime/duration,0,1):0, pose };
}

// Fast, readable recoil; the physical knockback and invulnerability are unchanged.
export function recoilAt(age) {
  return smooth(-.02,.035,age)*(1-smooth(.065,.31,age));
}
