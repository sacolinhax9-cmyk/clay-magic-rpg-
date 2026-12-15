import { TAU, clamp, mix } from './math.js';
import { H, PORTAL_POS, WORLD_LIMIT } from './world.js';
import { sfx } from './audio.js';

const PROJ_POOL_SIZE = 32;
const DROP_POOL_SIZE = 28;

export const ENEMY_TEMPLATES = {
  training: {
    kind: 'training',
    name: 'Mago de Treino',
    meshKey: 'magoRachado',
    maxHp: 110,
    scale: 1.55,
    radius: 0.52,
    speed: 1.65,
    aggroRange: 9.5,
    attackRange: 7.5,
    preferredRange: 5.5,
    damage: 10,
    clayDrop: 18,
    tint: [0.82, 0.78, 0.96],
    tintAmt: 0.28,
    respawnTime: 0,
  },
  errante: {
    kind: 'errante',
    name: 'Moldado Errante',
    meshKey: 'errante',
    maxHp: 95,
    scale: 1.32,
    radius: 0.55,
    speed: 2.35,
    aggroRange: 9.0,
    attackRange: 2.3,
    damage: 14,
    clayDrop: 12,
    tint: [0.55, 0.36, 0.28],
    tintAmt: 0.08,
    respawnTime: 26,
  },
  rachado: {
    kind: 'rachado',
    name: 'Mago Rachado',
    meshKey: 'magoRachado',
    maxHp: 85,
    scale: 1.58,
    radius: 0.5,
    speed: 1.9,
    aggroRange: 10.5,
    attackRange: 8.6,
    preferredRange: 6.2,
    damage: 16,
    clayDrop: 15,
    tint: [0.6, 0.35, 0.8],
    tintAmt: 0.05,
    respawnTime: 30,
  },
  golem: {
    kind: 'golem',
    name: 'Golem de Terracota',
    meshKey: 'golem',
    isBoss: true,
    maxHp: 460,
    scale: 2.85,
    radius: 1.15,
    speed: 1.85,
    aggroRange: 14.0,
    attackRange: 3.6,
    damage: 24,
    clayDrop: 60,
    tint: [0.95, 0.45, 0.22],
    tintAmt: 0.06,
    respawnTime: 0,
  },
};

