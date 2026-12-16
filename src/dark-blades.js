import {atlasGLSL} from './atlas.js';
import { PI, TAU, clamp, mix, smooth } from './math.js';
import { H } from './world.js?v=029';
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
      'Abre um domínio de portais sombrios e invoca uma tempestade de espadas de energia negra que perfuram todos os inimigos em área, deixam cortes dimensionais e rompem a casca dura na rajada final.',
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

const WAVE_TIMES = [0.50, 0.72, 0.94, 1.16, 1.38, 1.60, 1.84];
const FINISHER_TIME = 2.12;
const TOTAL_DURATION = 2.95;
const SWORD_POOL = 240;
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

  function spawnSwordVolley(cast, targets, count, mode = 'halo', giant = false) {
    for (let i = 0; i < count; i++) {
      const sw = alloc(swords, () => swordCursor, (v) => { swordCursor = v; });
      const k = cast.seed + i * 2.17 + cast.t * 37.3;
      const r1 = hash(k);
      const r2 = hash(k + 19.3);
      const r3 = hash(k + 57.7);

      let tx, ty, tz;
      if (targets.length > 0) {
        const tgt = targets[i % targets.length];
        const spread = giant ? 0.55 + r2 * 0.9 : 0.55 + tgt.radius * 0.75;
        const ang = (i * 2.399) + r1 * 0.8;
        tx = tgt.x + Math.cos(ang) * spread * (0.25 + 0.75 * r2);
        tz = tgt.z + Math.sin(ang) * spread * (0.25 + 0.75 * r2);
        ty = H(tx, tz) + (giant ? 0.18 : 0.22 + r3 * tgt.scale * 0.85);
      } else {
        const ang = (i * 2.399) + r1;
        const rad = giant ? 0.6 + r2 * 3.4 : 0.8 + r2 * 6.8;
        tx = cast.cx + Math.cos(ang) * rad;
        tz = cast.cz + Math.sin(ang) * rad;
        ty = H(tx, tz) + 0.14;
      }

      let sx, sy, sz;
      if (mode === 'halo') {
        // Triple-arc Gate-of-Babylon celestial fan behind the caster!
        const arcLayer = i % 3;
        const tArc = count > 1 ? (i / (count - 1)) - 0.5 : 0;
        const fanAng = cast.rot + PI + tArc * (2.3 + arcLayer * 0.35);
        const fanRad = 1.55 + arcLayer * 0.95 + r2 * 0.35;
        sx = cast.ox + Math.sin(fanAng) * fanRad;
        sz = cast.oz + Math.cos(fanAng) * fanRad;
        sy = cast.oy + 1.35 + arcLayer * 0.88 + Math.cos(tArc * PI) * 1.15 + r3 * 0.35;
      } else if (mode === 'sky' || giant) {
        // Spiral ring of dark rifts high in the sky plunging straight down!
        const skyAng = (i * TAU) / Math.max(1, count) + cast.t * 1.7 + r1 * 0.3;
        const skyRad = giant ? 0.8 + (i % 3) * 1.15 : 1.2 + r1 * 5.8;
        sx = tx + Math.cos(skyAng) * skyRad;
        sz = tz + Math.sin(skyAng) * skyRad;
        sy = H(tx, tz) + (giant ? 7.6 + r3 * 2.6 : 5.4 + r3 * 3.6);
      } else {
        // Encircling flank rifts surrounding the enemies from all sides!
        const ringAng = (i * TAU) / Math.max(1, count) + r1 * 0.4;
        const ringRad = 3.2 + r2 * 2.8;
        sx = tx + Math.cos(ringAng) * ringRad;
        sz = tz + Math.sin(ringAng) * ringRad;
        sy = H(tx, tz) + 2.2 + r3 * 2.4;
      }

      const ddx = tx - sx;
      const ddy = ty - sy;
      const ddz = tz - sz;
      const dlen = Math.hypot(ddx, ddy, ddz) || 1;

      sw.active = true;
      sw.phase = 'hover';
      sw.t = 0;
      sw.hoverDur = giant ? 0.24 + r3 * 0.14 : (mode === 'halo' ? 0.22 + (i / Math.max(1, count)) * 0.36 : 0.16 + r3 * 0.20);
      sw.flyDur = giant ? 0.17 : 0.16 + r2 * 0.10;
      sw.stuckDur = giant ? 1.15 : 0.52 + r1 * 0.30;
      sw.sx = sx; sw.sy = sy; sw.sz = sz;
      sw.tx = tx; sw.ty = ty; sw.tz = tz;
      sw.x = sx; sw.y = sy; sw.z = sz;
      sw.dx = ddx / dlen;
      sw.dy = ddy / dlen;
      sw.dz = ddz / dlen;
      sw.len = giant ? 2.95 + r1 * 0.75 : 1.05 + r1 * 0.58;
      sw.width = giant ? 0.26 : 0.095 + r2 * 0.035;
      sw.giant = giant;
      sw.portalRadius = giant ? 0.92 : 0.36 + r2 * 0.16;
      sw.seed = r1;
    }
  }

  function cast(player, preferredTarget = null) {
    if (state.cd > 0 || state.active) return false;
    const def = CUSTOM_SKILLS.mil_laminas;
    const derived = progression.getDerivedStats();
    const targets = hostilesInRange(player.x, player.z, def.range);

    let focus = preferredTarget && preferredTarget.alive ? preferredTarget : null;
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
      finished: false,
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

    // Dramatic opening: 45 obsidian swords emerge from triple-arc floating void portals behind the hero!
    spawnSwordVolley(activeCast, targets, 45, 'halo', false);
    sfx.darkBladesCast?.();
    callbacks.onShake?.(0.22);
    callbacks.onNotice?.('MIL LÂMINAS NEGRAS · Domínio das sombras aberto!');
    return true;
  }

  function update(dt, player) {
    state.cd = Math.max(0, state.cd - dt);

    // Update swords & trigger crisp impact bursts the instant each blade lands!
    for (const sw of swords) {
      if (!sw.active) continue;
      sw.t += dt;
      if (sw.phase === 'hover') {
        const k = clamp(sw.t / sw.hoverDur, 0, 1);
        const pull = Math.sin(k * PI) * (sw.giant ? 0.65 : 0.28);
        sw.x = sw.sx - sw.dx * pull;
        sw.y = sw.sy - sw.dy * pull;
        sw.z = sw.sz - sw.dz * pull;
        if (sw.t >= sw.hoverDur) {
          sw.phase = 'fly';
          sw.t = 0;
        }
      } else if (sw.phase === 'fly') {
        const k = clamp(sw.t / sw.flyDur, 0, 1);
        const ease = k * k * (2 - k * 0.5);
        sw.x = mix(sw.sx, sw.tx, clamp(ease, 0, 1));
        sw.y = mix(sw.sy, sw.ty, clamp(ease, 0, 1));
        sw.z = mix(sw.sz, sw.tz, clamp(ease, 0, 1));
        if (k >= 1) {
          sw.phase = 'stuck';
          sw.t = 0;
          sw.x = sw.tx;
          sw.y = sw.ty;
          sw.z = sw.tz;
          spawnImpact(sw.tx, sw.ty, sw.tz, sw.giant, sw.seed);
        }
      } else {
        if (sw.t >= sw.stuckDur) sw.active = false;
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
    const derived = progression.getDerivedStats();

    // Staggered multi-angle waves: alternating sky rain, encircling flanks, and caster halo!
    const waveModes = ['sky', 'ring', 'sky', 'halo', 'ring', 'sky', 'ring'];
    while (c.waveIndex < WAVE_TIMES.length && c.t >= WAVE_TIMES[c.waveIndex]) {
      const idx = c.waveIndex++;
      const targets = hostilesInRange(c.ox, c.oz, def.range);
      if (targets.length > 0) {
        c.cx = mix(c.cx, targets[0].x, 0.5);
        c.cz = mix(c.cz, targets[0].z, 0.5);
      }
      spawnSwordVolley(c, targets, 28, waveModes[idx % waveModes.length], false);
      const singleBonus = targets.length === 1 ? 1.25 : 1.0;
      const waveDmg = 11 * singleBonus * derived.damageMult;
      for (const e of targets) {
        enemySys.applyDamage(e, waveDmg, {
          color: '#e094ff',
          addCrack: idx === 2 ? 1 : 0,
        });
        e.stun = Math.max(e.stun, e.isBoss ? 0.18 : 0.44);
      }
      sfx.darkBladesWave?.(idx);
      if (targets.length > 0) callbacks.onShake?.(0.09);
    }

    // Grand execution wave: 20 colossal obsidian-crimson greatswords plunge from the sky vortex!
    if (!c.finished && c.t >= FINISHER_TIME) {
      c.finished = true;
      const targets = hostilesInRange(c.ox, c.oz, def.range + 1.0);
      spawnSwordVolley(c, targets, 20, 'sky', true);
      const finisherDmg = 48 * derived.damageMult;
      let hitCount = 0;
      for (const e of targets) {
        const bonusCrack = e.cracks > 0 ? e.cracks * 12 * derived.damageMult : 0;
        enemySys.applyDamage(e, finisherDmg + bonusCrack, {
          tag: 'LÂMINAS!',
          color: '#ff5294',
          addCrack: 1,
          breaksShell: true,
          shellReason: 'Mil Lâminas Negras',
        });
        e.stun = Math.max(e.stun, e.isBoss ? 0.9 : 1.4);
        hitCount++;
      }
      sfx.darkBladesFinisher?.();
      callbacks.onShake?.(0.42);
      if (hitCount > 0) {
        callbacks.onNotice?.(`MIL LÂMINAS NEGRAS · ${hitCount} inimigo(s) aniquilados pela chuva sombria!`);
      }
    }

    if (c.t >= TOTAL_DURATION) {
      state.active = null;
    }
  }

  return {
    state,
    swords,
    impacts,
    embers,
    cast,
    update,
  };
}

/**
 * Cinematic Batched WebGL1 Renderer for Mil Lâminas Negras:
 * - Individual floating circular void rift portals behind every summoned sword
 * - Sculpted gothic obsidian 3D swords with glowing center energy spines, winged crossguards & pommels
 * - High-speed comet trails & twin X-shaped dimensional slash impacts
 * - Spinning ground & sky dark magic sigils + rising shadow embers
 * All rendered in ONE ultra-fast GPU draw call!
 */
export function createDarkBladesVFX(renderer) {
  const gl = renderer.gl;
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
    atlasGLSL+'attribute vec3 xyz; attribute vec4 rgba; uniform mat4 vp; varying mediump vec4 c; void main(){ c = rgba; gl_Position = vp * vec4(atlas(xyz), 1.0); }'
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
  const MAX_VERTS = 28000;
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

  function drawOrientedPortal(ox, oy, oz, s1, s2, radius, alpha, col, spin) {
    if (alpha < 0.03 || radius < 0.04) return;
    const segs = 10;
    const center = [ox, oy, oz];
    for (let i = 0; i < segs; i++) {
      const a0 = spin + (i * TAU) / segs;
      const a1 = spin + ((i + 1) * TAU) / segs;
      const c0 = Math.cos(a0), sn0 = Math.sin(a0);
      const c1 = Math.cos(a1), sn1 = Math.sin(a1);
      const rIn = radius * 0.72;
      const pIn0 = [ox + (s1[0] * c0 + s2[0] * sn0) * rIn, oy + (s1[1] * c0 + s2[1] * sn0) * rIn, oz + (s1[2] * c0 + s2[2] * sn0) * rIn];
      const pIn1 = [ox + (s1[0] * c1 + s2[0] * sn1) * rIn, oy + (s1[1] * c1 + s2[1] * sn1) * rIn, oz + (s1[2] * c1 + s2[2] * sn1) * rIn];
      const pOut0 = [ox + (s1[0] * c0 + s2[0] * sn0) * radius, oy + (s1[1] * c0 + s2[1] * sn0) * radius, oz + (s1[2] * c0 + s2[2] * sn0) * radius];
      const pOut1 = [ox + (s1[0] * c1 + s2[0] * sn1) * radius, oy + (s1[1] * c1 + s2[1] * sn1) * radius, oz + (s1[2] * c1 + s2[2] * sn1) * radius];
      // Pitch-black singularity interior
      pushTri(center, pIn0, pIn1, OBSIDIAN, alpha * 0.94, alpha * 0.85, alpha * 0.85);
      // Glowing neon violet/crimson portal rim
      pushQuad(pIn0, pIn1, pOut1, pOut0, col, alpha * 0.9, 0.0);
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

  function drawSword3D(sw, time) {
    let alpha = 1.0;
    if (sw.phase === 'hover') alpha = smooth(0, 0.22, sw.t / sw.hoverDur);
    else if (sw.phase === 'stuck') alpha = 1 - smooth(0.55, 1.0, sw.t / sw.stuckDur);
    if (alpha < 0.03) return;

    const fx = sw.dx, fy = sw.dy, fz = sw.dz;
    const [s1, s2] = basisFromDir(fx, fy, fz);

    const auraCol = sw.giant ? CRIMSON : (sw.seed > 0.62 ? CRIMSON : VIOLET);

    // 1. Floating Void Rift Portal right behind the summoning point while hovering or just launched!
    if (sw.phase === 'hover' || (sw.phase === 'fly' && sw.t < 0.12)) {
      const pAlpha = sw.phase === 'hover'
        ? smooth(0, 0.2, sw.t / sw.hoverDur)
        : 1 - sw.t / 0.12;
      const pr = sw.portalRadius * (0.4 + 0.6 * pAlpha);
      drawOrientedPortal(
        sw.sx - fx * sw.len * 0.35,
        sw.sy - fy * sw.len * 0.35,
        sw.sz - fz * sw.len * 0.35,
        s1, s2, pr, pAlpha * 0.9, auraCol, time * 5 + sw.seed * 6
      );
    }

    // 2. Sculpted Gothic 3D Obsidian Energy Sword (crossed planes for full 360° solidity)
    const L = sw.len;
    const W = sw.width;
    // Slight dramatic vibration while stuck in ground
    const vib = sw.phase === 'stuck' && sw.t < 0.25 ? Math.sin(sw.t * 60) * 0.03 * (1 - sw.t / 0.25) : 0;
    const cx = sw.x + s1[0] * vib;
    const cy = sw.y + s1[1] * vib;
    const cz = sw.z + s1[2] * vib;

    const tip = [cx + fx * L * 0.62, cy + fy * L * 0.62, cz + fz * L * 0.62];
    const mid = [cx + fx * L * 0.08, cy + fy * L * 0.08, cz + fz * L * 0.08];
    const guard = [cx - fx * L * 0.18, cy - fy * L * 0.18, cz - fz * L * 0.18];
    const pommel = [cx - fx * L * 0.44, cy - fy * L * 0.44, cz - fz * L * 0.44];

    for (const ax of [s1, s2]) {
      // Wide glowing dark-energy aura sheath
      const aw = W * 1.85;
      const gL = [guard[0] - ax[0] * aw, guard[1] - ax[1] * aw, guard[2] - ax[2] * aw];
      const gR = [guard[0] + ax[0] * aw, guard[1] + ax[1] * aw, guard[2] + ax[2] * aw];
      const mL = [mid[0] - ax[0] * aw * 1.15, mid[1] - ax[1] * aw * 1.15, mid[2] - ax[2] * aw * 1.15];
      const mR = [mid[0] + ax[0] * aw * 1.15, mid[1] + ax[1] * aw * 1.15, mid[2] + ax[2] * aw * 1.15];
      pushQuad(gL, gR, mR, mL, auraCol, alpha * 0.62, alpha * 0.72);
      pushTri(mL, mR, tip, auraCol, alpha * 0.72, alpha * 0.72, alpha * 0.95);

      // Razor-sharp jet-black obsidian steel core (wide shoulder tapering to needle point)
      const cw = W * 0.95;
      const cGL = [guard[0] - ax[0] * cw * 0.85, guard[1] - ax[1] * cw * 0.85, guard[2] - ax[2] * cw * 0.85];
      const cGR = [guard[0] + ax[0] * cw * 0.85, guard[1] + ax[1] * cw * 0.85, guard[2] + ax[2] * cw * 0.85];
      const cML = [mid[0] - ax[0] * cw * 1.12, mid[1] - ax[1] * cw * 1.12, mid[2] - ax[2] * cw * 1.12];
      const cMR = [mid[0] + ax[0] * cw * 1.12, mid[1] + ax[1] * cw * 1.12, mid[2] + ax[2] * cw * 1.12];
      const cTip = [cx + fx * L * 0.56, cy + fy * L * 0.56, cz + fz * L * 0.56];
      pushQuad(cGL, cGR, cMR, cML, OBSIDIAN, alpha * 0.98);
      pushTri(cML, cMR, cTip, OBSIDIAN, alpha * 0.98);

      // Luminous center energy spine running up the black blade!
      const swW = W * 0.28;
      const spL = [guard[0] - ax[0] * swW, guard[1] - ax[1] * swW, guard[2] - ax[2] * swW];
      const spR = [guard[0] + ax[0] * swW, guard[1] + ax[1] * swW, guard[2] + ax[2] * swW];
      const spTip = [cx + fx * L * 0.44, cy + fy * L * 0.44, cz + fz * L * 0.44];
      pushTri(spL, spR, spTip, HOT_CORE, alpha * 0.85, alpha * 0.85, 0.0);

      // Winged gothic obsidian crossguard + angled tips
      const gw = W * 2.65;
      const wingF = L * 0.08;
      const wL = [guard[0] - ax[0] * gw + fx * wingF, guard[1] - ax[1] * gw + fy * wingF, guard[2] - ax[2] * gw + fz * wingF];
      const wR = [guard[0] + ax[0] * gw + fx * wingF, guard[1] + ax[1] * gw + fy * wingF, guard[2] + ax[2] * gw + fz * wingF];
      const hiltBase = [cx - fx * L * 0.25, cy - fy * L * 0.25, cz - fz * L * 0.25];
      pushTri(wL, wR, hiltBase, OBSIDIAN, alpha * 0.95);
      // Glowing hilt gem + tapered grip to pommel
      const hw = W * 0.65;
      const hL = [hiltBase[0] - ax[0] * hw, hiltBase[1] - ax[1] * hw, hiltBase[2] - ax[2] * hw];
      const hR = [hiltBase[0] + ax[0] * hw, hiltBase[1] + ax[1] * hw, hiltBase[2] + ax[2] * hw];
      pushTri(hL, hR, pommel, auraCol, alpha * 0.92, alpha * 0.92, alpha * 0.55);
    }

    // 3. Long blazing dark-comet streak trail while flying!
    if (sw.phase === 'fly') {
      const tailLen = sw.giant ? 4.4 : 2.35;
      const tail = [cx - fx * tailLen, cy - fy * tailLen, cz - fz * tailLen];
      const tw = W * 1.6;
      const b1 = [guard[0] - s1[0] * tw, guard[1] - s1[1] * tw, guard[2] - s1[2] * tw];
      const b2 = [guard[0] + s1[0] * tw, guard[1] + s1[1] * tw, guard[2] + s1[2] * tw];
      const c1 = [guard[0] - s1[0] * tw * 0.55, guard[1] - s1[1] * tw * 0.55, guard[2] - s1[2] * tw * 0.55];
      const c2 = [guard[0] + s1[0] * tw * 0.55, guard[1] + s1[1] * tw * 0.55, guard[2] + s1[2] * tw * 0.55];
      pushTri(b1, b2, tail, auraCol, alpha * 0.72, alpha * 0.72, 0.0);
      pushTri(c1, c2, tail, OBSIDIAN, alpha * 0.85, alpha * 0.85, 0.0);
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

  function render(vp, bladesSys, time) {
    cursor = 0;

    const c = bladesSys.state.active;
    if (c) {
      const fadeIn = smooth(0, 0.20, c.t);
      const fadeOut = 1 - smooth(TOTAL_DURATION - 0.65, TOTAL_DURATION, c.t);
      const env = fadeIn * fadeOut;

      // 1. Spinning Dark Magic Domain Sigil beneath the caster!
      drawMagicSigil(c.ox, H(c.ox, c.oz) + 0.08, c.oz, 2.55, time, env * 0.9, VIOLET);

      // 2. Pulsing Crimson Target Domain Sigil around the enemies!
      const pulse = 1 + Math.sin(time * 12) * 0.06;
      drawMagicSigil(c.cx, H(c.cx, c.cz) + 0.07, c.cz, 3.6 * pulse, -time * 1.3, env * 0.85, CRIMSON);

      // 3. Colossal Sky Vortex Portal opening overhead before & during the Finisher greatswords!
      if (c.t > FINISHER_TIME - 0.55) {
        const skyEnv = smooth(FINISHER_TIME - 0.55, FINISHER_TIME, c.t) * fadeOut;
        const skyY = H(c.cx, c.cz) + 8.2;
        drawGroundRing(c.cx, skyY, c.cz, 0.4, 3.8 * skyEnv, OBSIDIAN, skyEnv * 0.92, 28, time * 2.5);
        drawGroundRing(c.cx, skyY - 0.05, c.cz, 3.5 * skyEnv, 4.4 * skyEnv, CRIMSON, skyEnv * 0.88, 28, -time * 3.0);
        drawGroundRing(c.cx, skyY - 0.1, c.cz, 2.1 * skyEnv, 2.6 * skyEnv, VIOLET, skyEnv * 0.82, 24, time * 4.0);
      }

      // 4. Triple expanding finisher shockwaves + dark obsidian eruption pillars!
      if (c.finished) {
        const ft = clamp((c.t - FINISHER_TIME) / 0.62, 0, 1);
        const fy = H(c.cx, c.cz) + 0.10;
        const r1 = 1.0 + ft * 10.5;
        const r2 = 0.6 + ft * 7.2;
        drawGroundRing(c.cx, fy + 0.03, c.cz, r1, r1 + 1.15, CRIMSON, (1 - ft) * 0.95, 34);
        drawGroundRing(c.cx, fy + 0.02, c.cz, Math.max(0.2, r1 - 0.85), r1, OBSIDIAN, (1 - ft) * 0.92, 34);
        drawGroundRing(c.cx, fy + 0.04, c.cz, r2, r2 + 0.75, VIOLET, (1 - ft) * 0.88, 28);

        // Rising dark energy pillars around target area
        const pillarH = (1 - ft) * 5.8;
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6 + ft * 0.8;
          const px = c.cx + Math.cos(a) * (1.8 + ft * 2.5);
          const pz = c.cz + Math.sin(a) * (1.8 + ft * 2.5);
          const w = 0.28 * (1 - ft);
          pushTri([px - w, fy, pz], [px + w, fy, pz], [px, fy + pillarH, pz], CRIMSON, (1 - ft) * 0.78, (1 - ft) * 0.78, 0.0);
          pushTri([px, fy, pz - w], [px, fy, pz + w], [px, fy + pillarH * 0.85, pz], OBSIDIAN, (1 - ft) * 0.9, (1 - ft) * 0.9, 0.0);
        }
      }
    }

    // 5. Render all 3D gothic dark swords, impact X-slashes, and rising shadow embers in ONE batch!
    for (const sw of bladesSys.swords) {
      if (sw.active) drawSword3D(sw, time);
    }
    for (const imp of bladesSys.impacts) {
      if (imp.active) drawImpact(imp);
    }
    for (const em of bladesSys.embers) {
      if (em.active) drawEmber(em);
    }

    if (cursor === 0) return;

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

    if (renderer.program) gl.useProgram(renderer.program);
  }

  return { render };
}
