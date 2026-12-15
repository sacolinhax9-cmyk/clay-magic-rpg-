import { PI, TAU, clamp, color, createRng, mix, norm } from './math.js';
import { blank, branch, crystal, discRing, ellipsoid, tri, triCols, vertex } from './gl.js';

export const WORLD_LIMIT = 18.6;

export const ALTAR_POS = { x: 3.1, z: 1.7, radius: 1.05, interactDist: 2.9 };
export const ELDER_POS = { x: -2.4, z: 2.4, radius: 0.55, interactDist: 3.0 };
export const PORTAL_POS = { x: 0, z: -13.0, radius: 1.65 };

export const FRAGMENT_DEFS = [
  { id: 0, name: 'Clareira do Treino',  x: 0.0,   z: 4.8,  bonusType: 'hp',  bonusValue: 15,   bonusLabel: '+15 PV Máx' },
  { id: 1, name: 'Bosque dos Cogumelos',x: 5.8,   z: 7.4,  bonusType: 'dmg', bonusValue: 0.10, bonusLabel: '+10% Potência' },
  { id: 2, name: 'Caminho Leste',       x: 9.2,   z: 3.5,  bonusType: 'cd',  bonusValue: 0.07, bonusLabel: '-7% Recarga' },
  { id: 3, name: 'Pilares das Ruínas',  x: 11.4,  z: -3.4, bonusType: 'hp',  bonusValue: 15,   bonusLabel: '+15 PV Máx', platform: true },
  { id: 4, name: 'Trilha Norte',        x: 5.6,   z: -7.6, bonusType: 'dmg', bonusValue: 0.12, bonusLabel: '+12% Potência' },
  { id: 5, name: 'Borda do Selo',       x: -6.0,  z: -7.4, bonusType: 'cd',  bonusValue: 0.07, bonusLabel: '-7% Recarga' },
  { id: 6, name: 'Platô Ocidental',     x: -11.0, z: 3.4,  bonusType: 'dmg', bonusValue: 0.12, bonusLabel: '+12% Potência', platform: true },
  { id: 7, name: 'Santuário Sul',       x: -5.6,  z: 7.6,  bonusType: 'hp',  bonusValue: 20,   bonusLabel: '+20 PV Máx' },
];

export function H(x, z) {
  return 0.11 * Math.sin(x * 0.42) * Math.sin(z * 0.38) + 0.045 * Math.cos(z * 0.68 + x * 0.22);
}

function HNormal(x, z) {
  const e = 0.15;
  const dx = H(x + e, z) - H(x - e, z);
  const dz = H(x, z + e) - H(x, z - e);
  return norm([-dx, 2 * e, -dz]);
}

export function pathDist(x, z) {
  return Math.min(Math.abs(x - 1.3 * Math.sin(z * 0.22)), Math.abs(Math.hypot(x, z) - 9.2));
}

const DIRT_COL = color('cfa974');
const MOSS_EDGE = color('5f874a');
const GRASS_LIGHT = color('79a65d');
const GRASS_DEEP = color('548248');

function terrainColor(x, z) {
  const t = pathDist(x, z);
  const arenaDist = Math.hypot(x, z + 10.6);
  const centerDist = Math.hypot(x, z - 0.5);
  let a = clamp((t - 0.95) / 0.85, 0, 1);
  if (arenaDist < 4.5) a = Math.min(a, clamp((arenaDist - 3.2) / 1.3, 0, 1));
  if (centerDist < 3.8) a = Math.min(a, clamp((centerDist - 2.5) / 1.3, 0, 1));

  // Smooth continuous organic moss/meadow variation (zero blocky tiles!)
  const patch = 0.5 + 0.5 * Math.sin(x * 0.29 + Math.cos(z * 0.24) * 1.6);
  const meadow = [
    mix(GRASS_DEEP[0], GRASS_LIGHT[0], patch),
    mix(GRASS_DEEP[1], GRASS_LIGHT[1], patch),
    mix(GRASS_DEEP[2], GRASS_LIGHT[2], patch),
  ];
  // Darker mossy rim right along the dirt path transition
  const rim = Math.sin(a * PI) * 0.25;
  const c = [
    mix(DIRT_COL[0], meadow[0], a),
    mix(DIRT_COL[1], meadow[1], a),
    mix(DIRT_COL[2], meadow[2], a),
  ];
  const micro = 0.97 + 0.03 * Math.sin(x * 1.15) * Math.cos(z * 1.05);
  return [
    mix(c[0], MOSS_EDGE[0], rim) * micro,
    mix(c[1], MOSS_EDGE[1], rim) * micro,
    mix(c[2], MOSS_EDGE[2], rim) * micro,
  ];
}

