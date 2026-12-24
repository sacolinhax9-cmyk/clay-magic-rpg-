import {bossOpeningActive,tickBossOpening,resetBossOpening,extendBossOpening} from './boss-opening-v6.mjs';
import {startV6BossReaction,tickV6BossReaction,clearV6BossReaction,v6StrongStunDuration} from './boss-hit-v6.mjs?v=22';
import {SLIME_HP,SLIME_DAMAGE,SLIME_COIN,slimeSpawns,slimeInsideForest,advanceSlime,cancelSlimeHop,SLIME_HOP,SLIME_LAUNCH,SLIME_LAND} from './slime-enemy.mjs?v=duelo3';
import {valeEncounterLimit,valeEncounterSpawn} from './vale-encounters.js?v=vale10';
import {valeHome} from './vale-layout.js?v=pizza02';
import { updateFamilyCast, tryFamilyCast } from './family-attacks.js?v=duelo3';
import { faceWarning,cue,idleCue,canDamage,startMobCadence,finishMobCadence,resetCombatCadence,nearbyThreat,lungeSpec,castSpec } from './combat-cadence.mjs?v=duelo3';
import { beginBossCombat,advanceBossCombat,clearBossCombat } from './boss-cadence.mjs?v=21';
import { TAU, mix } from './math.js';
import { H, PORTAL_POS, WORLD_LIMIT } from './world.js?v=vale-vivo3';
import { REGIONS, getOuterBiomes } from './overworld.js?v=vale-vivo2-fix1';
import { sfx } from './audio.js';
import { createArenaTitanAI, TITAN_LEASH } from './arena-titan-ai.js?v=duelo3';

const PROJ_POOL_SIZE = 64;
const DROP_POOL_SIZE = 42;

export const ENEMY_TEMPLATES = {
  slime:{kind:'slime',name:'Slime',meshKey:'slime',animStyle:0,maxHp:SLIME_HP,
    scale:.85,radius:.81,speed:2.2,aggroRange:8.1,attackRange:2.4,
    damage:SLIME_DAMAGE,clayDrop:SLIME_COIN,tint:[1,1,1],tintAmt:0,respawnTime:25},
  training: {
    kind: 'training',
    name: 'Mago de Treino',
    meshKey: 'magoTreino',
    animStyle: 3,
    maxHp: 110,
    scale: 1.56,
    radius: 0.52,
    speed: 1.65,
    aggroRange: 9.5,
    attackRange: 7.5,
    preferredRange: 5.5,
    damage: 10,
    clayDrop: 18,
    tint: [1, 1, 1],
    tintAmt: 0,
    respawnTime: 0,
  },
  errante: {
    kind: 'errante',
    name: 'Moldado Errante',
    meshKey: 'errante',
    animStyle: 2,
    maxHp: 95,
    scale: 1.36,
    radius: 0.55,
    speed: 2.35,
    aggroRange: 9.0,
    attackRange: 2.35,
    damage: 14,
    clayDrop: 12,
    tint: [0.55, 0.36, 0.28],
    tintAmt: 0.04,
    respawnTime: 26,
  },
  rachado: {
    kind: 'rachado',
    name: 'Mago Rachado',
    meshKey: 'magoRachado',
    animStyle: 3,
    maxHp: 85,
    scale: 1.60,
    radius: 0.5,
    speed: 1.9,
    aggroRange: 10.5,
    attackRange: 8.6,
    preferredRange: 6.2,
    damage: 16,
    clayDrop: 15,
    tint: [0.6, 0.35, 0.8],
    tintAmt: 0.03,
    respawnTime: 30,
  },
  golem: {
    kind: 'golem',
    name: 'Golem de Terracota',
    meshKey: 'golem',
    animStyle: 4,
    isBoss: true,
    maxHp: 460,
    scale: 2.88,
    radius: 1.15,
    speed: 1.85,
    aggroRange: 14.0,
    attackRange: 3.6,
    damage: 24,
    clayDrop: 60,
    tint: [0.95, 0.45, 0.22],
    tintAmt: 0.04,
    respawnTime: 0,
  },
};

