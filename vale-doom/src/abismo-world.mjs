// Game adapter for the approved lab: original contact solver, gas wake, impact
// frames and impact shader. The source of mass is the actual world's registry.
import {createPull,quat,turn,qmul,qinv,add,mul,sub,len,norm,cross,ease,seed} from './abismo-lab/gravity.mjs';
import {flightOffset,flightVelocity,bowlAt,rimAt,cameraKick} from './abismo-lab/impact.mjs';
import {createGasWake} from './abismo-lab/plasma.mjs';
const LIMIT=28, REACH=15, SCALE=.72, STEP=.01, MAX_FORM=15;
export {cameraKick};
export const craterDelta=(x,z,c)=>{
 if(!c)return 0;
 const dx=x-c.x,dz=z-c.z,a=Math.atan2(dz,dx),d=Math.hypot(dx,dz);
 if(d>c.r*1.35)return 0;
 return .58*bowlAt(d/(rimAt(a,c.heading)*c.r/5.7),a,c.heading);
};
export const targetable=e=>!!e?.alive&&!(e.allyTime>0)&&!e.doomHeld&&!e.gravityHeld;
export const pullableEnemy=e=>targetable(e)&&!e.isBoss&&!e.biomeBoss&&!e.farmGolem&&e.kind!=='training'&&(e.maxHp??0)>=160;
export function aimEnemy(list,p,preferred,range=32){
 const within=e=>targetable(e)&&Math.hypot(e.x-p.x,e.z-p.z)<=range&&Math.abs((e.y??p.y)-p.y)<18;
 if(list.includes(preferred)&&within(preferred))return preferred;
 let best=null,d=Infinity;
 for(const e of list){if(!within(e))continue;const dist=Math.hypot(e.x-p.x,e.z-p.z);if(dist<d){d=dist;best=e;}}
 return best;
}
function particle(p,i){
 const {radius,height}=p;
 const r=Math.min(2.4,Math.max(.31,Math.sqrt(radius*height*.5)/SCALE)),mass=r**3;
 const init=p.start, pose=[0,0,0,1];
 const a=norm([.5+seed(i+19),.3,seed(i+5)-.7]);
 const rad=Math.hypot(init[0],init[2]);
 return {i,kind:'stone',radius:r,hitR:r,hit:[r*.88,r*.77,r],mass,init,p:[...init],v:[0,0,0],pose,
  arm:p.scoop ? .12+(p.scoopIndex??0)*.41:.58+rad*.078+seed(i+51)*1.34,freeAxis:a,state:'ground',cool:0,
  kick:mul(norm(cross([.13,1,.19],norm(sub([0,14,0],init)))),(i%5?-1:1)*1.55),
  w:[0,0,0],spun:.65};
}
export function createWorldMeteor({world,enemies,p,aim,ground}){
 const registry=world.cuttablePillars; 
 const origin=[aim.x,ground(aim.x,aim.z),aim.z], source=[origin[0]-3.1,origin[1]+10.1,origin[2]+1.1];
 const candidates=[];
 if(!origin.every(Number.isFinite))return null;
 for(const o of registry?.targets??[]){
  if(registry.active(o.id)||!Number.isFinite(o.y)||o.height<.12)continue;
  const d=Math.hypot(o.x-aim.x,o.z-aim.z),radius=Math.min(7,Math.max(.16,o.r??o.radius??.4));
  if(d-radius>30||Math.abs(o.y-origin[1])>8)continue;
  const height=Math.min(12,o.height);
  candidates.push({item:o,id:o.id,radius,height,d,center:[o.x,o.y+height*.5,o.z],originalY:o.y});
 }
 candidates.sort((a,b)=>a.d-b.d);
 // Aim stays independent of suction; the selected enemy is not used as rock mass.
 for(const e of enemies.enemies)if(e!==aim&&pullableEnemy(e)&&Math.hypot(e.x-aim.x,e.z-aim.z)<REACH){
  candidates.push({enemy:e,height:e.scale??1.4,radius:e.radius??.45,center:[e.x,ground(e.x,e.z)+.65,e.z]});
 }
 const props=[],data=[];
 // Reserve terrain chunks first: the leading piece visibly breaks free, and
 // the other chunks and real objects can be read individually on the way up.
 for(const [scoop,scoopIndex] of (world.meteorExcavations?.(origin)??[]).map((p,i)=>[p,i])){
  const center=[scoop.x,scoop.y-.04,scoop.z];
  const q={scoop,scoopIndex,center,radius:scoop.r,height:scoop.depth*1.52,
   start:[(center[0]-source[0])/SCALE,(center[1]-origin[1])/SCALE,(center[2]-source[2])/SCALE]};
  props.push(particle(q,props.length));data.push(q);
 }
 for(const q of candidates){
  if(!q.enemy&&data.length>=LIMIT)continue;
  if(!q.enemy&&q.d-q.radius>REACH&&data.length>=6)continue;
  q.start=[(q.center[0]-source[0])/SCALE,(q.center[1]-origin[1])/SCALE,(q.center[2]-source[2])/SCALE];
  if(q.enemy){if(data.length>=LIMIT+4||props.length===0)continue;}
  else if(!world.takeGravity(q.id))continue;
  if(q.enemy){q.home=[q.enemy.x,q.enemy.z,q.enemy.rot];q.enemy.gravityHeld=true;q.enemy.familyCast=null;enemies.interrupt?.(q.enemy,.24);}
  const part=particle(q,props.length);props.push(part);data.push(q);
  if(!q.enemy)registry.moveGravity(q.id,{x:q.center[0],y:q.center[1],z:q.center[2],quat:[0,0,0,1],scale:1,abismoPivot:q.center,stored:false});
 }
 if(!props.length)return null;
 const core=[0,(source[1]-origin[1])/SCALE,0], sim=createPull(props,core);
 const s={aim,x:aim.x,z:aim.z,origin,source,pieces:data,age:0,phase:'forming',gas:createGasWake(),ageImpact:0,center:source,omega:[0,0,0],velocity:[0,-1,0],radius:.18,paths:[],hits:sim.s.impacts,hit:null,hitEnemy:false};
 let acc=0,drop=null,last=null,prev=null,chips=[],land=0,removed=false;
 const toWorld=v=>[source[0]+v[0]*SCALE,origin[1]+v[1]*SCALE,source[2]+v[2]*SCALE];
 const posPart=(part,q,pos,rot,scale=1)=>{
   if(q.scoop){if(q.block){q.block.pos=pos;q.block.rot=rot;q.block.scale=scale;}return;}
   if(q.enemy){
    const e=q.enemy;if(!e.alive)return;
    e.x=pos[0];e.z=pos[2];e.gravityLift=Math.max(0,pos[1]-ground(e.x,e.z)-.65);
    return;
   }
   registry.moveGravity(q.id,{x:pos[0],y:pos[1],z:pos[2],quat:rot,scale,abismoPivot:q.center,stored:false});
 };
 const releaseEnemy=q=>{
  const e=q.enemy;
  if(!e)return;
  if(e.alive){const where=world.findSpawn(e.x,e.z,e.radius??.45);e.x=where.x;e.z=where.z;e.stun=Math.max(e.stun??0,.35);}
  e.gravityHeld=false;e.gravityLift=0;
 };
 const abort=({reset=false}={})=>{
  if(removed)return;
  removed=true;
  for(const q of data){
   if(q.enemy){if(q.enemy.gravityHeld){if(q.enemy.alive)[q.enemy.x,q.enemy.z,q.enemy.rot]=q.home;releaseEnemy(q);}continue;}
   if(q.scoop){
    if(q.block&&(!s.hit||reset))world.releaseMeteorChunk?.(q.block);
    else if(q.block&&!q.landed){const b=chips.find(c=>c.q===q);if(b){b.p[1]=ground(b.p[0],b.p[2])+q.flyHalf;posPart(null,q,b.p,b.rot,q.flyScale);q.block.landed=true;}}
    continue;
   }
   if(!s.hit||reset)registry.rehomeGravity(q.id);
   else if(!q.landed){const b=chips.find(c=>c.q===q);
    if(b){b.p[1]=ground(b.p[0],b.p[2])+q.flyHalf;posPart(null,q,b.p,b.rot,q.flyScale);}else registry.rehomeGravity(q.id);
   }
  }
 };
 function fall(){
  const rocks=[];
  // No placeholder sphere: only pieces that actually collided and welded.
  for(const part of props){
   const q=data[part.i];
   if(q.enemy){releaseEnemy(q);continue;}
   if(part.state!=='locked'){if(q.scoop){if(q.block)world.releaseMeteorChunk?.(q.block);}else registry.rehomeGravity(q.id);continue;}
   q.flyScale=Math.min(1,part.radius*SCALE/Math.max(.35,q.height*.48,q.radius*.50));
   q.flyHalf=Math.max(.14,q.height*q.flyScale*.49);
   rocks.push({q,local:mul(part.local,SCALE),localPose:part.localPose});
  }
  if(!rocks.length){s.phase='failed';abort();return;}
  s.radius=Math.max(.72,...rocks.map(n=>len(n.local)+n.q.flyHalf));s.phase='falling';
  drop={t:0,rot:sim.s.rot,w:sim.s.omega,rocks,aim:[s.aim.x,s.aim.z],x0:source[0],z0:source[2]};
  s.gas.reset?.();
 }
 function fallPose(t,x,z){
  const u=Math.min(1,t/1.50),from=flightOffset(t),k=ease(0,1,u);
  const c=[drop.x0+(x-drop.x0)*k+from[0]*(1-k)*.42,source[1]+from[1]*1.32,drop.z0+(z-drop.z0)*k+from[2]*(1-k)*.42];
  const speed=len(drop.w),r=qmul(quat([-.45,.29,-.83],.57*t*t),qmul(quat(speed>1e-5?drop.w:[0,1,0],speed*t),drop.rot));
  return {c,r};
 }
 function surfaceContact(t,x,z){
  const {c,r}=fallPose(t,x,z);let height=Infinity, hit=null;
  for(const n of drop.rocks){
   const point=add(c,turn(r,n.local)),rot=qmul(r,n.localPose);
   const rx=Math.max(.14,n.q.radius*.55*n.q.flyScale), ry=n.q.flyHalf;
   for(const local of [[0,-ry,0],[-rx,-ry*.65,0],[rx,-ry*.65,0],[0,-ry*.65,-rx],[0,-ry*.65,rx]]){
    const v=add(point,turn(rot,local)), h=ground(v[0],v[2]);
    if(v[1]-h<height){height=v[1]-h;hit=[v[0],h,v[2]];}
   }
  }
  return {height,hit,c,r};
 }
 function explode(hit,pose){
  s.hit=hit;s.phase='impact';s.x=hit[0];s.z=hit[2];s.heading=Math.atan2(s.velocity[2],s.velocity[0]);s.ageImpact=0;
  s.hitEnemy=targetable(s.aim)&&Math.hypot(s.aim.x-pose.c[0],s.aim.z-pose.c[2])<s.radius+(s.aim.radius??.5);
  world.openMeteorCrater?.({x:s.x,z:s.z,r:Math.min(5,Math.max(2.75,s.radius*1.48)),heading:s.heading});
  chips=drop.rocks.map(({q,local,localPose},i)=>{
   const p=add(pose.c,turn(pose.r,local)),a=Math.atan2(p[2]-hit[2],p[0]-hit[0])+.25*(seed(i+19)-.5),speed=4+5*seed(i+8);
   return {q,p,rot:qmul(pose.r,localPose),v:[speed*Math.cos(a),2+4*seed(i+9),speed*Math.sin(a)],axis:norm([seed(i+12)-.5,.38,seed(i+17)-.5])};
  });
 }
 function step(dt){
  if(removed)return s;
  s.age+=dt;
  if(s.phase==='forming'){
   if(targetable(s.aim)){s.x=s.aim.x;s.z=s.aim.z;}
   acc=Math.min(.16,acc+dt*2.24);
   while(acc>=STEP){acc-=STEP;sim.step(STEP);}
   s.omega=sim.s.omega;s.hits=sim.s.impacts;
   for(const part of props){
    if(part.state==='ground')continue;
    const q=data[part.i],pos=toWorld(part.p),k=1-ease(2.3,6.1,len(sub(part.p,core)));
    if(q.scoop&&!q.block)q.block=world.liftMeteorChunk?.(q.scoop);
    if(!q.enemy&&part.state==='air'){
     if(!q.path){q.path={points:[],scoop:!!q.scoop,last:-1,until:s.age+.26};s.paths.push(q.path);}
     const path=q.path;
     if(s.age-path.last>.032){path.points.push(pos);if(path.points.length>11)path.points.shift();path.last=s.age;}
     path.until=s.age+.29;
    }
    const fit=Math.min(1,part.radius*SCALE/Math.max(.35,q.height*.48,q.radius*.50));
    posPart(part,q,pos,part.pose,1+k*(fit-1));
   }
   s.radius=Math.max(.18,...sim.s.locked.filter(o=>!data[o.i].enemy).map(o=>(len(o.local)+o.radius)*SCALE));
   if(sim.s.settled||sim.s.t>=MAX_FORM)fall();
  }else if(s.phase==='falling'){
   prev=last??fallPose(drop.t,...drop.aim).c;
   const old=drop.t;
   if(targetable(s.aim)){
    const factor=1-Math.exp(-dt*21);
    drop.aim[0]+=(s.aim.x-drop.aim[0])*factor;drop.aim[1]+=(s.aim.z-drop.aim[1])*factor;
   }
   drop.t+=dt;s.x=drop.aim[0];s.z=drop.aim[1];
   let pose=surfaceContact(drop.t,...drop.aim);
   if(pose.height<=0){let a=old,b=drop.t;for(let i=0;i<12;i++){const m=(a+b)*.5;if(surfaceContact(m,...drop.aim).height<=0)b=m;else a=m;}pose=surfaceContact(b,...drop.aim);}
   s.center=last=pose.c;s.omega=drop.w;
   const v=mul(sub(last,prev),1/Math.max(.003,dt));s.velocity=len(v)>.05?v:flightVelocity(drop.t);
   for(const n of drop.rocks)posPart(null,n.q,add(pose.c,turn(pose.r,n.local)),qmul(pose.r,n.localPose),n.q.flyScale);
   const air=mul(norm(s.velocity),-1);
   s.gas.step({t:s.age,rot:pose.r,center:s.center,omega:s.omega,wind:air,flightHeat:ease(0,1.5,drop.t)},s.radius,dt,.86); 
   if(pose.height<=0)explode(pose.hit,pose);
  }else if(s.phase==='impact'){
   s.ageImpact+=dt;
   for(const b of chips){
    if(b.q.landed)continue;
    b.v[1]-=dt*19;
    b.p=add(b.p,mul(b.v,dt));b.rot=qmul(quat(b.axis,dt*2),b.rot);
    const y=ground(b.p[0],b.p[2])+b.q.flyHalf;
    if(b.p[1]<=y&&b.v[1]<0){b.p[1]=y;b.v=mul(b.v,.39);b.v[1]*=-.50;if(Math.hypot(...b.v)<1.1||s.ageImpact>2.5){b.q.landed=true;if(b.q.block)b.q.block.landed=true;land++;}}
    posPart(null,b.q,b.p,b.rot,b.q.flyScale);
   }
   if(land===chips.length&&s.ageImpact>1.16||s.ageImpact>3.3){
    s.phase='done';abort();
   }
  }
  return s;
 }
 s.step=step;s.abort=abort;s.report=()=>({phase:s.phase,props:data.filter(q=>!q.enemy).length,enemies:data.filter(q=>q.enemy).length,target:s.aim?.id,impact:s.hit,hitEnemy:s.hitEnemy,excavated:data.filter(q=>q.scoop&&q.block).length});
 return s;
}
