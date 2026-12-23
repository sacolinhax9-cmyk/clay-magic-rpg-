// Optional camera/target assistance, independent of magic/cooldown logic.
const dist=(p,e)=>Math.hypot(e.x-p.x,e.z-p.z);
const valid=e=>!!(e?.alive&&!e.dying&&!(e.allyTime>0)&&!e.doomHeld&&Number.isFinite(e.x+e.z));
const offset=(p,e)=>Math.atan2(e.x-p.x,e.z-p.z);
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
function visible(p,e,world){
 const d=dist(p,e);if(!world?.tracePath||d<.3)return true;
 return !world.tracePath(p.x,p.z,(e.x-p.x)/d,(e.z-p.z)/d,Math.max(0,d-(e.radius||.5)),{radius:.10,curY:p.y}).hitObstacle;
}
export function createTargetLock({acquireRange=21,breakRange=29}={}){
 let id=null,hiddenTime=0;
 function clear(){id=null;hiddenTime=0;}
 function toggle(p,enemies,viewYaw,world,preferred){
  if(id!=null){clear();return null;}
  const eligible=enemies.filter(e=>valid(e)&&dist(p,e)<=acquireRange&&Math.abs(angleDiff(offset(p,e),viewYaw))<=Math.PI*.76&&visible(p,e,world));
  const best=(preferred!=null?eligible.find(e=>e.id===preferred):null)??eligible.map(e=>({e,s:dist(p,e)+Math.abs(angleDiff(offset(p,e),viewYaw))*4.2-(e.isBoss?1.6:0)})).sort((a,b)=>a.s-b.s)[0]?.e;
  id=best?.id??null;hiddenTime=0;return best??null;
 }
 function update(p,enemies,dt,world){
  const e=enemies.find(q=>q.id===id);
  if(!valid(e)||dist(p,e)>breakRange){clear();return null;}
  hiddenTime=visible(p,e,world)?0:hiddenTime+Math.max(0,dt||0);
  if(hiddenTime>1.3){clear();return null;}
  return e;
 }
 return {toggle,update,clear,get id(){return id;}};
}