export function createWorld(renderer) {
  const { rnd } = createRng(832);
  const obstacles = [];
  const shadows = [];
  const platforms = [];
  const world = blank();

  // 1. Smooth Per-Vertex Blended Clay Terrain (64x64 with true height normals)
  const step = 0.66;
  const half = 32;
  for (let i = -half; i < half; i++) {
    for (let j = -half; j < half; j++) {
      const x0 = i * step;
      const z0 = j * step;
      const x1 = x0 + step;
      const z1 = z0 + step;

      const p = [x0, H(x0, z0), z0];
      const q = [x1, H(x1, z0), z0];
      const r = [x1, H(x1, z1), z1];
      const s = [x0, H(x0, z1), z1];

      const cp = terrainColor(x0, z0);
      const cq = terrainColor(x1, z0);
      const cr = terrainColor(x1, z1);
      const cs = terrainColor(x0, z1);

      const np = HNormal(x0, z0);
      const nq = HNormal(x1, z0);
      const nr = HNormal(x1, z1);
      const ns = HNormal(x0, z1);

      triCols(world, p, s, q, cp, cs, cq, np, ns, nq);
      triCols(world, q, s, r, cq, cs, cr, nq, ns, nr);
    }
  }

  function addPlatform(x, z, r, topY, hex = 'a69882') {
    const baseY = H(x, z);
    branch(world, [x, baseY - 0.1, z], [x, topY - 0.12, z], r * 1.06, r * 0.96, hex, 14);
    ellipsoid(world, x, topY - 0.08, z, r * 1.04, 0.15, r * 1.04, 'cab796', 0, 16, 6, 0.02);
    shadows.push([x, z, r * 1.28]);
    platforms.push({ x, z, r, topY });
  }

  // 2. Exploration stepping platforms
  addPlatform(9.1, -0.4, 1.05, 0.72, '9d8e7e');
  addPlatform(10.6, -1.9, 1.05, 1.38, '948578');
  addPlatform(11.4, -3.4, 1.20, 1.96, 'a794b8');
  addPlatform(-9.2, 1.4, 1.05, 0.78, '9b8f79');
  addPlatform(-11.0, 3.4, 1.25, 1.48, 'a794b8');

  // 3. Boss Arena tactical clay pillars
  const arenaPillars = [
    [-4.1, -9.2],
    [4.1, -9.2],
    [-4.6, -12.4],
    [4.6, -12.4],
  ];
  for (const [px, pz] of arenaPillars) {
    const py = H(px, pz);
    branch(world, [px, py, pz], [px, py + 2.35, pz], 0.56, 0.44, '968478', 12);
    ellipsoid(world, px, py + 2.4, pz, 0.55, 0.22, 0.55, 'b89a7e', 0, 12, 6, 0.03);
    crystal(world, px, py + 2.55, pz, 0.17, 'e8965c');
    obstacles.push([px, pz, 0.56, 'pillar']);
    shadows.push([px, pz, 0.98]);
  }

  obstacles.push([ALTAR_POS.x, ALTAR_POS.z, ALTAR_POS.radius, 'altar']);
  shadows.push([ALTAR_POS.x, ALTAR_POS.z, 1.5]);
  obstacles.push([ELDER_POS.x, ELDER_POS.z, ELDER_POS.radius, 'npc']);
  shadows.push([ELDER_POS.x, ELDER_POS.z, 0.78]);

  function isReserved(x, z, pad = 2.1) {
    if (Math.hypot(x, z) < 3.6) return true;
    if (Math.hypot(x - ALTAR_POS.x, z - ALTAR_POS.z) < 2.6) return true;
    if (Math.hypot(x - ELDER_POS.x, z - ELDER_POS.z) < 2.2) return true;
    if (Math.hypot(x, z + 11.2) < 5.6) return true;
    if (Math.hypot(x, z + 4.5) < 2.5) return true;
    for (const pl of platforms) {
      if (Math.hypot(x - pl.x, z - pl.z) < pl.r + pad) return true;
    }
    for (const f of FRAGMENT_DEFS) {
      if (Math.hypot(x - f.x, z - f.z) < 1.8) return true;
    }
    return false;
  }

  // 4. Sculpted Clay Trees
  function tree(x, z, k) {
    const y = H(x, z);
    obstacles.push([x, z, k * 0.43, 'tree']);
    shadows.push([x, z, k * 1.28]);
    const lean = rnd(-0.32, 0.32) * k;
    branch(world, [x, y, z], [x + lean, y + 2.15 * k, z], 0.36 * k, 0.2 * k, '896143');
    ellipsoid(world, x, y + 0.17 * k, z, 0.55 * k, 0.29 * k, 0.52 * k, '886347');
    const cols = ['467d50', '5b9658', '79ab5f', '99bf6c'];
    for (let j = 0; j < 5; j++) {
      const ang = (j * TAU) / 5;
      const cx = x + Math.cos(ang) * 0.58 * k + lean;
      const cz = z + Math.sin(ang) * 0.58 * k;
      ellipsoid(world, cx, y + 2.15 * k + rnd(-0.15, 0.25) * k, cz, 0.88 * k, 0.72 * k, 0.84 * k, cols[j % 4], ang);
    }
    ellipsoid(world, x + lean, y + 2.88 * k, z, 0.94 * k, 0.86 * k, 0.90 * k, '82b063');
    for (let j = 0; j < 3; j++) {
      const a = (j * TAU) / 3;
      branch(
        world,
        [x, y + 1.0 * k, z],
        [x + Math.cos(a) * 0.72 * k, y + 1.97 * k, z + Math.sin(a) * 0.72 * k],
        0.15 * k,
        0.065 * k,
        '896143'
      );
    }
  }

  function mushroom(x, z, k, hex) {
    const y = H(x, z);
    ellipsoid(world, x, y + 0.38 * k, z, 0.19 * k, 0.45 * k, 0.19 * k, 'e8cfa4');
    ellipsoid(world, x, y + 0.82 * k, z, 0.56 * k, 0.29 * k, 0.53 * k, hex, 0, 14, 8);
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5;
      const rr = 0.29 * k;
      ellipsoid(
        world,
        x + Math.cos(a) * rr,
        y + 1.04 * k,
        z + Math.sin(a) * rr,
        0.088 * k,
        0.038 * k,
        0.082 * k,
        'fff0c8',
        a,
        8,
        5
      );
    }
    shadows.push([x, z, 0.52 * k]);
  }

  function wildflower(x, z, hex) {
    const y = H(x, z);
    ellipsoid(world, x, y + 0.10, z, 0.04, 0.11, 0.04, '4d7c46', 0, 6, 4);
    ellipsoid(world, x, y + 0.20, z, 0.11, 0.06, 0.11, hex, 0, 7, 5, 0.08);
    ellipsoid(world, x, y + 0.23, z, 0.045, 0.035, 0.045, 'fff2a6', 0, 6, 4);
  }

  for (let i = 0; i < 74; i++) {
    const a = rnd(0, TAU);
    const r = rnd(4.6, 20.5);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (
      pathDist(x, z) < 2.1 ||
      isReserved(x, z, 1.9) ||
      obstacles.some((o) => Math.hypot(x - o[0], z - o[1]) < 2.5)
    ) {
      continue;
    }
    tree(x, z, rnd(0.85, 1.48));
  }

  for (let i = 0; i < 86; i++) {
    const x = rnd(-19, 19);
    const z = rnd(-19, 19);
    if (pathDist(x, z) < 1.75 || isReserved(x, z, 1.2)) continue;
    const k = rnd(0.4, 1.1);
    mushroom(x, z, k, ['c96850', 'a57bb8', 'e3a14f'][i % 3]);
    if (i % 3 === 0) mushroom(x + 0.45, z + 0.35, k * 0.62, 'd28e67');
  }

  // Sculpted wildflowers & rocks & lush grass tufts
  const flowerCols = ['ffcf64', 'f28478', 'd39bff', 'fff4d6'];
  for (let i = 0; i < 120; i++) {
    const x = rnd(-19.5, 19.5);
    const z = rnd(-19.5, 19.5);
    if (pathDist(x, z) < 1.35 || isReserved(x, z, 1.0)) continue;
    const y = H(x, z);
    if (i % 5 === 0) {
      const k = rnd(0.26, 0.65);
      ellipsoid(world, x, y + k * 0.31, z, k, k * 0.55, k * 0.7, '979d86', rnd(0, TAU));
      if (k > 0.48) obstacles.push([x, z, k * 0.75, 'rock']);
    } else if (i % 3 === 0) {
      wildflower(x, z, flowerCols[i % flowerCols.length]);
      if (i % 6 === 0) wildflower(x + 0.24, z - 0.18, flowerCols[(i + 1) % flowerCols.length]);
    } else {
      const h = ['8db868', '65944a', 'a4c278'][i % 3];
      for (let j = 0; j < 3; j++) {
        ellipsoid(world, x + (j - 1) * 0.11, y + 0.12, z, 0.085, rnd(0.18, 0.34), 0.065, h, j, 7, 5);
      }
    }
  }

  // Entrance rolled clay stones
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36;
    const x = 3.1 * Math.cos(a);
    const z = 3.1 * Math.sin(a);
    if (Math.abs(x) < 1.4 || Math.hypot(x - ALTAR_POS.x, z - ALTAR_POS.z) < 1.6) continue;
    ellipsoid(world, x, H(x, z) + 0.08, z, 0.22, 0.14, 0.19, 'd6bd8e', a, 8, 5);
  }

  // Ancient Portal at z = -13
  const pz = PORTAL_POS.z;
  for (let j = 0; j < 13; j++) {
    const a = (j * PI) / 12;
    const x = Math.cos(a) * 1.75;
    const y = 0.5 + Math.sin(a) * 1.95;
    ellipsoid(world, x, y, pz, 0.38, 0.36, 0.52, ['9589a8', 'b2a0be', '817b98'][j % 3], 0, 12, 8);
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      ellipsoid(world, side * 1.75, 0.2 + j * 0.36, pz, 0.5, 0.28, 0.55, '9c8ea3');
    }
    obstacles.push([side * 1.75, pz, 0.52, 'portal']);
    crystal(world, side * 2.35, 0.03, pz + 0.65, 0.27, 'bb92eb');
  }
  ellipsoid(world, 0, 0.02, pz, 1.05, 0.12, 0.85, 'ae9ebc');
  for (let j = 0; j < 7; j++) {
    const a = (j * TAU) / 7;
    const cx = Math.cos(a) * 3.5;
    const cz = pz + Math.sin(a) * 2.6;
    crystal(world, cx, H(cx, cz), cz, 0.16, 'bca3e3');
  }

  // Soft perimeter clay hills
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24;
    const x = 21.5 * Math.cos(a);
    const z = 21.5 * Math.sin(a);
    ellipsoid(
      world,
      x,
      -0.15,
      z,
      rnd(2.3, 4.0),
      rnd(1.3, 3.0),
      rnd(2.2, 3.4),
      ['84a369', '769962', '92ae75'][i % 3],
      a,
      16,
      10
    );
  }

  const sceneMesh = renderer.mesh(world);

  // Sky Dome sphere mesh (rendered behind everything)
  const skyData = blank();
  ellipsoid(skyData, 0, 0, 0, 68, 68, 68, 'ffffff', 0, 20, 12, 0);
  const skyMesh = renderer.mesh(skyData);

  // Sculpted puffy clay cloud cluster mesh
  const cloudData = blank();
  ellipsoid(cloudData, 0, 0, 0, 1.9, 0.72, 1.25, 'fffaf0', 0, 12, 8, 0.04);
  ellipsoid(cloudData, -1.25, -0.1, 0.2, 1.2, 0.56, 0.95, 'f8f0e2', 0, 10, 7, 0.04);
  ellipsoid(cloudData, 1.3, -0.12, -0.15, 1.3, 0.58, 1.0, 'fdf7ea', 0, 10, 7, 0.04);
  ellipsoid(cloudData, 0.25, 0.45, 0.1, 1.05, 0.55, 0.85, 'ffffff', 0, 10, 7, 0.03);
  const cloudMesh = renderer.mesh(cloudData);

  const clouds = Array.from({ length: 8 }, (_, i) => ({
    angle: (i * TAU) / 8 + rnd(-0.2, 0.2),
    radius: rnd(26, 40),
    y: rnd(13.5, 19.5),
    scale: rnd(0.95, 1.65),
    speed: rnd(0.012, 0.025),
  }));

  // Floating forest fireflies & arcane dust motes
  const fireflies = Array.from({ length: 36 }, (_, i) => ({
    x: rnd(-17, 17),
    z: rnd(-17, 17),
    baseY: rnd(0.65, 2.8),
    phase: rnd(0, TAU),
    speed: rnd(0.7, 1.6),
    color: i % 3 === 0 ? [0.85, 0.62, 1.0] : [1.0, 0.92, 0.56],
  }));

  // Static ground shadows
  const sb = blank();
  for (const [x, z, k] of shadows) {
    for (const [a, b, u, v] of [
      [-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1],
      [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1],
    ]) {
      vertex(sb, [x + a * k, H(x + a * k, z + b * k) + 0.035, z + b * k], [0, 1, 0], [1, 1, 1], [u, v]);
    }
  }
  const staticShadowsMesh = renderer.mesh(sb);

  const shadowD = blank();
  for (const [x, z, u, v] of [
    [-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1],
    [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1],
  ]) {
    vertex(shadowD, [x, 0, z], [0, 1, 0], [1, 1, 1], [u, v]);
  }
  const shadowMesh = renderer.mesh(shadowD);

  const portalData = blank();
  ellipsoid(portalData, 0, 0, 0, 1, 1, 1, 'a57bdc', 0, 24, 14, 0.02);
  const portalMesh = renderer.mesh(portalData);

  const ringGroundData = blank();
  discRing(ringGroundData, 0.82, 1.0, 'ffe399', 32);
  const groundRingMesh = renderer.mesh(ringGroundData);

  const dangerDiscData = blank();
  discRing(dangerDiscData, 0.05, 1.0, 'ff5c3b', 28);
  const dangerDiscMesh = renderer.mesh(dangerDiscData);

  const clayDropData = blank();
  ellipsoid(clayDropData, 0, 0, 0, 0.18, 0.14, 0.18, 'e89d5d', 0, 10, 7, 0.08);
  const clayDropMesh = renderer.mesh(clayDropData);

  const fragments = FRAGMENT_DEFS.map((def) => {
    let baseY = H(def.x, def.z);
    if (def.platform) {
      const pl = platforms.find((p) => Math.hypot(p.x - def.x, p.z - def.z) < p.r + 0.5);
      if (pl) baseY = pl.topY;
    }
    return { ...def, y: baseY };
  });

  function groundHeight(x, z, curY = 0) {
    let y = H(x, z);
    for (const pl of platforms) {
      if (Math.hypot(x - pl.x, z - pl.z) <= pl.r + 0.18 && curY >= pl.topY - 0.52) {
        if (pl.topY > y) y = pl.topY;
      }
    }
    return y;
  }

  function collide(x, z, radius = 0.29, curY = 0) {
    for (const o of obstacles) {
      if (Math.hypot(x - o[0], z - o[1]) < o[2] + radius) return o;
    }
    for (const pl of platforms) {
      if (curY < pl.topY - 0.52 && Math.hypot(x - pl.x, z - pl.z) < pl.r + radius * 0.8) {
        return [pl.x, pl.z, pl.r, 'platform'];
      }
    }
    return null;
  }

  function tracePath(x, z, ax, az, length, opts = {}) {
    const radius = opts.radius ?? 0.29;
    const curY = opts.curY ?? 0;
    let endX = x;
    let endZ = z;
    let hitObstacle = null;
    let hitWall = false;
    const s = 0.14;
    for (let d = s; d <= length + 0.0001; d += s) {
      const xx = x + ax * d;
      const zz = z + az * d;
      if (Math.abs(xx) > WORLD_LIMIT || Math.abs(zz) > WORLD_LIMIT) {
        hitWall = true;
        break;
      }
      const obs = collide(xx, zz, radius, curY);
      if (obs) {
        hitObstacle = obs;
        break;
      }
      endX = xx;
      endZ = zz;
    }
    return {
      x: endX,
      z: endZ,
      dist: Math.hypot(endX - x, endZ - z),
      hitObstacle,
      hitWall,
    };
  }

  return {
    sceneMesh,
    skyMesh,
    cloudMesh,
    clouds,
    fireflies,
    staticShadowsMesh,
    shadowMesh,
    portalMesh,
    groundRingMesh,
    dangerDiscMesh,
    clayDropMesh,
    obstacles,
    platforms,
    fragments,
    groundHeight,
    collide,
    tracePath,
    vertexCount: sceneMesh.count,
  };
}
