import { createAstralMesh, modelSpan, tipY, markColors, sigils, sealAt, sealDust, sealStage, trailWidth, sampleAstral } from './dark-astral/game.mjs';
import { PI, TAU, clamp, mix, smooth } from './math.js';
import { H } from './world.js?v=vale-vivo2-fix1';
import { sfx } from './audio.js';

/**
 * Registry of swappable custom skills (equip/unequip in A Mesa de Escultura -> Habilidades).
 * Designed so every new skill can replace a chosen slot (spell, dash, exile, ultimate)
 * without adding extra buttons to the HUD.
 */
export const CUSTOM_SKILLS = {
  mil_laminas: {
    id: 'mil_laminas',
    slot: 'ultimate',
    extra: true,
    category: 'Habilidade Extra · Energia Negra',
    heroes: null, // null = disponível como extra para qualquer personagem
    name: 'Mil Lâminas',
    fullName: 'Mil Lâminas Negras',
    cooldown: 14.0,
    range: 12.5,
    description:
      'Abre 24 portais em três ondas. Do último selo cai uma espada colossal giratória que rompe a casca e imobiliza o alvo por 5 segundos.',
    glyph:
      'M16 3v20m-4-6h8m-4 6v6M7 6l5 14m-5-5 6-2M25 6l-5 14m5-5-6-2M4 17l4 9m20-9-4 9',
  },
};

export const SKILL_SLOTS = [
  { slot: 'ultimate', key: 'F', label: 'Suprema (F)' },
];

export function getHeroEquippedSkills(equippedSkills, hero) {
  if (!equippedSkills || typeof equippedSkills !== 'object') return {};
  if (hero && equippedSkills[hero] && typeof equippedSkills[hero] === 'object') {
    return equippedSkills[hero];
  }
  return equippedSkills;
}

export function getCustomSkillForSlot(equippedSkills, slot, hero = null) {
  const heroMap = getHeroEquippedSkills(equippedSkills, hero);
  const id = heroMap?.[slot];
  if (!id || id === 'default') return null;
  const def = CUSTOM_SKILLS[id];
  if (!def || def.slot !== slot) return null;
  if (hero && Array.isArray(def.heroes) && !def.heroes.includes(hero)) return null;
  return def;
}

const WAVE_TIMES = [0, 0.72, 1.44];
const FINISHER_TIME = 2.81;
const PIN_DURATION = 5;
const SWORD_POOL = 25;
const IMPACT_POOL = 72;
const EMBER_POOL = 96;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Pure simulation for Mil Lâminas Negras (testable in Node without WebGL).
 */
