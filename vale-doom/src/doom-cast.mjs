import {MUSIC_START, MUSIC_END, IMPACT_ON_AUDIO} from '../singularidade/doom/soundtrack.mjs';
import {RECHARGE, RADIUS, HEIGHT, touches, effectAt, bodyAt, pull, launch, advanceFlight} from './doom-physics.mjs?v=vale-doom100';
import {createDoomPlayback} from './doom-playback.mjs?v=vale-doom100';
import {clamp, mat, matTRS, mul} from './math.js';

export function createDoomCast({world,enemySys,player,ground,limit,muted,notify,trainingStage,playback=createDoomPlayback()}){
  const registry=world.cuttablePillars;
  let cast=null,cd=0,serial=0,report=null,lastStep=0;
  const flights=new Set(),enemyBodies=new Map();
  const isEnemy=e=>e!==player&&e.alive&&!(e.allyTime>0)&&!e.titanReturning;
  const options={ground,limit:limit-.6,valid:(x,z,b)=>!world.collide(x,z,Math.min(.72,b.body.radius||.45))};
  const shot=(hero,view,now)=>{
    if(hero!=='nexus'||cast||cd>0)return false;
    const facing=Math.hypot(...view)<.005?[Math.sin(player.rot),Math.cos(player.rot)]:view;
    let best,score=Infinity;
    for(const e of enemySys.enemies)if(isEnemy(e)){
      const dx=e.x-player.x,dz=e.z-player.z,d=Math.hypot(dx,dz),dot=(dx*facing[0]+dz*facing[1])/Math.max(.01,d);
      if(d>21||dot<-.15&&d>5||Math.abs(ground(e.x,e.z)-player.y)>8)continue;
      const value=d+(1-dot)*5;
      if(value<score){best=e;score=value;}
    }
    const x=clamp(best?.x??player.x+facing[0]*8,-limit+1,limit-1);
    const z=clamp(best?.z??player.z+facing[1]*8,-limit+1,limit-1);
    const y=ground(x,z);
    if(!Number.isFinite(y))return false;
    cast={x,y,z,start:now,seconds:0,last:0,queue:null,retry:0,targets:new Map(),blasted:false,frame:null,id:++serial};
    cd=RECHARGE;
    report={id:serial,center:[x,y,z],coreY:y+HEIGHT,radius:RADIUS,props:0,enemies:0,bosses:0,missiles:0,drops:0,hits:0,explosions:0,opened:null,blasted:null,landed:0};
    playback.start(muted());
    return true;
  };
  function add(active,key,body,kind,seed){
    if(active.targets.has(key))return;
    const b=bodyAt(active,body,seed,kind,active.seconds,ground);b.key=key;active.targets.set(key,b);
    return b;
  }
  function freeEnemy(b,restore=false){
    const e=b.body;
    if(restore&&e.alive){e.x=b.x0;e.z=b.z0;}
    if(!restore&&e.alive&&(world.collide(e.x,e.z,Math.min(.65,e.radius||.4))||Math.max(Math.abs(ground(e.x+.6,e.z)-ground(e.x-.6,e.z)),Math.abs(ground(e.x,e.z+.6)-ground(e.x,e.z-.6)))>.9)){
      const pos=world.findSpawn(e.x,e.z,Math.min(.65,e.radius||.4));e.x=pos.x;e.z=pos.z;
    }
    e.doomHeld=false;e.doomStored=false;e.gravityLift=0;e.hopY=0;
    if(e.alive){e.stun=Math.max(e.stun||0,.16);e.attackCD=Math.max(e.attackCD||0,.28);}
    enemyBodies.delete(e);
  }
  function follow(b){
    if(b.kind==='prop'){registry.moveGravity(b.body.id,b);return;}
    const e=b.body;
    e.doomStored=b.stored;
    e.x=b.x;e.z=b.z;
    if(b.kind==='enemy'){
      e.hopY=0;e.gravityLift=Math.max(0,b.y-ground(b.x,b.z));e.rot=b.angle+b.yaw+Math.PI*.5;
    }else {e.y=b.y;e.vx=b.launched?b.vx:0;e.vz=b.launched?b.vz:0;}
  }
  function scan(active){
    const above=active.seconds;
    if(!active.queue||above-active.retry>.58){
      active.retry=above;
      active.queue=registry.targets.filter(o=>!registry.split(o.id)&&
        !active.targets.has(o.id)&&touches(active,registry.gravityPose(o.id)?{...o,...registry.gravityPose(o.id)}:o,{ground}))
        .sort((a,b)=>Math.hypot(a.x-active.x,a.z-active.z)-Math.hypot(b.x-active.x,b.z-active.z));
    }
    // Moving full meshes is limited per frame, not per cast. Loaded scenery
    // and streamed-in scenery both join the same area, without stalling a phone.
    for(let n=0;n<4&&active.queue.length;n++){
      const o=active.queue.shift(), previous=registry.gravityPose(o.id);
      const sample=previous?{...o,x:previous.x,y:previous.y,z:previous.z}:o;

      if(!world.takeGravity(o.id))continue;
      const b=add(active,o.id,sample,'prop',o.id+193);
      if(b)report.props++;
    }
    for(const e of enemySys.enemies){
      if(!isEnemy(e)||e.doomHeld||active.targets.has(e)||Math.abs(e.x-active.x)>24||Math.abs(e.z-active.z)>24||!touches(active,{...e,y:ground(e.x,e.z)+(e.gravityLift||0)+(e.hopY||0)},{ground}))continue;
      enemySys.interrupt(e,.2);e.familyCast=null;e.strikeBlend=0;e.doomHeld=true;
      const snapshot={x:e.x,y:ground(e.x,e.z)+(e.gravityLift||0)+(e.hopY||0),z:e.z,height:e.scale};
      const b=bodyAt(active,snapshot,Number.isFinite(e.id)?e.id+785:report.enemies+785,'enemy',above,ground);
      b.body=e;b.key=e;b.originalRot=e.rot;active.targets.set(e,b);enemyBodies.set(e,b);
      report.enemies++;if(e.isBoss)report.bosses++;
    }
    for(const [items,kind] of [[enemySys.projectiles,'missile'],[enemySys.clayDrops,'drop']]){
      for(const e of items??[]){
        if(!e.active||e.doomHeld||!touches(active,e,{ground})||active.targets.has(e))continue;
        e.doomHeld=true;
        if(add(active,e,e,kind,921+report.missiles+report.drops))report[kind==='drop'?'drops':'missiles']++;
      }
    }
  }
  function blast(active){
    active.blasted=true;
    report.explosions++;report.blasted=active.seconds;notify?.('DOOM · Explosão',850);
    for(const b of active.targets.values()){
      const e=b.body;
      if(b.kind==='enemy'&&!e.alive){freeEnemy(b);continue;}
      launch(b,active);
      if(b.kind==='enemy'){
        const raw=e.isBoss?Math.max(84,(e.maxHp||100)*.34):Math.max(42,(e.maxHp||70)*.9);
        const damage=e.kind==='training'&&trainingStage()==='dodge'?Math.min(raw,Math.max(0,e.hp-1)):raw;
        if(damage>0&&enemySys.applyDamage(e,damage,{color:'#ff9b9e',tag:'DOOM',breaksShell:true,shellReason:'DOOM',allowDoom:true}))report.hits++;
        if(!e.alive)e.deathTimer=Math.max(1.55,e.deathTimer);
      }
      flights.add(b);
    }
  }
  function step(dt,now){
    const elapsed=lastStep?Math.min(.13,Math.max(0,(now-lastStep)*.001)):dt;
    lastStep=now;
    cd=Math.max(0,cd-elapsed);
    if(cast){
      const a=cast;a.seconds=playback.time(now,muted());
      if(a.seconds>=MUSIC_START&&report.opened===null)report.opened=a.seconds;
      if(a.seconds>=MUSIC_START&&!a.blasted){
        scan(a);
        for(const [key,b] of a.targets){
          if(b.kind==='enemy'&&!b.body.alive){freeEnemy(b);a.targets.delete(key);continue;}
          if(!b.stored){pull(b,a,Math.min(a.seconds,IMPACT_ON_AUDIO),ground);follow(b);}
        }
        if(a.seconds>=IMPACT_ON_AUDIO)blast(a);
      }
      a.frame=effectAt(a.seconds);
      if(a.seconds>=MUSIC_END){cast=null;playback.stop();}
    }
    for(const b of flights){
      advanceFlight(b,elapsed,options);
      follow(b);
      if(b.done){
        flights.delete(b);
        if(b.kind==='enemy')freeEnemy(b);
        else if(b.kind!=='prop'){
          b.body.doomHeld=false;b.body.doomStored=false;
          if(b.kind==='missile')b.body.active=false;
          else {b.body.age=Math.max(.3,b.body.age);b.body.y=ground(b.x,b.z)+.16;b.body.vy=0;}
        }
        report.landed++;
      }
    }
  }
  function cancel({reset=false}={}){
    const targets=new Set([...(cast?.targets.values()??[]),...flights]);
    cast=null;playback.stop();flights.clear();
    for(const b of targets){
      if(b.kind==='enemy'){freeEnemy(b,!b.launched);if(!b.launched)b.body.rot=b.originalRot;}
      else if(b.kind==='prop'){
        if(!b.launched||reset)registry.rehomeGravity(b.body.id);
        else {b.y=ground(b.x,b.z);b.done=true;follow(b);}
      }else if(b.kind==='missile'){b.body.active=false;b.body.doomHeld=false;b.body.doomStored=false;}
      else {b.body.doomHeld=false;b.body.doomStored=false;b.body.y=ground(b.x,b.z)+.16;}
    }
    if(reset){cd=0;report=null;}
  }
  function enemyTransform(e){
    const b=enemyBodies.get(e);
    if(!b)return null;
    // Enemy poses already include vertical lift; deform about their actual feet.
    return mul(matTRS(e.x,b.y,e.z,.14*b.tilt,0,b.tilt,b.thin,b.elong,b.thin),mat(-e.x,-b.y,-e.z));
  }
  return {shot,step,cancel,enemyTransform,hides:e=>enemyBodies.get(e)?.stored??false,get cast(){return cast;},get cd(){return cd;},
    get status(){return {cd,active:!!cast,seconds:cast?.seconds??null,orbiting:cast?.blasted?0:cast?.targets.size??0,stored:cast&&!cast.blasted?[...cast.targets.values()].filter(b=>b.stored).length:0,flying:flights.size,report,audio:playback.mode};}};
}
