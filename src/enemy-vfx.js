import { TAU } from './math.js';
import { getAllShelters } from './overworld.js?v=029';

/**
 * Rich 3D Elemental Aura & Sanctuary VFX renderer (WebGL1, additive + alpha-blended).
 * Surrounds every enemy and boss with lush, biome-matched elemental effects
 * (molten embers, frost shards, bioluminescent spores, arcane runes, void rings,
 * plus intense Boss Phase 2 Fúria flares) and gives every Sanctuary a soft,
 * glowing translucent halo instead of hard ground polygons.
 */

const ENEMY_AURA_THEMES = {
  // Cratera da Fornalha
  fornalha: {
    ringA: [1.0, 0.44, 0.1],
    ringB: [1.0, 0.84, 0.28],
    sparkA: [1.0, 0.52, 0.12],
    sparkB: [1.0, 0.9, 0.42],
    style: 'fire',
    density: 26,
    orbitCount: 8,
  },
  fundido: {
    ringA: [1.0, 0.38, 0.08],
    ringB: [1.0, 0.72, 0.22],
    sparkA: [1.0, 0.48, 0.1],
    sparkB: [1.0, 0.84, 0.36],
    style: 'fire',
    density: 12,
    orbitCount: 4,
  },
  brasa: {
    ringA: [1.0, 0.56, 0.12],
    ringB: [1.0, 0.92, 0.45],
    sparkA: [1.0, 0.65, 0.16],
    sparkB: [1.0, 0.95, 0.55],
    style: 'fire',
    density: 14,
    orbitCount: 5,
  },

  // Picos de Porcelana
  imperatriz: {
    ringA: [0.36, 0.88, 1.0],
    ringB: [1.0, 0.84, 0.36],
    sparkA: [0.56, 0.94, 1.0],
    sparkB: [1.0, 0.88, 0.46],
    style: 'frost',
    density: 24,
    orbitCount: 8,
  },
  porcelana: {
    ringA: [0.42, 0.88, 1.0],
    ringB: [0.96, 0.82, 0.42],
    sparkA: [0.64, 0.95, 1.0],
    sparkB: [1.0, 0.92, 0.68],
    style: 'frost',
    density: 11,
    orbitCount: 4,
  },
  gargula: {
    ringA: [0.32, 0.82, 1.0],
    ringB: [0.85, 0.96, 1.0],
    sparkA: [0.46, 0.9, 1.0],
    sparkB: [1.0, 0.86, 0.42],
    style: 'frost',
    density: 13,
    orbitCount: 5,
  },

  // Pântano dos Esporos
  matriarca: {
    ringA: [0.22, 0.94, 0.8],
    ringB: [0.76, 1.0, 0.42],
    sparkA: [0.32, 0.98, 0.86],
    sparkB: [0.82, 1.0, 0.52],
    style: 'spores',
    density: 24,
    orbitCount: 7,
  },
  ourico: {
    ringA: [0.26, 0.9, 0.72],
    ringB: [0.82, 0.96, 0.42],
    sparkA: [0.38, 0.96, 0.82],
    sparkB: [0.94, 0.92, 0.42],
    style: 'spores',
    density: 10,
    orbitCount: 4,
  },

  // Deserto de Terracota
  escriba: {
    ringA: [0.76, 0.36, 1.0],
    ringB: [1.0, 0.78, 0.32],
    sparkA: [0.84, 0.48, 1.0],
    sparkB: [1.0, 0.86, 0.44],
    style: 'arcane',
    density: 24,
    orbitCount: 8,
  },
  xama: {
    ringA: [0.72, 0.34, 1.0],
    ringB: [0.94, 0.74, 0.36],
    sparkA: [0.82, 0.46, 1.0],
    sparkB: [0.58, 0.98, 0.74],
    style: 'arcane',
    density: 13,
    orbitCount: 5,
  },

  // Abismo do Molde Quebrado
  artesao: {
    ringA: [0.78, 0.32, 1.0],
    ringB: [1.0, 0.84, 0.34],
    sparkA: [0.88, 0.42, 1.0],
    sparkB: [1.0, 0.88, 0.42],
    style: 'void',
    density: 28,
    orbitCount: 9,
  },
  sombra: {
    ringA: [0.68, 0.28, 1.0],
    ringB: [1.0, 0.78, 0.36],
    sparkA: [0.78, 0.38, 1.0],
    sparkB: [1.0, 0.84, 0.44],
    style: 'void',
    density: 13,
    orbitCount: 5,
  },

  // Core Clareira & Arena enemies
  magoRachado: {
    ringA: [0.72, 0.38, 1.0],
    ringB: [0.98, 0.74, 1.0],
    sparkA: [0.84, 0.46, 1.0],
    sparkB: [1.0, 0.84, 0.56],
    style: 'arcane',
    density: 11,
    orbitCount: 4,
  },
  magoTreino: {
    ringA: [0.65, 0.48, 1.0],
    ringB: [0.96, 0.84, 0.52],
    sparkA: [0.76, 0.56, 1.0],
    sparkB: [1.0, 0.88, 0.58],
    style: 'arcane',
    density: 9,
    orbitCount: 3,
  },
  golem: {
    ringA: [1.0, 0.5, 0.16],
    ringB: [1.0, 0.82, 0.34],
    sparkA: [1.0, 0.56, 0.18],
    sparkB: [1.0, 0.88, 0.44],
    style: 'fire',
    density: 18,
    orbitCount: 6,
  },
  errante: {
    ringA: [0.96, 0.72, 0.34],
    ringB: [1.0, 0.88, 0.52],
    sparkA: [1.0, 0.78, 0.36],
    sparkB: [0.92, 0.64, 0.3],
    style: 'earth',
    density: 7,
    orbitCount: 3,
  },
};