export function createDarkBladesSystem(enemySys, progression, callbacks = {}) {
  const state = {
    cd: 0,
    active: null,
    castCount: 0,
  };

  // Pool of animated 3D gothic dark-energy swords
  const swords = Array.from({ length: SWORD_POOL }, () => ({
    active: false,
    phase: 'hover', // 'hover' | 'fly' | 'stuck'
    t: 0,
    hoverDur: 0.42,
    flyDur: 0.24,
    stuckDur: 0.75,
    sx: 0, sy: 0, sz: 0,
    tx: 0, ty: 0, tz: 0,
    x: 0, y: 0, z: 0,
    dx: 0, dy: -1, dz: 0,
    len: 1.15,
    width: 0.11,
    giant: false,
    portalRadius: 0.35,
    seed: 0,
  }));

  // Pool of 3D X-slash & shockwave impact bursts when swords strike
  const impacts = Array.from({ length: IMPACT_POOL }, () => ({
    active: false,
    x: 0, y: 0, z: 0,
    t: 0,
    life: 0.42,
    scale: 1,
    giant: false,
    rot: 0,
  }));

  // Pool of rising dark-violet / crimson shadow embers
  const embers = Array.from({ length: EMBER_POOL }, () => ({
    active: false,
    x: 0, y: 0, z: 0,
    vx: 0, vy: 0, vz: 0,
    t: 0,
    life: 0.9,
    size: 0.12,
    crimson: false,
  }));

  let swordCursor = 0;
  let impactCursor = 0;
  let emberCursor = 0;

  function alloc(pool, getCur, setCur) {
    const start = getCur();
    for (let i = 0; i < pool.length; i++) {
      const idx = (start + i) % pool.length;
      if (!pool[idx].active) {
        setCur((idx + 1) % pool.length);
        return pool[idx];
      }
    }
    const slot = pool[start];
    setCur((start + 1) % pool.length);
    return slot;
  }

  function spawnImpact(x, y, z, giant = false, seedVal = 0) {
    const imp = alloc(impacts, () => impactCursor, (v) => { impactCursor = v; });
    imp.active = true;
    imp.x = x;
    imp.y = y;
    imp.z = z;
    imp.t = 0;
    imp.life = giant ? 0.65 : 0.36;
    imp.scale = giant ? 2.4 : 0.85 + seedVal * 0.45;
    imp.giant = giant;
    imp.rot = seedVal * TAU;

    // Emit 2-4 dark sparks/embers on impact
    const sparks = giant ? 5 : 2;
    for (let i = 0; i < sparks; i++) {
      const em = alloc(embers, () => emberCursor, (v) => { emberCursor = v; });
      const ang = (seedVal + i * 0.37) * TAU;
      const spd = (giant ? 3.2 : 1.7) * (0.5 + hash(seedVal * 91 + i));
      em.active = true;
      em.x = x;
      em.y = y + 0.15;
      em.z = z;
      em.vx = Math.cos(ang) * spd;
      em.vy = (giant ? 3.6 : 2.1) + hash(seedVal * 43 + i) * 2.0;
      em.vz = Math.sin(ang) * spd;
      em.t = 0;
      em.life = 0.55 + hash(seedVal * 19 + i) * 0.45;
      em.size = giant ? 0.18 : 0.09 + hash(seedVal * 7 + i) * 0.06;
      em.crimson = giant || i % 2 === 1;
    }
  }

  function hostilesInRange(cx, cz, range) {
    return enemySys.enemies.filter(
      (e) => e.alive && !(e.allyTime > 0) && Math.hypot(e.x - cx, e.z - cz) <= range + e.radius
    );
  }

  function spawnSwordVolley(cast, targets, count, mode) {
    const giant = mode === 'finisher';
    const hits = new Set();
    for (let i = 0; i < count; i++) {
      const sw = alloc(swords, () => swordCursor, (v) => { swordCursor = v; });
      const k = cast.seed + i * 2.17 + cast.t * 37.3;
      const r1 = hash(k), r2 = hash(k + 19.3), r3 = hash(k + 57.7);
      const target = targets.length ? targets[i % targets.length] : null;
      const a = i * 2.399 + r1;
      const radius = giant ? 0 : (target ? target.radius * .62 : 1 + r2 * 3.6);
      const ox = Math.cos(a) * radius, oz = Math.sin(a) * radius;
      const tx = (target?.x ?? cast.cx) + ox;
      const tz = (target?.z ?? cast.cz) + oz;
      const len = giant ? 4.5 : 1.05 + r1 * .58;
      const tipHeight = giant ? Math.min(2.75, (target?.scale ?? 0) * .72) - (target ? 0 : .06) : (target?.scale ?? 0) * (.40 + r3 * .30);
      const ty = H(tx, tz) + tipHeight + (giant ? len * .62 : .52);

      let sx, sy, sz;
      if (mode === 'halo') {
        const tArc = i / 7 - .5;
        const fanAng = cast.rot + PI + tArc * 2.8;
        sx = cast.ox + Math.sin(fanAng) * 2.5;
        sz = cast.oz + Math.cos(fanAng) * 2.5;
        sy = cast.oy + 1.9 + Math.cos(tArc * PI) + (i % 2) * .65;
      } else if (giant) {
        sx = tx; sz = tz; sy = H(tx, tz) + 10.4;
      } else if (mode === 'sky') {
        sx = tx + Math.cos(a) * (1.4 + r1 * 2);
        sz = tz + Math.sin(a) * (1.4 + r1 * 2);
        sy = H(tx, tz) + 5.2 + r3 * 2;
      } else {
        const flank = (i * TAU) / count + r1 * .24;
        sx = tx + Math.cos(flank) * (3.2 + r2 * 2.8);
        sz = tz + Math.sin(flank) * (3.2 + r2 * 2.8);
        sy = H(tx, tz) + 2.3 + r3 * 2;
      }

      Object.assign(sw, {
        active: true, phase: 'hover', t: giant ? 0 : -i * .031,
        hoverDur: giant ? .74 : .38,
        id: giant ? 24 : (cast.waveIndex - 1) * 8 + i, emerge: giant ? .30 : .135,
        flyDur: giant ? .59 : .18 + r2 * .08,
        stuckDur: giant ? PIN_DURATION : .48 + r1 * .22,
        sx, sy, sz, tx, ty, tz, x: sx, y: sy, z: sz, len, giant,
        width: giant ? .38 : .095 + r2 * .035,
        portalRadius: giant ? 3.9 : .39 + r2 * .16,
        seed: r1, target, pinned: null, ox, oz, tipHeight,
        hits, wave: cast.waveIndex - 1, singleTarget: targets.length === 1,
      });
      aim(sw);
    }
  }

  function canHit(e) {
    return e?.alive && !(e.allyTime > 0) && (!e.farmGolem || (e.titanEngaged && !e.titanReturning));
  }

  function aim(sw) {
    const e = sw.target;
    if (canHit(e)) {
      sw.tx = e.x + sw.ox;
      sw.tz = e.z + sw.oz;
      sw.ty = H(sw.tx, sw.tz) + (e.hopY || 0) + sw.tipHeight + (sw.giant ? sw.len * .62 : .52);
    }
    if (sw.giant) {
      sw.dx = 0; sw.dy = -1; sw.dz = 0;
    } else {
      const dx = sw.tx - sw.sx, dy = sw.ty - sw.sy, dz = sw.tz - sw.sz;
      const length = Math.hypot(dx, dy, dz) || 1;
      sw.dx = dx / length; sw.dy = dy / length; sw.dz = dz / length;
    }
  }

  function release(sw) {
    if (sw.pinned) delete sw.pinned.darkBladePin;
    sw.pinned = null;
  }

  function land(sw) {
    const e = sw.target;
    const tipY = sw.y + sw.dy * sw.len * .62;
    spawnImpact(sw.x, tipY, sw.z, sw.giant, sw.seed);
    if (!sw.giant) {
      if (!canHit(e) || sw.hits.has(e)) return;
      sw.hits.add(e);
      const power = progression.getDerivedStats().damageMult;
      enemySys.applyDamage(e, 22 * (sw.singleTarget ? 1.25 : 1) * power, {
        color: '#e094ff', addCrack: sw.wave === 2 ? 1 : 0,
      });
      if (e.alive) e.stun = Math.max(e.stun ?? 0, e.isBoss ? .18 : .34);
      return;
    }
    sfx.darkBladesFinisher?.();
    callbacks.onShake?.(.42);
    if (!canHit(e)) return;
    const power = progression.getDerivedStats().damageMult;
    const dmg = enemySys.applyDamage(e, (48 + (e.cracks || 0) * 12) * power, {
      tag: 'LÂMINAS!', color: '#ff5294', addCrack: 1, breaksShell: true,
      shellReason: 'Mil Lâminas Negras',
    });
    if (dmg > 0 && e.alive) {
      enemySys.interrupt?.(e, 0);
      e.familyCast = null;
      if (e.aiState === 'windup' || e.aiState === 'lunge') e.aiState = 'chase';
      e.attackBlend = e.strikeBlend = e.moving = 0;
      e.darkBladePin = true;
      sw.pinned = e;
      callbacks.onNotice?.('MIL LÂMINAS NEGRAS · Alvo imobilizado por 5 s!');
    }
  }

  const waveModes = ['halo', 'ring', 'sky'];
  function spawnWave(cast, targets) {
    const wave = cast.waveIndex++;
    const shift = (wave * 8) % (targets.length || 1);
    spawnSwordVolley(cast, targets.slice(shift).concat(targets.slice(0, shift)), 8, waveModes[wave]);
    if (wave > 0) sfx.darkBladesWave?.(wave);
    if (wave > 0 && targets.length) callbacks.onShake?.(.09);
  }

  function cast(player, preferredTarget = null) {
    if (state.cd > 0 || state.active) return false;
    const def = CUSTOM_SKILLS.mil_laminas;
    const derived = progression.getDerivedStats();
    const targets = hostilesInRange(player.x, player.z, def.range).filter(canHit);

    let focus = targets.includes(preferredTarget) && canHit(preferredTarget) ? preferredTarget : null;
    if (!focus && targets.length > 0) {
      focus = targets.slice().sort(
        (a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z)
      )[0];
    }

    let cx = player.x + Math.sin(player.rot) * 4.5;
    let cz = player.z + Math.cos(player.rot) * 4.5;
    if (focus) {
      const dx = focus.x - player.x;
      const dz = focus.z - player.z;
      if (Math.hypot(dx, dz) > 0.01) player.rot = Math.atan2(dx, dz);
      cx = focus.x;
      cz = focus.z;
    }

    const activeCast = {
      t: 0,
      waveIndex: 0,
      finisher: null,
      focus,
      ox: player.x,
      oy: player.y ?? H(player.x, player.z),
      oz: player.z,
      rot: player.rot,
      cx,
      cz,
      seed: (state.castCount + 1) * 13.37,
    };

    state.active = activeCast;
    state.cd = def.cooldown * derived.cdMult;
    state.castCount++;
    player.invuln = Math.max(player.invuln || 0, 0.85);

    spawnWave(activeCast, targets);
    sfx.darkBladesCast?.();
    callbacks.onShake?.(0.22);
    callbacks.onNotice?.('MIL LÂMINAS NEGRAS · Domínio das sombras aberto!');
    return true;
  }

  function update(dt, player) {
    state.cd = Math.max(0, state.cd - dt);

    for (const sw of swords) {
      if (!sw.active) continue;
      sw.t += dt;
      if (sw.phase === 'hover') {
        aim(sw);
        if (sw.giant) {
          sw.sx = sw.tx;
          sw.sz = sw.tz;
          sw.sy = H(sw.tx, sw.tz) + 10.4;
        }
        const k = clamp(sw.t / sw.hoverDur, 0, 1);
        const pull = sw.giant ? sw.len * .35 * (1 - k) : Math.sin(k * PI) * .28;
        sw.x = sw.sx - sw.dx * pull;
        sw.y = sw.sy - sw.dy * pull;
        sw.z = sw.sz - sw.dz * pull;
        if (sw.t >= sw.hoverDur) {
          sw.phase = 'fly';
          sw.t -= sw.hoverDur;
        }
      }
      if (sw.phase === 'fly') {
        aim(sw);
        const k = clamp(sw.t / sw.flyDur, 0, 1);
        const ease = sw.giant ? k * k * (.75 + .25 * k) : k * k * (2 - k);
        sw.x = mix(sw.sx, sw.tx, ease);
        sw.y = mix(sw.sy, sw.ty, ease);
        sw.z = mix(sw.sz, sw.tz, ease);
        if (k >= 1) {
          sw.phase = 'stuck';
          sw.t -= sw.flyDur;
          land(sw);
        }
      }
      if (sw.phase === 'stuck') {
        if (sw.pinned && !canHit(sw.pinned)) release(sw);
        if (sw.pinned) {
          aim(sw);
          sw.x = sw.tx; sw.y = sw.ty; sw.z = sw.tz;
        }
        if (sw.t + 1e-9 >= sw.stuckDur) {
          release(sw);
          sw.active = false;
        }
      }
    }

    for (const imp of impacts) {
      if (!imp.active) continue;
      imp.t += dt;
      if (imp.t >= imp.life) imp.active = false;
    }

    for (const em of embers) {
      if (!em.active) continue;
      em.t += dt;
      em.x += em.vx * dt;
      em.y += em.vy * dt;
      em.z += em.vz * dt;
      em.vx *= Math.max(0, 1 - dt * 2.2);
      em.vz *= Math.max(0, 1 - dt * 2.2);
      if (em.t >= em.life) em.active = false;
    }

    const c = state.active;
    if (!c) return;
    c.t += dt;
    c.ox = mix(c.ox, player.x, Math.min(1, dt * 6));
    c.oy = mix(c.oy, player.y ?? H(player.x, player.z), Math.min(1, dt * 6));
    c.oz = mix(c.oz, player.z, Math.min(1, dt * 6));

    // Ambient rising dark energy embers around the hero while casting
    if (c.t < FINISHER_TIME && Math.random() < Math.min(1, dt * 26)) {
      const em = alloc(embers, () => emberCursor, (v) => { emberCursor = v; });
      const ang = hash(c.t * 113 + emberCursor) * TAU;
      const rad = 0.6 + hash(c.t * 47 + emberCursor) * 2.2;
      em.active = true;
      em.x = c.ox + Math.cos(ang) * rad;
      em.y = c.oy + 0.2;
      em.z = c.oz + Math.sin(ang) * rad;
      em.vx = Math.cos(ang) * 0.4;
      em.vy = 2.4 + hash(c.t * 17) * 1.6;
      em.vz = Math.sin(ang) * 0.4;
      em.t = 0;
      em.life = 0.75;
      em.size = 0.11;
      em.crimson = emberCursor % 3 === 0;
    }

    const def = CUSTOM_SKILLS.mil_laminas;
    while (c.waveIndex < WAVE_TIMES.length && c.t >= WAVE_TIMES[c.waveIndex]) {
      spawnWave(c, hostilesInRange(c.ox, c.oz, def.range).filter(canHit));
    }
    if (!c.finisher && c.t >= FINISHER_TIME) {
      const valid = hostilesInRange(c.ox, c.oz, def.range + 1).filter(canHit);
      const focus = valid.includes(c.focus) ? c.focus : valid.reduce((best, e) => {
        const dist = (obj) => Math.hypot(obj.x - c.cx, obj.z - c.cz);
        return !best || dist(e) < dist(best) ? e : best;
      }, null);
      spawnSwordVolley(c, focus ? [focus] : [], 1, 'finisher');
      c.finisher = swords[(swordCursor + swords.length - 1) % swords.length];
    }
    // The embedded sword outlives the short casting animation.
    if (c.finisher?.phase === 'stuck' || (c.finisher && !c.finisher.active)) state.active = null;
  }

  function reset() {
    for (const sw of swords) {
      release(sw);
      sw.active = false;
    }
    for (const pool of [impacts, embers]) for (const slot of pool) slot.active = false;
    state.active = null;
    state.cd = 0;
  }

  return {
    state,
    swords,
    impacts,
    embers,
    cast,
    update,
    reset,
  };
}

