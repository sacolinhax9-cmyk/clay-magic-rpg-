import { PI, TAU, clamp, color, mat, mix, smooth } from './math.js';
import { blank, branch, ellipsoid, tri } from './gl.js?v=vale-vivo2-fix1';
import { H } from './world.js?v=vale-vivo2-fix1';
import { sfx } from './audio.js';

const FX_POOL_SIZE = 48;

export function createCombatSystem(renderer, world, enemySys, progression, callbacks) {
  // Build combat VFX meshes once
  const fxSphereData = blank();
  ellipsoid(fxSphereData, 0, 0, 0, 1, 1, 1, 'c4a5ff', 0, 8, 5);
  const fxMesh = renderer.mesh(fxSphereData);

  const slashData = blank();
  const edgeData = blank();
  for (let i = 0; i < 16; i++) {
    const a = i / 16;
    const b = (i + 1) / 16;
    const pt = (t, side) => [Math.sin(t * PI) * 0.27 + side * Math.sin(t * PI) * 0.16, (t - 0.5) * 2, 0];
    const l = pt(a, -1);
    const r = pt(a, 1);
    const ll = pt(b, -1);
    const rr = pt(b, 1);
    tri(slashData, l, r, rr, color('180d31'));
    tri(slashData, l, rr, ll, color('180d31'));
    for (const k of [-1, 1]) {
      branch(edgeData, pt(a, k), pt(b, k), 0.027, 0.027, 'a8a9ff', 5);
    }
  }
  const slashMesh = renderer.mesh(slashData);
  const edgeMesh = renderer.mesh(edgeData);

  // Rasura is a layered light stroke, not the opaque rift used by Exílio
  // and Colapso. All three layers share a curved, tapered centreline.
  const rasuraRibbon = (width, hex) => {
    const data = blank(), c = color(hex);
    const at = (t, side) => {
      const taper = Math.pow(Math.sin(PI * t), 1.35);
      return [.29 * Math.sin(PI * t) + .49 * (t - .5) + side * width * taper, (t - .5) * 2, 0];
    };
    for (let i = 0; i < 18; i++) {
      const t = i / 18, q = (i + 1) / 18;
      const a = at(t, -1), b = at(t, 1), d = at(q, -1), e = at(q, 1);
      tri(data, a, b, e, c);
      tri(data, a, e, d, c);
    }
    return renderer.mesh(data);
  };
  const rasuraHalo = rasuraRibbon(.23, '7738f3');
  const rasuraEdge = rasuraRibbon(.094, '84bcff');
  const rasuraCore = rasuraRibbon(.031, 'eff8ff');
  const speedlineData = blank();
  for (let i = 0; i < 7; i++) {
    const s = i % 2 ? 1 : -1, y = -.79 + i * .259;
    const x = s * (.26 + (i % 3) * .11) + y * .29;
    const d = .27 + (i % 3) * .09, z = (i % 3 - 1) * .12;
    const a = [x, y, z], b = [x + .07, y + d * .55, z];
    const c = [x + .11, y + d, z], e = [x + .085, y + d * .55, z];
    const hex = color(i % 3 ? 'c7acff' : 'a7e9ff');
    tri(speedlineData, a, b, e, hex);
    tri(speedlineData, b, c, e, hex);
  }
  const rasuraLines = renderer.mesh(speedlineData);

  const ringData = blank();
  for (let i = 0; i < 32; i++) {
    const a = (i * TAU) / 32;
    const b = ((i + 1) * TAU) / 32;
    branch(ringData, [Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], 0.025, 0.025, 'e8caff', 5);
  }
  const ringMesh = renderer.mesh(ringData);

  // Traço do cajado, afilado nas pontas e inclinado na direção do giro.
  const sweep = blank();
  const edge = (t, side) => {
    const a = (t - 0.5) * 2.5;
    const r = 1.53 + side * (0.02 + 0.15 * Math.sin(PI * t));
    return [r * Math.sin(a), (t - 0.5) * 0.38, r * Math.cos(a)];
  };
  for (let i = 0; i < 22; i++) {
    const a = i / 22, b = (i + 1) / 22;
    const c = color(i > 15 ? 'ffcd61' : 'fff2bb');
    tri(sweep, edge(a, -1), edge(a, 1), edge(b, 1), c);
    tri(sweep, edge(a, -1), edge(b, 1), edge(b, -1), c);
  }
  const sweepMesh = renderer.mesh(sweep);

  // Object-pooled VFX particles/slashes/rings (avoids mobile GC pauses)
  const fxPool = Array.from({ length: FX_POOL_SIZE }, () => ({
    active: false,
    x: 0, y: 0, z: 0,
    ax: 0, az: 1,
    kind: 'cut',
    t: 0,
    life: 0.55,
    scale: 1,
    tint: null,
  }));

  function spawnFX(x, z, ax, az, kind = 'cut', height = 1.2, scale = 1, tint = null) {
    let slot = fxPool.find((f) => !f.active);
    if (!slot) {
      slot = fxPool.reduce((oldest, cur) => (cur.t / cur.life > oldest.t / oldest.life ? cur : oldest), fxPool[0]);
    }
    slot.active = true;
    slot.x = x;
    slot.z = z;
    slot.y = H(x, z) + height;
    slot.ax = ax;
    slot.az = az;
    slot.kind = kind;
    slot.t = 0;
    slot.life = kind === 'rasura-cut' ? .36 : kind === 'rasura-hit' ? .27 : kind === 'rasura-echo' ? .22
      : kind === 'sweep' ? 0.28 : kind === 'ultimate' ? 1.05 : kind === 'shockwave' ? 0.5 : 0.55;
    slot.scale = scale;
    slot.tint = tint;
  }

  const defaults = {
    meleeCD: 0,
    combo: 0,
    comboTime: 0,
    rasuraCD: 0,
    exileCD: 0,
    ultimateCD: 0,
    dashCharges: 5,
    dashRecharge: 0,
    dashLock: 0,
    castCount: 0,
    ultimate: null,
    targetId: null,
  };
  const state = { ...defaults };
  function reset() {
    Object.assign(state, defaults);
    for (const f of fxPool) f.active = false;
  }

  function findBestTarget(player, maxRange = 13.5) {
    let best = null;
    let bestScore = Infinity;
    const fx = Math.sin(player.rot);
    const fz = Math.cos(player.rot);
    for (const e of enemySys.enemies) {
      if (!e.alive || e.allyTime>0) continue;
      const dx = e.x - player.x;
      const dz = e.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d > maxRange) continue;
      const align = d > 0.01 ? (dx * fx + dz * fz) / d : 1;
      const score = d - align * 2.2 - (e.isBoss ? 1.2 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    state.targetId = best ? best.id : null;
    return best;
  }

  function getSelectedTarget(player, maxRange = 12.5, preferred = null) {
    const t = preferred?.alive && Math.hypot(player.x-preferred.x,player.z-preferred.z)<=maxRange
      ? preferred : findBestTarget(player, maxRange);
    state.targetId=t?.id??null;
    if (!t) return null;
    const dx = t.x - player.x;
    const dz = t.z - player.z;
    const d = Math.hypot(dx, dz);
    return {
      enemy: t,
      d,
      ax: d > 0.001 ? dx / d : Math.sin(player.rot),
      az: d > 0.001 ? dz / d : Math.cos(player.rot),
    };
  }

  // J — Golpe de cajado. O terceiro acerto seguido interrompe e cria uma Rachadura.
  function castMelee(player) {
    if (state.meleeCD > 0 || state.ultimate) return false;
    const stats = progression.getDerivedStats();
    const heavy = state.combo === 2;
    state.meleeCD = (heavy ? 0.59 : 0.44) * stats.cdMult;
    const reach = heavy ? 1.95 : 1.65;
    let nearest = Infinity;
    const nearby = [];
    for (const e of enemySys.enemies) {
      if (!e.alive || e.allyTime>0 || player.y - H(e.x, e.z) > e.scale + 0.1) continue;
      const dx = e.x - player.x, dz = e.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d > reach + e.radius) continue;
      const ax = dx / (d || 1), az = dz / (d || 1);
      const ray = world.tracePath(player.x, player.z, ax, az, d - e.radius, { radius: 0.08, curY: player.y });
      if (ray.hitObstacle) continue;
      nearby.push({ e, ax, az, d });
      if (d < nearest && d > 0.01) {
        nearest = d;
        player.rot = Math.atan2(ax, az);
      }
    }
    const x = Math.sin(player.rot), z = Math.cos(player.rot);
    spawnFX(player.x, player.z, x, z, 'sweep', player.y - H(player.x, player.z) + 0.78, reach / 1.65);
    sfx.noise(0.13, 0.11, 1350);
    let hit = false;
    for (const { e, ax, az, d } of nearby) {
      if (d > e.radius && ax * x + az * z < 0.3) continue;
      hit = true;
      enemySys.applyDamage(e, (heavy ? 24 : 13) * (stats.meleeDamageMult ?? stats.damageMult), {
        directMelee:true, addCrack: heavy ? 1 : 0, color: '#ffdb87', tag: heavy ? 'Impacto!' : '',
      });
      if (e.alive && !(e.allyTime>0) && !e.isBoss) {
        if (heavy) enemySys.interrupt(e, 0.55);
        else e.stun = Math.max(e.stun, 0.1);
      }
    }
    if (hit) {
      sfx.tone(heavy ? 170 : 245, 58, 0.14, 'triangle', 0.19);
      callbacks.onShake?.(heavy ? 0.15 : 0.055);
    }
    state.combo = hit && !heavy ? state.combo + 1 : 0;
    state.comboTime = 1.15;
    state.castCount++;
    return true;
  }

  // Q — RASURA (Fast primary attack, applies Rachadura stacks up to 3; Modifier: Rasura Perfurante)
  function castRasura(player,_dir,preferred) {
    if (state.rasuraCD > 0 || state.ultimate) return false;
    const info = getSelectedTarget(player, 11.5, preferred);
    if (!info) {
      callbacks.onNotice?.('Rasura: aproxime-se de um inimigo (11 m)');
      return false;
    }

    const derived = progression.getDerivedStats();
    const piercing = progression.state.modifiersEquipped.rasuraPerfurante;
    const { enemy, d, ax, az } = info;
    player.rot = Math.atan2(ax, az);

    const baseDmg = 24 * derived.damageMult;
    spawnFX(player.x + ax * Math.min(2.2, d * 0.45), player.z + az * Math.min(2.2, d * 0.45), ax, az, 'rasura-cut');

    if (piercing) {
      // Pierces all enemies along the 11.5m beam
      let hits = 0;
      for (const e of enemySys.enemies) {
        if (!e.alive || e.allyTime>0) continue;
        const rx = e.x - player.x;
        const rz = e.z - player.z;
        const proj = rx * ax + rz * az;
        if (proj < -0.5 || proj > 11.8) continue;
        const perp = Math.abs(rx * -az + rz * ax);
        if (perp <= e.radius + 1.25) {
          spawnFX(e.x, e.z, ax, az, 'rasura-hit');
          enemySys.applyDamage(e, baseDmg * 0.92, { addCrack: 1, color: '#e6b8ff' });
          e.stun = Math.max(e.stun, 0.55);
          hits++;
        }
      }
      sfx.rasura(Math.min(3, hits));
      callbacks.onNotice?.(`RASURA PERFURANTE · ${hits} alvo${hits > 1 ? 's' : ''} marcados com Rachadura!`);
    } else {
      // Pulls target slightly closer ("distância apagada") and stacks Rachadura
      const pullDist = enemy.isBoss ? Math.min(1.1, Math.max(0, d - 2.6)) : Math.min(3.4, Math.max(0, d - 1.75));
      if (pullDist > 0.15) {
        const res = world.tracePath(enemy.x, enemy.z, -ax, -az, pullDist, { radius: enemy.radius * 0.7 });
        spawnFX(enemy.x, enemy.z, ax, az, 'rasura-echo');
        enemy.x = res.x;
        enemy.z = res.z;
      }
      spawnFX(enemy.x, enemy.z, ax, az, 'rasura-hit');
      enemy.stun = Math.max(enemy.stun, enemy.isBoss ? 0.35 : 0.75);
      enemySys.applyDamage(enemy, baseDmg, { addCrack: 1, color: '#e6b8ff' });
      sfx.rasura(enemy.cracks);
      callbacks.onNotice?.(`RASURA · Rachadura ${enemy.cracks}/3`);
    }

    state.rasuraCD = 1.35 * derived.cdMult;
    state.castCount++;
    return true;
  }

  // E — AVANÇO (5-charge dash; passing through enemies leaves arcane trail & accelerates cooldowns!)
  function castDash(player, inputDir) {
    if (state.dashLock > 0 || state.dashCharges <= 0 || state.ultimate) return false;
    const derived = progression.getDerivedStats();
    const explosive = progression.state.modifiersEquipped.avancoExplosivo;

    const ax = inputDir ? inputDir.ax : Math.sin(player.rot);
    const az = inputDir ? inputDir.az : Math.cos(player.rot);
    const startX = player.x;
    const startZ = player.z;

    const res = world.tracePath(startX, startZ, ax, az, 4.9, { radius: 0.26, curY: player.y });
    if (res.dist < 0.12) {
      callbacks.onNotice?.('Avanço bloqueado por obstáculo');
      return false;
    }

    player.rot = Math.atan2(ax, az);
    spawnFX(startX, startZ, ax, az, 'dash', 1.05);
    spawnFX((startX + res.x) * 0.5, (startZ + res.z) * 0.5, ax, az, 'dash', 1.05);
    player.x = res.x;
    player.z = res.z;
    player.vx = 0;
    player.vz = 0;
    player.invuln = Math.max(player.invuln, 0.36);
    spawnFX(res.x, res.z, ax, az, 'arrival', 1.05);

    // Synergy: passing through enemies accelerates cooldowns & leaves arcane trail damage
    let pierced = 0;
    for (const e of enemySys.enemies) {
      if (!e.alive || e.allyTime>0) continue;
      const rx = e.x - startX;
      const rz = e.z - startZ;
      const proj = rx * ax + rz * az;
      if (proj < -0.3 || proj > res.dist + 0.5) continue;
      const perp = Math.abs(rx * -az + rz * ax);
      if (perp <= e.radius + 0.85) {
        pierced++;
        spawnFX(e.x, e.z, ax, az, 'arrival', 1.15, 0.9, [0.45, 0.95, 1.0]);
        enemySys.applyDamage(e, 10 * derived.damageMult, { tag: 'Rastro', color: '#8ef0ff' });
      }
    }

    if (pierced > 0) {
      const cdBoost = pierced * 1.25;
      state.rasuraCD = Math.max(0, state.rasuraCD - cdBoost);
      state.exileCD = Math.max(0, state.exileCD - cdBoost);
      state.ultimateCD = Math.max(0, state.ultimateCD - cdBoost * 1.5);
      callbacks.onNotice?.(`AVANÇO ARCANO · atravessou ${pierced} alvo(s) (-${cdBoost.toFixed(1)}s recarga!)`);
    }

    // Modifier: Avanço Explosivo — shockwaves at departure & arrival
    if (explosive) {
      for (const [sx, sz] of [[startX, startZ], [res.x, res.z]]) {
        spawnFX(sx, sz, ax, az, 'shockwave', 0.2, 2.4, [0.48, 0.92, 1.0]);
        for (const e of enemySys.enemies) {
          if (!e.alive || e.allyTime>0) continue;
          if (Math.hypot(e.x - sx, e.z - sz) <= 2.6 + e.radius) {
            enemySys.applyDamage(e, 16 * derived.damageMult, { tag: 'Onda', color: '#7ceeff' });
          }
        }
      }
      callbacks.onShake?.(0.14);
    }

    state.dashCharges--;
    state.dashLock = 0.14;
    if (state.dashCharges <= 0) {
      state.dashRecharge = derived.dashRechargeTime;
      if (!pierced) callbacks.onNotice?.('AVANÇO · recarregando cargas');
    } else if (!pierced) {
      callbacks.onNotice?.(`AVANÇO · ${state.dashCharges}/5 cargas`);
    }

    sfx.dash(pierced > 0 || explosive);
    return true;
  }

  // R — EXÍLIO (Knockback with obstacle slam impact + Golem shell break; Modifier: Exílio Gravitacional)
  function castExile(player) {
    if (state.exileCD > 0 || state.ultimate) return false;
    const info = getSelectedTarget(player, 11.0);
    if (!info) {
      callbacks.onNotice?.('Exílio: aproxime-se de um inimigo (11 m)');
      return false;
    }

    const derived = progression.getDerivedStats();
    const gravity = progression.state.modifiersEquipped.exilioGravitacional;
    const { enemy, ax, az } = info;
    player.rot = Math.atan2(ax, az);

    const baseDmg = 26 * derived.damageMult;
    let hadImpact = false;

    if (gravity) {
      // Pulls all enemies within 6.2m of primary target into a tight central vortex!
      const cx = enemy.x;
      const cz = enemy.z;
      spawnFX(cx, cz, ax, az, 'shockwave', 0.35, 3.2, [1.0, 0.56, 0.88]);
      let pulled = 0;
      for (const e of enemySys.enemies) {
        if (!e.alive || e.allyTime>0) continue;
        const d = Math.hypot(e.x - cx, e.z - cz);
        if (d <= 6.2) {
          pulled++;
          if (d > 0.8 && !e.isBoss) {
            const ang = (pulled * TAU) / 5;
            const tx = cx + Math.cos(ang) * 0.95;
            const tz = cz + Math.sin(ang) * 0.95;
            if (!world.collide(tx, tz, e.radius * 0.65)) {
              e.x = tx;
              e.z = tz;
            }
          }
          e.stun = Math.max(e.stun, e.isBoss ? 0.9 : 1.8);
          enemySys.applyDamage(e, baseDmg * 0.95, { color: '#ffa8e4' });
          spawnFX(e.x, e.z, ax, az, 'arrival');
        }
      }
      sfx.exile(false);
      callbacks.onNotice?.(`EXÍLIO GRAVITACIONAL · ${pulled} inimigo(s) reunidos para o Colapso!`);
    } else {
      // Push all enemies in a cone/radius around target away from player; obstacle hit = IMPACT BONUS!
      const victims = enemySys.enemies.filter(
        (e) => e.alive && !(e.allyTime>0) && (e.id === enemy.id || Math.hypot(e.x - enemy.x, e.z - enemy.z) <= 3.1)
      );
      for (const e of victims) {
        const vx = e.x - player.x;
        const vz = e.z - player.z;
        const vd = Math.hypot(vx, vz) || 1;
        const dirX = vx / vd;
        const dirZ = vz / vd;
        const pushLen = e.isBoss ? 5.6 : 7.0;
        const res = world.tracePath(e.x, e.z, dirX, dirZ, pushLen, { radius: e.radius * 0.8 });

        spawnFX(e.x, e.z, dirX, dirZ, 'cut');
        e.x = res.x;
        e.z = res.z;
        spawnFX(res.x, res.z, dirX, dirZ, 'arrival');

        if (res.hitObstacle || res.hitWall) {
          hadImpact = true;
          e.stun = Math.max(e.stun, 2.35);
          const impactBonus = 34 * derived.damageMult;
          enemySys.applyDamage(e, baseDmg + impactBonus, {
            tag: 'IMPACTO!',
            color: '#ffbe6b',
            breaksShell: true,
            shellReason: 'Exílio contra obstáculo',
          });
          spawnFX(res.x, res.z, dirX, dirZ, 'shockwave', 0.4, 2.2, [1.0, 0.72, 0.35]);
          callbacks.onShake?.(0.28);
        } else {
          e.stun = Math.max(e.stun, e.isBoss ? 0.7 : 1.35);
          enemySys.applyDamage(e, baseDmg, { color: '#ffa8e4' });
        }
      }
      sfx.exile(hadImpact);
      callbacks.onNotice?.(
        hadImpact
          ? 'EXÍLIO · IMPACTO CONTRA OBSTÁCULO! Dano extra e atordoamento!'
          : 'EXÍLIO · inimigo arremessado para longe'
      );
    }

    state.exileCD = 5.4 * derived.cdMult;
    state.castCount++;
    return true;
  }

  // F — COLAPSO (AoE detonation of ALL Rachadura stacks + Four Horizons slashes + Golem shell break!)
  function castColapso(player) {
    if (state.ultimateCD > 0 || state.ultimate) return false;
    const info = getSelectedTarget(player, 13.5);
    if (!info) {
      callbacks.onNotice?.('Colapso: aproxime-se de um inimigo (13 m)');
      return false;
    }

    const derived = progression.getDerivedStats();
    const { enemy, ax, az } = info;
    player.rot = Math.atan2(ax, az);
    player.vx = 0;
    player.vz = 0;
    player.invuln = Math.max(player.invuln, 1.8);
    enemy.stun = Math.max(enemy.stun, 2.4);

    state.ultimate = {
      t: 0,
      step: 0,
      ax,
      az,
      target: enemy,
    };
    state.ultimateCD = 15.5 * derived.cdMult;
    state.castCount++;
    callbacks.onNotice?.('COLAPSO DOS QUATRO HORIZONTES!');
    return true;
  }

  function tickUltimate(dt, player) {
    const u = state.ultimate;
    if (!u) return;
    u.t += dt;
    const times = [0.2, 0.48, 0.76, 1.04, 1.38];
    const derived = progression.getDerivedStats();

    while (u.step < times.length && u.t >= times[u.step]) {
      const i = u.step++;
      const a = Math.atan2(u.ax, u.az) + (i * PI) / 2;
      const ax = Math.sin(a);
      const az = Math.cos(a);
      const target = u.target;

      if (i < 4) {
        if (target && target.alive) {
          spawnFX(target.x, target.z, ax, az, 'ultimate');
          if (!target.isBoss) {
            const res = world.tracePath(player.x, player.z, ax, az, 2.5, { radius: target.radius * 0.7 });
            target.x = res.x;
            target.z = res.z;
          }
          target.hitFlash = 0.25;
          spawnFX(target.x, target.z, ax, az, 'ultimate');
        }
        sfx.rasura(i + 1);
      } else {
        // Grand AoE Detonation around primary target (or player)
        const cx = target && target.alive ? target.x : player.x + u.ax * 2.2;
        const cz = target && target.alive ? target.z : player.z + u.az * 2.2;
        spawnFX(cx, cz, ax, az, 'shockwave', 0.3, 5.8, [1.0, 0.85, 0.42]);
        callbacks.onImpact?.(cx,cz,5.8);
        for (let j = 0; j < 4; j++) {
          const ja = (j * TAU) / 4;
          spawnFX(cx + Math.sin(ja) * 1.5, cz + Math.cos(ja) * 1.5, Math.sin(ja), Math.cos(ja), 'ultimate');
        }

        let totalStacks = 0;
        let hitCount = 0;
        for (const e of enemySys.enemies) {
          if (!e.alive || e.allyTime>0) continue;
          const dist = Math.hypot(e.x - cx, e.z - cz);
          if (dist <= 7.8 + e.radius) {
            const stacks = e.cracks;
            totalStacks += stacks;
            e.cracks = 0;
            const dmg = (58 + stacks * 32) * derived.damageMult;
            enemySys.applyDamage(e, dmg, {
              tag: stacks > 0 ? `COLAPSO x${stacks}!` : 'COLAPSO!',
              color: '#ffe27a',
              breaksShell: true,
              shellReason: 'Colapso',
            });
            e.stun = Math.max(e.stun, 1.5);
            hitCount++;
          }
        }
        sfx.colapso(totalStacks);
        callbacks.onShake?.(0.4);
        if (totalStacks > 0) {
          callbacks.onNotice?.(`COLAPSO · ${totalStacks} marcas de Rachadura detonadas em ${hitCount} inimigo(s)!`);
        }
      }
    }

    if (u.t >= 1.85) {
      state.ultimate = null;
    }
  }

  function update(dt, player, active = true) {
    state.meleeCD = Math.max(0, state.meleeCD - dt);
    state.comboTime = Math.max(0, state.comboTime - dt);
    if (!state.comboTime || !active) state.combo = 0;
    state.rasuraCD = Math.max(0, state.rasuraCD - dt);
    state.exileCD = Math.max(0, state.exileCD - dt);
    state.ultimateCD = Math.max(0, state.ultimateCD - dt);
    state.dashLock = Math.max(0, state.dashLock - dt);
    if (state.dashRecharge > 0) {
      state.dashRecharge = Math.max(0, state.dashRecharge - dt);
      if (state.dashRecharge <= 0) {
        state.dashCharges = 5;
        if (active) callbacks.onNotice?.('AVANÇO · 5 cargas recuperadas');
      }
    }

    for (const f of fxPool) {
      if (!f.active) continue;
      f.t += dt;
      if (f.t >= f.life) f.active = false;
    }

    tickUltimate(dt, player);
    if (active) findBestTarget(player, 13.5);
  }

  function renderFX(time) {
    for (const f of fxPool) {
      if (!f.active) continue;
      const t = f.t / f.life;
      const fade = 1 - smooth(0.35, 1, t);
      const grow = smooth(0, 0.16, t);
      const rot = Math.atan2(f.ax, f.az);
      const tintOpts = f.tint ? { tint: f.tint, tintAmt: 0.7 } : {};

      if (f.kind === 'rasura-cut' || f.kind === 'rasura-hit' || f.kind === 'rasura-echo') {
        const cast = f.kind === 'rasura-cut', echo = f.kind === 'rasura-echo';
        const gl = renderer.gl;
        const open = .53 + .47 * smooth(0, .20, t);
        const release = 1 - smooth(.17, 1, t);
        const bright = (echo ? .35 : 1) * release;
        const roll = rot + (cast ? .16 : -.29);
        const height = (cast ? 1.07 : .74) * open * f.scale;
        const width = (cast ? .98 : .78) * f.scale * (1 - .57 * smooth(.16, 1, t));
        const center = mat(f.x, f.y, f.z, roll, width, height, 1);
        // Add light to the scene without painting an opaque shape over enemies.
        if (gl) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.depthMask(false);
        }
        renderer.draw(rasuraHalo, center, { glow: .90 * bright, alpha: .28 * bright });
        renderer.draw(rasuraEdge, center, { glow: .65 * bright, alpha: .49 * bright });
        renderer.draw(rasuraCore, center, { glow: .55 * bright, alpha: .91 * bright });
        if (!echo) {
          renderer.draw(rasuraLines, mat(f.x, f.y + .06 * t, f.z, roll, .72 + t * 1.06, 1 + t * .52, 1),
            { glow: .72 * release, alpha: .67 * (1 - smooth(.09, .73, t)) });
          if (!cast && t < .74) {
            const ring = .17 + .95 * smooth(0, .85, t);
            renderer.draw(ringMesh, mat(f.x, f.y, f.z, rot, ring, ring * .88, .65), {
              tint: [.71, .88, 1], tintAmt: .83, glow: .68 * release, alpha: .47 * (1 - smooth(.05, .74, t)),
            });
          }
        }
        if (gl) {
          gl.depthMask(true);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.disable(gl.BLEND);
        }
        continue;
      } else if (f.kind === 'sweep') {
        renderer.draw(sweepMesh, mat(f.x, f.y, f.z, rot + (t - 0.4) * 1.7, f.scale, fade, f.scale),
          { glow: fade * 0.36 });
        continue;
      } else if (f.kind === 'shockwave') {
        const s = (0.35 + t * 0.9) * f.scale;
        renderer.draw(
          world.groundRingMesh,
          mat(f.x, H(f.x, f.z) + 0.12, f.z, time * 2, s, 1, s),
          { glow: fade * 2.2, ...tintOpts }
        );
      } else if (f.kind === 'arrival') {
        renderer.draw(
          ringMesh,
          mat(f.x, f.y, f.z, rot, (0.25 + t * 0.95) * f.scale, (0.25 + t * 0.95) * f.scale, 0.8),
          { glow: fade * 2.0, ...tintOpts }
        );
      } else {
        const h = (f.kind === 'ultimate' ? 1.25 : 0.85) * grow * fade * f.scale;
        renderer.draw(slashMesh, mat(f.x, f.y, f.z, rot, 0.82 * fade * f.scale, h, 0.8));
        renderer.draw(edgeMesh, mat(f.x, f.y, f.z, rot, 0.82 * fade * f.scale, h, 0.8), {
          glow: 2.2 * fade,
          ...tintOpts,
        });
      }

      // Orbiting clay-magic sparks
      const sparks = f.kind === 'shockwave' ? 6 : 5;
      for (let i = 0; i < sparks; i++) {
        const a = i * 2.399 + time * 1.4;
        const r = (0.15 + t * 0.85 * f.scale) * (1 + (i % 3) * 0.18);
        const y = f.y + Math.sin(a) * r * 0.6;
        renderer.draw(
          fxMesh,
          mat(f.x + Math.cos(a) * r * f.az, y, f.z - Math.cos(a) * r * f.ax, a + t * 5, 0.05 * fade),
          { glow: 1.8 * fade, ...tintOpts }
        );
      }
    }
  }

  return {
    state,
    reset,
    fxMesh,
    spawnFX,
    castMelee,
    castRasura,
    castDash,
    castExile,
    castColapso,
    update,
    renderFX,
  };
}
