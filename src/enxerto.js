import { TAU, mat, mix, smooth } from './math.js';
import { blank, discRing, ellipsoid } from './gl.js';
import { H } from './world.js';
import { sfx } from './audio.js';

const CAPACITY = 5;
const REACH = 11;
const GARDEN_RADIUS = 6.8;
const GARDEN_TIME = 4;

export const COGUMELA_SKILLS = {
  melee: { name: 'Colheita', cooldown: 0.48, description: 'Golpe curto. Ganhe 1 impulso ao acertar.' },
  spell: { name: 'Enxerto', cooldown: 2.4, description: 'Paralise o alvo e roube 2 impulsos, ou 3 ao interromper um ataque.' },
  dash: { name: 'Rebote', cooldown: 1.65, description: 'Avance através dos inimigos. Com 1 impulso, vá mais longe e cause mais dano.' },
  exile: { name: 'Repasse', cooldown: 4.4, description: 'Arremesse um inimigo. Ao acertar outro, passe o impulso adiante. Uma colisão ou 3 impulsos quebram a casca.' },
  ultimate: { name: 'Jardim', fullName: 'Jardim da Inércia', cooldown: 17, description: 'Roube movimento e projéteis por 4 s. Mire e use de novo para liberar a força.' },
};

function facing(player, dir) {
  return dir || { ax: Math.sin(player.rot), az: Math.cos(player.rot) };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// Earliest body-to-body contact on this segment, not simply the first enemy
// in the array. Height and the traced open path rule out a hit through a ledge.
export function findRepasseContact(mover, origin, ax, az, maxDist, enemies, feetY, clear = () => true) {
  if (maxDist <= 0) return null;
  let best = null;
  const gy = feetY(mover);
  for (const enemy of enemies) {
    if (enemy === mover || !enemy.alive || Math.abs(feetY(enemy) - gy) > .65) continue;
    const dx = enemy.x - origin.x, dz = enemy.z - origin.z;
    const along = dx * ax + dz * az;
    if (along <= 0) continue;
    const lateral = dx * az - dz * ax;
    const combined = (mover.radius + enemy.radius) * .90;
    if (Math.abs(lateral) >= combined) continue;
    const at = Math.max(0, along - Math.sqrt(combined ** 2 - lateral ** 2));
    if (at <= maxDist && (!best || at < best.at) && clear(enemy,at)) best = { enemy, at };
  }
  return best;
}

export function createEnxerto(renderer, world, enemySys, progression, callbacks) {
  const fx = createSporeEffects(renderer);
  const ids = Object.keys(COGUMELA_SKILLS);
  const state = { cd: {}, energy: 0, garden: null, repasse: null, targetId: null, castCount: 0 };

  function reset() {
    for (const id of ids) state.cd[id] = 0;
    state.energy = 0;
    state.garden = null;
    state.repasse = null;
    state.targetId = null;
    state.castCount = 0;
    fx.clear();
  }
  reset();

  // Bias the closest target toward the player's facing direction, as for the mage.
  function target(player, melee = false) {
    let best = null;
    let score = Infinity;
    for (const e of enemySys.enemies) {
      if (!e.alive) continue;
      const d = distance(player, e);
      if (d > (melee ? 1.65 + e.radius : REACH)) continue;
      if (melee && Math.abs(player.y - H(e.x, e.z)) > e.scale) continue;
      if (melee && d > e.radius) {
        const ray = world.tracePath(player.x, player.z, (e.x - player.x) / d, (e.z - player.z) / d,
          d - e.radius, { radius: 0.08, curY: player.y });
        if (ray.hitObstacle) continue;
      }
      const angle = Math.atan2(e.x - player.x, e.z - player.z);
      const rank = d - Math.cos(angle - player.rot) * (melee ? 0.6 : 2.2);
      if (rank < score) {
        score = rank;
        best = e;
      }
    }
    return best;
  }

  function storeImpulse(player, amount) {
    const gain = Math.min(amount, CAPACITY - state.energy);
    state.energy += gain;
    if (gain > 0) callbacks.onFloatingText?.(player.x, player.y + 1.85, player.z, '+' + gain + ' impulso' + (gain > 1 ? 's' : ''), '#b7ffbd');
    sfx.spore(state.energy);
  }

  function dash(player, dir, stats) {
    const { ax, az } = facing(player, dir);
    const charged = state.energy > 0;
    const path = world.tracePath(player.x, player.z, ax, az, charged ? 6.2 : 3.6, { radius: 0.28, curY: player.y });
    if (path.dist < 0.12) {
      callbacks.onNotice?.('Rebote bloqueado. Tente outra direção.');
      return false;
    }
    if (charged) state.energy--;
    for (const e of enemySys.enemies) {
      if (!e.alive) continue;
      const along = (e.x - player.x) * ax + (e.z - player.z) * az;
      const across = (e.x - player.x) * az - (e.z - player.z) * ax;
      if (along >= -0.25 && along <= path.dist + 0.25 && Math.abs(across) < e.radius + 0.66) {
        enemySys.applyDamage(e, (charged ? 19 : 8) * stats.damageMult, { color: '#a7ffd1' });
      }
    }
    // Pare no último ponto livre do trajeto quando o destino estiver ocupado.
    // Um inimigo paralisado não consegue se afastar sozinho.
    if (player.jump < 0.75) {
      while (path.dist > 0 && enemySys.enemies.some(e => e.alive && distance(path, e) < e.radius + 0.45)) {
        path.dist = Math.max(0, path.dist - 0.14);
        path.x = player.x + ax * path.dist;
        path.z = player.z + az * path.dist;
      }
    }
    fx.stream(player, path, true);
    player.rot = Math.atan2(ax, az);
    player.x = path.x;
    player.z = path.z;
    player.vx = player.vz = 0;
    player.invuln = Math.max(player.invuln, charged ? 0.5 : 0.3);
    sfx.dash(charged);
    return true;
  }

  // Preserve the existing garden wave separately from Repasse's two-stage flight.
  function launchGarden(e, ax, az, energy, stats) {
    const length = 4.2 + energy * 1.25;
    const path = world.tracePath(e.x, e.z, ax, az, length * (e.isBoss ? 0.77 : 1), { radius: e.radius * 0.78 });
    const impact = !!(path.hitObstacle || path.hitWall);
    fx.stream(e, path, true);
    e.x = path.x;
    e.z = path.z;
    enemySys.interrupt(e, impact ? 1.75 : 0.65);
    const damage = 41 + 13 * energy + (impact ? 27 : 0);
    enemySys.applyDamage(e, damage * stats.damageMult, {
      color: impact ? '#ffcf7c' : '#b7ffbd',
      tag: impact ? 'Impacto!' : '',
      breaksShell: true,
      shellReason: 'Jardim da Inércia',
    });
    if (impact) fx.wave(path, 2.1);
    return impact;
  }

  const feetY = (enemy) => enemy.y ?? H(enemy.x, enemy.z);
  function relayContact(mover, origin, ax, az, length) {
    return findRepasseContact(mover,origin,ax,az,length,enemySys.enemies,feetY,(enemy,at)=>{
      const x=origin.x+ax*at,z=origin.z+az*at;
      const dx=enemy.x-x,dz=enemy.z-z,d=Math.hypot(dx,dz);
      if (d<.001) return true;
      const ray=world.tracePath(x,z,dx/d,dz/d,d,{radius:.04,curY:feetY(mover)});
      return !(ray.hitObstacle||ray.hitWall);
    });
  }
  function startRepasseFlight(enemy, ax, az, energy, stats, relay = false, length = 2.8 + energy * 1.25) {
    const origin={x:enemy.x,z:enemy.z,y:feetY(enemy)};
    const path=world.tracePath(origin.x,origin.z,ax,az,length * (enemy.isBoss ? .77 : 1),
      {radius:enemy.radius * .78,curY:origin.y});
    const duration=Math.max(.09,Math.min(.34,path.dist * .054));
    enemySys.interrupt(enemy,duration+.19);
    const contact=relayContact(enemy,origin,ax,az,path.dist);
    const end=contact?{x:origin.x+ax*contact.at,z:origin.z+az*contact.at}:path;
    fx.stream(origin,end,true);
    state.repasse={enemy,origin,path,ax,az,duration,elapsed:0,traveled:0,energy,stats,relay};
  }

  function stepRepasse(dt) {
    const flight=state.repasse;
    if (!flight) return;
    const {enemy,origin,path,ax,az,duration,energy,stats,relay}=flight;
    if (!enemy.alive) { state.repasse=null; return; }
    flight.elapsed=Math.min(duration,flight.elapsed+dt);
    const distanceNow=path.dist * (1-(1-flight.elapsed/duration)**1.7);
    const contact=relayContact(enemy,enemy,ax,az,distanceNow-flight.traveled);
    const at=contact ? flight.traveled+contact.at : distanceNow;
    enemy.x=origin.x+ax*at;
    enemy.z=origin.z+az*at;
    flight.traveled=at;
    if (!contact && flight.elapsed<duration) return;
    state.repasse=null;
    const wall=!!(!contact&&(path.hitObstacle||path.hitWall));
    const impact=!!contact||wall;
    const base=17+10*energy;
    enemySys.interrupt(enemy,impact?1.75:.65);
    enemySys.applyDamage(enemy,(relay?base*.55:base+(wall?27:0))*stats.damageMult,{
      color:impact?'#ffcf7c':'#b7ffbd',
      tag:relay?'Repasse!':wall?'Impacto!':'',
      breaksShell:impact||(!relay&&energy>=3),shellReason:'Repasse',
    });
    if (impact) {
      fx.wave(enemy,contact?1.45:2.1);
      callbacks.onShake?.(.25);
    }
    if (!relay && contact?.enemy.alive) {
      const next=contact.enemy;
      // The second target receives the remaining shove. Never bounce it back
      // to the first target or repeatedly ping-pong through a packed group.
      fx.stream(enemy,next);
      startRepasseFlight(next,ax,az,energy,stats,true,Math.max(1.65,(path.dist-at)*.85));
      callbacks.onNotice?.('Repasse · impulso transferido!');
      sfx.exile(true);
    }
  }

  // Each enemy contributes once on entry. A lunge or wind-up is worth double.
  // Hold it frame by frame, so releasing early also ends the immobilization.
  function absorb(g) {
    let gain = 0;
    for (const e of enemySys.enemies) {
      if (!e.alive || distance(g, e) > GARDEN_RADIUS) continue;
      if (!g.caught.has(e.id)) {
        gain += enemySys.interrupt(e, 0.15) ? 2 : 1;
        g.caught.add(e.id);
        fx.stream(e, g);
      }
      e.stun = Math.max(e.stun, 0.15);
    }
    for (const pr of enemySys.projectiles) {
      if (pr.active && distance(g, pr) <= GARDEN_RADIUS) {
        pr.active = false;
        gain++;
        fx.stream(pr, g);
      }
    }
    if (gain) {
      g.charge = Math.min(CAPACITY, g.charge + gain);
      sfx.spore(g.charge);
    }
  }

  function release(player, dir) {
    const g = state.garden;
    const stats = progression.getDerivedStats();
    const { ax, az } = facing(player, dir);
    for (const e of enemySys.enemies) {
      if (e.alive && distance(g, e) <= GARDEN_RADIUS) {
        launchGarden(e, ax, az, g.charge, stats);
      }
    }
    fx.wave(g, GARDEN_RADIUS);
    callbacks.onImpact?.(g.x,g.z,GARDEN_RADIUS);
    fx.stream(g, { x: g.x + ax * GARDEN_RADIUS, z: g.z + az * GARDEN_RADIUS }, true);
    callbacks.onShake?.(0.28 + g.charge * 0.04);
    state.garden = null;
    state.cd.ultimate = COGUMELA_SKILLS.ultimate.cooldown * stats.cdMult;
    sfx.garden(true);
  }

  function cast(id, player, dir = null) {
    if (!ids.includes(id) || state.cd[id] > 0) return false;
    const stats = progression.getDerivedStats();
    const enemy = target(player, id === 'melee');
    if ((id === 'spell' || id === 'exile') && !enemy) {
      callbacks.onNotice?.('Aproxime-se de um inimigo para usar ' + COGUMELA_SKILLS[id].name + ' (11 m).');
      return false;
    }
    if (enemy && id !== 'dash' && id !== 'ultimate') {
      player.rot = Math.atan2(enemy.x - player.x, enemy.z - player.z);
    }

    if (id === 'melee') {
      fx.sweep(player);
      sfx.noise(0.13, 0.10, 1100);
      if (enemy) {
        storeImpulse(player, 1);
        enemySys.applyDamage(enemy, 15 * stats.damageMult, { color: '#fff1b6' });
        callbacks.onShake?.(0.065);
      }
    } else if (id === 'spell') {
      const captured = enemySys.interrupt(enemy, enemy.isBoss ? 0.7 : 1.45);
      fx.stream(enemy, player);
      storeImpulse(player, captured ? 3 : 2);
      if (captured) callbacks.onNotice?.('Enxerto · ataque capturado!');
      enemySys.applyDamage(enemy, (captured ? 31 : 20) * stats.damageMult, { color: '#a7ffd1' });
    } else if (id === 'dash') {
      if (!dash(player, dir, stats)) return false;
    } else if (id === 'exile') {
      const amount = Math.min(3, state.energy);
      state.energy -= amount;
      startRepasseFlight(enemy, Math.sin(player.rot), Math.cos(player.rot), amount, stats);
      callbacks.onShake?.(0.1);
      sfx.exile(false);
    } else if (state.garden) {
      release(player, dir);
    } else {
      state.garden = {
        x: player.x, z: player.z, rot: player.rot,
        remaining: GARDEN_TIME, radius: GARDEN_RADIUS, charge: 0, caught: new Set(),
      };
      absorb(state.garden);
      fx.wave(state.garden, GARDEN_RADIUS);
      callbacks.onNotice?.('Jardim da Inércia · mire e use Jardim de novo para liberar!');
      sfx.garden(false);
    }

    // Only start the garden cooldown on release. Maleabilidade also speeds up Rebote.
    if (id !== 'ultimate') {
      const speed = id === 'dash' ? stats.moveSpeedMult : 1;
      state.cd[id] = COGUMELA_SKILLS[id].cooldown * stats.cdMult / speed;
    }
    state.castCount++;
    return true;
  }

  function update(dt, player, active = true) {
    for (const id of ids) state.cd[id] = Math.max(0, state.cd[id] - dt);
    fx.update(dt);
    stepRepasse(dt);
    if (!active) return;
    state.targetId = target(player)?.id ?? null;
    const g = state.garden;
    if (g) {
      g.remaining -= dt;
      g.rot = player.rot;
      absorb(g);
      if (g.remaining <= 0) release(player);
    }
  }

  return { state, cast, update, reset, renderFX: (time) => fx.render(time, state.garden) };
}

// Reuse the same three meshes for every cast, regardless of the number of enemies caught.
function createSporeEffects(renderer) {
  const seed = blank();
  ellipsoid(seed, 0, 0, 0, 1, 1, 1, '8cffb2', 0, 6, 4);
  const circle = blank();
  discRing(circle, 0.976, 1, '84fda9', 60);
  const spore = renderer.mesh(seed);
  const ring = renderer.mesh(circle);
  const mint = { glow: 0.5 };
  const amber = { glow: 0.37, tint: [1, 0.69, 0.18], tintAmt: 1 };

  const effects = [];
  function add(kind, origin, life, end = origin, radius = 1) {
    // Copy positions: both the player and the target can move in the same frame.
    if (effects.length >= 24) effects.shift();
    effects.push({
      kind, life, t: 0, radius, rot: origin.rot,
      x: origin.x, z: origin.z, y: origin.y ?? H(origin.x, origin.z),
      endX: end.x, endZ: end.z, endY: end.y ?? H(end.x, end.z),
    });
  }

  function update(dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.t += dt;
      if (e.t >= e.life) effects.splice(i, 1);
    }
  }

  function drawGarden(g, time) {
    const size = smooth(0, 0.32, GARDEN_TIME - g.remaining);
    const charge = g.charge / CAPACITY;
    renderer.draw(ring, mat(g.x, 0.16, g.z, 0, GARDEN_RADIUS, 1, GARDEN_RADIUS), mint);
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10 + time*.36, r=GARDEN_RADIUS-.06;
      const x = g.x + Math.sin(a) * r,z = g.z + Math.cos(a) * r;
      const pulse = .5 + .5*Math.sin(time*4.2+i);
      const s=(.041+pulse*.028+charge*.013)*size;
      renderer.draw(spore,mat(x,H(x,z)+.18+pulse*.24,z,a,s),i%2?mint:amber);
    }
    // A line of seeds previews the release direction even while the camera moves.
    for (let i = 0; i < 6; i++) {
      const distance = 1.4 + ((i + time * 2) % 6) * 0.7;
      const x = g.x + Math.sin(g.rot) * distance;
      const z = g.z + Math.cos(g.rot) * distance;
      renderer.draw(spore, mat(x, H(x, z) + 0.25, z, g.rot, 0.07, 0.07, 0.18), amber);
    }
  }

  function render(time, garden) {
    if (garden) drawGarden(garden, time);
    for (const e of effects) {
      const t = e.t / e.life;
      if (e.kind === 'wave') {
        const r = mix(0.3, e.radius, 1 - (1 - t) ** 2);
        renderer.draw(ring, mat(e.x, 0.17, e.z, 0, r, 1, r), { glow: 1 - t });
      } else if (e.kind === 'sweep') {
        for (let i = 0; i < 9; i++) {
          const a = e.rot + mix(-1.2, 1.2, t) + (4 - i) * 0.135;
          const s = (1 - t) * (0.19 - i * 0.018);
          renderer.draw(spore, mat(e.x + Math.sin(a) * 1.46, e.y + 0.7 + t * 0.48,
            e.z + Math.cos(a) * 1.46, a, s * 1.8, s, s), i < 3 ? amber : mint);
        }
      } else {
        const launch = e.kind === 'launch';
        for (let i = 0; i < 8; i++) {
          const f = (t - i * 0.042) / 0.7;
          if (f <= 0 || f >= 1) continue;
          const x = mix(e.x, e.endX, f);
          const z = mix(e.z, e.endZ, f);
          const y = mix(e.y, e.endY, f) + (launch ? 0.2 : 0.95) + f * (1 - f) * 2.4;
          const s = Math.sin(f * Math.PI) * (i % 2 ? 0.08 : 0.135);
          renderer.draw(spore, mat(x, y, z, 0, s), launch ? amber : mint);
        }
        if (launch) {
          for (let i = 1; i <= 3; i++) {
            const x = mix(e.x, e.endX, i / 4);
            const z = mix(e.z, e.endZ, i / 4);
            const s = Math.max(0, Math.sin(t * Math.PI * 1.25 - i * 0.25));
            renderer.draw(spore, mat(x, H(x, z) + s * 0.32, z, i, s * 0.38, s * 0.48, s * 0.38), [0.65, 0.88, 0.62, 0.82]);
          }
        }
      }
    }
  }

  return {
    render, update,
    clear: () => { effects.length = 0; },
    stream: (from, to, launch = false) => add(launch ? 'launch' : 'steal', from, 0.56, to),
    wave: (origin, radius) => add('wave', origin, 0.4, origin, radius),
    sweep: (player) => add('sweep', player, 0.28),
  };
}
