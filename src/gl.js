import { PI, TAU, color, cross, norm, sub } from './math.js';

const VERT_SRC = `
attribute vec3 aPos, aNorm, aColor;
attribute vec2 aUV;
uniform mat4 uVP, uModel;
uniform float uAnim, uMove, uPlayer, uAttack, uStrike, uHurt, uStun;
varying mediump vec3 vN, vW, vColor, vLocal;
varying mediump vec2 vUV;

void main() {
  vec3 p = aPos;
  vec3 n = aNorm;

  if (uPlayer > 0.5) {
    float w = sin(uAnim);
    float w2 = cos(uAnim);
    float low = 1.0 - smoothstep(0.05, 0.42, p.y);
    float mid = smoothstep(0.25, 0.72, p.y);
    float hi = smoothstep(0.55, 0.95, p.y);

    if (uPlayer < 1.5) {
      // Style 1: Player / Elder lively stop-motion walk & idle breath
      p.z += low * 0.04 * uMove * sin(uAnim + sign(p.x) * 1.57);
      p.x += 0.015 * uMove * w * p.y;
      p.z += 0.05 * uMove * p.y;
      p.y *= 1.0 + 0.018 * sin(uAnim * 0.5) * (1.0 - uMove * 0.35);
    } else if (uPlayer < 2.5) {
      // Style 2: Moldado Errante heavy gorilla stomp, hunched shoulder heave & arm swing
      float stepL = sin(uAnim + sign(p.x) * 1.57);
      p.z += low * 0.065 * uMove * stepL;
      p.y += max(0.0, stepL) * 0.03 * uMove * low;
      // Wide arm sway & heavy shoulder roll
      p.z += smoothstep(0.24, 0.42, abs(p.x)) * sin(uAnim + sign(p.x) * 1.57) * 0.075 * (0.25 + uMove);
      p.x += w * 0.025 * mid * (0.35 + uMove);
      p.y *= 1.0 + 0.03 * sin(uAnim * 0.7);
    } else if (uPlayer < 3.5) {
      // Style 3: Mago Rachado eerie floating hover, flowing robe & hat sway
      p.y += 0.035 * sin(uAnim * 0.9) + 0.05 * uAttack;
      p.x += sin(uAnim * 0.8 + p.y * 4.0) * 0.024 * (0.4 + mid);
      p.z += cos(uAnim * 0.7 + p.y * 3.0) * 0.022 * low;
      // Hat tip / upper tilt
      p.x += hi * sin(uAnim * 1.1) * 0.035;
    } else {
      // Style 4: Golem de Terracota seismic stomp, breathing furnace chest & towering smash
      float stomp = abs(sin(uAnim));
      p.y *= 1.0 + 0.035 * sin(uAnim * 0.55) - 0.025 * stomp * uMove;
      p.x *= 1.0 + 0.028 * sin(uAnim * 0.55) * mid;
      p.z += low * 0.055 * uMove * sin(uAnim + sign(p.x) * 1.57);
      p.z += smoothstep(0.35, 0.55, abs(p.x)) * sin(uAnim + sign(p.x) * 1.57) * 0.06 * uMove;
    }

    // Windup telegraph animation: lean back, puff chest & tremble with energy
    if (uAttack > 0.01) {
      p.z -= uAttack * 0.14 * mid;
      p.y *= 1.0 + uAttack * 0.11;
      p.x *= 1.0 + uAttack * 0.07 * mid;
      p.x += sin(uAnim * 7.5 + p.y * 10.0) * 0.016 * uAttack;
    }

    // Active strike / lunge forward punch
    if (uStrike > 0.01) {
      p.z += uStrike * 0.24 * mid;
      p.y *= 1.0 - uStrike * 0.09;
    }

    // Elastic clay recoil when hit
    if (uHurt > 0.01) {
      float recoil = sin(uHurt * 9.42);
      p.z -= uHurt * 0.10 * mid;
      p.x += recoil * 0.055 * mid;
      p.y *= 1.0 - uHurt * 0.14;
      p.x *= 1.0 + uHurt * 0.10;
    }

    // Dizzy circular sway while stunned
    if (uStun > 0.01) {
      p.x += sin(uAnim * 2.2) * 0.075 * hi * uStun;
      p.z += cos(uAnim * 2.2) * 0.055 * hi * uStun;
    }
  }

  vec4 world = uModel * vec4(p, 1.0);
  vec3 nn = normalize(mat3(uModel) * n);
  vW = world.xyz;
  vN = normalize(nn);
  vColor = aColor;
  vUV = aUV;
  vLocal = aPos;
  gl_Position = uVP * world;
}
`;

