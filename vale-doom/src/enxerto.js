import { TAU, mat, mix, smooth } from './math.js';
import { blank, discRing, ellipsoid } from './gl.js?v=vale-vivo2-fix1';
import { H } from './world.js?v=vale-vivo3';
import { sfx } from './audio.js';

const CAPACITY = 5;
const REACH = 11;
const GARDEN_RADIUS = 6.8;
const GARDEN_TIME = 4;
const ALLY_TIME = 6;

export const COGUMELA_SKILLS = {
  melee: { name: 'Soco', fullName: 'Combo de mãos livres', cooldown: .36, description: 'Toque para avançar o combo. Segure e solte para um soco carregado. Ganhe 1 impulso ao acertar.' },
  spell: { name: 'Enxerto', cooldown: 2.4, description: 'Paralise o alvo e roube 2 impulsos, ou 3 ao interromper um ataque.' },
  dash: { name: 'Rebote', cooldown: 1.65, description: 'Acerte Enxerto primeiro. Cada Rebote gasta 1 impulso roubado pelo Enxerto.' },
  exile: { name: 'Repasse', cooldown: 4.4, description: 'Lance um fungo em até 11 m. O inimigo atingido luta do seu lado por 6 s. Chefes são imunes.' },
  ultimate: { name: 'Jardim', fullName: 'Jardim da Inércia', cooldown: 17, description: 'Roube movimento e projéteis por 4 s. Mire e use de novo para liberar a força.' },
};

