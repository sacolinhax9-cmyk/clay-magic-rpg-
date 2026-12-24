// Previous interactive Cogumela V6 timing, before the video-replica experiment.
export const PUNCHES=Object.freeze([
 ['Jab de entrada',.36,.52,13,.91],['Cruzado',.39,.39,14,.92],['Ascensão',.62,.51,16,.99],
 ['Gancho orbital',.64,.50,16,1.03],['Golpe de base',.57,.50,16,1.0],['Martelo aéreo',.78,.52,20,1.05],
 ['Rasteiro',.41,.50,14,.96],['Reverso',.48,.44,16,1.01],['Eclipse gêmeo',.88,.48,23,1.12],
 ['Punho carregado',.64,.18,28,1.14],
].map(([name,duration,contact,damage,reach],index)=>Object.freeze({name,duration,contact,damage,reach,index})));
export const CHARGE_START=.24,CHARGE_FULL=1;
export function createUnarmedCombo(){
 let active=null,next=0,pending=null,source=null,held=0,hero=null,serial=0;
 const chargePower=()=>Math.max(0,Math.min(1,(held-CHARGE_START)/(CHARGE_FULL-CHARGE_START)));
 const charging=()=>source!==null&&held>=CHARGE_START;
 function start(index,power=0){const def=PUNCHES[index];active={id:'melee',unarmed:true,index,combo:index,strong:index===9,power,hero,serial:++serial,elapsed:0,progress:0,hit:false,freeze:0,duration:def.duration};if(index!==9)next=(index+1)%9;return active;}
 function choose(index,power){if(active){if(!pending||index===9)pending={index,power};return null;}return start(index,power);}
 function syncHero(h){if(hero!==h){reset();hero=h;}}
 function tap(h){syncHero(h);return choose(next,0);}
 function begin(h,id){syncHero(h);if(source!==null)return false;source=id;held=0;return true;}
 function finish(id,cancel=false,seconds=null){
  if(source!==id)return null;
  if(Number.isFinite(seconds))held=Math.max(held,seconds);
  const was=charging(),power=chargePower();source=null;held=0;
  if(cancel)return null;
  if(was){pending=null;return choose(9,power);}
  return choose(next,0);
 }
 function step(dt,h){
  syncHero(h);dt=Math.max(0,Math.min(dt,.1));const contacts=[];
  if(source!==null){held+=dt;if(charging())pending=null;}
  if(active){
   const a=active,def=PUNCHES[a.index];
   const pause=Math.min(a.freeze,dt);a.freeze-=pause;const old=a.elapsed;
   let end=Math.min(a.duration,a.elapsed+dt-pause);
   const hitAt=a.duration*def.contact;
   if(!a.hit&&old<=hitAt&&end>=hitAt){end=hitAt;a.hit=true;contacts.push({...a,elapsed:end,progress:def.contact});}
   a.elapsed=end;a.progress=Math.min(1,end/a.duration);
   if(a.elapsed>=a.duration-1e-7){
    active=null;
    if(pending&&!charging()){const p=pending;pending=null;start(p.index,p.power);}else if(charging())pending=null;
   }
  }else if(pending&&!charging()){const p=pending;pending=null;start(p.index,p.power);}
  return {active,contacts};
 }
 function impact(seconds){if(active)active.freeze=Math.max(active.freeze,seconds);}
 function reset(){active=null;pending=null;source=null;held=0;next=0;}
 const visual=()=>active?{index:active.index,progress:active.progress,charging:false,power:active.power,serial:active.serial}:charging()?{index:9,progress:0,charging:true,power:chargePower(),serial:serial+1}:null;
 return {tap,begin,finish,step,impact,reset,visual,get active(){return active},get next(){return next},get pending(){return pending},get source(){return source},get charging(){return charging()},get power(){return chargePower()},get held(){return held}};
}
export function punchTarget(player,enemies,world,def,{preferId=null,autoFace=false}={}){
 const reach=def.reach,px=player.x,pz=player.z,fx=Math.sin(player.rot),fz=Math.cos(player.rot),pY=player.y;
 let nearest=null,score=Infinity;
 for(const e of enemies){
  if(!e.alive||e.dying||e.allyTime>0||e.doomHeld||e.titanReturning||e.farmGolem&&!e.titanEngaged)continue;
  const dx=e.x-px,dz=e.z-pz,d=Math.hypot(dx,dz),r=e.radius||.4;
  if(d>reach+r||Math.abs(pY-world.groundHeight(e.x,e.z,pY))>Math.max(.8,(e.scale||1)*.65))continue;
  if(!autoFace&&d>r+.09&&(dx*fx+dz*fz)/Math.max(d,.001)<.28)continue;
  if(d>r+.05){const path=world.tracePath(px,pz,dx/d,dz/d,Math.max(0,d-r),{radius:.08,curY:pY});if(path.hitObstacle||path.hitWall)continue;}
  const s=d-(e.id===preferId ? .12 : 0);if(s<score){nearest=e;score=s;}
 }
 return nearest;
}
