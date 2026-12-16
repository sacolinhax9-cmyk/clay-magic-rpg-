import { createGrove } from './grove.js';
import { branch, ellipsoid } from './scenery.js';
import { PI, TAU, clamp, color, createRng, mix } from './math.js';
import { blank, crystal, discRing, ellipsoid as sphere, triCols, vertex } from './gl.js';

import { createOverworld, EXPLORE_LIMIT, outerHeight, outerTrail } from './overworld.js?v=029';

export const WORLD_LIMIT = EXPLORE_LIMIT;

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
  return 0.10 * Math.sin(x * 0.42) * Math.sin(z * 0.38) + 0.04 * Math.cos(z * 0.68 + x * 0.22) + outerHeight(x,z);
}

export function pathDist(x, z) {
  return Math.min(Math.abs(x - 1.3 * Math.sin(z * 0.22)), Math.abs(Math.hypot(x, z) - 9.2));
}

export function createWorld(renderer) {
  const { rnd } = createRng(832);
  const obstacles = [];
  const shadows = [];
  const platforms = [];
  const grove = createGrove(renderer);
  const world = blank();
  world.scenery = true;

  // 1. Terrain mesh (54x54 rolling clay tiles)
  const dirtCol = color('e6ad70');
  const grassCol = color('62a653');
  function meadow([x,,z]) {
    const edge = Math.min(pathDist(x,z)-1, Math.hypot(x,z+10.6)-3.3, Math.hypot(x,z-.5)-2.6);
    const a = clamp(edge + .12*Math.sin(3*x+z),0,1);
    const shade = .97+.04*Math.sin(x*1.7+z*.84)-.1*Math.sin(a*PI);
    return grassCol.map((v,i)=>mix(dirtCol[i],v,a)*shade);
  }
  for (let i = -27; i < 27; i++) {
    for (let j = -27; j < 27; j++) {
      const x = i * 0.75;
      const z = j * 0.75;
      const p = [x, H(x, z), z];
      const q = [x + 0.75, H(x + 0.75, z), z];
      const r = [x + 0.75, H(x + 0.75, z + 0.75), z + 0.75];
      const s = [x, H(x, z + 0.75), z + 0.75];
      rnd(0.96, 1.04); // Keep the original placement sequence.
      const up = [0,1,0];
      const cp = meadow(p), cq = meadow(q), cr = meadow(r), cs = meadow(s);
      triCols(world,p,s,q,cp,cs,cq,up,up,up);
      triCols(world,q,s,r,cq,cs,cr,up,up,up);
    }
  }

  function addPlatform(x, z, r, topY, hex = 'a69882') {
    const baseY = H(x, z);
    const height = topY - baseY;
    // Sculpted clay stepping pillar
    branch(world, [x, baseY - 0.1, z], [x, topY - 0.12, z], r * 1.06, r * 0.96, hex, 14);
    ellipsoid(world, x, topY - 0.08, z, r * 1.03, 0.14, r * 1.03, 'c4b393', 0, 14, 6, 0.02);
    for(let j=0;j<3;j++) {
      const a=j*2.4+x;
      ellipsoid(world,x+.86*r*Math.cos(a),topY-.16,z+.86*r*Math.sin(a),
        .22*r,.1+.04*j,.16*r,j===1?'42775e':'82a753',a,8,5);
    }
    shadows.push([x, z, r * 1.25]);
    platforms.push({ x, z, r, topY });
  }

  // 2. Exploration stepping platforms (for Jump + Avanço!)
  // East Ruins platforms -> Fragment #3
  addPlatform(9.1, -0.4, 1.05, 0.72, '9d8e7e');
  addPlatform(10.6, -1.9, 1.05, 1.38, '948578');
  addPlatform(11.4, -3.4, 1.20, 1.96, 'a794b8');
  // West Plateau platforms -> Fragment #6
  addPlatform(-9.2, 1.4, 1.05, 0.78, '9b8f79');
  addPlatform(-11.0, 3.4, 1.25, 1.48, 'a794b8');

  // 3. Boss Arena tactical clay pillars (for Exílio wall-slam shell break!)
  const arenaPillars = [
    [-4.1, -9.2],
    [4.1, -9.2],
    [-4.6, -12.4],
    [4.6, -12.4],
  ];
  for (const [px, pz] of arenaPillars) {
    const py = H(px, pz);
    branch(world, [px, py, pz], [px, py + 2.35, pz], 0.56, 0.44, '968478', 10);
    ellipsoid(world, px, py + 2.4, pz, 0.54, 0.22, 0.54, 'b6987e', 0, 10, 6, 0.03);
    for(const [height,radius,paint] of [[.24,.6,'735164'],[1.94,.51,'725671'],[2.11,.53,'dfa957']]) {
      ellipsoid(world,px,py+height,pz,radius,.13,radius,paint,0,12,5);
    }
    crystal(world, px, py + 2.55, pz, 0.16, 'd89262');
    obstacles.push([px, pz, 0.56, 'pillar']);
    shadows.push([px, pz, 0.95]);
  }

  // Register Altar & Elder obstacles so entities don't walk inside them
  obstacles.push([ALTAR_POS.x, ALTAR_POS.z, ALTAR_POS.radius, 'altar']);
  shadows.push([ALTAR_POS.x, ALTAR_POS.z, 1.45]);
  obstacles.push([ELDER_POS.x, ELDER_POS.z, ELDER_POS.radius, 'npc']);
  shadows.push([ELDER_POS.x, ELDER_POS.z, 0.75]);

  function isReserved(x, z, pad = 2.1) {
    if (Math.hypot(x, z) < 3.6) return true; // spawn
    if (Math.hypot(x - ALTAR_POS.x, z - ALTAR_POS.z) < 2.6) return true;
    if (Math.hypot(x - ELDER_POS.x, z - ELDER_POS.z) < 2.2) return true;
    if (Math.hypot(x, z + 11.2) < 5.6) return true; // boss arena & portal
    if (Math.hypot(x, z + 4.5) < 2.5) return true; // training mage glade
    for (const pl of platforms) {
      if (Math.hypot(x - pl.x, z - pl.z) < pl.r + pad) return true;
    }
    for (const f of FRAGMENT_DEFS) {
      if (Math.hypot(x - f.x, z - f.z) < 1.8) return true;
    }
    return false;
  }

  // 4. Sculpted clay trees
  function tree(x, z, k) {
    const y = H(x, z);
    obstacles.push([x, z, k * 0.43, 'tree']);
    shadows.push([x, z, k * 1.2]);
    // Keep the six placement draws from the original tree generator.
    const lean = rnd(-.35,.35);
    for(let j=0;j<5;j++) rnd(-.15,.25);
    grove.add('tree',x,y,z,k,lean<-.12 ? 1 : lean>.12 ? 2 : 0);
  }

  function mushroom(x, z, k, hex) {
    const y = H(x, z);
    ellipsoid(world, x, y + 0.38 * k, z, 0.19 * k, 0.45 * k, 0.19 * k, 'e4cba0');
    ellipsoid(world, x, y + 0.82 * k, z, 0.55 * k, 0.29 * k, 0.52 * k, hex, 0, 14, 8);
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5;
      const rr = 0.29 * k;
      ellipsoid(
        world,
        x + Math.cos(a) * rr,
        y + 1.055 * k,
        z + Math.sin(a) * rr,
        0.085 * k,
        0.053 * k,
        0.08 * k,
        'ffe3b6',
        a,
        8,
        5
      );
    }
    shadows.push([x, z, 0.5 * k]);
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

  for (let i = 0; i < 88; i++) {
    const x = rnd(-19, 19);
    const z = rnd(-19, 19);
    if (pathDist(x, z) < 1.75 || isReserved(x, z, 1.2)) continue;
    const k = rnd(0.4, 1.1);
    mushroom(x, z, k, ['bc6650', 'a17aaf', 'dc9d4f'][i % 3]);
    if (i % 3 === 0) mushroom(x + 0.45, z + 0.35, k * 0.62, 'ca8a67');
  }

  for (let i = 0; i < 105; i++) {
    const x = rnd(-20, 20);
    const z = rnd(-20, 20);
    if (pathDist(x, z) < 1.4 || isReserved(x, z, 1.1)) continue;
    const y = H(x, z);
    if (i % 4 === 0) {
      const k = rnd(0.26, 0.65);
      grove.add('rock',x,y,z,k,rnd(0,TAU)>PI ? 1 : 0);
      if (k > 0.48) obstacles.push([x, z, k * 0.75, 'rock']);
    } else {
      if (i%3===1) grove.add('fern',x,y,z,.75+.16*Math.sin(i),0);
      const h = ['8db66a', '68944c', '9fba76'][i % 3];
      for (let j = 0; j < 3; j++) {
        ellipsoid(world, x + (j - 1) * 0.11, y + 0.12, z, 0.085, rnd(0.18, 0.34), 0.065, h, j, 7, 5);
      }
    }
  }

  // Broken rows of pressed pavers, flush with the original winding trail.
  for(let i=0;i<27;i++){
    const z=-18+i*1.4;
    if(Math.abs(z)<3.6 || Math.abs(z+13)<1.7) continue;
    const x=1.3*Math.sin(z*.22)+.35*Math.cos(i*3);
    ellipsoid(world,x,H(x,z)-.034,z,.49+.08*Math.sin(i),.075,.31,
      i%3===0?'d79c61':'f6c785',.28*Math.sin(z),10,5);
    grove.add('fern',x+1.7*(i%2?1:-1),H(x+1.7*(i%2?1:-1),z),z,.7+.16*Math.sin(i),0);
  }

  // Entrance rolled clay stones around spawn
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36;
    const x = 3.1 * Math.cos(a);
    const z = 3.1 * Math.sin(a);
    if (Math.abs(x) < 1.4 || Math.hypot(x - ALTAR_POS.x, z - ALTAR_POS.z) < 1.6) continue;
    ellipsoid(world, x, H(x, z) + 0.08, z, 0.22, 0.14, 0.19, 'd2b98c', a, 8, 5);
  }

  // Ancient Portal at z = -13
  const pz = PORTAL_POS.z;
  for (let j = 0; j < 13; j++) {
    const a = (j * PI) / 12;
    const x = Math.cos(a) * 1.75;
    const y = 0.5 + Math.sin(a) * 1.95;
    if(j%2===0) ellipsoid(world,x,y,pz+.47,.12,.14,.085,j===6?'ffc863':'77cab0',a,9,6);
    ellipsoid(world, x, y, pz, 0.38, 0.36, 0.52, ['9186a3', 'aa9ab3', '807b95'][j % 3], 0, 12, 8);
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      ellipsoid(world, side * 1.75, 0.2 + j * 0.36, pz, 0.5, 0.28, 0.55, '988b9e');
    }
    obstacles.push([side * 1.75, pz, 0.52, 'portal']);
    crystal(world, side * 2.35, 0.03, pz + 0.65, 0.26, 'b28bdf');
  }
  ellipsoid(world, 0, 0.02, pz, 1.05, 0.12, 0.85, 'a99ab6');
  for (let j = 0; j < 7; j++) {
    const a = (j * TAU) / 7;
    const cx = Math.cos(a) * 3.5;
    const cz = pz + Math.sin(a) * 2.6;
    crystal(world, cx, H(cx, cz), cz, 0.15, 'b39cd8');
  }

  // Soft perimeter clay hills
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24;
    const x = 21.2 * Math.cos(a);
    const z = 21.2 * Math.sin(a);
    const sx=rnd(2.2,3.8), sy=rnd(1.2,2.8), sz=rnd(2.1,3.2);
    if (outerTrail(x,z)<3.9) continue;
    ellipsoid(
      world,
      x,
      -0.15,
      z,
      sx,
      sy,
      sz,
      ['85a06a', '799a65', '91ab74'][i % 3],
      a,
      16,
      10
    );
  }

  const sceneMesh = renderer.mesh(world);
  const overworld=createOverworld(renderer,H,obstacles);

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

  // Reusable dynamic shadow quad
  const shadowD = blank();
  for (const [x, z, u, v] of [
    [-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1],
    [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1],
  ]) {
    vertex(shadowD, [x, 0, z], [0, 1, 0], [1, 1, 1], [u, v]);
  }
  const shadowMesh = renderer.mesh(shadowD);

  // Portal energy disc
  const portalData = blank();
  sphere(portalData, 0, 0, 0, 1, 1, 1, 'a57bdc', 0, 24, 14, 0.02);
  const portalMesh = renderer.mesh(portalData);

  // Ground telegraph / lock-on / shockwave rings
  const ringGroundData = blank();
  discRing(ringGroundData, 0.82, 1.0, 'ffe399', 32);
  const groundRingMesh = renderer.mesh(ringGroundData);

  const dangerDiscData = blank();
  discRing(dangerDiscData, 0.05, 1.0, 'ff5c3b', 28);
  const dangerDiscMesh = renderer.mesh(dangerDiscData);

  // Raw clay drop nugget mesh
  const clayDropData = blank();
  sphere(clayDropData, 0, 0, 0, 0.18, 0.14, 0.18, 'e59a5c', 0, 10, 7, 0.08);
  const clayDropMesh = renderer.mesh(clayDropData);

  // Compute exact world positions of the 8 Arcane Fragments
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
    const step = 0.14;
    for (let d = step; d <= length + 0.0001; d += step) {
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
    grove,
    sceneMesh,
    overworld,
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
    vertexCount: sceneMesh.count+overworld.vertexCount,
  };
}