const FRAG_SRC = `
precision mediump float;
varying mediump vec3 vN, vW, vColor, vLocal;
varying mediump vec2 vUV;
uniform sampler2D uTex;
uniform float uTextured, uShadow, uGlow, uTintAmt, uCrack, uAlpha, uSky, uTime, uSpec;
uniform vec3 uEye, uTint, uKilnPos, uPortalPos;

float hash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

void main() {
  // Stylized matte pastel clay sky dome with soft warm diorama sun
  if (uSky > 0.5) {
    vec3 dir = normalize(vW - uEye);
    float h = clamp(dir.y * 1.45 + 0.08, 0.0, 1.0);
    vec3 horizon = vec3(0.76, 0.84, 0.72);
    vec3 midSky  = vec3(0.67, 0.82, 0.75);
    vec3 zenith  = vec3(0.55, 0.74, 0.78);
    vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.38, h));
    sky = mix(sky, zenith, smoothstep(0.32, 0.95, h));

    vec3 sunDir = normalize(vec3(-0.55, 0.58, 0.42));
    float sdot = max(dot(dir, sunDir), 0.0);
    sky += vec3(0.98, 0.93, 0.76) * pow(sdot, 9.0) * 0.22;
    sky += vec3(1.0, 0.96, 0.85) * smoothstep(0.991, 0.996, sdot) * 0.55;
    gl_FragColor = vec4(sky, 1.0);
    return;
  }

  // Soft contact shadow discs
  if (uShadow > 0.5) {
    float d = length(vUV * 2.0 - 1.0);
    float a = (1.0 - smoothstep(0.10, 1.0, d));
    gl_FragColor = vec4(0.13, 0.20, 0.14, a * a * 0.40);
    return;
  }

  vec3 n = normalize(vN);
  vec3 viewDir = normalize(uEye - vW);
  vec3 sunDir = normalize(vec3(-0.55, 0.95, 0.45));

  vec3 base = vColor;
  if (uTextured > 0.5) {
    base = texture2D(uTex, vUV).rgb;
  }
  if (uTintAmt > 0.001) {
    base = mix(base, uTint, uTintAmt);
  }

  // Authentic matte modeling-clay (massinha) lighting: soft wrap diffuse + cozy diorama bounce
  float ndl = max(dot(n, sunDir), 0.0);
  float wrapDiff = max(dot(n, sunDir) * 0.55 + 0.45, 0.0);
  vec3 hemi = mix(vec3(0.60, 0.56, 0.49), vec3(0.75, 0.82, 0.79), n.y * 0.5 + 0.5);
  vec3 sunCol = vec3(1.02, 0.96, 0.86) * (0.42 * ndl + 0.16 * wrapDiff);

  // Signature hand-kneaded massinha thumbprint texture & soft tactile grain
  float noise = hash(floor(vW * 62.0));
  float thumb = sin(vW.x * 24.0 + vW.z * 12.0 + sin(vW.y * 14.0) * 2.1) * 0.018;
  float clay = thumb + (noise - 0.5) * 0.058;

  // Velvety matte clay sheen (only crisp specular on arcane crystals via uSpec)
  vec3 halfVec = normalize(sunDir + viewDir);
  float matteSheen = pow(max(dot(n, halfVec), 0.0), 7.0) * 0.055;
  float crystalSpec = pow(max(dot(n, halfVec), 0.0), 22.0) * max(0.0, uSpec - 0.5) * 0.45;

  // Soft warm pastel rim light (signature clay miniature look)
  float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.8);
  vec3 rimCol = vec3(0.11, 0.10, 0.06) * rim;

  // Gentle ground contact occlusion
  float groundAO = mix(0.89, 1.0, smoothstep(-0.04, 0.36, vW.y));

  // Warm flickering firelight from the Sculpting Altar Kiln
  float dKiln = distance(vW, uKilnPos);
  float kilnAtt = 1.0 / (1.0 + dKiln * dKiln * 0.30);
  float flicker = 0.93 + 0.07 * sin(uTime * 8.0 + vW.x * 2.0);
  vec3 kilnLight = vec3(1.0, 0.60, 0.26) * kilnAtt * flicker * 0.34;

  // Arcane violet glow near the Northern Portal
  float dPortal = distance(vW, uPortalPos);
  float portalAtt = 1.0 / (1.0 + dPortal * dPortal * 0.20);
  vec3 portalLight = vec3(0.66, 0.46, 0.96) * portalAtt * 0.22;

  vec3 col = base * (hemi * 0.64 + sunCol + clay) * groundAO
           + vec3(1.0, 0.96, 0.88) * (matteSheen + crystalSpec)
           + rimCol
           + base * (kilnLight + portalLight)
           + base * uGlow;

  // Dynamic glowing Rachadura crack veins when uCrack > 0
  if (uCrack > 0.01) {
    float v1 = abs(sin(vLocal.x * 26.0 + vLocal.y * 18.0 + sin(vLocal.z * 21.0) * 1.8));
    float v2 = abs(cos(vLocal.z * 24.0 - vLocal.y * 15.0 + cos(vLocal.x * 19.0) * 1.6));
    float vein = smoothstep(0.14, 0.02, min(v1, v2));
    float pulse = 0.85 + 0.15 * sin(uTime * 9.0);
    vec3 crackCol = mix(vec3(0.95, 0.42, 1.0), vec3(1.0, 0.86, 0.42), uCrack * 0.55);
    col = mix(col, crackCol * 1.40 * pulse, vein * uCrack * 0.90);
  }

  // Signature sage-pastel clay diorama fog
  float fog = smoothstep(23.0, 58.0, distance(uEye, vW));
  col = mix(col, vec3(0.75, 0.83, 0.72), fog * 0.88);

  gl_FragColor = vec4(col, uAlpha);
}
`;