/**
 * Cinematic Batched WebGL1 Renderer for Mil Lâminas Negras:
 * - Individual floating circular void rift portals behind every summoned sword
 * - Sculpted gothic obsidian 3D swords with glowing center energy spines, winged crossguards & pommels
 * - High-speed comet trails & twin X-shaped dimensional slash impacts
 * - Spinning ground & sky dark magic sigils + rising shadow embers
 * Static sword mesh on the GPU; particle, seal and impact triangles batched together.
 */
export function createDarkBladesVFX(renderer) {
  const gl = renderer.gl;
  const mesh = createAstralMesh(gl);
  const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  let eye;
  function compile(kind, code) {
    const sh = gl.createShader(kind);
    gl.shaderSource(sh, code);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'DarkBlades VFX shader error');
    }
    return sh;
  }

  const program = gl.createProgram();
  const vs = compile(
    gl.VERTEX_SHADER,
    'attribute vec3 xyz; attribute vec4 rgba; uniform mat4 vp; varying mediump vec4 c; void main(){ c = rgba; gl_Position = vp * vec4(xyz, 1.0); }'
  );
  const fs = compile(
    gl.FRAGMENT_SHADER,
    'precision mediump float; varying mediump vec4 c; void main(){ gl_FragColor = c; }'
  );
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  const aPos = gl.getAttribLocation(program, 'xyz');
  const aCol = gl.getAttribLocation(program, 'rgba');
  const uVP = gl.getUniformLocation(program, 'vp');
  const vbo = gl.createBuffer();
  const MAX_VERTS = 65536;
  const data = new Float32Array(MAX_VERTS * 7);
  let cursor = 0;

  const OBSIDIAN = [0.04, 0.015, 0.08];
  const VIOLET = [0.74, 0.26, 1.0];
  const CRIMSON = [1.0, 0.18, 0.48];
  const HOT_CORE = [0.98, 0.80, 1.0];

  function pushVert(x, y, z, r, g, b, a) {
    if (cursor + 7 > data.length) return;
    data[cursor++] = x;
    data[cursor++] = y;
    data[cursor++] = z;
    data[cursor++] = r;
    data[cursor++] = g;
    data[cursor++] = b;
    data[cursor++] = clamp(a, 0, 1);
  }

  function pushTri(p1, p2, p3, col, a1, a2 = a1, a3 = a1) {
    if (cursor + 21 > data.length) return;
    pushVert(p1[0], p1[1], p1[2], col[0], col[1], col[2], a1);
    pushVert(p2[0], p2[1], p2[2], col[0], col[1], col[2], a2);
    pushVert(p3[0], p3[1], p3[2], col[0], col[1], col[2], a3);
  }

  function pushQuad(a, b, c, d, col, opA, opB = opA) {
    pushTri(a, b, c, col, opA, opA, opB);
    pushTri(a, c, d, col, opA, opB, opB);
  }

  function drawGroundRing(cx, cy, cz, rIn, rOut, col, alpha, segs = 28, rotOffset = 0) {
    if (alpha < 0.02 || rOut <= rIn) return;
    for (let i = 0; i < segs; i++) {
      const a0 = rotOffset + (i * TAU) / segs;
      const a1 = rotOffset + ((i + 1) * TAU) / segs;
      const p0 = [cx + Math.cos(a0) * rIn, cy, cz + Math.sin(a0) * rIn];
      const p1 = [cx + Math.cos(a1) * rIn, cy, cz + Math.sin(a1) * rIn];
      const p2 = [cx + Math.cos(a1) * rOut, cy, cz + Math.sin(a1) * rOut];
      const p3 = [cx + Math.cos(a0) * rOut, cy, cz + Math.sin(a0) * rOut];
      pushQuad(p0, p1, p2, p3, col, alpha, alpha * 0.14);
    }
  }

  function drawMagicSigil(cx, cy, cz, radius, time, alpha, accentCol) {
    if (alpha < 0.03) return;
    drawGroundRing(cx, cy, cz, radius * 0.55, radius * 0.94, OBSIDIAN, alpha * 0.72, 28);
    drawGroundRing(cx, cy + 0.015, cz, radius * 0.90, radius * 1.06, accentCol, alpha * 0.85, 28);
    drawGroundRing(cx, cy + 0.02, cz, radius * 0.36, radius * 0.44, HOT_CORE, alpha * 0.65, 20);
    // 8 rotating star-blade rune spokes inside the dark domain circle
    const spin = time * 1.8;
    for (let i = 0; i < 8; i++) {
      const a = spin + (i * TAU) / 8;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa * radius * 0.06, pz = ca * radius * 0.06;
      const inner = [cx + ca * radius * 0.38, cy + 0.025, cz + sa * radius * 0.38];
      const tip = [cx + ca * radius * 1.12, cy + 0.025, cz + sa * radius * 1.12];
      const L = [inner[0] - px, cy + 0.025, inner[2] - pz];
      const R = [inner[0] + px, cy + 0.025, inner[2] + pz];
      pushTri(L, R, tip, i % 2 === 0 ? accentCol : OBSIDIAN, alpha * 0.78, alpha * 0.78, alpha * 0.25);
    }
  }

  function basisFromDir(fx, fy, fz) {
    const ux = Math.abs(fy) > 0.9 ? 1 : 0;
    const uy = Math.abs(fy) > 0.9 ? 0 : 1;
    let s1x = -fz * uy;
    let s1y = fz * ux;
    let s1z = fx * uy - fy * ux;
    const s1l = Math.hypot(s1x, s1y, s1z) || 1;
    s1x /= s1l; s1y /= s1l; s1z /= s1l;
    const s2x = s1y * fz - s1z * fy;
    const s2y = s1z * fx - s1x * fz;
    const s2z = s1x * fy - s1y * fx;
    return [[s1x, s1y, s1z], [s2x, s2y, s2z]];
  }

  const hex = h => h.match(/../g).map(x=>parseInt(x,16)/255);
  const colors = Object.fromEntries(['fff1ff','dfaaff','9e55f2','c770fb','ffe3fa','9a62e0','eaddff','140822','ae56f5','fff0fd','fbc3e0','ba8af0','d585ff','ffe0fa'].map(h=>[h,hex(h)]));
  const dot3 = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const plus = (o,u,x,v,y,d,z=0) => o.map((q,i)=>q+u[i]*x+v[i]*y+d[i]*z);
  function ribbon(a,b,col,alpha,wa,wb=wa){
    if(alpha<.012)return;
    const v=b.map((p,i)=>p-a[i]),e=eye.map((p,i)=>p-a[i]);
    const n=[v[1]*e[2]-v[2]*e[1],v[2]*e[0]-v[0]*e[2],v[0]*e[1]-v[1]*e[0]],l=Math.hypot(...n);
    if(l<1e-8)return;
    pushQuad(a.map((p,i)=>p+n[i]*wa/l),a.map((p,i)=>p-n[i]*wa/l),
      b.map((p,i)=>p-n[i]*wb/l),b.map((p,i)=>p+n[i]*wb/l),col,alpha);
  }
  function drawSword3D(sw, time) {
    const quiet=!!reduced?.matches;
    const d=[sw.dx,sw.dy,sw.dz];
    const [u,v]=basisFromDir(...d);
    const age=sw.phase==='hover'?sw.t:sw.hoverDur+(sw.phase==='fly'?sw.t:sw.flyDur+sw.t);
    const fire=sw.hoverDur;
    const len=sw.len, size=len/modelSpan;
    const off=len*(.62-.55);
    const portal=plus([sw.sx,sw.sy,sw.sz],u,0,v,0,d,off);
    const spec={open:0,emerge:sw.emerge,fire,id:sw.id,hero:sw.giant,final:sw.giant,width:sw.width,origin:portal};
    const seal=sealAt(spec,age);
    const point=(a,r,h=0)=>plus(portal,u,Math.cos(a)*r,v,Math.sin(a)*r,d,h);
    for(const b of sealDust(spec,age,quiet)){
      const p=point(b.angle,b.radius,b.depth);
      const c=colors[b.tone===0?'fff1ff':b.tone<4?'dfaaff':'9e55f2'];
      if(!quiet&&b.tone<5)ribbon(point(b.angle+b.arc,b.radius*(age<sw.emerge?1.038:.966),b.depth*(age<sw.emerge?1.16:.77)),p,c,b.alpha*.48,b.size*.31);
      const l=plus(p,u,-b.size,v,0,d),r=plus(p,u,b.size,v,0,d);
      pushTri(l,r,plus(p,u,0,v,b.size*1.5,d),c,b.alpha);
      pushTri(l,plus(p,u,0,v,-b.size*1.5,d),r,c,b.alpha);
    }
    if(seal?.alpha>.018){
      const {r:R,spin,flare,sweep}=seal;
      const k=seal.alpha*smooth(.41,.94,clamp(age/sw.emerge,0,1));
      const accent=colors[sw.giant?'c770fb':'9a62e0'],white=colors[sw.giant?'ffe3fa':'eaddff'];
      const segs=sw.giant?24:15, glyphs=sw.giant?8:5;
      const back=plus(portal,u,0,v,0,d,-.075);
      for(let j=0;j<segs;j++){
        const a=spin+j*TAU/segs,b=a+TAU/segs;
        pushTri(back,point(a,.93*R,-.075),point(b,.93*R,-.075),colors['140822'],k*.76);
        pushQuad(point(a,R),point(b,R),point(b,R*1.75,-.08),point(a,R*1.75,-.08),colors.ae56f5,k*(.16+.16*flare),0);
        for(const [r,w,c,o,z] of [[R,.075+R*.061,accent,k*.84,.003],[R,.027+R*.019,white,k*(.88+flare*.12),.006],[.70*R,.035+R*.02,accent,k*.83,.004]]){
          const aa=r===R?a:-2*spin+a,bb=aa+TAU/segs;
          pushQuad(point(aa,r-w*.5,z),point(bb,r-w*.5,z),point(bb,r+w*.5,z),point(aa,r+w*.5,z),c,o);
        }
      }
      if(sw.giant)for(let band=0;band<3;band++)for(let j=0;j<12;j++){
        const a=j*TAU/12, fx=sealStage(age*1.08,band,a,fire*1.08,(fire+.23)*1.08);
        if(fx.body<.04)continue;
        const theta=a+spin*(band%2?-1:1)*(.8+band*.25),r=(.81+.36*band)*fx.scale*R/1.8;
        const c=fx.hot>.4?colors.fff0fd:band%2?white:accent;
        for(let n=0;n<3;n++)ribbon(point(theta+n*.12,r,fx.z*.64),point(theta+(n+1)*.12,r,fx.z*.64),c,k*fx.body*.88,.024+fx.hot*.05);
      }
      if(sweep>.62)for(let j=0;j<glyphs;j++){
        const a=spin+j*TAU/glyphs,delta=sw.giant?.12:.15;
        const p=point(a-delta,.83*R,.012),q=point(a,.96*R,.012),r=point(a+delta,.83*R,.012);
        const alpha=k*smooth(.62,1,sweep),w=.0155+R*.0065;
        ribbon(p,q,white,alpha*.96,w);ribbon(q,r,white,alpha*.96,w);ribbon(r,p,white,alpha*.96,w);
        if(j%2===0&&!quiet){
          const drift=.19*smooth(0,.30,age)+.22*flare;
          ribbon(point(a+.19,R*(1.08+drift)),point(a+.25,R*(1.18+drift)),white,alpha*(.45+flare*.45),.019+R*.006);
        }
      }
    }
    if(age<=sw.emerge)return;
    const alpha=smooth(sw.emerge,sw.emerge+.035,age)*(sw.phase==='stuck'
      ?1-smooth(sw.stuckDur-(sw.giant?.41:.47),sw.stuckDur,sw.t):1);
    if(alpha<.015)return;
    if(sw.giant&&sw.pinned&&sw.phase==='stuck'){
      drawMagicSigil(sw.x,H(sw.x,sw.z)+.10,sw.z,1.05+sw.pinned.radius*.85,time*.8,alpha*.80,VIOLET);
    }
    const rolls=sw.giant&&sw.phase==='fly'?2*TAU*clamp(sw.t/sw.flyDur,0,1):0;
    const c=Math.cos(rolls),s=Math.sin(rolls);
    const U=u.map((p,i)=>p*c+v[i]*s), V=v.map((p,i)=>p*c-u[i]*s);
    const forward=sw.phase==='hover'?off+mix(-.028,len*.55,smooth(sw.emerge,fire-.06,age)):len*.62;
    const tip=plus(sw.phase==='hover'?[sw.sx,sw.sy,sw.sz]:[sw.x,sw.y,sw.z],U,0,V,0,d,forward);
    const origin=plus(tip,U,0,V,0,d,-tipY*size);
    const clip=sw.phase==='stuck'?-10:dot3(portal.map((p,i)=>p-origin[i]),d)/size;
    const fx=sampleAstral(Math.max(0,age-sw.emerge)+sw.id*.027,age-fire,quiet);
    mesh.draw(origin,U,d,V,size,clip,alpha,fx);
    const world=([x,y,z])=>plus(origin,U,x*size,V,z*size,d,y*size);
    function strokes(p,width,col,opacity,weights){
      for(let j=1;j<p.length;j++){
        let a=p[j-1],b=p[j],ap=a[1]>=clip,bp=b[1]>=clip;
        if(!ap&&!bp)continue;
        if(ap!==bp){const q=a.map((x,i)=>mix(x,b[i],(clip-a[1])/(b[1]-a[1])));if(ap)b=q;else a=q;}
        const wid=width*size*.0195;
        ribbon(world(a),world(b),col,opacity,wid*(weights?.[j-1]??1),wid*(weights?.[j]??1));
      }
    }
    for(const sig of sigils)strokes(sig.p,sig.width,markColors.get(sig),alpha*.86);
    for(const stroke of fx.strokes){
      if(!sw.giant&&stroke.p.length<3)continue;
      const col=stroke.rgb.map(x=>x/255);
      if(stroke.glow>.07)strokes(stroke.p,stroke.width*(sw.giant?1.65:1.05),col,alpha*stroke.alpha*.26,stroke.weights);
      strokes(stroke.p,stroke.width*(sw.giant?1:.66),col,alpha*stroke.alpha,stroke.weights);
    }
    if(sw.phase==='fly'){
      const trajectory=(t)=>{
        const k=clamp(t/sw.flyDur,0,1),g=sw.giant?k*k*(.75+.25*k):k*k*(2-k);
        return plus([mix(sw.sx,sw.tx,g),mix(sw.sy,sw.ty,g),mix(sw.sz,sw.tz,g)],u,0,v,0,d,len*.62);
      };
      for(let j=5;j>0;j--){
        const a=Math.max(0,sw.t-j*.028),b=Math.max(0,sw.t-(j-1)*.028);
        if(b-a<.001)continue;
        const opacity=alpha*(1-j/6);
        ribbon(trajectory(a),trajectory(b),colors[sw.giant?'fbc3e0':'ba8af0'],opacity*.75,(1-j/7)*(sw.giant?.155:.06));
        if(sw.giant&&!quiet){
          const curl=t=>{const f=clamp(t/sw.flyDur,0,1),ang=f*2*TAU*1.45,r=.45+.21*f;return plus(trajectory(t),u,Math.cos(ang)*r,v,Math.sin(ang)*r,d);};
          ribbon(curl(a),curl(b),colors[j%2?'d585ff':'ffe0fa'],opacity*.73,.025+.07*trailWidth(1-j/6));
        }
      }
    }
  }

  function drawImpact(imp) {
    const k = clamp(imp.t / imp.life, 0, 1);
    const fade = 1 - smooth(0.15, 1.0, k);
    if (fade < 0.03) return;
    const col = imp.giant ? CRIMSON : VIOLET;
    const s = imp.scale * (0.45 + 0.95 * smooth(0, 0.25, k));

    // Twin dramatic X-shaped dimensional slash flashes!
    for (const tilt of [-0.68, 0.68]) {
      const a = imp.rot + tilt;
      const dx = Math.cos(a) * s;
      const dz = Math.sin(a) * s;
      const dy = s * (tilt > 0 ? 0.55 : -0.55);
      const w = s * 0.14 * fade;
      const p1 = [imp.x - dx, imp.y - dy, imp.z - dz];
      const p2 = [imp.x + dx, imp.y + dy, imp.z + dz];
      const midTop = [imp.x, imp.y + w * 2.2, imp.z];
      const midBot = [imp.x, imp.y - w * 2.2, imp.z];
      pushTri(p1, midTop, p2, col, 0.0, fade * 0.95, 0.0);
      pushTri(p1, p2, midBot, col, 0.0, 0.0, fade * 0.95);
      // Black core slash line
      const coreTop = [imp.x, imp.y + w, imp.z];
      const coreBot = [imp.x, imp.y - w, imp.z];
      pushTri(p1, coreTop, p2, OBSIDIAN, 0.0, fade * 0.95, 0.0);
      pushTri(p1, p2, coreBot, OBSIDIAN, 0.0, 0.0, fade * 0.95);
    }

    // Expanding ground impact ripple
    const gy = H(imp.x, imp.z) + 0.07;
    const r = (0.2 + k * 1.45) * imp.scale;
    drawGroundRing(imp.x, gy, imp.z, r * 0.72, r, col, fade * 0.8, 16);
  }

  function drawEmber(em) {
    const k = clamp(em.t / em.life, 0, 1);
    const fade = 1 - smooth(0.35, 1.0, k);
    if (fade < 0.03) return;
    const s = em.size * (1 - k * 0.45);
    const col = em.crimson ? CRIMSON : VIOLET;
    // Crisp glowing diamond mote with obsidian core
    const top = [em.x, em.y + s * 1.6, em.z];
    const bot = [em.x, em.y - s * 1.6, em.z];
    const l = [em.x - s, em.y, em.z];
    const r = [em.x + s, em.y, em.z];
    const f = [em.x, em.y, em.z + s];
    const b = [em.x, em.y, em.z - s];
    pushTri(l, r, top, col, fade * 0.85, fade * 0.85, fade);
    pushTri(l, bot, r, col, fade * 0.85, fade * 0.4, fade * 0.85);
    pushTri(f, b, top, OBSIDIAN, fade * 0.8, fade * 0.8, fade * 0.9);
    pushTri(f, bot, b, OBSIDIAN, fade * 0.8, fade * 0.5, fade * 0.8);
  }

  function render(vp, bladesSys, time, cameraEye) {
    cursor = 0;
    eye = cameraEye;
    if (!bladesSys.swords.some(sw=>sw.active) && !bladesSys.impacts.some(i=>i.active) && !bladesSys.embers.some(e=>e.active)) return;
    mesh.begin(vp,eye);

    const c = bladesSys.state.active;
    if (c) {
      const fadeIn = smooth(0, 0.20, c.t);
      const env = fadeIn * (1 - smooth(FINISHER_TIME, FINISHER_TIME + .58, c.t));
      drawMagicSigil(c.ox, H(c.ox, c.oz) + .08, c.oz, 2.55, time, env * .9, VIOLET);

      const sw = c.finisher;
      if (sw) {
        const pulse = 1 + Math.sin(time * 12) * .06;
        const strength = sw.phase === 'hover' ? smooth(0, .3, sw.t) : 1;
        drawMagicSigil(sw.tx, H(sw.tx, sw.tz) + .08, sw.tz, 1.8 * pulse, -time * 1.3, strength * .83, CRIMSON);
      }
    }

    // Draw depth-tested swords, then translucent arcane effects in one batch.
    for (const sw of bladesSys.swords) {
      if (sw.active) drawSword3D(sw, time);
    }
    mesh.end();
    for (const imp of bladesSys.impacts) {
      if (imp.active) drawImpact(imp);
    }
    for (const em of bladesSys.embers) {
      if (em.active) drawEmber(em);
    }

    if (cursor === 0) { gl.useProgram(renderer.program); return; }

    gl.useProgram(program);
    gl.uniformMatrix4fv(uVP, false, vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, cursor), gl.DYNAMIC_DRAW);

    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 28, 12);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, cursor / 7);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    gl.disableVertexAttribArray(aPos);
    gl.disableVertexAttribArray(aCol);
    if (renderer.program) gl.useProgram(renderer.program);
  }

  return { render };
}
