// Universal defensive movement, independent of each mage's magic/dash slot.
export const EVADE={duration:.44,activeTravel:.36,distance:3.2,invulnerableFrom:.045,invulnerableTo:.385,lock:.10,cost:30,regen:24,regenDelay:.55,max:100};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>{const q=clamp(t,0,1);return q*q*(3-2*q);};
export function createValeDodge(){
 let age=0,lock=0,stamina=EVADE.max,delay=0,active=false,ax=0,az=0,blocked=false;
 let distance=0;
 function start(p,dir){
  if(active||lock>1e-6||stamina<EVADE.cost||p.gaitAir||p.vy>.05)return false;
  let x=dir?.ax??-Math.sin(p.rot||0),z=dir?.az??-Math.cos(p.rot||0),n=Math.hypot(x,z);
  if(!Number.isFinite(n)||n<1e-6)return false;
  ax=x/n;az=z/n;age=0;distance=0;blocked=false;active=true;
  stamina-=EVADE.cost;delay=EVADE.regenDelay;
  p.vx=p.vz=0;p.pivot=null;p.rot=Math.atan2(ax,az);return true;
 }
 function cancel(){if(active){active=false;lock=Math.max(lock,EVADE.lock);}age=0;blocked=false;}
 function step(dt,p,world){
  dt=clamp(dt,0,.075);
  if(!active){
   lock=Math.max(0,lock-dt);
   if(delay>0){const leftover=Math.max(0,dt-delay);delay=Math.max(0,delay-dt);stamina=Math.min(EVADE.max,stamina+leftover*EVADE.regen);}
   else stamina=Math.min(EVADE.max,stamina+dt*EVADE.regen);
   return false;
  }
  const end=Math.min(EVADE.duration,age+dt),target=EVADE.distance*ease(end/EVADE.activeTravel);
  const delta=Math.max(0,target-distance);
  if(!blocked&&delta){
   const steps=Math.max(1,Math.ceil(delta/.06));
   for(let i=0;i<steps;i++){
    const nx=p.x+ax*delta/steps,nz=p.z+az*delta/steps;
    const current=world.groundHeight(p.x,p.z,p.y),next=world.groundHeight(nx,nz,p.y);
    if((world.inBounds&&!world.inBounds(nx,nz))||world.collide(nx,nz,.29,p.y)||!Number.isFinite(next)||Math.abs(next-current)>.29){blocked=true;break;}
    p.x=nx;p.z=nz;
   }
  }
  p.vx=p.vz=0;distance=target;age=end;
  if(age>=EVADE.duration-1e-6){active=false;lock=EVADE.lock;}
  return true;
 }
 return {start,step,cancel,get active(){return active;},get protected(){return active&&age>=EVADE.invulnerableFrom&&age<=EVADE.invulnerableTo;},get progress(){return active?age/EVADE.duration:0;},get stamina(){return stamina;},get ready(){return !active&&lock<=1e-6&&stamina>=EVADE.cost;}};
}