export function createEnemySystem(world, progression, callbacks) {
  const enemies = [];
  let nextId = 1;

  const projectiles = Array.from({ length: PROJ_POOL_SIZE }, () => ({
    active: false,
    x: 0, y: 0, z: 0,
    vx: 0, vz: 0,
    r: 0.24,
    damage: 12,
    life: 0,
    maxLife: 3.2,
    color: [0.85, 0.42, 1.0],
  }));

  const clayDrops = Array.from({ length: DROP_POOL_SIZE }, () => ({
    active: false,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    amount: 5,
    age: 0,
  }));

  const telegraphs = [];
  const titan = createArenaTitanAI(world,{walk,tryStep,telegraphs,callbacks:{...callbacks,titanCanAttack:(e,p)=>!enemies.some(o=>o!==e&&nearbyThreat(o,p))}});
  const bossContext = damagePlayer=>({
    world,H,telegraphs,fireProjectile,damagePlayer,tryStep,opening:callbacks.opening,
    onRelease:callbacks.onEnemyRelease,
    impact(x,z,r,shake,ground){
      sfx.bossSlam();callbacks.onShake?.(shake);
      if(ground)callbacks.onBossSlamFX?.(x,z,r);
    }
  });
  const segmentHit=(px,pz,ax,az,bx,bz,r)=>{
    const dx=bx-ax,dz=bz-az,ll=dx*dx+dz*dz;
    const t=ll?Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/ll)):0;
    return Math.hypot(px-ax-dx*t,pz-az-dz*t)<r;
  };

  function spawnEnemy(kind, x, z, patrolRadius = 3.2, zone = null) {
    const tpl = ENEMY_TEMPLATES[kind];
    if(world.isVale&&zone?.territoryRadius)({x,z}=valeEncounterSpawn(world,x,z,zone,tpl.isBoss));
    else if(world.findSpawn)({x,z}=world.findSpawn(x,z,tpl.isBoss?2.2:.72));
    const e = {
      id: nextId++,
      kind: tpl.kind,
      name: tpl.name,
      meshKey: tpl.meshKey,
      animStyle: tpl.animStyle,
      isBoss: !!tpl.isBoss,
      homeX: x,
      homeZ: z,
      x,
      z,
      rot: 0,
      scale: tpl.scale,
      radius: tpl.radius,
      hp: tpl.maxHp,
      maxHp: tpl.maxHp,
      speed: tpl.speed,
      aggroRange: tpl.aggroRange,
      attackRange: tpl.attackRange,
      preferredRange: tpl.preferredRange || 2.0,
      damage: tpl.damage,
      clayDrop: tpl.clayDrop,
      tint: tpl.tint,
      tintAmt: tpl.tintAmt,
      respawnTime: tpl.respawnTime,
      respawnTimer: 0,
      alive: true,
      dying: false,
      deathTimer: 0,
      phase: Math.random() * TAU,
      moving: 0,
      hitFlash: 0,
      stun: 0,
      allyTime: 0,
      allyWindup: 0,
      allyTarget: null,
      cracks: 0,
      crackTimer: 0,
      // Expressive animation channels
      attackBlend: 0,
      strikeBlend: 0,
      slamSquash: 0,
      hopY: 0,
      // AI state
      aiState: 'patrol',
      aiTimer: 1.0 + Math.random() * 1.5,
      patrolRadius,
      patrolAngle: Math.random() * TAU,
      attackCD: 1.2 + Math.random() * 0.8,
      sightTimer: 0,
      blocked: false,
      detour: 0,
      lungeDirX: 0,
      lungeDirZ: 0,
      shellActive: !!tpl.isBoss,
      shellBrokenTimer: 0,
      bossAttackIndex: 0,
      combatMove:null,combatPhase:'idle',combatProgress:0,comboStep:0,comboLength:1,
      bossCombat:null,mobComboTTL:0,mobComboPending:0,
    };
    enemies.push(e);
    return e;
  }

  const home=(x,z)=>world.isVale?valeHome(x,z):{x,z};
  const trainingSpot=home(0,-4.6);
  const storyBossSpot={x:PORTAL_POS.x,z:PORTAL_POS.z+2.6};
  function populateForest() {
    enemies.length = 0;
    telegraphs.length = 0;
    for (const pr of projectiles) pr.active = false;
    for (const d of clayDrops) d.active = false;
    if (!callbacks.duelKey && !progression.state.quest.trainingDefeated) {
      spawnEnemy('training', trainingSpot.x, trainingSpot.z, 1.4);
    }
    const ruins=REGIONS.ruins;
    if(!world.isVale){
      const woods=REGIONS.woods;
      const regional=(kind,x,z,zone)=>{
        const e=spawnEnemy(kind,x,z,1.05);e.zone=zone;return e;
      };
      regional('errante',-27.8,3.5,woods);
      regional('errante',-28.6,6.4,woods);
      const runner=regional('errante',-25.8,7.2,woods);
      runner.rusher=true;runner.name='Moldado Investidor';runner.speed=3.12;
      runner.attackRange=4.25;runner.aggroRange=9.4;runner.tint=[.91,.55,.29];runner.tintAmt=.34;
      regional('errante',-24.4,4.0,woods);
      const flank=regional('errante',-27.8,8.8,woods);
      flank.name='Sentinela do Bosque';flank.flank=1;
      regional('rachado',27,-6.3,ruins);
      regional('rachado',28.3,-2.5,ruins);
      regional('rachado',24.1,-4.5,ruins);
    }

    // Isolated low-level slimes in plantable Bosque Dourado; no old encounters moved.
    if(!callbacks.duelKey && world.isVale && callbacks.slimeAvailable?.()!==false){
      for(const p of slimeSpawns(world)){
        const e=spawnEnemy('slime',p.x,p.z,3.2);
        if(!slimeInsideForest(e.x,e.z)){enemies.pop();continue}
        e.zone={x:e.homeX,z:e.homeZ,r:12,tier:'woodland'};
        e.slimeT=0;e.slimeWait=.58+(e.id%5)*.28;e.slimeHopping=false;
      }
    }
    // Every active family spawns from its own district, including the Mage Ruins.
    for (const biome of (world.isVale ? [ruins,...getOuterBiomes()] : getOuterBiomes())) {
      if (!Array.isArray(biome.encounters)) continue;
      for (const enc of biome.encounters) {
        if(callbacks.duelKey&&(!enc.isBiomeBoss||(enc.meshKey==='golem'?'colosso':enc.meshKey)!==callbacks.duelKey))continue;
        const e = spawnEnemy(enc.kind, enc.x, enc.z, enc.patrolRadius ?? (enc.isBiomeBoss ? 3.4 : 4.6), biome);
        e.zone = biome;
        if (enc.meshKey) e.meshKey = enc.meshKey;
        if (enc.name) e.name = enc.name;
        if (enc.tint) e.tint = enc.tint;
        if (enc.tintAmt !== undefined) e.tintAmt = enc.tintAmt;
        if (enc.maxHp) {
          e.maxHp = enc.maxHp;
          e.hp = enc.maxHp;
        }
        if (enc.damage) e.damage = enc.damage;
        if (enc.speed) e.speed = enc.speed;
        if (enc.scale) e.scale = enc.scale;
        if (enc.flank) e.flank = enc.flank;
        if (enc.multiShot) e.multiShot = enc.multiShot;
        e.aggroRange = enc.aggroRange ?? (enc.isBiomeBoss ? 22.0 : 17.5);
        if (enc.kind === 'rachado') e.attackRange = enc.attackRange ?? 12.2;
        if (enc.rusher) {
          e.rusher = true;
          e.attackRange = 4.9;
        }
        if (enc.clayDrop !== undefined) e.clayDrop = enc.clayDrop;
        if (enc.xpReward !== undefined) e.xpReward = enc.xpReward;
        if (enc.isBiomeBoss) {
          e.biomeBoss = true;
          if(callbacks.duelKey)e.attackCD=1.7;
          e.isBoss = true;
          e.shellActive = true;
          e.enragedNoticed = false;
          e.respawnTime = 48;
          e.xpReward = enc.xpReward || 180;
        }
      }
    }
  }

  function spawnArenaGolem() {
    let e=enemies.find(e=>e.farmGolem);
    if(e?.alive)return e;
    if(e)enemies.splice(enemies.indexOf(e),1);
    e=spawnEnemy('golem',REGIONS.arena.x,REGIONS.arena.z-1.55,0);
    Object.assign(e,{zone:REGIONS.arena,farmGolem:true,titanEngaged:true,clayDrop:0,aiState:'chase',attackCD:1.8});
    return e;
  }
  function cancelArenaGolem() {
    const e=enemies.find(e=>e.farmGolem&&e.alive);
    if(!e)return;
    interrupt(e,0);
    for(const p of projectiles)if(p.owner===e)p.active=false;
    enemies.splice(enemies.indexOf(e),1);
  }

  function spawnBoss() {
    const existing = enemies.find((e) => e.isBoss && !e.farmGolem && !e.biomeBoss && e.alive);
    if (existing) return existing;
    const old = enemies.find((e) => e.isBoss && !e.farmGolem && !e.biomeBoss);
    if (old) {
      Object.assign(old, {
        ...storyBossSpot,
        hp: old.maxHp,
        alive: true,
        dying: false,
        deathTimer: 0,
        stun: 0,
        cracks: 0,
        shellActive: true,
        shellBrokenTimer: 0,
        aiState: 'chase',
        attackCD: 1.8,
        hitFlash: 0,
        attackBlend: 0,
        strikeBlend: 0,
        slamSquash: 0,
      });
      return old;
    }
    return spawnEnemy('golem', storyBossSpot.x, storyBossSpot.z, 2.0);
  }

  function spawnTrainingDummy() {
    const existing = enemies.find((e) => e.kind === 'training');
    if (existing) {
      Object.assign(existing, {
        ...trainingSpot, hp: existing.maxHp, alive: true, dying: false, deathTimer: 0,
        stun: 0, cracks: 0, hitFlash: 0, aiState: 'patrol', attackCD: 1.5,
      });
      return existing;
    }
    return spawnEnemy('training', trainingSpot.x, trainingSpot.z, 1.4);
  }

  function fireProjectile(x, y, z, dx, dz, speed, damage, color, radius = 0.25, owner = null) {
    const p = projectiles.find((pr) => !pr.active);
    if (!p) return;
    const len = Math.hypot(dx, dz) || 1;
    p.active = true;
    p.owner = owner;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = (dx / len) * speed;
    p.vz = (dz / len) * speed;
    p.r = radius;
    p.damage = damage;
    p.life = 0;
    p.maxLife = 3.4;
    p.color = color;
  }



  function breakBossShell(enemy, reasonLabel) {
    if (!enemy.isBoss || !enemy.shellActive) return false;
    enemy.shellActive = false;
    enemy.shellBrokenTimer = 9.0;
    interrupt(enemy,2.2);
    enemy.slamSquash = 0.38;
    sfx.shellBreak();
    callbacks.onFloatingText?.(enemy.x, H(enemy.x, enemy.z) + 3.2, enemy.z, 'CASCA QUEBRADA!', '#ffd86b');
    callbacks.onNotice?.(`Casca do Golem quebrada (${reasonLabel})! Ataque agora!`);
    callbacks.onShake?.(0.32);
    return true;
  }

  // Taking the impulse cancels the prepared attack, including a delayed ground slam.
  function interrupt(enemy, seconds) {
    const attacking = enemy.aiState === 'windup' || enemy.aiState === 'lunge'||!!enemy.bossCombat||!!enemy.familyCast;
    if(enemy.bossCombat)clearBossCombat(enemy,telegraphs);
    resetCombatCadence(enemy);enemy.familyRecovery=0;
    if(enemy.kind==='slime')cancelSlimeHop(enemy);
    if (attacking) {
      enemy.familyCast = null;
      enemy.aiState = 'chase';
      enemy.attackCD = Math.max(enemy.attackCD, seconds + 0.45);
      enemy.aiTimer = 0;
    }
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      if (telegraphs[i].owner === enemy) telegraphs.splice(i, 1);
    }
    if (enemy.farmGolem) titan.clear(enemy);
    enemy.stun = Math.max(enemy.stun, seconds);
    return attacking;
  }

  function applyDamage(enemy, rawAmount, opts = {}) {
    if (!enemy || !enemy.alive || (enemy.doomHeld&&!opts.allowDoom) || enemy.allyTime > 0 || (enemy.farmGolem && (enemy.titanReturning || (!enemy.titanEngaged&&!opts.allowDoom)))) return 0;
    // Unarmed hits can only pass a boss's guard during its announced opening.
    if(enemy.isBoss&&opts.directMelee&&!bossOpeningActive(enemy)){
      callbacks.onFloatingText?.(enemy.x,H(enemy.x,enemy.z)+enemy.scale*1.18,enemy.z,'DEFESA','#ded3bb');
      return 0;
    }
    let dmg = rawAmount;
    let resisted = false;
    // A direct close-range hit can interrupt a mage; sustained damage cannot.
    const counter = opts.directMelee && enemy.kind==='rachado' && !enemy.isBoss &&
      enemy.aiState==='windup' && !enemy.familyCast;
    if(counter){
      interrupt(enemy,.38);
      enemy.familyRecovery=Math.max(enemy.familyRecovery||0,.55);enemy.recoveryDuration=enemy.familyRecovery;
      callbacks.onCounter?.(enemy);
    }
    // Opening after a committed move: a small reward, shell rules still apply.
    if(enemy.isBoss&&(enemy.familyRecovery>0||enemy.combatPhase==='recovery')) dmg*=1.15;

    if (enemy.isBoss) {
      if (opts.breaksShell && enemy.shellActive) {
        breakBossShell(enemy, opts.shellReason || 'impacto');
      } else if (enemy.shellActive&&!(opts.directMelee&&bossOpeningActive(enemy))) {
        dmg *= 0.35;
        resisted = true;
      } else if(!enemy.shellActive) {
        dmg *= 1.4;
      }
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    enemy.hp = Math.max(0, enemy.hp - finalDmg);
    enemy.hitFlash = 0.45;
    if(opts.punchV6&&enemy.hp>0){
      const {index,strong,power=0}=opts.punchV6;
      if(enemy.isBoss){
        if(strong){const stun=v6StrongStunDuration(power);extendBossOpening(enemy,stun);interrupt(enemy,stun);}
        startV6BossReaction(enemy,index,strong,power);
      }else if(strong)interrupt(enemy,.8+Math.max(0,Math.min(1,power))*.35);
      else if(!counter)enemy.stun=Math.max(enemy.stun,.09);
    }

    if (opts.addCrack && enemy.hp > 0) {
      enemy.cracks = Math.min(3, enemy.cracks + opts.addCrack);
      enemy.crackTimer = 11.0;
    }

    const label = resisted ? `${finalDmg} (Casca)` : opts.tag ? `${finalDmg} ${opts.tag}` : `${finalDmg}`;
    const col = resisted ? '#d9a48a' : opts.color || '#fff0b3';
    callbacks.onFloatingText?.(
      enemy.x,
      H(enemy.x, enemy.z) + enemy.scale * 1.05,
      enemy.z,
      label,
      col
    );

    if (enemy.hp <= 0) {
      enemy.alive = false;resetBossOpening(enemy);clearV6BossReaction(enemy);
      if(enemy.farmGolem)titan.clear(enemy);
      enemy.familyCast = null;
      if(enemy.bossCombat)clearBossCombat(enemy,telegraphs);
      resetCombatCadence(enemy);
      enemy.dying = true;
      enemy.deathTimer = 0.56;
      enemy.cracks = 0;
      enemy.respawnTimer = enemy.respawnTime;
      if(enemy.clayDrop>0) progression.awardCoins(enemy.clayDrop);
      callbacks.onEnemyDefeated?.(enemy);
    }

    return finalDmg;
  }

  function tryStep(e, dx, dz) {
    const seal=callbacks.energyContainment?.(e);
    const x = e.x + dx*(seal?.mobility??1);
    const z = e.z + dz*(seal?.mobility??1);
    if(seal){
      const from=Math.hypot(e.x-seal.x,e.z-seal.z);
      const to=Math.hypot(x-seal.x,z-seal.z);
      // Permit movement and inward recovery; don't let the seal teleport or paralyze.
      if(to>seal.radius&&to>=from)return false;
    }
    if (Math.abs(x) > WORLD_LIMIT || Math.abs(z) > WORLD_LIMIT) return false;
    if(e.kind==='slime'&&world.isVale&&!slimeInsideForest(x,z)&&
      (slimeInsideForest(e.x,e.z)||Math.hypot(x-e.homeX,z-e.homeZ)>=Math.hypot(e.x-e.homeX,e.z-e.homeZ)))return false;
    if(e.zone){
      const limit=e.farmGolem?TITAN_LEASH.boss:world.isVale&&e.zone.territoryRadius
        ? valeEncounterLimit(e.zone,e.biomeBoss)
        : (e.zone.tier==='outer'&&!e.biomeBoss?(e.zone.domainRadius||32)-2:e.zone.r-.15);
      const d=Math.hypot(x-e.zone.x,z-e.zone.z);
      // Let an enemy displaced by a power take only inward steps until home.
      const willReturn=(world.isVale&&e.zone.territoryRadius)||(e.farmGolem&&e.titanReturning);
      if(d>limit && (!willReturn||d>=Math.hypot(e.x-e.zone.x,e.z-e.zone.z)))return false;
    }
    const obstacle = world.collide(x, z, e.radius * (e.isBoss ? 0.6 : 0.75),e.zone?H(x,z):0);
    if (obstacle) {
      // A pull can leave the enemy partly inside a trunk. Allow only outward steps.
      if (!Array.isArray(obstacle)) return false;
      const [ox, oz] = obstacle;
      if (Math.hypot(x - ox, z - oz) <= Math.hypot(e.x - ox, e.z - oz)) return false;
    }
    e.x = x;
    e.z = z;
    return true;
  }

  // Try progressively wider angles without increasing the length of the stride.
  // Favor the previous turn on ties to avoid pacing between adjacent obstacles.
  function walk(e, dx, dz, step) {
    const angle = Math.atan2(dx, dz);
    if (tryStep(e, Math.sin(angle) * step, Math.cos(angle) * step)) return true;
    const turn = e.detour || (e.id % 2 ? 1 : -1);
    for (let i = 1; i <= 4; i++) {
      for (const sign of [turn, -turn]) {
        const a = angle + sign * i * Math.PI / 6;
        if (tryStep(e, Math.sin(a) * step, Math.cos(a) * step)) {
          e.detour = sign;
          return true;
        }
      }
    }
    return false;
  }

  // Push apart overlapping bodies gradually. Never displace a telegraphed or rooted enemy.
  function separate(e, player, dt) {
    let sx = 0, sz = 0;
    function repel(other, radius) {
      const dx = e.x - other.x, dz = e.z - other.z;
      const d = Math.hypot(dx, dz);
      const overlap = e.radius + radius - d;
      if (overlap <= 0) return;
      sx += (d ? dx / d : Math.sign(e.id - (other.id ?? 0))) * overlap;
      sz += (d ? dz / d : 0) * overlap;
    }
    if (player.jump < 0.75) repel(player, 0.29);
    for (const other of enemies) {
      if (other !== e && other.alive) repel(other, other.radius);
    }
    const len = Math.hypot(sx, sz);
    if (len < 0.001) return;
    const factor = Math.min(0.5, dt * 2.8 / len);
    tryStep(e, sx * factor, sz * factor);
  }

  function charm(enemy, seconds) {
    if (!enemy?.alive || enemy.isBoss || (enemy.kind==='training' && callbacks.trainingActive?.())) return false;
    interrupt(enemy,0);
    enemy.allyTime=seconds;
    enemy.allyWindup=0;
    enemy.allyTarget=null;
    enemy.aiState='chase';
    enemy.attackCD=.18;
    enemy.stun=0;
    for (const pr of projectiles) if (pr.owner===enemy) pr.active=false;
    return true;
  }

  function canAllyStrike(e, target) {
    if(!target?.alive || target.allyTime>0 || Math.abs(H(e.x,e.z)-H(target.x,target.z))>.65) return false;
    const dx=target.x-e.x,dz=target.z-e.z,d=Math.hypot(dx,dz);
    if(d>e.radius+target.radius+.82)return false;
    if(d<.08)return true;
    const path=world.tracePath(e.x,e.z,dx/d,dz/d,d,{radius:.10,curY:H(e.x,e.z)});
    return !(path.hitObstacle||path.hitWall);
  }

  function updateAlly(e, player, dt) {
    separate(e,player,dt);
    if (e.allyWindup>0) {
      e.allyWindup-=dt;
      e.moving=mix(e.moving,0,Math.min(1,dt*10));
      e.phase+=dt*5;
      if (e.allyWindup<=0) {
        if (canAllyStrike(e,e.allyTarget)) {
          applyDamage(e.allyTarget,e.damage*.8,{tag:'Aliado',color:'#aaffb2'});
          e.strikeBlend=1;
          e.slamSquash=.22;
        }
        e.aiState='chase';
        e.allyTarget=null;
        e.attackCD=1.05;
      }
      return;
    }
    let foe=null, nearest=8.5;
    for (const other of enemies) {
      if (other===e || !other.alive || other.allyTime>0 ||
          (other.kind==='training' && callbacks.trainingActive?.())) continue;
      const d=Math.hypot(other.x-e.x,other.z-e.z);
      if (d<nearest && Math.abs(H(e.x,e.z)-H(other.x,other.z))<.7) { nearest=d; foe=other; }
    }
    const goal=foe||player, dx=goal.x-e.x, dz=goal.z-e.z, d=Math.hypot(dx,dz);
    const a=Math.atan2(dx,dz);
    e.rot+=Math.atan2(Math.sin(a-e.rot),Math.cos(a-e.rot))*Math.min(1,dt*10);
    if (foe && e.attackCD<=0 && canAllyStrike(e,foe)) {
      e.allyWindup=.33;
      e.allyTarget=foe;
      e.aiState='windup';
    }
    const moved=d>(foe?e.radius+foe.radius+.42:2.2) && walk(e,dx,dz,dt*e.speed);
    e.moving=mix(e.moving,moved?.9:0,Math.min(1,dt*8));
    e.hopY=mix(e.hopY,Math.abs(Math.sin(e.phase))*.12*e.moving,Math.min(1,dt*9));
    e.phase+=dt*(moved?10:3);
  }

  function projectileWall(pr,x0,z0) {
    // Check the occupied flight segment before the shared capture callback:
    // a long frame cannot move a family shot through a wall into Dobra.
    const dx=pr.x-x0,dz=pr.z-z0;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
    for(let i=1;i<=n;i++){
      const t=i/n;
      if(world.collide(x0+dx*t,z0+dz*t,pr.r*.6))return true;
    }
    return false;
  }

  function update(dt, player, damagePlayer) {
    dt=Math.min(.10,Math.max(0,dt));
    const ctx=bossContext(damagePlayer);
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      const tg = telegraphs[i];
      tg.t += dt;
      if (tg.arenaSlam) tg.owner.farmSlamRemaining = Math.max(0,tg.duration-tg.t);
      if (tg.t >= tg.duration) {
        if (tg.onTrigger && tg.owner.alive && !(tg.owner.allyTime>0) && tg.owner.stun <= 0 && !tg.owner.darkBladePin && !tg.owner.gravityHeld && !tg.owner.doomHeld) {
          if (!tg.arenaSlam || titan.valid(tg.owner,player)) tg.onTrigger(damagePlayer);
        }
        if (tg.arenaSlam) tg.owner.farmSlamRemaining = null;
        telegraphs.splice(i, 1);
      }
    }

    // Cap simultaneous special warnings around the player to keep one readable
    // dodge lane. Basic strikes/projectiles still run on their original clocks.
    let nearbySignatures=enemies.filter(e=>e.alive&&e.familyCast&&
      Math.hypot(e.x-player.x,e.z-player.z)<18).length;
    // Decay affiliations before any AI acts, independently of enemy array order.
    for (const e of enemies) {
      if (!(e.allyTime>0)) continue;
      e.allyTime=Math.max(0,e.allyTime-dt);
      if(e.allyTime===0){
        e.allyWindup=0;
        e.allyTarget=null;
        e.aiState='chase';
        e.attackCD=Math.max(.55,e.attackCD);
      }
    }
    for (const e of enemies) {
      if (e.dying) {
        e.deathTimer -= dt;
        if (e.deathTimer <= 0) {
          e.dying = false;
          e.deathTimer = 0;
        }
        continue;
      }

      if (!e.alive) {
        if (e.respawnTime > 0) {
          e.respawnTimer -= dt;
          if (e.respawnTimer <= 0) {
            e.familyCast = null;
            e.bossCombat=null;resetCombatCadence(e);
            e.familyTurn = 0;
            e.familyRecovery=0;
            e.alive = true;resetBossOpening(e);clearV6BossReaction(e);
            e.hp = e.maxHp;
            e.x = e.homeX;
            e.z = e.homeZ;
            e.visualTravel=0;e.gaitPrevX=e.x;e.gaitPrevZ=e.z;
            e.gravityHeld=false;e.doomHeld=false;e.gravityLift=0;
            e.stun = 0;
            e.cracks = 0;
            e.aiState = 'patrol';
            e.attackBlend = 0;
            e.strikeBlend = 0;
            e.slamSquash = 0;
            if(e.kind==='slime')cancelSlimeHop(e);
          }
        }
        continue;
      }

      // Measure actual previous simulation step, not a fixed render clock.
      // This drives the authored in-place stride and handles blocked/strafe/
      // retreat without inventing movement or changing combat collision.
      if(Number.isFinite(e.gaitPrevX)&&Number.isFinite(e.gaitPrevZ)){
        const dx=e.x-e.gaitPrevX,dz=e.z-e.gaitPrevZ,d=Math.hypot(dx,dz);
        if(d<2.4 && !e.gravityHeld && !e.doomHeld && !e.darkBladePin){
          e.visualTravel=(e.visualTravel||0)+d;
          if(d>.001){
            const f=dx*Math.sin(e.rot||0)+dz*Math.cos(e.rot||0),l=dx*Math.cos(e.rot||0)-dz*Math.sin(e.rot||0);
            e.gaitForward=f/d;e.gaitSide=l/d;
          }
        }
      }
      e.gaitPrevX=e.x;e.gaitPrevZ=e.z;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if(e.isBoss)tickV6BossReaction(e,dt);
      e.stun = Math.max(0, e.stun - dt);
      e.attackCD = Math.max(0, e.attackCD - dt);
      if(e.mobComboTTL>0){
        e.mobComboTTL=Math.max(0,e.mobComboTTL-dt);
        if(e.mobComboTTL===0)e.mobComboPending=0;
      }
      e.slamSquash = Math.max(0, e.slamSquash - dt * 1.8);
      if (e.farmSlamImpact > 0) e.farmSlamImpact = Math.max(0, e.farmSlamImpact - dt);
      if (e.cracks > 0) {
        e.crackTimer -= dt;
        if (e.crackTimer <= 0) e.cracks = 0;
      }
      if (e.isBoss && !e.shellActive) {
        e.shellBrokenTimer -= dt;
        if (e.shellBrokenTimer <= 0) {
          e.shellActive = true;
          callbacks.onNotice?.('A casca endureceu! Confira a dica na barra do Golem.');
        }
      }

      // Smoothly decay animation channels
      const targetAttack = e.aiState === 'windup' ? 1 : 0;
      const targetStrike = e.aiState === 'lunge' ? 1 : 0;
      e.attackBlend = mix(e.attackBlend, targetAttack, Math.min(1, dt * 8));
      e.strikeBlend = mix(e.strikeBlend, targetStrike, Math.min(1, dt * 14));

      // Advance the random opening clock only while the boss is engaged.
      // For the Titan respect arena leash before any vulnerability pause.
      let opening={open:false,started:false};
      if(e.isBoss){
        if(e.farmGolem&&!titan.valid(e,player))resetBossOpening(e);
        else opening=tickBossOpening(e,player,dt,{rng:callbacks.openingRandom??Math.random,telegraphs});
      }
      if (e.darkBladePin) {
        if(e.kind==='slime')cancelSlimeHop(e);
        if(e.bossCombat)clearBossCombat(e,telegraphs);
        e.familyCast=null;resetCombatCadence(e);
        if(e.farmGolem)titan.clear(e);
        for(let i=telegraphs.length-1;i>=0;i--)if(telegraphs[i].owner===e)telegraphs.splice(i,1);
        e.aiState='chase';e.aiTimer=0;
        e.moving = e.attackBlend = e.strikeBlend = 0;
        continue;
      }
      if(e.gravityHeld||e.doomHeld){
        if(e.kind==='slime')cancelSlimeHop(e);
        e.familyCast=null;
        if(e.bossCombat)clearBossCombat(e,telegraphs);
        if(e.farmGolem)titan.clear(e);
        resetCombatCadence(e);
        for(let i=telegraphs.length-1;i>=0;i--)if(telegraphs[i].owner===e)telegraphs.splice(i,1);
        e.aiState='chase';e.aiTimer=0;
        e.moving=0;e.attackBlend*=Math.exp(-dt*11);e.strikeBlend=0;e.phase+=dt*5.8;
        continue;
      }
      if(opening.open){
        // Brecha begins after the full committed sequence: no instant cancellation.
        e.aiState='chase';e.attackBlend=0;e.strikeBlend=0;
        e.moving=mix(e.moving,0,Math.min(1,dt*12));
        e.hopY=mix(e.hopY,0,Math.min(1,dt*12));
        e.attackCD=Math.max(e.attackCD,.20);e.phase+=dt*3;
        idleCue(e);
        if(opening.started)callbacks.onBossOpening?.(e);
        continue;
      }
      if (e.farmGolem && (e.stun<=0 || e.titanReturning || !titan.valid(e,player))) {
        titan.update(e,player,dt,damagePlayer);
        continue;
      }

      if (advanceBossCombat(e,player,dt,ctx)) continue;
      if (updateFamilyCast(e, dt, player, damagePlayer, world)) continue;
      if (e.stun > 0) {
        if(e.kind==='slime')cancelSlimeHop(e);
        if(e.farmGolem)titan.clear(e);
        resetCombatCadence(e);
        if(e.aiState==='windup'||e.aiState==='lunge'){e.aiState='chase';e.aiTimer=0;e.attackCD=Math.max(e.attackCD,e.stun+.4);}
        for(let i=telegraphs.length-1;i>=0;i--)if(telegraphs[i].owner===e)telegraphs.splice(i,1);
        e.moving = mix(e.moving, 0, Math.min(1, dt * 8));
        e.hopY = mix(e.hopY, 0, Math.min(1, dt * 10));
        e.phase += dt * 4.5;
        continue;
      }

      if (e.allyTime > 0) { updateAlly(e,player,dt);if(e.kind==='slime')e.slimeT=((e.slimeT||0)+dt)%SLIME_HOP; continue; }
      if(e.kind==='slime'){
        e.slimeGroundY=H(e.x,e.z);
        if(!e.slimeHopping&&Math.hypot(e.x-player.x,e.z-player.z)<12&&
           enemies.some(o=>o!==e&&nearbyThreat(o,player))){e.moving=0;idleCue(e);continue;}
        const was=e.slimeHopping;
        advanceSlime(e,player,dt,(o,dx,dz,step)=>{if(!o.slimeAttack)return walk(o,dx,dz,step);const moved=tryStep(o,dx*step,dz*step);if(!moved)o.slimeHit=true;return moved;},(d,x,z)=>{if(canDamage(player,.70))damagePlayer(d,x,z);});
        if(!was&&e.slimeHopping&&e.slimeAttack){
          const reach=e.slimeStride*(SLIME_LAND-SLIME_LAUNCH);
          const end=world.tracePath(e.x,e.z,e.slimeDX,e.slimeDZ,reach,{radius:e.radius});
          telegraphs.push({owner:e,x:end.x,z:end.z,r:e.radius+.6,t:e.slimeT||0,duration:SLIME_LAND});
        }
        if(e.slimeHopping&&e.slimeAttack){
          const t=e.slimeT;
          const phase=t<SLIME_LAUNCH?'windup':t<SLIME_LAND?'active':'recovery';
          const u=phase==='windup'?t/SLIME_LAUNCH:phase==='active'?(t-SLIME_LAUNCH)/(SLIME_LAND-SLIME_LAUNCH):(t-SLIME_LAND)/(SLIME_HOP-SLIME_LAND);
          cue(e,'slime-hop',phase,u,e.slimeFollow?1:0,2);
        }else idleCue(e);
        continue;
      }
      if(e.familyRecovery>0){
        e.familyRecovery=Math.max(0,e.familyRecovery-dt);
        cue(e,e.combatMove,'recovery',1-e.familyRecovery/(e.recoveryDuration||e.familyRecovery||1));
        e.moving=mix(e.moving,0,Math.min(1,dt*13));
        e.hopY=mix(e.hopY,0,Math.min(1,dt*12));
        e.phase+=dt*3;
        continue;
      }
      if(e.aiState!=='windup'&&e.aiState!=='lunge'&&e.aiState!=='training-windup'){
        if(e.mobComboPending)cue(e,e.combatMove,'idle',0,e.comboStep,e.comboLength);else idleCue(e);
      }
      if (e.aiState !== 'windup' && e.aiState !== 'lunge') separate(e, player, dt);
      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const distSq = dx * dx + dz * dz;
      // Sleep distant idle outer-biome enemies (> 66m from player) to keep frame rate silky-smooth!
      if (e.zone?.tier === 'outer' && !e.biomeBoss && e.aiState === 'patrol' && distSq > 66 * 66) {
        continue;
      }
      const dist = Math.sqrt(distSq);

      if(e.kind==='training'&&callbacks.trainingActive?.()){
        e.moving=0;
        e.rot=Math.atan2(dx,dz);
        e.hopY=mix(e.hopY,e.aiState==='training-windup'?.25:0,Math.min(1,dt*7));
        e.attackBlend=mix(e.attackBlend,e.aiState==='training-windup'?1:0,Math.min(1,dt*12));
        if(e.aiState==='training-windup'){
          e.aiTimer-=dt;
          cue(e,'training-dodge','windup',1-e.aiTimer/1.02,0,1);
          if(e.aiTimer<=0){e.aiState='chase';cue(e,'training-dodge','recovery',0,0,1);}
        }
        if(e.aiState!=='training-windup'&&e.attackCD<=0&&dist<7.3){
          const x=player.x,z=player.z,r=1.68,duration=1.02;
          e.aiState='training-windup';e.aiTimer=duration;e.attackCD=2.38;cue(e,'training-dodge','windup',0,0,1);
          telegraphs.push({owner:e,x,z,r,t:0,duration,training:true,
            onTrigger:()=>{
              if(!callbacks.trainingActive?.())return;
              const missed=Math.hypot(x-player.x,z-player.z)>r || !canDamage(player,.73) || !!callbacks.trainingDodgeProtected?.();
              e.strikeBlend=1;
              if(missed)callbacks.onTrainingDodge?.();
              else damagePlayer(5,x,z);
            }
          });
        }
        e.phase+=dt*4;
        continue;
      }
      if(e.aiState==='training-windup')e.aiState='chase';

      if (e.aiState === 'windup') {
        const aim=e.kind==='errante'?Math.atan2(e.lungeDirX,e.lungeDirZ):(e.castAngle??Math.atan2(dx,dz));
        e.moving = 0.25;
        e.aiTimer -= dt;
        cue(e,e.combatMove|| (e.kind==='errante'?'lunge':'cast'),'windup',1-e.aiTimer/(e.windupDuration||1));
        e.rot=faceWarning(e.turnFrom??aim,aim,e.combatProgress);
        // Expressive telegraph lift
        if (e.kind === 'rachado' || e.kind === 'training') {
          e.hopY = mix(e.hopY, .13*Math.sin(Math.PI*e.combatProgress), Math.min(1, dt * 14));
        } else if (e.isBoss) {
          e.hopY = mix(e.hopY, 0.35, Math.min(1, dt * 4));
        }
        if (e.aiTimer <= 0) {
          if (e.kind === 'errante') {
            e.aiState = 'lunge';
            e.aiTimer = (e.committedLunge||lungeSpec(e)).duration;
            e.lungeDuration=e.aiTimer;e.lungeHit=false;
            cue(e,'lunge','active',0);
            e.hopY = 0;
          } else if (e.kind === 'rachado' || e.kind === 'training') {
            const outerMob = e.zone?.tier === 'outer';
            const spec=castSpec(e);
            const spd=spec.speed;
            const shots = e.multiShot || 1;
            const baseAng = e.castAngle??Math.atan2(dx,dz);
            const spread=spec.spread;
            const col = e.kind === 'training' ? [0.76, 0.65, 1.0] : (e.tintAmt > 0.35 ? e.tint : [0.95, 0.38, 1.0]);
            for (let s = 0; s < shots; s++) {
              const a = baseAng + (s - (shots - 1) / 2) * spread;
              fireProjectile(e.x, H(e.x, e.z) + 1.2, e.z, Math.sin(a), Math.cos(a), spd, e.damage, col, 0.26, e);
            }
            e.strikeBlend = 1.0;
            e.aiState = 'chase';
            finishMobCadence(e,'cast');
            cue(e,'cast','active',0);e.strikeBlend=1;
            callbacks.onEnemyRelease?.(e,baseAng);
          } else if (e.isBoss) {
            e.slamSquash = 0.42;
            e.hopY = 0;
            e.aiState = 'chase';
          }
        }
        e.phase += dt * 13;
        continue;
      }

      if (e.aiState === 'lunge') {
        const oldX=e.x,oldZ=e.z;
        e.aiTimer -= dt;
        e.hopY = Math.sin(Math.max(0,e.aiTimer/(e.lungeDuration||.34))*Math.PI)*(e.meshKey==='ourico'?.36:.105);
        cue(e,'lunge','active',1-e.aiTimer/(e.lungeDuration||.34));
        const outerMob = e.zone?.tier === 'outer';
        const step = Math.min(dt,Math.max(0,e.aiTimer+dt))*(e.committedLunge||lungeSpec(e)).speed;
        if (!tryStep(e, e.lungeDirX * step, e.lungeDirZ * step)) e.aiTimer=0;
        if(!e.lungeHit&&segmentHit(player.x,player.z,oldX,oldZ,e.x,e.z,e.radius+.65)){
          e.lungeHit=true;
          if(canDamage(player,.75))damagePlayer(e.damage,e.x,e.z);
          e.aiTimer=0;e.slamSquash=.28;
        }
        if(e.aiTimer<=0){
          e.slamSquash=Math.max(e.slamSquash,.22);e.hopY=0;e.aiState='chase';
          finishMobCadence(e,'lunge');cue(e,'lunge','active',1);e.moving=0;
        }else e.moving=1;
        e.phase+=dt*18;
        continue;
      }

      // Return hop smoothly to grounded stride bounce
      const strideHop =
        e.kind === 'errante'
          ? Math.abs(Math.sin(e.phase)) * 0.14 * e.moving
          : e.isBoss
          ? Math.abs(Math.sin(e.phase)) * 0.11 * e.moving
          : Math.sin(e.phase * 0.75) * 0.05 + 0.06;
      e.hopY = mix(e.hopY, strideHop, Math.min(1, dt * 9));

      const homeDist = Math.hypot(e.x - e.homeX, e.z - e.homeZ);
      const outerMob = e.zone?.tier === 'outer' && !e.biomeBoss;
      const zoneAggroLimit = e.zone
        ? world.isVale && e.zone.territoryRadius
          ? (e.biomeBoss ? e.zone.r + 4.5 : e.zone.territoryRadius)
          : outerMob
          ? (e.zone.domainRadius || 48)
          : e.zone.r + (e.biomeBoss ? 4.5 : 0.5)
        : Infinity;
      const engaged = dist < e.aggroRange && (e.isBoss || homeDist < (outerMob ? 24.0 : 12.5)) &&
        (!e.zone || Math.hypot(player.x - e.zone.x, player.z - e.zone.z) < zoneAggroLimit);

      if (!engaged) {
        resetCombatCadence(e);
        e.aiState = 'patrol';
        e.sightTimer = 0;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.patrolAngle += 1.4 + Math.random() * 2.1;
          e.aiTimer = 2.4 + Math.random() * 2.2;
        }
        const tx = e.homeX + Math.cos(e.patrolAngle) * e.patrolRadius;
        const tz = e.homeZ + Math.sin(e.patrolAngle) * e.patrolRadius;
        const pdx = tx - e.x;
        const pdz = tz - e.z;
        const pd = Math.hypot(pdx, pdz);
        if (pd > 0.35) {
          const step = dt * e.speed * 0.55;
          const moved = walk(e, pdx, pdz, step);
          const targetRot = Math.atan2(pdx, pdz);
          e.rot += Math.atan2(Math.sin(targetRot - e.rot), Math.cos(targetRot - e.rot)) * Math.min(1, dt * 8);
          e.moving = mix(e.moving, moved ? 0.55 : 0, Math.min(1, dt * 8));
          e.phase += dt * 7;
        } else {
          e.moving = mix(e.moving, 0, Math.min(1, dt * 6));
          e.phase += dt * 2.4;
        }
        continue;
      }

      const targetRot = Math.atan2(dx, dz);
      e.rot += Math.atan2(Math.sin(targetRot - e.rot), Math.cos(targetRot - e.rot)) * Math.min(1, dt * 10);
      e.aiState = 'chase';

      // Reposition instead of repeatedly attacking into a tree or pillar.
      e.sightTimer -= dt;
      if (!e.isBoss && dist <= e.attackRange && e.sightTimer <= 0) {
        e.sightTimer = 0.16;
        e.blocked = dist > 0.2 && !!world.tracePath(
          e.x, e.z, dx / dist, dz / dist, dist - 0.2, { radius: e.kind === 'errante' ? 0.26 : 0.15 }
        ).hitObstacle;
      }

      const canStartAttack=e.attackCD<=0 && dist<=(e.isBoss?Math.min(13,e.aggroRange||13):e.attackRange);
      const pressured=canStartAttack && dist<18 && enemies.some(o=>o!==e && nearbyThreat(o,player));
      if (!e.biomeBoss && !pressured && nearbySignatures < 1 && !e.mobComboPending && tryFamilyCast(e, player, world)) {
        nearbySignatures++;
        continue;
      }
      if (e.kind === 'errante') {
        if (!pressured && !e.blocked && dist <= e.attackRange && e.attackCD <= 0) {
          e.aiState = 'windup';
          e.turnFrom=e.rot;
          e.aiTimer = startMobCadence(e,'lunge');
          e.lungeDirX=dx/Math.max(.01,dist);
          e.lungeDirZ=dz/Math.max(.01,dist);
          e.committedLunge=lungeSpec(e);
          const reach=e.committedLunge.duration*e.committedLunge.speed;
          const end=world.tracePath(e.x,e.z,e.lungeDirX,e.lungeDirZ,reach,{radius:e.radius});
          const distance=Math.hypot(end.x-e.x,end.z-e.z);
          telegraphs.push({
            owner:e,x:(e.x+end.x)*.5,z:(e.z+end.z)*.5,
            r:e.radius+.65,length:distance,angle:Math.atan2(e.lungeDirX,e.lungeDirZ),
            t:0,duration:e.aiTimer,
          });
        } else if (e.blocked || dist > 1.4) {
          const flank=e.flank&&dist>2.6&&!e.mobComboPending?Math.min(1,dist/6)*.64:0;
          const moved = walk(e, dx+dz*flank, dz-dx*flank, dt * e.speed * (e.mobComboPending?1.47:1));
          e.moving = mix(e.moving, moved ? 0.95 : 0, Math.min(1, dt * 8));
          e.phase += dt * 11;
        } else {
          e.moving = mix(e.moving, 0, Math.min(1, dt * 8));
          e.phase += dt * 2.4;
        }
      } else if (e.kind === 'rachado' || e.kind === 'training') {
        if (e.blocked || dist > e.preferredRange + 1.5) {
          const moved = walk(e, dx, dz, dt * e.speed);
          e.moving = mix(e.moving, moved ? 0.8 : 0, Math.min(1, dt * 8));
        } else if (dist < e.preferredRange - 1.4 && (!e.zone||Math.hypot(e.x-e.zone.x,e.z-e.zone.z)<e.zone.r-.6)) {
          const moved = walk(e, -dx, -dz, dt * e.speed * 0.8);
          e.moving = mix(e.moving, moved ? 0.7 : 0, Math.min(1, dt * 8));
        } else {
          const side=e.id%2?1:-1;
          const moved=dist>.4 && walk(e,side*dz,-side*dx,dt*e.speed*.43);
          e.moving=mix(e.moving,moved?.58:.12,Math.min(1,dt*8));
        }
        e.phase += dt * (e.moving > 0.3 ? 8.5 : 3.2);

        if (!pressured && !e.blocked && dist <= e.attackRange && e.attackCD <= 0) {
          e.aiState = 'windup';
          e.turnFrom=e.rot;
          e.aiTimer = startMobCadence(e,'cast');
          e.castAngle=Math.atan2(dx,dz);
          const shots=e.multiShot||1, spread=castSpec(e).spread;
          for(let k=0;k<shots;k++){
            const angle=e.castAngle+(k-(shots-1)/2)*spread;
            const end=world.tracePath(e.x,e.z,Math.sin(angle),Math.cos(angle),Math.min(9,e.attackRange),{radius:.13});
            telegraphs.push({owner:e,x:(e.x+end.x)*.5,z:(e.z+end.z)*.5,
              r:.39,length:Math.hypot(end.x-e.x,end.z-e.z),angle,t:0,duration:e.aiTimer,arcane:true});
          }
        }
      } else if (e.isBoss) {
        const phase2 = e.hp <= e.maxHp * 0.5;
        if (phase2 && e.biomeBoss && !e.enragedNoticed) {
          e.enragedNoticed = true;
          callbacks.onShake?.(0.35);
          callbacks.onNotice?.(`⚡ ${e.name} entrou em FÚRIA!`, 3200);
        }
        if(!pressured&&canStartAttack&&beginBossCombat(e,player,ctx)){
          continue;
        } else if (dist > 2.6) {
          const step = dt * (phase2 ? e.speed * (e.biomeBoss ? 1.38 : 1.25) : e.speed);
          const moved = walk(e, dx, dz, step);
          e.moving = mix(e.moving, moved ? 0.9 : 0, Math.min(1, dt * 8));
          e.phase += dt * 7.5;
        } else {
          e.moving = mix(e.moving, 0, Math.min(1, dt * 8));
          e.phase += dt * 2.4;
        }
      }
    }

    for (const pr of projectiles) {
      if (!pr.active||pr.doomHeld) continue;
      const previousX=pr.x, previousZ=pr.z;
      pr.life += dt;
      pr.x += pr.vx * dt;
      pr.z += pr.vz * dt;
      if (
        pr.life >= pr.maxLife ||
        (pr.owner?.zone && Math.hypot(pr.x-pr.owner.zone.x,pr.z-pr.owner.zone.z)>pr.owner.zone.r+.8) ||
        Math.abs(pr.x) > WORLD_LIMIT ||
        Math.abs(pr.z) > WORLD_LIMIT ||
        projectileWall(pr,previousX,previousZ)
      ) {
        pr.active = false;
        continue;
      }
      if(callbacks.onProjectileFlight?.(pr,player,previousX,previousZ))continue;
      if (segmentHit(player.x,player.z,previousX,previousZ,pr.x,pr.z,pr.r+.45) && (player.jump||0)<1.15) {
        if(canDamage(player,1.15))damagePlayer(pr.damage,pr.x,pr.z);
        pr.active = false;
      }
    }


  }

  return {
    enemies,
    projectiles,
    clayDrops,
    telegraphs,
    titanAttacks:titan.attacks,
    populateForest,
    spawnBoss,
    spawnArenaGolem,
    cancelArenaGolem,
    spawnTrainingDummy,
    applyDamage,
    interrupt,
    charm,
    breakBossShell,
    update,
  };
}
