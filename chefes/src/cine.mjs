// Signed arc, crane height, reveal distance, compression at release (metres).
// Pure camera samples: never change the simulation, player yaw or time scale.
export const shots={
 ram:[-.94,.44,1.28,.76],avalanche:[.56,1.18,1.63,.43],fall:[.39,1.24,1.84,.82],hook:[1.07,.35,.89,.57],fault:[-.63,.91,1.05,.53],pincer:[.67,.78,1.54,.59],
 quill:[1.12,.54,1.13,.39],zenith:[-.37,1.4,1.67,.76],eclipse:[.55,1.03,1.52,.67],needles:[-.73,.78,1.3,.41],ruling:[.91,.84,1.12,.48],seal:[-.44,1.12,1.45,.53],
 snap:[-.55,.63,1.24,.74],bloom:[.98,1.12,1.55,.47],waltz:[1.15,.86,1.45,.45],pollen:[-.83,1.21,1.5,.33],roots:[.69,.67,1.12,.62],spores:[-.61,1.07,1.39,.48],
 scythe:[-1.2,.86,1.74,.61],hail:[.64,1.34,1.6,.45],lance:[.84,.42,1.35,.75],crown:[-.92,1.07,1.47,.44],prism:[.79,.79,1.26,.49],mirror:[-1.08,.57,1.33,.54],
 furnaceJet:[1.04,.85,1.57,.33],wheel:[-.81,1.08,1.48,.82],maul:[-.48,.58,1.31,.91],triple:[.94,.47,1.04,.55],kiln:[.49,1.17,1.71,.51],anvil:[-.68,.69,1.32,.66],
 shuttle:[-.97,.63,1.37,.61],vault:[.58,1.29,1.87,.84],orbit:[1.21,.94,1.68,.54],collapse:[-.52,1.09,1.73,.73],press:[.67,.77,1.18,.58],loom:[-.88,1.16,1.56,.42]
};
const sm=v=>{const x=Math.max(0,Math.min(1,v));return x*x*(3-2*x)};
const rest={x:0,z:0,side:0,lift:0,back:0,weight:0};
export function shotAt(m){
 const profile=shots[m?.kind];
 if(!profile)return rest;
 const [arc,high,wide,push]=profile;
 let pulse=0,last=m.wind;
 for(const q of m.events){
  last=Math.max(last,q.at);
  const d=m.t-q.at;
  pulse=Math.max(pulse,sm(1+d/.17)*(1-sm(d/.29)));
 }
 const weight=sm(m.t/(m.wind*.72))*(1-sm((m.t-last-.14)/(m.recover+.10)));
 const sweep=sm((m.t-.22*m.wind)/(last+.31-.22*m.wind));
 return {weight,side:arc*weight*(1-1.65*sweep),lift:high*weight*(.68+.32*sweep)-.17*pulse,
  back:wide*weight-push*pulse};
}
export function makeDirector(){
 const frame={...rest};
 return (boss,p,dt,aspect,manual=false)=>{
  const s=shotAt(boss?.bossCombat?.move),w=s.weight*(manual?.24:1);
  // Track the midpoint of the moving caster and the locked mark. Keep the
  // player as the anchor even when the boss crosses behind the player.
  let x=0,z=0;
  if(w){
   const target=boss.bossCombat.move.target;
   x=(.75*boss.x+.25*target.x-p.x);
   z=(.75*boss.z+.25*target.z-p.z);
   const k=w*Math.min(.34,2.25/Math.max(.1,Math.hypot(x,z)));
   x*=k;z*=k;
  }
  const narrow=sm((1.23-aspect)/.72),damp=1-Math.exp(-Math.min(.1,dt)*10);
  const goal={x,z,weight:w,side:s.side*(manual?.16:.92)*(1-.45*narrow),
   lift:s.lift*(manual?.36:1)+.62*w*narrow,back:s.back*(manual?.5:1)+w*(2.45*narrow+.34)};
  for(const k in frame)frame[k]+=(goal[k]-frame[k])*damp;
  return frame;
 };
}