export function createRenderer(canvas) {
  const gl =
    canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' }) ||
    canvas.getContext('experimental-webgl', { alpha: false, antialias: true });
  if (!gl) {
    throw new Error('WebGL indisponível neste navegador.');
  }
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      location.reload();
    },
    { once: true }
  );

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'Erro ao compilar shader WebGL.');
    }
    return sh;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'Erro ao linkar shader WebGL.');
  }
  gl.useProgram(prog);
  gl.disable(gl.CULL_FACE);

  const A = {};
  for (const k of ['aPos', 'aNorm', 'aColor', 'aUV']) {
    A[k] = gl.getAttribLocation(prog, k);
  }
  const U = {};
  for (const k of [
    'uVP', 'uModel', 'uAnim', 'uMove', 'uPlayer', 'uAttack', 'uStrike', 'uHurt', 'uStun',
    'uTex', 'uTextured', 'uShadow', 'uGlow', 'uSky', 'uTime', 'uSpec',
    'uEye', 'uTint', 'uTintAmt', 'uCrack', 'uAlpha', 'uKilnPos', 'uPortalPos',
  ]) {
    U[k] = gl.getUniformLocation(prog, k);
  }

  function makeBuffer(data) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const arr = data instanceof Float32Array ? data : new Float32Array(data);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    return b;
  }

  function mesh(data, indices) {
    const m = {
      p: makeBuffer(data.p),
      n: makeBuffer(data.n),
      c: makeBuffer(data.c),
      uv: makeBuffer(data.uv),
      count: data.p.length / 3,
      i: null,
    };
    if (indices) {
      m.i = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
      const idxArr = indices instanceof Uint16Array ? indices : new Uint16Array(indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxArr, gl.STATIC_DRAW);
      m.count = idxArr.length;
    }
    return m;
  }

  function draw(m, matrix, opts = {}) {
    gl.uniformMatrix4fv(U.uModel, false, matrix);
    gl.uniform1f(U.uPlayer, opts.player || 0);
    gl.uniform1f(U.uAttack, opts.attack || 0);
    gl.uniform1f(U.uStrike, opts.strike || 0);
    gl.uniform1f(U.uHurt, opts.hurt || 0);
    gl.uniform1f(U.uStun, opts.stun || 0);
    gl.uniform1f(U.uTextured, opts.textured || 0);
    gl.uniform1f(U.uShadow, opts.shadow || 0);
    gl.uniform1f(U.uGlow, opts.glow || 0);
    gl.uniform1f(U.uSky, opts.sky || 0);
    gl.uniform1f(U.uSpec, opts.spec || 0);
    gl.uniform1f(U.uTintAmt, opts.tintAmt || 0);
    gl.uniform1f(U.uCrack, opts.crack || 0);
    gl.uniform1f(U.uAlpha, opts.alpha !== undefined ? opts.alpha : 1.0);
    if (opts.tint) {
      gl.uniform3fv(U.uTint, opts.tint);
    } else {
      gl.uniform3f(U.uTint, 1, 1, 1);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, m.p);
    gl.enableVertexAttribArray(A.aPos);
    gl.vertexAttribPointer(A.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.n);
    gl.enableVertexAttribArray(A.aNorm);
    gl.vertexAttribPointer(A.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.c);
    gl.enableVertexAttribArray(A.aColor);
    gl.vertexAttribPointer(A.aColor, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, m.uv);
    gl.enableVertexAttribArray(A.aUV);
    gl.vertexAttribPointer(A.aUV, 2, gl.FLOAT, false, 0, 0);

    if (m.i) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    } else {
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
  }

  function resize() {
    const scale = Math.min(
      window.devicePixelRatio || 1,
      1.35,
      Math.sqrt(1450000 / Math.max(1, window.innerWidth * window.innerHeight))
    );
    const w = Math.max(1, Math.round(window.innerWidth * scale));
    const h = Math.max(1, Math.round(window.innerHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  return { gl, U, mesh, draw, resize };
}

export const blank = () => ({ p: [], n: [], c: [], uv: [] });

export function vertex(b, p, n, c, uv = [0, 0]) {
  b.p.push(p[0], p[1], p[2]);
  b.n.push(n[0], n[1], n[2]);
  b.c.push(c[0], c[1], c[2]);
  b.uv.push(uv[0], uv[1]);
}

export function tri(b, p, q, r, c, n1, n2, n3) {
  const n = norm(cross(sub(q, p), sub(r, p)));
  vertex(b, p, n1 || n, c);
  vertex(b, q, n2 || n, c);
  vertex(b, r, n3 || n, c);
}

export function triCols(b, p, q, r, c1, c2, c3, n1, n2, n3) {
  const n = norm(cross(sub(q, p), sub(r, p)));
  vertex(b, p, n1 || n, c1);
  vertex(b, q, n2 || n, c2);
  vertex(b, r, n3 || n, c3);
}

export function ellipsoid(b, x, y, z, sx, sy, sz, hex, rot = 0, seg = 12, rings = 8, rough = 0.035) {
  const c = typeof hex === 'string' ? color(hex) : hex;
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  function point(i, j) {
    const a = (i / rings) * PI;
    const t = (j / seg) * TAU;
    const dx = Math.sin(a) * Math.cos(t);
    const dy = Math.cos(a);
    const dz = Math.sin(a) * Math.sin(t);
    const k = 1 + rough * Math.sin(t * 3 + a * 5) * Math.sin(a);
    return [
      [x + (dx * sx * cs + dz * sz * sn) * k, y + dy * sy * k, z + (-dx * sx * sn + dz * sz * cs) * k],
      norm([(dx / sx) * cs + (dz / sz) * sn, dy / sy, (-dx / sx) * sn + (dz / sz) * cs]),
    ];
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < seg; j++) {
      const a = point(i, j);
      const d = point(i + 1, j);
      const e = point(i + 1, j + 1);
      const f = point(i, j + 1);
      tri(b, a[0], d[0], e[0], c, a[1], d[1], e[1]);
      tri(b, a[0], e[0], f[0], c, a[1], e[1], f[1]);
    }
  }
}

export function branch(b, a, z, r1, r2, h, seg = 10) {
  const c = typeof h === 'string' ? color(h) : h;
  const d = norm(sub(z, a));
  const u = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(d, u);
  for (let j = 0; j < seg; j++) {
    function pt(p, r, k) {
      const t = (k / seg) * TAU;
      const n = [
        u[0] * Math.cos(t) + v[0] * Math.sin(t),
        u[1] * Math.cos(t) + v[1] * Math.sin(t),
        u[2] * Math.cos(t) + v[2] * Math.sin(t),
      ];
      return [[p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n];
    }
    const p = pt(a, r1, j);
    const q = pt(z, r2, j);
    const r = pt(z, r2, j + 1);
    const s = pt(a, r1, j + 1);
    tri(b, p[0], q[0], r[0], c, p[1], q[1], r[1]);
    tri(b, p[0], r[0], s[0], c, p[1], r[1], s[1]);
  }
}

export function crystal(b, x, y, z, s, hex) {
  const c = typeof hex === 'string' ? color(hex) : hex;
  const tip = c.map((v) => Math.min(1, v * 1.18));
  for (let j = 0; j < 6; j++) {
    const a = (j * TAU) / 6;
    const d = ((j + 1) * TAU) / 6;
    const p = [x + Math.cos(a) * s, y, z + Math.sin(a) * s];
    const q = [x + Math.cos(d) * s, y, z + Math.sin(d) * s];
    const r = [q[0], y + s * 1.7, q[2]];
    const t = [p[0], y + s * 1.7, p[2]];
    tri(b, p, q, r, c);
    tri(b, p, r, t, c);
    tri(b, t, r, [x, y + s * 2.8, z], tip);
  }
}

export function discRing(b, innerR, outerR, hex, seg = 32) {
  const c = typeof hex === 'string' ? color(hex) : hex;
  for (let i = 0; i < seg; i++) {
    const a = (i * TAU) / seg;
    const d = ((i + 1) * TAU) / seg;
    const p1 = [Math.cos(a) * innerR, 0, Math.sin(a) * innerR];
    const p2 = [Math.cos(a) * outerR, 0, Math.sin(a) * outerR];
    const p3 = [Math.cos(d) * outerR, 0, Math.sin(d) * outerR];
    const p4 = [Math.cos(d) * innerR, 0, Math.sin(d) * innerR];
    tri(b, p1, p2, p3, c, [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    tri(b, p1, p3, p4, c, [0, 1, 0], [0, 1, 0], [0, 1, 0]);
  }
}
