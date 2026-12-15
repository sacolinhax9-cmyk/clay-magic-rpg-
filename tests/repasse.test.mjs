import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createEnxerto} from '../src/enxerto.js';
import {createEnemySystem} from '../src/enemies.js';

function arena({wall=Infinity, training=false}={}){
  const player={x:0,y:0,z:0,rot:0,jump:0,vy:0,vx:0,vz:0,invuln:0};
  const tracePath=(x,z,ax,az,length,{radius=.29}={})=>{
    const limit=(az>0&&z<wall)?Math.max(0,(wall-z-radius)/az):Infinity;
    const dist=Math.min(length,limit);
    return {x:x+ax*dist,z:z+az*dist,dist,hitObstacle:dist<length?[0,wall,radius,'wall']:null,hitWall:false};
  };
  const world={tracePath,groundHeight:()=>0,collide:(x,z,r=0)=>Math.abs(wall-z)<r?[0,wall,r,'wall']:null};
  const prog={state:{quest:{trainingDefeated:!training}},getDerivedStats:()=>({damageMult:1,cdMult:1,moveSpeedMult:1})};
  const enemySys=createEnemySystem(world,prog,{trainingActive:()=>training});
  enemySys.populateForest();
  const reserve=enemySys.enemies.splice(0);
  const spawn=(z,x=0,kind='errante')=>{
    const idx=reserve.findIndex(e=>e.kind===kind);
    const e=kind==='golem'?enemySys.spawnBoss():reserve.splice(idx,1)[0];
    assert.ok(e,'test needs known enemy template '+kind);
    Object.assign(e,{x,y:0,z,homeX:x,homeZ:z,attackCD:10,sightTimer:0,stun:0,allyTime:0});
    if(kind!=='golem')enemySys.enemies.push(e);
    return e;
  };
  const graft=createEnxerto({mesh(){return {}},draw(){}},world,enemySys,prog,{});
  const go=(dir=null)=>graft.cast('exile',player,dir);
  const step=(seconds,updateEnemies=false,damaged=()=>{})=>{
    let elapsed=0;
    while(elapsed<seconds){
      const dt=Math.min(1/60,seconds-elapsed);
      graft.update(dt,player);
      if(updateEnemies)enemySys.update(dt,player,damaged);
      elapsed+=dt;
    }
  };
  return {graft,go,step,spawn,enemySys,player};
}

test('Repasse travels before contact, charms one foe for six seconds and spends no impulse',()=>{
  const {graft,go,step,spawn,enemySys}=arena();
  const far=spawn(5.2), near=spawn(3.8), hp=near.hp;
  graft.state.energy=4;
  graft.state.reboteCharges=3;
  assert.equal(go(),true);
  assert.ok(graft.state.repasse);
  assert.equal(near.allyTime,0);
  step(1/60);
  assert.equal(near.allyTime,0);
  step(.60);
  assert.ok(Math.abs(near.allyTime-6)<.01);
  assert.equal(far.allyTime,0);
  assert.equal(near.hp,hp);
  assert.equal(near.z,3.8);
  assert.equal(graft.state.repasse,null);
  assert.equal(graft.state.energy,4);
  assert.equal(graft.state.reboteCharges,3);
  assert.equal(enemySys.enemies.length,2);
});

test('Repasse cannot turn enemies beyond a wall or a cancelled projectile',()=>{
  const blocked=arena({wall:1.5});
  const behind=blocked.spawn(4);
  blocked.go();
  blocked.step(1);
  assert.equal(behind.allyTime,0);
  const reset=arena();
  const e=reset.spawn(4);
  assert.equal(reset.go(),true);
  assert.ok(reset.graft.state.repasse);
  reset.graft.reset();
  reset.step(1);
  assert.equal(e.allyTime,0);
  assert.equal(reset.graft.state.repasse,null);
});

test('Repasse cannot convert the Golem or bypass the active training dummy',()=>{
  const bossArena=arena();
  const boss=bossArena.spawn(3,0,'golem');
  const hp=boss.hp;
  bossArena.go();
  bossArena.step(1);
  assert.equal(boss.allyTime,0);
  assert.equal(boss.hp,hp);
  assert.equal(boss.shellActive,true);
  const trainingArena=arena({training:true});
  const trainer=trainingArena.spawn(3,0,'training');
  trainingArena.go();
  trainingArena.step(1);
  assert.equal(trainer.allyTime,0);
});

test('an allied enemy hits hostiles instead of the player, then expires',()=>{
  const {go,step,spawn}=arena();
  const ally=spawn(3,0,'rachado'), hostile=spawn(4.35,0.3);
  assert.equal(go(),true);
  step(.5);
  assert.ok(ally.allyTime>0);
  hostile.stun=99;
  ally.attackCD=0;
  let hitsOnPlayer=0;
  step(2,true,()=>{hitsOnPlayer++;});
  assert.equal(hitsOnPlayer,0);
  assert.ok(hostile.hp<hostile.maxHp,'a converted caster should attack its nearest hostile foe');
  assert.ok(ally.allyTime>0);
  step(4.1,true);
  assert.equal(ally.allyTime,0);
});

test('conversion cancels the former hostile attack and already-launched projectile',()=>{
  const {go,step,spawn,enemySys}=arena();
  const ally=spawn(3,0,'rachado'), hostile=spawn(9,1);
  let staleTelegraph=0;
  enemySys.telegraphs.push({owner:ally,t:0,duration:0.01,onTrigger(){staleTelegraph++;}});
  Object.assign(enemySys.projectiles[0],{owner:ally,active:true,x:0,y:.9,z:.8,vx:0,vz:-4,life:1});
  Object.assign(enemySys.projectiles[1],{owner:hostile,active:true,x:5,y:1,z:5,vx:0,vz:.05,life:1});
  assert.equal(go(),true);
  step(.5);
  assert.ok(ally.allyTime>0);
  assert.equal(enemySys.projectiles[0].active,false);
  assert.equal(enemySys.projectiles[1].active,true);
  assert.equal(enemySys.telegraphs.length,0);
  const hp=ally.hp;
  assert.equal(enemySys.applyDamage(ally,8),0);
  assert.equal(ally.hp,hp);
  step(.05,true);
  assert.equal(staleTelegraph,0);
});
