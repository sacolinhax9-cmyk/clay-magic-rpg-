const TURN=.65,END=1.5;
const details=Object.freeze({
 ida:Object.freeze({start:0,end:TURN,hit:.35,index:0}),
 volta:Object.freeze({start:TURN,end:END,hit:.933333333333333,index:1}),
});
const other=kind=>kind==='ida'?'volta':'ida';
const COMBO_HOLD=.24;
const COOLDOWN_EPS=.018;
export function createStaffTaps(){
 let hero=null,phase='idle',next='ida',t=0,held=0,queued=false,hit=false,serial=0;
 function reset(){hero=null;phase='idle';next='ida';t=0;held=0;queued=false;hit=false;serial++;}
 function ensure(h){if(hero===h)return;reset();hero=h;}
 function begin(){
  phase=next;next=other(next);t=details[phase].start;held=0;queued=false;hit=false;serial++;
 }
 function canBegin(cooldown){const f=details[next];return (cooldown||0)<=f.hit-f.start-COOLDOWN_EPS;}
 function snapshot(){
  if(phase==='idle')return null;
  const active=details[phase],hold=phase==='hold', d=hold?details.ida:active;
  return {id:'melee',hero,staffTap:true,serial,beat:hold?'hold':phase,combo:d.index,
   progress:t/END,hit,hold,queued,remaining:hold?0:Math.max(0,d.end-t)};
 }
 function press(h,cooldown=0){
  ensure(h);
  // Independent clicks can queue just one beat. They never repeat on their own.
  if(queued)return {accepted:false,frame:snapshot()};
  queued=true;
  if((phase==='idle'||phase==='hold')&&canBegin(cooldown))begin();
  return {accepted:true,frame:snapshot()};
 }
 function step(seconds,h,cooldown=0){
  ensure(h);let dt=Math.max(0,Math.min(Number(seconds)||0,.10));
  if((phase==='hold'||phase==='idle')&&queued&&canBegin(cooldown))begin();
  const contacts=[];
  if(phase==='hold'){
   held+=dt;
   if(held>=COMBO_HOLD)phase='idle';
  }else if(phase!=='idle'){
   const d=details[phase];t=Math.min(d.end,t+dt);
   if(!hit&&t>=d.hit){
    hit=true;
    contacts.push({phase,t:d.hit,serial});
   }
   if(t>=d.end){
    if(queued&&canBegin(cooldown))begin();
    else{
     if(phase==='ida'){phase='hold';held=0;}
     else phase='idle';
    }
   }
  }
  return {contacts,frame:snapshot()};
 }
 return {press,step,reset,get hero(){return hero;},get pending(){return queued;},get next(){return next;},get frame(){return snapshot();}};
}