export function createEnemyAuraVFX(renderer) {
  const gl = renderer.gl;

  const VS = `
  attribute vec3 aPos;
  attribute vec4 aCol;
  uniform mat4 uVP;
  varying mediump vec4 vCol;
  void main() {
    vCol = aCol;
    gl_Position = uVP * vec4(aPos, 1.0);
  }`;

  const FS = `
  precision mediump float;
  varying mediump vec4 vCol;
  void main() {
    gl_FragColor = vCol;
  }`;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(program);

  const aPos = gl.getAttribLocation(program, 'aPos');
  const aCol = gl.getAttribLocation(program, 'aCol');
  const uVP = gl.getUniformLocation(program, 'uVP');
  const vbo = gl.createBuffer();

  const MAX_VERTS = 26000;
  const data = new Float32Array(MAX_VERTS * 7);
  let cursor = 0;

  function pushVert(x, y, z, r, g, b, a) {
    if (cursor + 7 > data.length) return;
    data[cursor++] = x;
    data[cursor++] = y;
    data[cursor++] = z;
    data[cursor++] = r;
    data[cursor++] = g;
    data[cursor++] = b;
    data[cursor++] = a;
  }

  // Soft diamond/sparkle billboard (looks crisp, organic & magical, never blocky squares!)
  function pushDiamond(cx, cy, cz, rx, rz, w, h, col, alpha) {
    const [r, g, b] = col;
    const tx = cx, ty = cy + h, tz = cz;
    const bx = cx, by = cy - h, bz = cz;
    const lx = cx - rx * w, ly = cy, lz = cz - rz * w;
    const rxp = cx + rx * w, ryp = cy, rzp = cz + rz * w;
    // Top triangle
    pushVert(tx, ty, tz, r, g, b, alpha * 0.85);
    pushVert(lx, ly, lz, r, g, b, alpha);
    pushVert(rxp, ryp, rzp, r, g, b, alpha);
    // Bottom triangle
    pushVert(bx, by, bz, r, g, b, alpha * 0.65);
    pushVert(rxp, ryp, rzp, r, g, b, alpha);
    pushVert(lx, ly, lz, r, g, b, alpha);
  }

  // Smooth glowing horizontal ring ribbon on ground or floating around enemy
  function pushRing(cx, cy, cz, innerR, outerR, segs, rotOffset, colA, colB, alphaIn, alphaOut, waveAmp = 0, waveFreq = 0) {
    for (let i = 0; i < segs; i++) {
      const a0 = rotOffset + (i * TAU) / segs;
      const a1 = rotOffset + ((i + 1) * TAU) / segs;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const w0 = waveAmp ? Math.sin(a0 * waveFreq) * waveAmp : 0;
      const w1 = waveAmp ? Math.sin(a1 * waveFreq) * waveAmp : 0;
      const mixT = 0.5 + 0.5 * Math.sin(a0 * 3.0);
      const r = colA[0] + (colB[0] - colA[0]) * mixT;
      const g = colA[1] + (colB[1] - colA[1]) * mixT;
      const b = colA[2] + (colB[2] - colA[2]) * mixT;

      const ix0 = cx + c0 * innerR, iz0 = cz + s0 * innerR;
      const ox0 = cx + c0 * outerR, oz0 = cz + s0 * outerR;
      const ix1 = cx + c1 * innerR, iz1 = cz + s1 * innerR;
      const ox1 = cx + c1 * outerR, oz1 = cz + s1 * outerR;

      pushVert(ix0, cy + w0, iz0, r, g, b, alphaIn);
      pushVert(ox0, cy + w0, oz0, r, g, b, alphaOut);
      pushVert(ox1, cy + w1, oz1, r, g, b, alphaOut);

      pushVert(ix0, cy + w0, iz0, r, g, b, alphaIn);
      pushVert(ox1, cy + w1, oz1, r, g, b, alphaOut);
      pushVert(ix1, cy + w1, iz1, r, g, b, alphaIn);
    }
  }

  // Terrain-following soft glowing halo ring for Sanctuaries
  function pushGroundHalo(cx, cz, innerR, outerR, segs, rotOffset, colA, colB, alphaIn, alphaOut, H) {
    for (let i = 0; i < segs; i++) {
      const a0 = rotOffset + (i * TAU) / segs;
      const a1 = rotOffset + ((i + 1) * TAU) / segs;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const t = 0.5 + 0.5 * Math.sin(a0 * 4.0);
      const r = colA[0] + (colB[0] - colA[0]) * t;
      const g = colA[1] + (colB[1] - colA[1]) * t;
      const b = colA[2] + (colB[2] - colA[2]) * t;

      const ix0 = cx + c0 * innerR, iz0 = cz + s0 * innerR;
      const ox0 = cx + c0 * outerR, oz0 = cz + s0 * outerR;
      const ix1 = cx + c1 * innerR, iz1 = cz + s1 * innerR;
      const ox1 = cx + c1 * outerR, oz1 = cz + s1 * outerR;

      const iy0 = H(ix0, iz0) + 0.08, oy0 = H(ox0, oz0) + 0.08;
      const iy1 = H(ix1, iz1) + 0.08, oy1 = H(ox1, oz1) + 0.08;

      pushVert(ix0, iy0, iz0, r, g, b, alphaIn);
      pushVert(ox0, oy0, oz0, r, g, b, alphaOut);
      pushVert(ox1, oy1, oz1, r, g, b, alphaOut);

      pushVert(ix0, iy0, iz0, r, g, b, alphaIn);
      pushVert(ox1, oy1, oz1, r, g, b, alphaOut);
      pushVert(ix1, iy1, iz1, r, g, b, alphaIn);
    }
  }

  function render(vp, enemies, camX, camZ, eye, time, H) {
    cursor = 0;

    let fx = camX - eye[0];
    let fz = camZ - eye[2];
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl;
    fz /= fl;
    const rx = -fz;
    const rz = fx;

    // 1. Soft glowing animated Sanctuary Rings & Elemental Motes (replaces ugly hard ground polygons!)
    const shelters = getAllShelters();
    for (const s of shelters) {
      if (Math.hypot(s.x - camX, s.z - camZ) > 68) continue;
      const rad = s.r || 5.4;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.2 + s.x * 0.3);
      let cA, cB, moteA, moteB;
      if (s.kind === 'fire') {
        cA = [1.0, 0.58, 0.16];
        cB = [1.0, 0.88, 0.42];
        moteA = [1.0, 0.72, 0.22];
        moteB = [1.0, 0.95, 0.62];
      } else if (s.kind === 'water') {
        cA = [0.24, 0.84, 0.98];
        cB = [0.7, 0.98, 1.0];
        moteA = [0.42, 0.92, 1.0];
        moteB = [0.85, 1.0, 1.0];
      } else if (s.kind === 'light') {
        cA = [0.98, 0.82, 0.34];
        cB = [0.82, 0.56, 1.0];
        moteA = [1.0, 0.9, 0.5];
        moteB = [0.9, 0.68, 1.0];
      } else {
        // Kiln warm hearth halo
        cA = [1.0, 0.72, 0.32];
        cB = [1.0, 0.9, 0.58];
        moteA = [1.0, 0.82, 0.42];
        moteB = [1.0, 0.95, 0.72];
      }

      // Soft feathered outer sanctuary border (outer fade + crisp inner shimmer)
      pushGroundHalo(s.x, s.z, rad - 0.55, rad, 36, time * 0.25, cA, cB, 0.0, 0.34 + pulse * 0.12, H);
      pushGroundHalo(s.x, s.z, rad, rad + 0.45, 36, time * 0.25, cB, cA, 0.34 + pulse * 0.12, 0.0, H);
      // Subtle warm center pool glow around the prop itself
      pushGroundHalo(s.x, s.z, 0.9, 2.3, 24, -time * 0.4, cB, cA, 0.28, 0.0, H);

      // Gentle rising sanctuary sparkles & center flame/mist/light ribbons
      const baseY = H(s.x, s.z);
      const moteCount = s.kind === 'kiln' ? 8 : 12;
      for (let m = 0; m < moteCount; m++) {
        const phase = (time * (0.42 + (m % 3) * 0.14) + m * 0.29) % 1;
        const ang = m * 1.9 + time * (s.kind === 'water' ? 0.55 : 0.9);
        const mRad = m < 6 ? 0.25 + phase * 0.55 : rad * (0.72 + 0.24 * Math.sin(m * 2.3));
        const mx = s.x + Math.cos(ang) * mRad;
        const mz = s.z + Math.sin(ang) * mRad;
        const my = baseY + (s.kind === 'light' ? 2.4 : 0.55) + phase * (m < 6 ? 2.1 : 1.5);
        const sz = (1 - phase * 0.7) * (m < 6 ? 0.16 : 0.11);
        const col = m % 2 === 0 ? moteA : moteB;
        pushDiamond(mx, my, mz, rx, rz, sz, sz * (s.kind === 'fire' ? 1.7 : 1.3), col, (1 - phase) * 0.78);
      }
    }

    // 2. Vivid Elemental Auras around Every Enemy & Boss
    for (const e of enemies) {
      if (!e.alive) continue;
      const distCam = Math.hypot(e.x - camX, e.z - camZ);
      if (distCam > 62) continue;

      const theme = ENEMY_AURA_THEMES[e.meshKey] || ENEMY_AURA_THEMES.errante;
      const isBoss = !!(e.isBoss || e.biomeBoss || e.farmGolem);
      const enraged = isBoss && e.hp <= e.maxHp * 0.5;
      const windup = e.attackBlend || 0;
      const baseY = H(e.x, e.z);
      const sc = e.scale || 1.4;
      const auraR = Math.max(0.85, e.radius * (isBoss ? 1.55 : 1.38));
      const pulse = 0.5 + 0.5 * Math.sin(time * (enraged ? 7.5 : 3.2) + e.id * 1.7);

      // Ground elemental aura ring (feathered inner+outer band)
      const ringAlpha = (isBoss ? 0.44 : 0.3) + pulse * 0.14 + windup * 0.28 + (enraged ? 0.16 : 0);
      const ringSegs = isBoss ? 32 : 20;
      pushRing(
        e.x, baseY + 0.12, e.z,
        auraR * 0.62, auraR,
        ringSegs, time * (isBoss ? 0.9 : 0.65) + e.id,
        theme.ringA, theme.ringB,
        0.02, ringAlpha
      );
      pushRing(
        e.x, baseY + 0.12, e.z,
        auraR, auraR * 1.24,
        ringSegs, time * (isBoss ? 0.9 : 0.65) + e.id,
        theme.ringB, theme.ringA,
        ringAlpha, 0.0
      );

      // Second floating counter-rotating arcane/elemental halo around Bosses & magic/elite mobs
      if (isBoss || theme.style === 'arcane' || theme.style === 'void' || theme.style === 'frost' || enraged) {
        const midY = baseY + sc * (isBoss ? 0.62 : 0.72) + Math.sin(time * 2.6 + e.id) * 0.12;
        const midR = auraR * (isBoss ? 1.02 : 0.9);
        const haloAlpha = (isBoss ? 0.42 : 0.26) + windup * 0.25 + (enraged ? 0.22 : 0);
        pushRing(
          e.x, midY, e.z,
          midR * 0.88, midR,
          ringSegs, -time * (enraged ? 2.4 : 1.25) + e.id,
          theme.ringB, theme.ringA,
          0.0, haloAlpha,
          isBoss ? 0.14 : 0.07, 4
        );
      }

      // Boss Phase 2 Fúria Crown Halo
      if (enraged) {
        const crownY = baseY + sc * 1.18;
        pushRing(
          e.x, crownY, e.z,
          auraR * 0.45, auraR * 0.72,
          24, time * 3.1,
          [1.0, 0.32, 0.18], theme.ringB,
          0.0, 0.55 + pulse * 0.2,
          0.16, 6
        );
      }

      // Rising elemental embers / spores / frost crystals / void sparks swirling around the body
      const count = enraged ? Math.round(theme.density * 1.45) : theme.density;
      const heightSpan = sc * (isBoss ? 1.45 : 1.25);
      for (let i = 0; i < count; i++) {
        const speed = theme.style === 'fire' ? 0.92 : theme.style === 'spores' ? 0.48 : 0.68;
        const phase = (time * (speed + (i % 4) * 0.12) + i * 0.37 + e.id * 0.21) % 1;
        const swirl = time * (enraged ? 3.2 : 1.65) + i * (TAU / count) + phase * (theme.style === 'fire' ? 2.2 : 1.4);
        const rad = auraR * (0.42 + 0.58 * (1 - phase * 0.35)) + Math.sin(phase * Math.PI) * 0.18;
        const px = e.x + Math.cos(swirl) * rad;
        const pz = e.z + Math.sin(swirl) * rad;
        const py = baseY + 0.22 + phase * heightSpan;

        const baseSz = (isBoss ? 0.17 : 0.105) * (1 - phase * 0.65) * (1 + windup * 0.45);
        const w = baseSz;
        const h = baseSz * (theme.style === 'fire' || theme.style === 'void' ? 1.85 : theme.style === 'frost' ? 1.5 : 1.2);
        const col = i % 2 === 0 ? theme.sparkA : theme.sparkB;
        const alpha = Math.sin(phase * Math.PI) * (isBoss ? 0.9 : 0.78);
        pushDiamond(px, py, pz, rx, rz, w, h, col, alpha);
      }

      // Bright orbiting elemental wisps / rune shards circling the enemy
      const orbits = theme.orbitCount + (enraged ? 3 : 0);
      for (let o = 0; o < orbits; o++) {
        const ang = time * (isBoss ? 2.1 : 1.8) * (o % 2 === 0 ? 1 : -0.85) + (o * TAU) / orbits + e.id;
        const orbR = auraR * (0.85 + 0.18 * Math.sin(time * 2.5 + o));
        const ox = e.x + Math.cos(ang) * orbR;
        const oz = e.z + Math.sin(ang) * orbR;
        const oy = baseY + sc * (0.45 + 0.35 * ((o % 3) / 2)) + Math.sin(time * 3.4 + o * 1.5) * 0.18;
        const sz = (isBoss ? 0.22 : 0.13) * (1 + windup * 0.35);
        const col = o % 2 === 0 ? theme.ringB : theme.ringA;
        pushDiamond(ox, oy, oz, rx, rz, sz, sz * 1.45, col, 0.88);
      }
    }

    if (cursor === 0) return;

    const prevProg = gl.getParameter(gl.CURRENT_PROGRAM);
    gl.useProgram(program);
    gl.uniformMatrix4fv(uVP, false, vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, cursor), gl.DYNAMIC_DRAW);

    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 28, 12);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); // Luminous additive glow!
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, cursor / 7);
    gl.depthMask(true);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.BLEND);

    if (prevProg) gl.useProgram(prevProg);
  }

  return { render };
}