export function createEnemySystem(world, progression, callbacks) {
  const enemies = [];
  let nextId = 1;

  // Object-pooled enemy projectiles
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

  // Object-pooled Raw Clay drops
  const clayDrops = Array.from({ length: DROP_POOL_SIZE }, () => ({
    active: false,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    amount: 5,
    age: 0,
  }));

  // Ground telegraph warnings (e.g. Golem slam or Errante lunge)
  const telegraphs = [];

  function spawnEnemy(kind, x, z, patrolRadius = 3.2) {
    const tpl = ENEMY_TEMPLATES[kind];
    const e = {
      id: nextId++,
      kind: tpl.kind,
      name: tpl.name,
      meshKey: tpl.meshKey,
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
      phase: Math.random() * TAU,
      moving: 0,
      hitFlash: 0,
      stun: 0,
      cracks: 0,       // 0..3 Rachadura marks
      crackTimer: 0,
      // AI state machine
      aiState: 'patrol',
      aiTimer: 1.0 + Math.random() * 1.5,
      patrolRadius,
      patrolAngle: Math.random() * TAU,
      attackCD: 1.2 + Math.random() * 0.8,
      lungeDirX: 0,
      lungeDirZ: 0,
      // Boss Hard Shell ("Casca Dura")
      shellActive: !!tpl.isBoss,
      shellBrokenTimer: 0,
      bossAttackIndex: 0,
    };
    enemies.push(e);
    return e;
  }

  function populateForest() {
    enemies.length = 0;
    // Act 1 tutorial enemy (only if not yet defeated)
    if (!progression.state.quest.trainingDefeated) {
      spawnEnemy('training', 0, -4.6, 1.4);
    }
    // Patrolling Moldados Errantes (melee)
    spawnEnemy('errante', 6.4, 6.2, 2.8);
    spawnEnemy('errante', -6.8, 5.8, 2.8);
    spawnEnemy('errante', 8.4, -2.5, 2.5);
    spawnEnemy('errante', -7.8, -3.2, 2.6);
    // Corrupted Magos Rachados (ranged)
    spawnEnemy('rachado', 5.2, -7.0, 2.2);
    spawnEnemy('rachado', -5.6, -6.8, 2.2);
    spawnEnemy('rachado', 0.5, 9.8, 2.4);
  }

  function spawnBoss() {
    const existing = enemies.find((e) => e.isBoss && e.alive);
    if (existing) return existing;
    const old = enemies.find((e) => e.isBoss);
    if (old) {
      Object.assign(old, {
        x: 0,
        z: PORTAL_POS.z + 2.6,
        hp: old.maxHp,
        alive: true,
        stun: 0,
        cracks: 0,
        shellActive: true,
        shellBrokenTimer: 0,
        aiState: 'chase',
        attackCD: 1.8,
        hitFlash: 0,
      });
      return old;
    }
    return spawnEnemy('golem', 0, PORTAL_POS.z + 2.6, 2.0);
  }

  function spawnTrainingDummy() {
    const existing = enemies.find((e) => e.kind === 'training');
    if (existing) {
      Object.assign(existing, {
        x: 0, z: -4.6, hp: existing.maxHp, alive: true, stun: 0, cracks: 0, hitFlash: 0,
        aiState: 'patrol', attackCD: 1.5,
      });
      return existing;
    }
    return spawnEnemy('training', 0, -4.6, 1.4);
  }

  function fireProjectile(x, y, z, dx, dz, speed, damage, color, radius = 0.25) {
    const p = projectiles.find((pr) => !pr.active);
    if (!p) return;
    const len = Math.hypot(dx, dz) || 1;
    p.active = true;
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

  function dropClay(x, z, totalAmount) {
    const pieces = Math.min(5, Math.max(2, Math.round(totalAmount / 6)));
    const each = Math.max(1, Math.round(totalAmount / pieces));
    for (let i = 0; i < pieces; i++) {
      const d = clayDrops.find((item) => !item.active);
      if (!d) break;
      const ang = (i * TAU) / pieces + Math.random() * 0.6;
      const spd = 1.4 + Math.random() * 1.4;
      d.active = true;
      d.x = x;
      d.z = z;
      d.y = H(x, z) + 0.55;
      d.vx = Math.cos(ang) * spd;
      d.vy = 2.6 + Math.random() * 1.1;
      d.vz = Math.sin(ang) * spd;
      d.amount = i === 0 ? totalAmount - each * (pieces - 1) : each;
      d.age = 0;
    }
  }

  function breakBossShell(enemy, reasonLabel) {
    if (!enemy.isBoss || !enemy.shellActive) return false;
    enemy.shellActive = false;
    enemy.shellBrokenTimer = 9.0;
    enemy.stun = Math.max(enemy.stun, 2.2);
    sfx.shellBreak();
    callbacks.onFloatingText?.(enemy.x, H(enemy.x, enemy.z) + 3.2, enemy.z, 'CASCA QUEBRADA!', '#ffd86b');
    callbacks.onNotice?.(`Casca do Golem quebrada (${reasonLabel})! Ataque agora!`);
    callbacks.onShake?.(0.32);
    return true;
  }

  function applyDamage(enemy, rawAmount, opts = {}) {
    if (!enemy || !enemy.alive) return 0;
    let dmg = rawAmount;
    let resisted = false;

    if (enemy.isBoss) {
      if (opts.breaksShell && enemy.shellActive) {
        breakBossShell(enemy, opts.shellReason || 'impacto');
      } else if (enemy.shellActive) {
        dmg *= 0.35;
        resisted = true;
      } else {
        dmg *= 1.4; // exposed molten core bonus
      }
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    enemy.hp = Math.max(0, enemy.hp - finalDmg);
    enemy.hitFlash = 0.42;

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
      enemy.alive = false;
      enemy.cracks = 0;
      enemy.respawnTimer = enemy.respawnTime;
      dropClay(enemy.x, enemy.z, enemy.clayDrop);
      callbacks.onEnemyDefeated?.(enemy);
    }

    return finalDmg;
  }

  function update(dt, player, damagePlayer) {
    // Update telegraphs
    for (let i = telegraphs.length - 1; i >= 0; i--) {
      const tg = telegraphs[i];
      tg.t += dt;
      if (tg.t >= tg.duration) {
        if (tg.onTrigger && tg.owner.alive && tg.owner.stun <= 0) {
          tg.onTrigger();
        }
        telegraphs.splice(i, 1);
      }
    }

    // Update enemies
    for (const e of enemies) {
      if (!e.alive) {
        if (e.respawnTime > 0) {
          e.respawnTimer -= dt;
          if (e.respawnTimer <= 0) {
            e.alive = true;
            e.hp = e.maxHp;
            e.x = e.homeX;
            e.z = e.homeZ;
            e.stun = 0;
            e.cracks = 0;
            e.aiState = 'patrol';
          }
        }
        continue;
      }

      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.stun = Math.max(0, e.stun - dt);
      e.attackCD = Math.max(0, e.attackCD - dt);
      if (e.cracks > 0) {
        e.crackTimer -= dt;
        if (e.crackTimer <= 0) e.cracks = 0;
      }
      if (e.isBoss && !e.shellActive) {
        e.shellBrokenTimer -= dt;
        if (e.shellBrokenTimer <= 0) {
          e.shellActive = true;
          callbacks.onNotice?.('Golem de Terracota endureceu a casca! Use Exílio contra pilares ou Colapso.');
        }
      }

      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const dist = Math.hypot(dx, dz);

      if (e.stun > 0) {
        e.moving = mix(e.moving, 0, Math.min(1, dt * 8));
        e.phase += dt * 1.5;
        continue;
      }

      // Windup or active lunge
      if (e.aiState === 'windup') {
        e.rot = Math.atan2(dx, dz);
        e.moving = 0.2;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          if (e.kind === 'errante') {
            e.aiState = 'lunge';
            e.aiTimer = 0.32;
            const l = dist > 0.01 ? dist : 1;
            e.lungeDirX = dx / l;
            e.lungeDirZ = dz / l;
          } else if (e.kind === 'rachado' || e.kind === 'training') {
            const spd = e.kind === 'training' ? 4.4 : 5.6;
            fireProjectile(
              e.x,
              H(e.x, e.z) + 1.15,
              e.z,
              dx,
              dz,
              spd,
              e.damage,
              e.kind === 'training' ? [0.76, 0.65, 1.0] : [0.92, 0.36, 1.0]
            );
            e.aiState = 'chase';
            e.attackCD = e.kind === 'training' ? 2.6 : 2.3;
          } else if (e.isBoss) {
            e.aiState = 'chase';
          }
        }
        e.phase += dt * 12;
        continue;
      }

      if (e.aiState === 'lunge') {
        e.aiTimer -= dt;
        const step = dt * 7.8;
        const nx = clamp(e.x + e.lungeDirX * step, -WORLD_LIMIT, WORLD_LIMIT);
        const nz = clamp(e.z + e.lungeDirZ * step, -WORLD_LIMIT, WORLD_LIMIT);
        if (!world.collide(nx, e.z, e.radius * 0.7)) e.x = nx;
        if (!world.collide(e.x, nz, e.radius * 0.7)) e.z = nz;
        if (Math.hypot(player.x - e.x, player.z - e.z) < e.radius + 0.65 && player.jump < 0.75) {
          damagePlayer(e.damage, e.x, e.z);
          e.aiState = 'chase';
          e.attackCD = 1.85;
        }
        if (e.aiTimer <= 0) {
          e.aiState = 'chase';
          e.attackCD = 1.65;
        }
        e.moving = 1;
        e.phase += dt * 16;
        continue;
      }

      // Check aggro
      const homeDist = Math.hypot(e.x - e.homeX, e.z - e.homeZ);
      const engaged = dist < e.aggroRange && (e.isBoss || homeDist < 12.5);

      if (!engaged) {
        // Calm patrol around home clearing
        e.aiState = 'patrol';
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
          const nx = clamp(e.x + (pdx / pd) * step, -WORLD_LIMIT, WORLD_LIMIT);
          const nz = clamp(e.z + (pdz / pd) * step, -WORLD_LIMIT, WORLD_LIMIT);
          if (!world.collide(nx, e.z, e.radius * 0.75)) e.x = nx;
          if (!world.collide(e.x, nz, e.radius * 0.75)) e.z = nz;
          e.rot = Math.atan2(pdx, pdz);
          e.moving = 0.5;
          e.phase += dt * 6;
        } else {
          e.moving = 0;
          e.phase += dt * 2;
        }
        continue;
      }

      // Engaged combat AI
      e.rot = Math.atan2(dx, dz);

      if (e.kind === 'errante') {
        if (dist <= e.attackRange && e.attackCD <= 0) {
          e.aiState = 'windup';
          e.aiTimer = 0.58;
          telegraphs.push({
            owner: e,
            x: e.x + (dx / Math.max(0.1, dist)) * 1.4,
            z: e.z + (dz / Math.max(0.1, dist)) * 1.4,
            r: 1.15,
            t: 0,
            duration: 0.58,
          });
        } else if (dist > 1.4) {
          const step = dt * e.speed;
          const nx = clamp(e.x + (dx / dist) * step, -WORLD_LIMIT, WORLD_LIMIT);
          const nz = clamp(e.z + (dz / dist) * step, -WORLD_LIMIT, WORLD_LIMIT);
          if (!world.collide(nx, e.z, e.radius * 0.75)) e.x = nx;
          if (!world.collide(e.x, nz, e.radius * 0.75)) e.z = nz;
          e.moving = 0.9;
          e.phase += dt * 10;
        }
      } else if (e.kind === 'rachado' || e.kind === 'training') {
        // Keep comfortable casting range
        if (dist < e.preferredRange - 1.4) {
          const step = dt * e.speed * 0.8;
          const nx = clamp(e.x - (dx / dist) * step, -WORLD_LIMIT, WORLD_LIMIT);
          const nz = clamp(e.z - (dz / dist) * step, -WORLD_LIMIT, WORLD_LIMIT);
          if (!world.collide(nx, e.z, e.radius * 0.75)) e.x = nx;
          if (!world.collide(e.x, nz, e.radius * 0.75)) e.z = nz;
          e.moving = 0.65;
        } else if (dist > e.preferredRange + 1.5) {
          const step = dt * e.speed;
          const nx = clamp(e.x + (dx / dist) * step, -WORLD_LIMIT, WORLD_LIMIT);
          const nz = clamp(e.z + (dz / dist) * step, -WORLD_LIMIT, WORLD_LIMIT);
          if (!world.collide(nx, e.z, e.radius * 0.75)) e.x = nx;
          if (!world.collide(e.x, nz, e.radius * 0.75)) e.z = nz;
          e.moving = 0.75;
        } else {
          e.moving = 0.15;
        }
        e.phase += dt * (e.moving > 0.3 ? 8 : 2.5);

        if (dist <= e.attackRange && e.attackCD <= 0) {
          e.aiState = 'windup';
          e.aiTimer = e.kind === 'training' ? 0.68 : 0.55;
        }
      } else if (e.isBoss) {
        const phase2 = e.hp <= e.maxHp * 0.5;
        if (e.attackCD <= 0) {
          const pattern = e.bossAttackIndex++ % 2;
          if (pattern === 0 || dist < 4.0) {
            // Telegraphed Terracotta Ground Slam AoE
            const slamRadius = phase2 ? 4.1 : 3.35;
            const slamX = e.x;
            const slamZ = e.z;
            e.aiState = 'windup';
            e.aiTimer = phase2 ? 0.82 : 1.05;
            e.attackCD = phase2 ? 2.4 : 3.1;
            telegraphs.push({
              owner: e,
              x: slamX,
              z: slamZ,
              r: slamRadius,
              t: 0,
              duration: e.aiTimer,
              onTrigger: () => {
                sfx.bossSlam();
                callbacks.onShake?.(0.35);
                callbacks.onBossSlamFX?.(slamX, slamZ, slamRadius);
                const pd = Math.hypot(player.x - slamX, player.z - slamZ);
                if (pd <= slamRadius && player.jump < 0.85) {
                  damagePlayer(phase2 ? e.damage + 6 : e.damage, slamX, slamZ);
                }
              },
            });
          } else {
            // 3-way (or 5-way in phase 2) Terracotta Ember Volley
            const count = phase2 ? 5 : 3;
            const baseAng = Math.atan2(dx, dz);
            const spread = 0.34;
            for (let k = 0; k < count; k++) {
              const a = baseAng + (k - (count - 1) / 2) * spread;
              fireProjectile(
                e.x,
                H(e.x, e.z) + 1.55,
                e.z,
                Math.sin(a),
                Math.cos(a),
                phase2 ? 6.2 : 5.2,
                e.damage * 0.72,
                [1.0, 0.56, 0.22],
                0.34
              );
            }
            sfx.bossSlam();
            e.attackCD = phase2 ? 2.5 : 3.2;
          }
        } else if (dist > 2.6) {
          const step = dt * (phase2 ? e.speed * 1.25 : e.speed);
          const nx = clamp(e.x + (dx / dist) * step, -WORLD_LIMIT + 0.6, WORLD_LIMIT - 0.6);
          const nz = clamp(e.z + (dz / dist) * step, -WORLD_LIMIT + 0.6, WORLD_LIMIT - 0.6);
          if (!world.collide(nx, e.z, e.radius * 0.6)) e.x = nx;
          if (!world.collide(e.x, nz, e.radius * 0.6)) e.z = nz;
          e.moving = 0.85;
          e.phase += dt * 7;
        }
      }
    }

    // Update projectiles
    for (const pr of projectiles) {
      if (!pr.active) continue;
      pr.life += dt;
      pr.x += pr.vx * dt;
      pr.z += pr.vz * dt;
      if (
        pr.life >= pr.maxLife ||
        Math.abs(pr.x) > WORLD_LIMIT ||
        Math.abs(pr.z) > WORLD_LIMIT ||
        world.collide(pr.x, pr.z, pr.r * 0.6)
      ) {
        pr.active = false;
        continue;
      }
      if (Math.hypot(player.x - pr.x, player.z - pr.z) < pr.r + 0.45 && player.jump < 1.15) {
        damagePlayer(pr.damage, pr.x, pr.z);
        pr.active = false;
      }
    }

    // Update Raw Clay drops (bounce + magnetic pickup)
    for (const d of clayDrops) {
      if (!d.active) continue;
      d.age += dt;
      const gY = H(d.x, d.z) + 0.16;
      if (d.y > gY || d.vy > 0) {
        d.vy -= 11 * dt;
        d.x += d.vx * dt;
        d.z += d.vz * dt;
        d.y += d.vy * dt;
        if (d.y <= gY) {
          d.y = gY;
          d.vy = 0;
          d.vx *= 0.2;
          d.vz *= 0.2;
        }
      }
      const dx = player.x - d.x;
      const dz = player.z - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 3.6 && d.age > 0.25) {
        const pull = Math.min(1, dt * 8.5);
        d.x = mix(d.x, player.x, pull);
        d.z = mix(d.z, player.z, pull);
      }
      if (dist < 0.85 && d.age > 0.2) {
        d.active = false;
        progression.addClay(d.amount);
        sfx.clayPickup();
        callbacks.onClayCollected?.(d.amount, d.x, d.z);
      }
    }
  }

  return {
    enemies,
    projectiles,
    clayDrops,
    telegraphs,
    populateForest,
    spawnBoss,
    spawnTrainingDummy,
    applyDamage,
    breakBossShell,
    update,
  };
}
