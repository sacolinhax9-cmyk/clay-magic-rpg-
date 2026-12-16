// Keep one timeline for both the renderer and the four collision checks.
export const NINJA_CHAIN = Object.freeze({
  strikeDuration:1.5333333, comboDuration:3, comboStart:.89, blendEnd:1.08,
});
const {comboStart,comboDuration}=NINJA_CHAIN;
export const NINJA_ATTACKS=Object.freeze({
  ninjaMelee:Object.freeze({duration:comboStart+comboDuration,
    hits:Object.freeze([.43, ...[.24,.72,1.57].map(t=>comboStart+t)]),
    damage:Object.freeze([29,13,15,24]), reach:Object.freeze([2.46,2.58,2.58,2.58])}),
});
export const NINJA_BUTTONS=Object.freeze({melee:'ninjaMelee',spell:'ninjaLineCut',dash:'ninjaDash'});
export const NINJA_PREVIEW_MODES=new Set(['idle','walk','run','jump','ninjaMelee']);

export function ninjaTarget(world,player,enemies,reach=2.65,aimed=false){
  return enemies.filter(e=>{
    if(!e.alive||e.allyTime>0||e.gravityLift>.95)return false;
    const dx=e.x-player.x,dz=e.z-player.z,d=Math.hypot(dx,dz);
    if(d>reach+(e.radius??.4)*.33||Math.abs((e.y??world.groundHeight(e.x,e.z,player.y))-player.y)>1.05)return false;
    if(aimed&&d>.15&&(dx*Math.sin(player.rot)+dz*Math.cos(player.rot))/d<.31)return false;
    for(let i=.13;i<d;i+=.13)if(world.collide(player.x+dx*i/d,player.z+dz*i/d,.055,player.y+.62))return false;
    return true;
  }).sort((e,f)=>Math.hypot(e.x-player.x,e.z-player.z)-Math.hypot(f.x-player.x,f.z-player.z))[0]||null;
}

export function takeNinjaContacts(action,dt) {
  const def=NINJA_ATTACKS[action.id];
  action.elapsed=Math.min(def.duration,action.elapsed+dt);action.progress=action.elapsed/def.duration;
  const result=[];
  while(action.contactIndex<def.hits.length && action.elapsed>=def.hits[action.contactIndex]){
    result.push(action.contactIndex++);
  }
  return result;
}

// Fixed input on activation. The world handles walls independently per step.
export const NINJA_DASH_SECONDS=.52;
export const NINJA_DASH_COOLDOWN=2.15;
export const NINJA_DASH_METRES=3.5;
export function ninjaDashOffset(progress) {
 const t=Math.max(0,Math.min(1,progress));
 return NINJA_DASH_METRES * (1-(1-t)**2.4);
}
