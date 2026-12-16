import {atlasGLSL} from './atlas.js';
import { TAU, clamp } from './math.js';
import { getAllShelters, regionAt } from './overworld.js?v=029';

const CURE_KINDS = {
  freeze: ['fire', 'kiln'],
  spores: ['fire', 'kiln'],
  heat: ['water', 'kiln'],
  drought: ['water', 'kiln'],
  corruption: ['light', 'kiln'],
};

/**
 * Pure simulation for biome weather hazards & shelter counterplay (Node-testable).
 *
 * Example: In Picos de Porcelana, staying away from fire builds Frio Glacial (0->100%).
 * Above 65% the player slows down; at 100% they suffer frostbite damage every second
 * until they warm up at a Fire Brazier (Fogueira) or Biome Kiln!
 */
export function createClimateSystem(callbacks = {}) {
  const state = {
    climate: null,
    climateId: null,
    meter: 0,
    sheltered: null,
    takingDamage: false,
    speedMult: 1,
    damageTimer: 0,
    warnedHigh: false,
  };

  function findActiveShelter(x, z, climateId) {
    const validKinds = CURE_KINDS[climateId] || ['kiln'];
    const shelters = getAllShelters();
    for (const s of shelters) {
      if (!validKinds.includes(s.kind)) continue;
      const r = s.r || 5.0;
      if (Math.hypot(x - s.x, z - s.z) <= r) {
        return s;
      }
    }
    return null;
  }

  function reset() {
    state.meter = 0;
    state.takingDamage = false;
    state.speedMult = 1;
    state.damageTimer = 0;
    state.sheltered = null;
    state.warnedHigh = false;
  }

  function update(dt, player) {
    const region = regionAt(player.x, player.z);
    const biomeClimate = region?.climate || null;

    // Switching to a different climate biome decays old hazard quickly before building the new one
    if (biomeClimate && state.climateId && state.climateId !== biomeClimate.id) {
      state.meter = Math.max(0, state.meter - dt * 36);
      if (state.meter <= 0.01) {
        state.climateId = biomeClimate.id;
        state.climate = biomeClimate;
        state.warnedHigh = false;
      }
    } else if (biomeClimate) {
      state.climateId = biomeClimate.id;
      state.climate = biomeClimate;
    }

    const activeId = state.climateId;
    const activeClimate = state.climate;
    const shelter = activeId ? findActiveShelter(player.x, player.z, activeId) : null;
    state.sheltered = shelter;

    if (shelter) {
      // Warming at fire / cooling at oasis / purifying at light beacon rapidly clears the hazard!
      const wasTaking = state.takingDamage;
      state.meter = Math.max(0, state.meter - dt * 56);
      state.takingDamage = false;
      state.damageTimer = 0;
      if (wasTaking) {
        callbacks.onNotice?.(`${shelter.label} protegeu você do clima!`, 2400);
      }
      if (state.meter <= 0) state.warnedHigh = false;
    } else if (biomeClimate && activeId === biomeClimate.id) {
      // Exposed to harsh biome weather (slow, very gradual buildup ~110–140s so exploration stays fun & fair!)
      let rate = biomeClimate.rate || 0.85;
      // Mild boost when standing directly on lava or glowing mud
      if (biomeClimate.id === 'heat' && region.surface?.(player.x, player.z)) rate *= 1.25;
      if (biomeClimate.id === 'spores' && region.surface?.(player.x, player.z)) rate *= 1.18;

      state.meter = clamp(state.meter + dt * rate, 0, 100);
      if (state.meter >= 70 && !state.warnedHigh) {
        state.warnedHigh = true;
        callbacks.onNotice?.(`${biomeClimate.icon} ${biomeClimate.label} subindo! ${biomeClimate.cureLabel}`, 3400);
      }

      // Gentle gradual damage ticks: soft ticks starting at 85%, light steady ticks at 100%
      if (state.meter >= 85) {
        state.takingDamage = true;
        const severity = state.meter >= 100 ? 1.0 : 0.55;
        const interval = state.meter >= 100 ? 2.6 : 3.2;
        state.damageTimer -= dt;
        if (state.damageTimer <= 0) {
          state.damageTimer = interval;
          const tickDmg = Math.max(1, Math.round((biomeClimate.dps || 3) * severity));
          callbacks.onHazardDamage?.(tickDmg, biomeClimate);
        }
      } else {
        state.takingDamage = false;
        state.damageTimer = 1.2;
      }
    } else {
      // Safe hub / inner ring: naturally recover over time
      state.meter = Math.max(0, state.meter - dt * 22);
      state.takingDamage = false;
      state.damageTimer = 0;
      if (state.meter <= 0) {
        state.climate = null;
        state.climateId = null;
        state.warnedHigh = false;
      }
    }

    if (activeClimate && state.meter >= 65 && !shelter) {
      state.speedMult = 1 - (activeClimate.slow || 0.15);
    } else {
      state.speedMult = 1;
    }
  }

  return { state, update, reset };
}