function facing(player, dir) {
  return dir || { ax: Math.sin(player.rot), az: Math.cos(player.rot) };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function createEnxerto(renderer, world, enemySys, progression, callbacks) {
  const fx = createSporeEffects(renderer);
  const ids = Object.keys(COGUMELA_SKILLS);
  const state = { cd: {}, energy: 0, reboteCharges: 0, garden: null, repasse: null, targetId: null, castCount: 0 };

  function reset() {
    for (const id of ids) state.cd[id] = 0;
    state.energy = 0;
    state.reboteCharges = 0;
    state.garden = null;
    state.repasse = null;
    state.targetId = null;
    state.castCount = 0;
    fx.clear();
  }
  reset();

  // Bias the closest target toward the player's facing direction, as for the mage.
  function target(player, melee = false, visible = false) {
    let best = null;
    let score = Infinity;
    for (const e of enemySys.enemies) {
      if (!e.alive || e.allyTime > 0) continue;
      const d = distance(player, e);
      if (d > (melee ? 1.65 + e.radius : REACH)) continue;
      if (melee && Math.abs(player.y - H(e.x, e.z)) > e.scale) continue;
      if ((melee || visible) && d > e.radius) {
        const ray = world.tracePath(player.x, player.z, (e.x - player.x) / d, (e.z - player.z) / d,
          d - e.radius, { radius: 0.08, curY: player.y });
        if (ray.hitObstacle || ray.hitWall) continue;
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

  function storeImpulse(player, amount, fromEnxerto = false) {
    const gain = Math.min(amount, CAPACITY - state.energy);
    state.energy += gain;
    if (fromEnxerto) state.reboteCharges = Math.min(state.energy, state.reboteCharges + amount);
    if (gain > 0) callbacks.onFloatingText?.(player.x, player.y + 1.85, player.z, '+' + gain + ' impulso' + (gain > 1 ? 's' : ''), '#b7ffbd');
    sfx.spore(state.energy);
  }

  function dash(player, dir, stats) {
    const { ax, az } = facing(player, dir);
    if (state.reboteCharges <= 0) {
      callbacks.onNotice?.('Acerte Enxerto para carregar o Rebote.');
      return false;
    }
    const path = world.tracePath(player.x, player.z, ax, az, 6.2, { radius: 0.28, curY: player.y });
    if (path.dist < 0.12) {
      callbacks.onNotice?.('Rebote bloqueado. Tente outra direção.');
      return false;
    }

    const hits = enemySys.enemies.filter(e => {
      if (!e.alive || e.allyTime > 0) return false;
      const along = (e.x - player.x)*ax + (e.z - player.z)*az;
      const across = (e.x - player.x)*az - (e.z - player.z)*ax;
      return along >= -.25 && along <= path.dist+.25 && Math.abs(across) < e.radius+.66;
    });
    if (player.jump < .75) {
      while (path.dist > 0 && enemySys.enemies.some(e =>
        e.alive && !hits.includes(e) && distance(path,e) < e.radius+.45)) {
        path.dist = Math.max(0,path.dist-.14);
        path.x=player.x+ax*path.dist;
        path.z=player.z+az*path.dist;
      }
    }
    if (path.dist < .12) {
      callbacks.onNotice?.('Rebote bloqueado. Tente outra direção.');
      return false;
    }
    state.reboteCharges--;
    state.energy--;
    for (const e of hits) {
      const along=(e.x-player.x)*ax+(e.z-player.z)*az;
      if(along<=path.dist+.25) enemySys.applyDamage(e,19*stats.damageMult,{color:'#a7ffd1'});
    }
    // If a surviving foe is at the destination, land beside it, not inside it.
    if (player.jump < .75) {
      while (path.dist > 0 && enemySys.enemies.some(e => e.alive && distance(path,e)<e.radius+.45)) {
        path.dist=Math.max(0,path.dist-.14);
        path.x=player.x+ax*path.dist;
        path.z=player.z+az*path.dist;
      }
    }
    fx.stream(player, path, true);
    player.rot = Math.atan2(ax, az);
    player.x = path.x;
    player.z = path.z;
    player.vx = player.vz = 0;
    player.invuln = Math.max(player.invuln, .5);
    sfx.dash(true);
    return true;
  }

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

  function startRepasse(player) {
    const ax=Math.sin(player.rot), az=Math.cos(player.rot);
    const path=world.tracePath(player.x,player.z,ax,az,REACH,{radius:.12,curY:player.y});
    state.repasse={x:player.x,z:player.z,y:player.y+.85,ax,az,left:path.dist};
  }

  function stepRepasse(dt) {
    const f=state.repasse;
    if (!f) return;
    const step=Math.min(f.left,21*dt);
    let hit=null, first=Infinity;
    for (const enemy of enemySys.enemies) {
      if (!enemy.alive || enemy.allyTime>0) continue;
      const y=enemy.y ?? H(enemy.x,enemy.z);
      if (f.y<y-.15 || f.y>y+enemy.scale+.25) continue;
      const dx=enemy.x-f.x,dz=enemy.z-f.z;
      const along=dx*f.ax+dz*f.az, lateral=dx*f.az-dz*f.ax;
      const radius=enemy.radius+.16;
      if (along < -radius || Math.abs(lateral)>=radius) continue;
      const at=Math.max(0,along-Math.sqrt(radius*radius-lateral*lateral));
      if (at>step || at>=first) continue;
      const hx=dx-f.ax*at,hz=dz-f.az*at,dist=Math.hypot(hx,hz);
      if (dist>.04) {
        const ray=world.tracePath(f.x+f.ax*at,f.z+f.az*at,hx/dist,hz/dist,dist,{radius:.04,curY:f.y});
        if(ray.hitObstacle||ray.hitWall)continue;
      }
      hit=enemy;first=at;
    }
    if (hit) {
      state.repasse=null;
      if (enemySys.charm(hit,ALLY_TIME)) {
        fx.wave(hit,1.5);
        callbacks.onFloatingText?.(hit.x,H(hit.x,hit.z)+hit.scale+.25,hit.z,'ALIADO · 6 s','#9affae');
        callbacks.onNotice?.('Repasse · inimigo do seu lado por 6 s!');
        sfx.spore(4);
      } else {
        fx.wave(hit,.75);
        callbacks.onNotice?.(hit.isBoss?'O Golem resiste ao fungo. Use Jardim para quebrar a casca.':'Repasse não afeta o alvo durante o treino.');
      }
    } else {
      f.x+=f.ax*step; f.z+=f.az*step; f.left-=step;
      if (f.left<.001) { fx.wave(f,.55); state.repasse=null; }
    }
  }

  // Each enemy contributes once on entry. A lunge or wind-up is worth double.
  // Hold it frame by frame, so releasing early also ends the immobilization.
  function absorb(g) {
    let gain = 0;
    for (const e of enemySys.enemies) {
      if (!e.alive || e.allyTime > 0 || distance(g, e) > GARDEN_RADIUS) continue;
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
      if (e.alive && !(e.allyTime > 0) && distance(g, e) <= GARDEN_RADIUS) {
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
    const enemy = target(player, id === 'melee', id === 'spell');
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
        enemySys.applyDamage(enemy, 15 * (stats.meleeDamageMult ?? stats.damageMult), { color: '#fff1b6',directMelee:true });
        callbacks.onShake?.(0.065);
      }
    } else if (id === 'spell') {
      const captured = enemySys.interrupt(enemy, enemy.isBoss ? 0.7 : 1.45);
      fx.stream(enemy, player);
      storeImpulse(player, captured ? 3 : 2, true);
      if (captured) callbacks.onNotice?.('Enxerto · ataque capturado!');
      enemySys.applyDamage(enemy, (captured ? 31 : 20) * stats.damageMult, { color: '#a7ffd1' });
    } else if (id === 'dash') {
      if (!dash(player, dir, stats)) return false;
    } else if (id === 'exile') {
      startRepasse(player);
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
      state.cd[id] = COGUMELA_SKILLS[id].cooldown * stats.cdMult / speed * (id === 'dash' ? (stats.dodgeCooldownMult ?? 1) : 1);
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

  return { state, cast, update, reset, registerPunch(player){state.castCount++;storeImpulse(player,1);}, renderFX: (time) => fx.render(time, state.garden, state.repasse, enemySys.enemies) };
}

// Reuse the same three meshes for every cast, regardless of the number of enemies caught.
function createSporeEffects(renderer) {
  const seed = blank();
  ellipsoid(seed, 0, 0, 0, 1, 1, 1, '8cffb2', 0, 6, 4);
  const fungusShape=blank();
  ellipsoid(fungusShape,0,-.14,0,.24,.53,.25,'e8ffcf',0,8,6);
  ellipsoid(fungusShape,0,.31,0,.77,.40,.67,'71df82',0,12,7);
  ellipsoid(fungusShape,.34,.58,.10,.15,.08,.15,'e1ffae',0,6,4);
  ellipsoid(fungusShape,-.28,.57,-.18,.12,.07,.12,'e1ffae',0,6,4);
  const cap=renderer.mesh(fungusShape);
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

  function render(time, garden, fungus, enemies) {
    if (fungus) {
      const a=Math.atan2(fungus.ax,fungus.az);
      for(let i=1;i<6;i++){
        const d=(i*.13+time%0.06), s=.19/(1+i*.6);
        renderer.draw(spore,mat(fungus.x-fungus.ax*d,fungus.y+Math.sin(time*23-i)*.075,
          fungus.z-fungus.az*d,a,s,s,s*(i?1.15:1.65)),i%2?mint:{glow:1.25});
      }
      renderer.draw(cap,mat(fungus.x,fungus.y,fungus.z,a+time*12,.32),{glow:.9});
    }
    for(const e of enemies){
      if(!e.alive||!(e.allyTime>0))continue;
      const tint={glow:e.allyTime<1 ? .5+Math.sin(time*19)*.4 : .9};
      const r=e.radius+.27;
      renderer.draw(ring,mat(e.x,H(e.x,e.z)+.07,e.z,0,r,1,r),tint);
      renderer.draw(cap,mat(e.x,H(e.x,e.z)+e.scale+.34+Math.sin(time*5)*.05,e.z,time*1.5,.25),tint);
      for(let i=0;i<3;i++){
        const a=time*3+i*TAU/3;
        renderer.draw(spore,mat(e.x+Math.cos(a)*r*.49,H(e.x,e.z)+e.scale+.23+Math.sin(a*2)*.09,
          e.z+Math.sin(a)*r*.49,a,.095),tint);
      }
    }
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