/**
 * Single-draw-call WebGL1 3D weather & campfire ember renderer.
 * Renders snow, volcanic embers, glowing swamp spores, desert sand, abyss void shards,
 * plus warm rising flames over nearby Fire Braziers so players can spot fires from afar.
 */
export function createWeatherVFX(renderer) {
  const gl = renderer.gl;

  const VS = `
  ${atlasGLSL}
  attribute vec3 aPos;
  attribute vec4 aCol;
  uniform mat4 uVP;
  varying mediump vec4 vCol;
  void main() {
    vCol = aCol;
    gl_Position = uVP * vec4(atlas(aPos), 1.0);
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

  const MAX_VERTS = 7600;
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

  // Soft glowing faceted diamond/spark (crisp magical look instead of blocky squares!)
  function pushSpark(cx, cy, cz, rx, rz, w, h, col, alpha) {
    const [r, g, b] = col;
    pushVert(cx, cy + h, cz, r, g, b, alpha * 0.9);
    pushVert(cx - rx * w, cy, cz - rz * w, r, g, b, alpha);
    pushVert(cx + rx * w, cy, cz + rz * w, r, g, b, alpha);

    pushVert(cx, cy - h, cz, r, g, b, alpha * 0.65);
    pushVert(cx + rx * w, cy, cz + rz * w, r, g, b, alpha);
    pushVert(cx - rx * w, cy, cz - rz * w, r, g, b, alpha);
  }

  // Twinkling 4-point star sparkle (cross of two thin diamonds!)
  function pushStar(cx, cy, cz, rx, rz, sz, col, alpha) {
    pushSpark(cx, cy, cz, rx, rz, sz * 0.42, sz * 1.45, col, alpha);
    pushSpark(cx, cy, cz, rx, rz, sz * 1.35, sz * 0.36, col, alpha * 0.85);
  }

  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function wrap(v, span) {
    return ((v % span) + span) % span - span * 0.5;
  }

  function render(vp, camX, camY, camZ, eye, time, H) {
    cursor = 0;
    const region = regionAt(camX, camZ);
    const weather = region?.climate?.weather || 'pollen';

    // Camera right & up billboard basis
    let fx = camX - eye[0];
    let fz = camZ - eye[2];
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl;
    fz /= fl;
    const rx = -fz;
    const rz = fx;

    const count = weather === 'pollen' ? 68 : 135;
    const box = 42;
    const heightSpan = 15;
    for (let i = 0; i < count; i++) {
      const s1 = hash(i * 3.1 + 1.7);
      const s2 = hash(i * 7.3 + 4.1);
      const s3 = hash(i * 11.9 + 8.3);
      const twinkle = 0.55 + 0.45 * Math.sin(time * (2.2 + s2 * 3.5) + i * 1.7);
      let px, py, pz;

      if (weather === 'snow') {
        const driftX = time * (2.1 + s1 * 1.3) + Math.sin(time * 1.6 + i) * 1.25;
        const fallY = -time * (2.6 + s2 * 1.6);
        const driftZ = time * (1.0 + s3 * 0.8);
        px = camX + wrap(s1 * box + driftX, box);
        py = camY - 1.5 + (((s2 * heightSpan + fallY) % heightSpan) + heightSpan) % heightSpan;
        pz = camZ + wrap(s3 * box + driftZ, box);
        const sz = 0.085 + s1 * 0.065;
        const col = i % 5 === 0 ? [1.0, 0.9, 0.54] : s2 > 0.35 ? [0.95, 0.99, 1.0] : [0.58, 0.93, 1.0];
        if (i % 3 === 0) pushStar(px, py, pz, rx, rz, sz * 1.15, col, 0.78 * twinkle);
        else pushSpark(px, py, pz, rx, rz, sz, sz, col, 0.76 * twinkle);
      } else if (weather === 'embers') {
        const riseY = time * (2.1 + s2 * 2.0);
        const swirlX = Math.sin(time * 2.4 + i * 1.7) * 1.7 + time * 0.65;
        px = camX + wrap(s1 * box + swirlX, box);
        py = camY - 2.0 + (((s2 * heightSpan + riseY) % heightSpan) + heightSpan) % heightSpan;
        pz = camZ + wrap(s3 * box + Math.cos(time * 2.0 + i) * 1.35, box);
        const sz = 0.075 + s1 * 0.07;
        const col = s1 > 0.45 ? [1.0, 0.48, 0.12] : [1.0, 0.88, 0.36];
        pushSpark(px, py, pz, rx, rz, sz * 0.85, sz * 1.9, col, 0.88 * twinkle);
        if (i % 6 === 0) pushStar(px, py, pz, rx, rz, sz * 1.1, [1.0, 0.94, 0.62], 0.72 * twinkle);
      } else if (weather === 'spores') {
        px = camX + wrap(s1 * box + Math.sin(time * 0.75 + i) * 2.1, box);
        py = camY - 1.2 + (((s2 * heightSpan + time * 0.48) % heightSpan) + heightSpan) % heightSpan;
        pz = camZ + wrap(s3 * box + Math.cos(time * 0.68 + i * 1.3) * 2.1, box);
        const sz = 0.095 + s2 * 0.075;
        const col = s3 > 0.38 ? [0.34, 0.98, 0.86] : [0.82, 1.0, 0.46];
        pushStar(px, py, pz, rx, rz, sz, col, 0.74 * twinkle);
      } else if (weather === 'sand') {
        const gust = time * (6.8 + s1 * 3.4);
        px = camX + wrap(s1 * box + gust, box);
        py = camY - 1.0 + (((s2 * 9.5 - time * 0.6) % 9.5) + 9.5) % 9.5;
        pz = camZ + wrap(s3 * box + gust * 0.22 + Math.sin(time * 1.4 + i) * 0.6, box);
        if (i % 4 === 0) {
          // Floating desert arcane dust motes (gold & violet glint!)
          const col = i % 8 === 0 ? [0.86, 0.56, 1.0] : [1.0, 0.88, 0.48];
          pushStar(px, py, pz, rx, rz, 0.11, col, 0.68 * twinkle);
        } else {
          const sw = 0.28 + s2 * 0.22;
          const col = s1 > 0.5 ? [0.98, 0.82, 0.56] : [0.9, 0.68, 0.4];
          pushSpark(px, py, pz, rx, rz, sw, 0.036, col, 0.42);
        }
      } else if (weather === 'void') {
        px = camX + wrap(s1 * box + Math.sin(time * 1.05 + i) * 1.7, box);
        py = camY - 1.5 + (((s2 * heightSpan + time * 0.95) % heightSpan) + heightSpan) % heightSpan;
        pz = camZ + wrap(s3 * box + Math.cos(time * 0.92 + i) * 1.7, box);
        const sz = 0.085 + s1 * 0.075;
        const col = s3 > 0.3 ? [0.82, 0.44, 1.0] : [1.0, 0.86, 0.4];
        if (i % 3 === 0) pushStar(px, py, pz, rx, rz, sz * 1.2, col, 0.85 * twinkle);
        else pushSpark(px, py, pz, rx, rz, sz * 0.72, sz * 1.95, col, 0.8 * twinkle);
      } else {
        // Gentle golden sunlit pollen motes drifting in the central Clearing & Inner Ring
        px = camX + wrap(s1 * box + Math.sin(time * 0.6 + i) * 1.5, box);
        py = camY - 1.2 + (((s2 * 11 + time * 0.28) % 11) + 11) % 11;
        pz = camZ + wrap(s3 * box + Math.cos(time * 0.55 + i) * 1.5, box);
        const sz = 0.065 + s1 * 0.05;
        const col = i % 3 === 0 ? [1.0, 0.94, 0.66] : [0.92, 1.0, 0.76];
        pushStar(px, py, pz, rx, rz, sz, col, 0.52 * twinkle);
      }
    }

    // Crisp luminous animated flames over Fire Braziers & Kilns
    for (const s of getAllShelters()) {
      if (s.kind !== 'fire' && s.kind !== 'kiln') continue;
      if (Math.hypot(s.x - camX, s.z - camZ) > 65) continue;
      const baseY = H(s.x, s.z) + (s.kind === 'kiln' ? 2.75 : 0.92);
      for (let k = 0; k < 9; k++) {
        const phase = (time * (1.35 + (k % 3) * 0.24) + k * 0.17) % 1;
        const ang = k * 2.1 + time * 2.8;
        const rad = (0.08 + phase * 0.28) * (s.kind === 'kiln' ? 0.75 : 1);
        const fxP = s.x + Math.cos(ang) * rad;
        const fyP = baseY + phase * 1.75;
        const fzP = s.z + Math.sin(ang) * rad;
        const sz = (1 - phase * 0.72) * 0.15;
        const col = phase < 0.4 ? [1.0, 0.92, 0.46] : [1.0, 0.48, 0.12];
        pushSpark(fxP, fyP, fzP, rx, rz, sz * 0.85, sz * 1.7, col, (1 - phase) * 0.9);
      }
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
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE); // Luminous additive glow for snowflakes, embers, spores & stardust!
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, cursor / 7);
    gl.depthMask(true);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.BLEND);

    if (renderer.program) gl.useProgram(renderer.program);
  }

  return { render };
}
