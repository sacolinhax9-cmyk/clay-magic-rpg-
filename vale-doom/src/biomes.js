import {organizeValeEncounters,VALE_HABITAT_RADIUS} from './vale-encounters.js?v=vale10';
import {placeValeBiome,VALE_AREAS,VALE_START,valeHome,valeGate} from './vale-layout.js?v=pizza02';
import { bell, peak, tuft, summitArch, kilnCrown, moldCuff } from './biome-decoration.js?v=vale-vivo2-fix1';
import { branch, ellipsoid } from './scenery.js?v=vale-vivo2-fix1';
import { blank, crystal, tri } from './gl.js?v=vale-vivo2-fix1';
import { TAU, clamp, color, mix, smooth } from './math.js';

/**
 * Modular, extensible Biome Registry for Clay Magic — Os Moldados.
 *
 * World scale: ~430x430 units (EXPLORE_LIMIT ~216), seamlessly expandable by calling
 * `registerBiome({...})`. Every biome ships bespoke 3D creature models, unique
 * 3-attack Phase 2 bosses, handcrafted scenic setpieces, smooth terrain gradients,
 * dynamic sky/fog atmosphere, gradual survival climates + shelters, and Fast Travel.
 */

export const CORE_EDGE = 20.25;
export const INNER_RING_EDGE = 34.0;
export let EXPLORE_LIMIT = 216.0;

// Preserve each scatter object's original placement and blocker. Mesh data is
// generated only when a prop is visible or actually struck, not for the whole map.
function scatterBreakable(registry,obstacles,staticMesh,x,y,z,r,height,kind,build,hitRadius=r,viewDistance){
  if(!registry){
    build(staticMesh);
    if(r>0)obstacles.push([x,z,r,kind]);
    return;
  }
  const source=()=>{
    const data=blank();data.scenery=true;build(data);return {data};
  };
  if(viewDistance)source.viewDistance=viewDistance;
  const id=registry.add(x,y,z,hitRadius,height,source);
  if(r>0)obstacles.push(Object.defineProperty([x,z,r,kind],'cutId',{value:id}));
}

export const DEFAULT_ATMOSPHERE = {
  fog: [0.72, 0.81, 0.69],
  sky: [0.72, 0.81, 0.69],
};

function hill(x, z, a, b, rx, rz, height) {
  return height * Math.exp(-(((x - a) / rx) ** 2 + ((z - b) / rz) ** 2));
}

function ridgeLine(x, z, ax, az, bx, bz, halfWidth) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz || 1;
  const t = clamp(((x - ax) * dx + (z - az) * dz) / lenSq, 0, 1);
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t)) / halfWidth;
}

function buildBiomeKiln(b, x, z, H, obstacles, accentHex, stoneHex = 'a58b73') {
  const y = H(x, z);
  ellipsoid(b, x, y + 0.16, z, 1.5, 0.26, 1.5, stoneHex, 0, 12, 6);
  branch(b, [x, y + 0.22, z], [x, y + 1.72, z], 0.98, 0.66, stoneHex, 12);
  ellipsoid(b, x, y + 1.75, z, 0.78, 0.45, 0.78, stoneHex, 0, 12, 6);
  branch(b, [x, y + 2.02, z], [x, y + 2.8, z], 0.36, 0.27, '7b685a', 10);
  ellipsoid(b, x, y + 0.98, z + 0.74, 0.4, 0.44, 0.25, 'ff9234', 0, 8, 5);
  kilnCrown(b,x,y+2.21,z,.52,accentHex);
  crystal(b, x, y + 2.85, z, 0.52, accentHex);
  obstacles.push([x, z, 1.15, 'kiln']);
}

function buildShelterProp(b, s, H, obstacles) {
  const { x, z, kind } = s;
  const y = H(x, z);
  if (kind === 'fire') {
    // Handcrafted Sculpted Clay Brazier Shrine (no chunky polygon ring — soft glow rendered by enemy-vfx.js!)
    ellipsoid(b, x, y + 0.08, z, 1.48, 0.14, 1.48, '5e544d', 0, 12, 5);
    ellipsoid(b, x, y + 0.18, z, 1.18, 0.12, 1.18, '7d6e63', 0, 12, 5);
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10;
      const stoneHex = i % 2 === 0 ? '6b615b' : '857970';
      ellipsoid(b, x + Math.cos(a) * 1.02, y + 0.24, z + Math.sin(a) * 1.02, 0.25, 0.16, 0.22, stoneHex, a, 8, 5);
    }
    // 3 curved bronze-clay tripod legs supporting the ornate fire cauldron
    for (let l = 0; l < 3; l++) {
      const a = (l * TAU) / 3 + 0.35;
      branch(
        b,
        [x + Math.cos(a) * 0.88, y + 0.18, z + Math.sin(a) * 0.88],
        [x + Math.cos(a) * 0.56, y + 0.72, z + Math.sin(a) * 0.56],
        0.13, 0.09, '4a3c35', 7
      );
      ellipsoid(b, x + Math.cos(a) * 0.62, y + 0.74, z + Math.sin(a) * 0.62, 0.12, 0.12, 0.12, 'd9a95b', a, 6, 4);
    }
    // Carved terracotta & dark bronze cauldron bowl
    ellipsoid(b, x, y + 0.54, z, 0.78, 0.28, 0.78, '54443d', 0, 14, 6);
    ellipsoid(b, x, y + 0.7, z, 0.86, 0.11, 0.86, '8a6c52', 0, 14, 5);
    // Crossed charred logs & glowing ember bed
    branch(b, [x - 0.52, y + 0.66, z - 0.24], [x + 0.48, y + 0.88, z + 0.22], 0.1, 0.08, '4f3322', 6);
    branch(b, [x + 0.52, y + 0.66, z - 0.24], [x - 0.48, y + 0.88, z + 0.22], 0.1, 0.08, '593a27', 6);
    ellipsoid(b, x, y + 0.76, z, 0.58, 0.16, 0.58, 'ff5a16', 0, 10, 5);
    // Layered organic sculpted flame petals (deep orange outer, bright gold inner, cream core)
    for (let f = 0; f < 5; f++) {
      const fa = (f * TAU) / 5 + 0.2;
      branch(
        b,
        [x + Math.cos(fa) * 0.24, y + 0.78, z + Math.sin(fa) * 0.24],
        [x + Math.cos(fa + 0.35) * 0.08, y + 1.38 + (f % 2) * 0.18, z + Math.sin(fa + 0.35) * 0.08],
        0.16, 0.02, f % 2 === 0 ? 'ff7e1f' : 'ffa62b', 6
      );
    }
    branch(b, [x, y + 0.82, z], [x, y + 1.65, z], 0.2, 0.02, 'ffe878', 7);
    obstacles.push([x, z, 1.05, 'fire-brazier']);
  } else if (kind === 'water') {
    // Tiered Porcelain & Limestone Crystal Oasis Fountain
    ellipsoid(b, x, y + 0.1, z, 1.85, 0.16, 1.85, '7c766e', 0, 14, 5);
    ellipsoid(b, x, y + 0.28, z, 1.56, 0.24, 1.56, 'c4bdb0', 0, 14, 6);
    ellipsoid(b, x, y + 0.42, z, 1.32, 0.09, 1.32, '39c5e0', 0, 14, 5);
    ellipsoid(b, x, y + 0.46, z, 0.92, 0.07, 0.92, '7bf2ff', 0, 12, 4);
    for (let p = 0; p < 6; p++) {
      const pa = (p * TAU) / 6;
      ellipsoid(b, x + Math.cos(pa) * 1.48, y + 0.44, z + Math.sin(pa) * 1.48, 0.2, 0.22, 0.2, 'dfd8cb', pa, 7, 5);
      ellipsoid(b, x + Math.cos(pa) * 1.48, y + 0.62, z + Math.sin(pa) * 1.48, 0.1, 0.08, 0.1, 'e2c26b', pa, 6, 4);
    }
    // Fluted central spout & blooming turquoise crystal lotus
    branch(b, [x, y + 0.38, z], [x, y + 1.15, z], 0.34, 0.22, 'd8d1c5', 10);
    ellipsoid(b, x, y + 1.18, z, 0.48, 0.12, 0.48, 'e8e2d6', 0, 10, 5);
    for (let lp = 0; lp < 5; lp++) {
      const la = (lp * TAU) / 5;
      branch(
        b,
        [x + Math.cos(la) * 0.12, y + 1.24, z + Math.sin(la) * 0.12],
        [x + Math.cos(la) * 0.36, y + 1.58, z + Math.sin(la) * 0.36],
        0.11, 0.03, '74f0ff', 6
      );
    }
    crystal(b, x, y + 1.28, z, 0.44, 'b6fbff');
    obstacles.push([x, z, 1.35, 'water-basin']);
  } else {
    // Ornate Stepped Kintsugi Light Pillar Shrine
    ellipsoid(b, x, y + 0.12, z, 1.45, 0.16, 1.45, '54466b', 0, 12, 5);
    ellipsoid(b, x, y + 0.28, z, 1.08, 0.16, 1.08, '766491', 0, 12, 5);
    ellipsoid(b, x, y + 0.38, z, 0.88, 0.06, 0.88, 'e5c465', 0, 10, 4);
    branch(b, [x, y + 0.34, z], [x, y + 2.45, z], 0.36, 0.22, '8c7aa8', 10);
    // 4 graceful carved buttress ribs with golden caps
    for (let r = 0; r < 4; r++) {
      const ra = (r * TAU) / 4 + 0.4;
      branch(
        b,
        [x + Math.cos(ra) * 0.78, y + 0.32, z + Math.sin(ra) * 0.78],
        [x + Math.cos(ra) * 0.32, y + 1.75, z + Math.sin(ra) * 0.32],
        0.14, 0.08, '665682', 6
      );
      ellipsoid(b, x + Math.cos(ra) * 0.38, y + 1.82, z + Math.sin(ra) * 0.38, 0.11, 0.11, 0.11, 'f0cf6b', ra, 6, 4);
    }
    ellipsoid(b, x, y + 2.46, z, 0.5, 0.12, 0.5, 'e8c86a', 0, 10, 5);
    crystal(b, x, y + 2.62, z, 0.62, 'ffe07d');
    obstacles.push([x, z, 0.95, 'light-beacon']);
  }
}

function buildArenaRing(b, cx, cz, radius, H, primaryHex, accentHex, segments = 64) {
  const cMain = color(primaryHex);
  const cAcc = color(accentHex);
  for (let i = 0; i < segments; i++) {
    const a0 = (i * TAU) / segments;
    const a1 = ((i + 1) * TAU) / segments;
    const pt = (ang, r) => {
      const px = cx + Math.sin(ang) * r;
      const pz = cz + Math.cos(ang) * r;
      return [px, H(px, pz) + 0.055, pz];
    };
    if (i%8===0) {
      const [x,y,z]=pt(a0,radius+.5);
      ellipsoid(b,x,y,z,.32,.12,.32,primaryHex,a0,7,4);
      ellipsoid(b,x,y+.1,z,.16,.06,.16,accentHex,a0,6,3);
    }
    const col = i % 4 === 0 ? cAcc : cMain;
    const p = pt(a0, radius - 0.35);
    const q = pt(a0, radius + 0.18);
    const r = pt(a1, radius + 0.18);
    const s = pt(a1, radius - 0.35);
    tri(b, p, s, q, col);
    tri(b, q, s, r, col);
  }
}

function buildGiantClayHand(b, x, z, H, scale, yaw, hex = '7c6d7e') {
  const y = H(x, z);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const local = (lx, ly, lz) => [
    x + (lx * cos - lz * sin) * scale,
    y + ly * scale,
    z + (lx * sin + lz * cos) * scale,
  ];
  branch(b, local(0, -0.6, 0), local(0, 2.2, 0.2), 1.18 * scale, 0.96 * scale, hex, 10);
  ellipsoid(b, ...local(0, 2.55, 0.25), 1.35 * scale, 1.08 * scale, 0.58 * scale, hex, yaw, 10, 6);
  moldCuff(b,x,y,z,scale);
  const fingers = [
    [-1.12, 2.55, 0.35, -1.78, 3.85, 0.82, 0.28],
    [-0.78, 3.35, 0.25, -0.95, 5.25, 0.78, 0.26],
    [-0.22, 3.55, 0.22, -0.24, 5.75, 0.88, 0.28],
    [0.36, 3.45, 0.24, 0.45, 5.35, 0.82, 0.26],
    [0.88, 3.15, 0.28, 1.12, 4.62, 0.74, 0.22],
  ];
  for (const [bx, by, bz, tx, ty, tz, rad] of fingers) {
    const mx = mix(bx, tx, 0.52);
    const my = mix(by, ty, 0.56) + 0.22;
    const mz = mix(bz, tz, 0.44) - 0.15;
    branch(b, local(bx, by, bz), local(mx, my, mz), rad * scale, rad * 0.84 * scale, hex, 7);
    branch(b, local(mx, my, mz), local(tx, ty, tz), rad * 0.82 * scale, rad * 0.55 * scale, hex, 7);
  }
}

function buildColossalMushroom(b, x, z, H, scale, capHex, glowHex, obstacles) {
  const y = H(x, z);
  for (let r = 0; r < 4; r++) {
    const a = (r * TAU) / 4 + 0.35;
    branch(
      b,
      [x + Math.cos(a) * 1.45 * scale, y - 0.1, z + Math.sin(a) * 1.45 * scale],
      [x + Math.cos(a) * 0.35 * scale, y + 0.9 * scale, z + Math.sin(a) * 0.35 * scale],
      0.34 * scale,
      0.22 * scale,
      '6e5d4e',
      7
    );
  }
  branch(b, [x, y, z], [x + 0.12 * scale, y + 3.2 * scale, z], 0.68 * scale, 0.48 * scale, 'd5c3a3', 10);
  bell(b,x,y,z,scale,capHex,glowHex);
  for (let s = 0; s < 6; s++) {
    const a = (s * TAU) / 6 + 0.25;
    ellipsoid(
      b,
      x + 0.12 * scale + Math.cos(a) * 1.32 * scale,
      y + 4.17 * scale,
      z + Math.sin(a) * 1.32 * scale,
      0.28 * scale,
      0.13 * scale,
      0.28 * scale,
      'ffd98a',
      a,
      7,
      4
    );
  }
  if (obstacles) obstacles.push([x, z, 0.85 * scale, 'giant-mushroom']);
}

function buildFloatingObelisk(b, x, z, H, scale, obstacles) {
  const y = H(x, z);
  ellipsoid(b, x, y + 0.28 * scale, z, 1.15 * scale, 0.35 * scale, 1.15 * scale, '9b745a', 0, 8, 5);
  branch(b, [x, y + 0.35 * scale, z], [x, y + 2.6 * scale, z], 0.72 * scale, 0.58 * scale, 'c48559', 6);
  for (const t of [.55,2.5,3.9,5.6]) {
    const r=(.82-.06*t)*scale;
    ellipsoid(b,x,y+t*scale,z,r,.14*scale,r,'f3bd69',0,8,4);
  }
  crystal(b, x, y + 2.75 * scale, z, 0.65 * scale, 'c878ff');
  branch(b, [x, y + 3.7 * scale, z], [x, y + 5.7 * scale, z], 0.54 * scale, 0.4 * scale, 'c98d63', 6);
  crystal(b, x, y + 5.8 * scale, z, 0.52 * scale, 'd7a4ff');
  branch(b, [x, y + 6.4 * scale, z], [x, y + 8.1 * scale, z], 0.38 * scale, 0.05 * scale, 'cf9871', 6);
  if (obstacles) obstacles.push([x, z, 0.95 * scale, 'obelisk']);
}

/**
 * Stepped Terracotta Clay Ziggurat Pyramid (Desert scenic landmark!)
 */
function buildZiggurat(b, x, z, H, scale, obstacles) {
  const y = H(x, z);
  const tiers = [
    [6.4, 1.6, 'be7b4e'],
    [4.9, 3.1, 'c98758'],
    [3.5, 4.5, 'd19162'],
    [2.2, 5.8, 'b8744a'],
  ];
  for (const [r, ty, hex] of tiers) {
    ellipsoid(b, x, y + ty * scale - 0.5 * scale, z, r * scale, 0.85 * scale, r * scale, hex, 0.78, 8, 4);
  }
  crystal(b, x, y + 6.3 * scale, z, 1.2 * scale, 'cf80ff');
  if (obstacles) obstacles.push([x, z, 5.8 * scale, 'ziggurat']);
}

function buildKilnChimney(b, x, z, H, scale, obstacles) {
  const y = H(x, z);
  ellipsoid(b, x, y + 0.55 * scale, z, 1.45 * scale, 0.75 * scale, 1.45 * scale, '493d3a', 0, 10, 6);
  branch(b, [x, y + 0.7 * scale, z], [x, y + 4.4 * scale, z], 0.96 * scale, 0.54 * scale, '574844', 10);
  ellipsoid(b, x, y + 0.95 * scale, z + 0.98 * scale, 0.48 * scale, 0.52 * scale, 0.32 * scale, 'ff7d24', 0, 8, 5);
  ellipsoid(b, x, y + 4.45 * scale, z, 0.64 * scale, 0.22 * scale, 0.64 * scale, 'ff902a', 0, 10, 5);
  ellipsoid(b, x + 0.25 * scale, y + 5.35 * scale, z - 0.15 * scale, 0.65 * scale, 0.52 * scale, 0.62 * scale, '6e6260', 0, 8, 5);
  ellipsoid(b, x + 0.55 * scale, y + 6.35 * scale, z - 0.35 * scale, 0.85 * scale, 0.62 * scale, 0.78 * scale, '7f7573', 0.5, 8, 5);
  kilnCrown(b,x,y+3.68*scale,z,.91*scale,'ffa132');
  if (obstacles) obstacles.push([x, z, 1.25 * scale, 'kiln-chimney']);
}

function buildPorcelainArch(b, x, z, H, yaw, scale, obstacles, cuttablePillars) {
  const y = H(x, z);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const pL = [x - c * 3.3 * scale, y, z - s * 3.3 * scale];
  const pR = [x + c * 3.3 * scale, y, z + s * 3.3 * scale];
  for (const p of [pL,pR]) {
    const [px,,pz]=p;
    scatterBreakable(cuttablePillars,obstacles,b,px,y,pz,.64*scale,4.61*scale,'porcelain-arch',b=>{
      for (const h of [.35,3.9,4.4]) {
        ellipsoid(b,px,y+h*scale,pz,.64*scale,.21*scale,.64*scale,h===3.9?'edba59':'648bb9',yaw,8,4);
      }
      branch(b,p,[px,y+4.4*scale,pz],.58*scale,.44*scale,'e6eff7',8);
    });
  }
  scatterBreakable(cuttablePillars,obstacles,b,x,y+4.1*scale,z,0,3*scale,'porcelain-arch-cap',b=>{
    summitArch(b,x,y,z,scale,yaw);
    crystal(b,x,y+5.4*scale,z,.6*scale,'5ee9ff');
  },3.7*scale);
}

function buildSwampHut(b, x, z, H, scale, obstacles) {
  const y = H(x, z);
  branch(b, [x, y, z], [x, y + 2.2 * scale, z], 1.75 * scale, 1.55 * scale, '75614f', 10);
  ellipsoid(b, x, y + 2.4 * scale, z, 2.35 * scale, 1.05 * scale, 2.35 * scale, '5e805a', 0, 10, 6);
  ellipsoid(b, x, y + 0.9 * scale, z + 1.55 * scale, 0.52 * scale, 0.72 * scale, 0.25 * scale, 'ffca68', 0, 7, 5);
  for(let j=0;j<9;j++){
    const t=TAU*j/9;
    const dx=scale*Math.cos(t), dz=scale*Math.sin(t);
    branch(b,[x+1.72*dx,y-.2*scale,z+1.72*dz],[x+1.51*dx,y+2.1*scale,z+1.51*dz],.13*scale,.1*scale,'754138',6);
    tuft(b,x+1.94*dx,y+2.42*scale,z+1.94*dz,.82*scale,'swamp');
  }
  if (obstacles) obstacles.push([x, z, 1.85 * scale, 'swamp-hut']);
}

export const INNER_REGIONS = {
  core: {
    id: 'core',
    name: 'Clareira dos Moldados',
    shortName: 'Clareira',
    badge: 'C',
    tier: 'core',
    levelRange: 'Nv. 1',
    x: 0,
    z: 0,
    r: 18,
    color: '#9ec47b',
    kiln: { x: 3.1, z: 1.7 },
    atmosphere: { fog: [0.72, 0.81, 0.69], sky: [0.72, 0.81, 0.69] },
  },
  arena: {
    id: 'arena',
    name: 'Arena do Golem',
    shortName: 'Arena do Golem',
    badge: 'G',
    tier: 'inner',
    levelRange: 'Nv. 3',
    x: 0,
    z: -27,
    r: 5.15,
    color: '#ebb982',
    atmosphere: { fog: [0.76, 0.78, 0.66], sky: [0.76, 0.78, 0.66] },
  },
  ruins: {
    id: 'ruins',
    name: 'Ruínas dos Magos',
    shortName: 'Ruínas',
    badge: 'R',
    tier: 'inner',
    levelRange: 'Nv. 2',
    x: 26.4,
    z: -4.5,
    r: 5.1,
    color: '#c8a9ec',
    atmosphere: { fog: [0.73, 0.73, 0.79], sky: [0.73, 0.73, 0.79] },
  },
  woods: {
    id: 'woods',
    name: 'Bosque dos Moldados',
    shortName: 'Bosque',
    badge: 'B',
    tier: 'inner',
    levelRange: 'Nv. 2',
    x: -26.5,
    z: 5,
    r: 5.1,
    color: '#b1d391',
    atmosphere: { fog: [0.66, 0.79, 0.65], sky: [0.66, 0.79, 0.65] },
  },
  ridge: {
    id: 'ridge',
    name: 'Mirante dos Esporos',
    shortName: 'Mirante',
    badge: 'M',
    tier: 'inner',
    levelRange: 'Nv. 2',
    x: 2,
    z: 27,
    r: 5,
    color: '#ffce99',
    atmosphere: { fog: [0.77, 0.79, 0.67], sky: [0.77, 0.79, 0.67] },
  },
};

export const BIOME_DEFS = [
  // ---- 1. PÂNTANO DOS ESPOROS (WEST · Nv. 2-4) ----
  {
    id: 'swamp',
    name: 'Pântano dos Esporos',
    shortName: 'Pântano',
    badge: 'P',
    tier: 'outer',
    levelRange: 'Nv. 2–4',
    x: -144,
    z: 24,
    r: 13.5,
    domainRadius: 68,
    color: '#5ec9b8',
    kiln: { x: -96, z: 16 },
    palette: {
      ground: '276c66',
      groundAlt: '174651',
      trail: 'cca364',
      accent: '52d6c4',
    },
    atmosphere: {
      fog: [0.47, 0.68, 0.65],
      sky: [0.45, 0.66, 0.64],
    },
    climate: {
      id: 'spores',
      icon: '☠',
      label: 'Esporos Tóxicos',
      dangerLabel: 'ENVENENADO!',
      cureLabel: 'Aqueça num Braseiro Purificador ou Forno!',
      weather: 'spores',
      rate: 0.72,
      dps: 2,
      slow: 0.12,
      color: '#56e8b8',
      vignette: [0.18, 0.78, 0.56],
      shelters: [
        { x: -116, z: 20, r: 5.8, kind: 'fire', label: 'Braseiro Purificador' },
        { x: -133, z: 38, r: 5.8, kind: 'fire', label: 'Braseiro da Arena' },
      ],
    },
    trails: [
      [[-26.5, 5], [-46, 8], [-64, 10], [-96, 16], [-116, 20], [-144, 24]],
      [[-96, 16], [-108, 52], [-76, 86], [-38, 102]],
      [[-96, 16], [-102, -24], [-88, -62]],
    ],
    height(x, z) {
      const basin = -hill(x, z, -132, 26, 40, 36, 1.15);
      const mounds =
        hill(x, z, -172, 6, 22, 20, 4.4) +
        hill(x, z, -162, 62, 22, 20, 3.8) +
        hill(x, z, -108, -14, 18, 18, 2.8);
      const arenaFlat = smooth(12.0, 21.0, Math.hypot(x + 144, z - 24));
      return mix(0.08, basin + mounds + 0.2 * Math.sin(x * 0.16) * Math.cos(z * 0.15), arenaFlat);
    },
    surface(x, z) {
      const pool = Math.sin(x * 0.14 + z * 0.1) * Math.cos(z * 0.16 - x * 0.08);
      if (pool > 0.34 && Math.hypot(x + 144, z - 24) > 13.0) {
        return { hex: pool > 0.6 ? '68f0df' : '4cbdb8', blend: clamp((pool - 0.34) * 2.0, 0, 0.88) };
      }
      return null;
    },
    buildLandmarks({ chunk, horizon, H, obstacles, cuttablePillars }) {
      buildBiomeKiln(chunk(-96, 16), -96, 16, H, obstacles, '5ef2dc', '647a6e');
      buildArenaRing(chunk(-144, 24), -144, 24, 13.2, H, '45766d', '66f0dd');
      for (const s of this.climate.shelters) buildShelterProp(chunk(s.x, s.z), s, H, obstacles);
      // Sunken clay swamp huts along the marsh village
      {
        const sc=1.15;
        scatterBreakable(cuttablePillars,obstacles,chunk(-86, 28),-86,H(-86,28),28,1.85*sc,3.47*sc,'swamp-hut',
          b=>buildSwampHut(b, -86, 28, H, sc),2.76*sc);
      }
      {
        const sc=1.05;
        scatterBreakable(cuttablePillars,obstacles,chunk(-104, 4),-104,H(-104,4),4,1.85*sc,3.47*sc,'swamp-hut',
          b=>buildSwampHut(b, -104, 4, H, sc),2.76*sc);
      }
      {
        const sc=1.2;
        scatterBreakable(cuttablePillars,obstacles,chunk(-124, 34),-124,H(-124,34),34,1.85*sc,3.47*sc,'swamp-hut',
          b=>buildSwampHut(b, -124, 34, H, sc),2.76*sc);
      }
      // Giant Matriarch Throne Mushroom + cathedral grove visible across the entire map!
      {
        const sc=2.8;
        scatterBreakable(cuttablePillars,obstacles,horizon,-160,H(-160,26),26,.85*sc,4.46*sc,'giant-mushroom',
          b=>buildColossalMushroom(b, -160, 26, H, sc, '7e597c', '5ef5de'),2.86*sc,185);
      }
      for (const [mx, mz, sc, cap] of [
        [-130, 44, 1.9, '9c605a'],
        [-128, 2, 1.8, '6e8b5d'],
        [-162, 2, 2.1, '875d7b'],
        [-162, 48, 2.05, '9d6b50'],
        [-84, 36, 1.65, '728f5d'],
        [-88, -10, 1.55, '976478'],
        [-112, -16, 1.75, '6a8c66'],
        [-112, 54, 1.7, '8f5f76'],
        [-60, 28, 1.45, '6d8b59'],
        [-144, -8, 1.85, '7c5b82'],
      ]) {
        {
          scatterBreakable(cuttablePillars,obstacles,horizon,mx,H(mx,mz),mz,.85*sc,4.46*sc,'giant-mushroom',
            b=>buildColossalMushroom(b, mx, mz, H, sc, cap, '62ebd4'),2.86*sc,185);
        }
      }
    },
    scatterProp({ b, x, z, y, k, i, obstacles, addBush, cuttablePillars }) {
      if (i%3===1) {
        if(addBush) addBush(x+.58*k,z-.32*k,k*.70,this.id);
        else tuft(b,x+.44*k,y,z-.16*k,k,this.id);
      }
      if (i % 5 === 0) {
        // Clustered fairy-ring bioluminescent clay mushrooms
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,1.52*k,'swamp-mushrooms',b=>{
          ellipsoid(b, x, y + 0.52 * k, z, 0.25 * k, 0.6 * k, 0.25 * k, 'd9c5a2', 0, 8, 5);
          ellipsoid(b, x, y + 1.12 * k, z, 0.94 * k, 0.36 * k, 0.94 * k, i % 2 ? '845b7e' : '5e8c68', 0, 10, 6);
          ellipsoid(b, x + 0.36 * k, y + 1.32 * k, z + 0.22 * k, 0.2 * k, 0.1 * k, 0.2 * k, 'ffe08a', 0, 6, 4);
          ellipsoid(b, x - 0.32 * k, y + 1.28 * k, z - 0.18 * k, 0.18 * k, 0.09 * k, 0.18 * k, '6ef2db', 0, 6, 4);
          // Little companion baby mushroom
          ellipsoid(b, x + 0.72 * k, y + 0.28 * k, z - 0.35 * k, 0.14 * k, 0.32 * k, 0.14 * k, 'e2d1b2', 0, 6, 4);
          ellipsoid(b, x + 0.72 * k, y + 0.56 * k, z - 0.35 * k, 0.44 * k, 0.18 * k, 0.44 * k, '5be8d4', 0, 8, 5);
        },1.31*k);
      } else if (i % 5 === 1) {
        // Twisted clay mangrove root arch with hanging glowing spore lantern
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,k>.95?.55*k:0,1.77*k,'swamp-root',b=>{
        branch(b, [x - 0.95 * k, y, z], [x, y + 1.45 * k, z + 0.2 * k], 0.28 * k, 0.2 * k, '5e4f42', 7);
        branch(b, [x, y + 1.45 * k, z + 0.2 * k], [x + 0.98 * k, y, z - 0.1 * k], 0.2 * k, 0.26 * k, '5e4f42', 7);
        crystal(b, x, y + 0.95 * k, z + 0.12 * k, 0.26 * k, '70ffe8');
        },1.24*k);
      } else if (i % 5 === 2) {
        // Glowing marsh cattails & turquoise spore bloom
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,1.43*k,'swamp-cattails',b=>{
          for (let r = 0; r < 4; r++) {
            const a = (r * TAU) / 4;
            branch(b, [x + Math.cos(a) * 0.22 * k, y, z + Math.sin(a) * 0.22 * k], [x + Math.cos(a) * 0.38 * k, y + (1.0 + (r % 2) * 0.35) * k, z + Math.sin(a) * 0.38 * k], 0.08 * k, 0.04 * k, '4a7a5c', 5);
          }
          crystal(b, x, y + 0.92 * k, z, 0.25 * k, '6bf5df');
        },0.48*k);
      } else if (i % 5 === 3) {
        // Mossy clay boulder & crystal spore cluster
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,1.46*k,'swamp-boulder',b=>{
          ellipsoid(b, x, y + 0.32 * k, z, 0.72 * k, 0.42 * k, 0.64 * k, '4f6b61', i, 8, 5);
          ellipsoid(b, x, y + 0.58 * k, z, 0.56 * k, 0.18 * k, 0.5 * k, '69996d', i, 7, 4);
          crystal(b, x + 0.32 * k, y + 0.45 * k, z + 0.2 * k, 0.36 * k, '5ef0da');
        },0.77*k);
      } else {
        // Glowing spore-pod totem
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,1.78*k,'swamp-totem',b=>{
          branch(b, [x, y, z], [x, y + 1.35 * k, z], 0.18 * k, 0.12 * k, '68594c', 6);
          ellipsoid(b, x, y + 1.5 * k, z, 0.36 * k, 0.26 * k, 0.36 * k, '75ffe6', 0, 8, 5);
        },0.38*k);
      }
    },
    encounters: [
      { kind: 'errante', meshKey: 'ourico', x: -56, z: 14, name: 'Ouriço de Barro', maxHp: 210, damage: 22, speed: 3.1, rusher: true, scale: 1.35, clayDrop: 22, xpReward: 22 },
      { kind: 'errante', meshKey: 'ourico', x: -72, z: 4, name: 'Ouriço Espinhoso', maxHp: 225, damage: 24, speed: 3.3, rusher: true, scale: 1.42, clayDrop: 24, xpReward: 24 },
      { kind: 'rachado', meshKey: 'xama', x: -82, z: 24, name: 'Micomante do Pântano', maxHp: 195, damage: 24, multiShot: 2, scale: 1.55, clayDrop: 25, xpReward: 25 },
      { kind: 'errante', meshKey: 'ourico', x: -102, z: 6, name: 'Ouriço Rolador', maxHp: 240, damage: 26, speed: 3.45, rusher: true, scale: 1.46, clayDrop: 26, xpReward: 26 },
      { kind: 'errante', meshKey: 'ourico', x: -108, z: 32, name: 'Ouriço Alfa', maxHp: 295, damage: 28, speed: 3.35, rusher: true, scale: 1.65, flank: 1, clayDrop: 30, xpReward: 30 },
      { kind: 'rachado', meshKey: 'xama', x: -118, z: 12, name: 'Xamã dos Esporos', maxHp: 220, damage: 27, multiShot: 3, scale: 1.62, clayDrop: 30, xpReward: 30 },
      { kind: 'errante', meshKey: 'ourico', x: -126, z: 28, name: 'Ouriço Tóxico', maxHp: 255, damage: 27, speed: 3.5, rusher: true, scale: 1.48, clayDrop: 28, xpReward: 28 },
      { kind: 'rachado', meshKey: 'xama', x: -132, z: 8, name: 'Tecelão de Fungo', maxHp: 230, damage: 26, multiShot: 3, scale: 1.6, clayDrop: 28, xpReward: 28 },
      { kind: 'errante', meshKey: 'ourico', x: -92, z: 42, name: 'Ouriço da Lama', maxHp: 245, damage: 25, speed: 3.25, rusher: true, scale: 1.44, clayDrop: 26, xpReward: 26 },
      { kind: 'errante', meshKey: 'ourico', x: -124, z: 44, name: 'Ouriço Gigante', maxHp: 310, damage: 29, speed: 3.15, rusher: true, scale: 1.72, clayDrop: 34, xpReward: 34 },
      { kind: 'golem', meshKey: 'matriarca', x: -146, z: 24, name: 'Matriarca Micélio', isBiomeBoss: true, maxHp: 1100, scale: 3.25, speed: 2.15, damage: 34, clayDrop: 120, xpReward: 200 },
    ],
  },

  // ---- 2. DESERTO DE TERRACOTA & RUÍNAS DO ESCRIBA (EAST · Nv. 4-6) ----
  {
    id: 'desert',
    name: 'Deserto de Terracota',
    shortName: 'Deserto',
    badge: 'D',
    tier: 'outer',
    levelRange: 'Nv. 4–6',
    x: 144,
    z: -16,
    r: 14.0,
    domainRadius: 68,
    color: '#e59a5c',
    kiln: { x: 96, z: -12 },
    palette: {
      ground: 'd17b48',
      groundAlt: 'a14a3d',
      trail: 'f7ca87',
      accent: 'c67eff',
    },
    atmosphere: {
      fog: [0.86, 0.72, 0.56],
      sky: [0.88, 0.75, 0.59],
    },
    climate: {
      id: 'drought',
      icon: '☀',
      label: 'Secura & Tempestade',
      dangerLabel: 'RESSECADO!',
      cureLabel: 'Hidrate-se numa Fonte Cristalina ou Forno!',
      weather: 'sand',
      rate: 0.76,
      dps: 2,
      slow: 0.1,
      color: '#ffbe66',
      vignette: [0.92, 0.62, 0.22],
      shelters: [
        { x: 118, z: -14, r: 5.8, kind: 'water', label: 'Fonte dos Escribas' },
        { x: 132, z: 4, r: 5.8, kind: 'water', label: 'Oásis do Anfiteatro' },
      ],
    },
    trails: [
      [[26.4, -4.5], [46, -6], [64, -8], [96, -12], [118, -14], [144, -16]],
      [[96, -12], [102, -56], [62, -96]],
      [[96, -12], [104, 34], [68, 76]],
    ],
    height(x, z) {
      const dunes =
        hill(x, z, 166, -48, 28, 24, 6.2) +
        hill(x, z, 168, 28, 28, 24, 5.6) +
        hill(x, z, 114, 38, 22, 20, 4.0) +
        0.75 * Math.sin(x * 0.09 + z * 0.06);
      const arenaFlat = smooth(13.0, 23.0, Math.hypot(x - 144, z + 16));
      return mix(0.8, Math.max(0.25, dunes), arenaFlat);
    },
    surface(x, z) {
      const crack = Math.abs(Math.sin(x * 0.32 + Math.sin(z * 0.25)) * Math.cos(z * 0.3));
      if (crack < 0.08) return { hex: '7c452c', blend: 0.58 };
      return null;
    },
    buildLandmarks({ chunk, horizon, H, obstacles, addBush, cuttablePillars }) {
      buildBiomeKiln(chunk(96, -12), 96, -12, H, obstacles, 'c87cff', 'b97b52');
      buildArenaRing(chunk(144, -16), 144, -16, 13.8, H, 'b8784e', 'c87eff');
      for (const s of this.climate.shelters) buildShelterProp(chunk(s.x, s.z), s, H, obstacles);
      // Giant stepped Clay Ziggurat Pyramid (like our diorama concept!)
      {
        const sc=1.55;
        scatterBreakable(cuttablePillars,obstacles,horizon,124,H(124,-44),-44,5.8*sc,9.66*sc,'ziggurat',
          b=>buildZiggurat(b, 124, -44, H, sc),6.5*sc,185);
      }
      {
        const sc=1.15;
        scatterBreakable(cuttablePillars,obstacles,horizon,122,H(122,22),22,5.8*sc,9.66*sc,'ziggurat',
          b=>buildZiggurat(b, 122, 22, H, sc),6.5*sc,185);
      }
      // 8 towering floating arcane obelisks framing the Desert & Scribe Ruins
      for (const [ox, oz, sc] of [
        [120, -34, 1.65],
        [164, -36, 1.9],
        [164, 8, 1.8],
        [120, 8, 1.55],
        [78, -32, 1.4],
        [82, 16, 1.45],
        [146, -42, 1.7],
        [146, 14, 1.6],
      ]) {
        {
          scatterBreakable(cuttablePillars,obstacles,horizon,ox,H(ox,oz),oz,.95*sc,8.3*sc,'obelisk',
            b=>buildFloatingObelisk(b, ox, oz, H, sc),1.18*sc,185);
        }
      }
      // Ruined Colosseum Amphitheater curving around the eastern boss arena
      for (let aIdx = 0; aIdx < 12; aIdx++) {
        const ang = -1.65 + aIdx * 0.3;
        const ax = 144 + Math.cos(ang) * 16.8;
        const az = -16 + Math.sin(ang) * 16.8;
        const ay = H(ax, az);
        const b = chunk(ax, az);
        scatterBreakable(cuttablePillars,obstacles,b,ax,ay,az,.8,6.6,'ruin-pillar',b=>{
          branch(b,[ax,ay,az],[ax,ay+4.8,az],.7,.56,'b87b53',8);
          ellipsoid(b,ax,ay+4.9,az,.88,.34,.88,'d29a70',ang,8,5);
          if(aIdx%2===0)crystal(b,ax,ay+5.25,az,.48,'c67eff');
        },.88);
        if (aIdx%3 !== 2) {
          const nx=144+Math.cos(ang+.3)*16.8, nz=-16+Math.sin(ang+.3)*16.8;
          const ny=H(nx,nz);
          scatterBreakable(cuttablePillars,obstacles,b,(ax+nx)*.5,Math.min(ay,ny)+4.29,(az+nz)*.5,0,Math.abs(ny-ay)+2.65,'ruin-arch-cap',b=>{
            let last=[ax,ay+4.65,az];
            for(let j=1;j<=8;j++){
              const u=j/8;
              const p=[mix(ax,nx,u),mix(ay,ny,u)+4.65+1.86*Math.sin(Math.PI*u),mix(az,nz,u)];
              branch(b,last,p,.35,.35,j===4?'f7b74e':j%2?'b36548':'cb8055',8);
              last=p;
            }
          },2.86);
        }
        if(addBush) addBush(ax+Math.cos(ang)*1.04,az+Math.sin(ang)*1.04,.92,'desert');
        else tuft(b,ax+.43,ay,az,.92,'desert');

      }
    },
    scatterProp({ b, x, z, y, k, i, obstacles, addBush, cuttablePillars }) {
      if (i%3===1) {
        if(addBush) addBush(x+.58*k,z-.32*k,k*.70,this.id);
        else tuft(b,x+.44*k,y,z-.16*k,k,this.id);
      }
      if (i % 5 === 0) {
        // Fluted desert rune pillar with golden capital & floating violet shard
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,.58*k,4.014*k,'desert-pillar',b=>{
        ellipsoid(b, x, y + 0.18 * k, z, 0.72 * k, 0.2 * k, 0.72 * k, 'a66942', 0, 8, 4);
        branch(b, [x, y + 0.2 * k, z], [x, y + 2.7 * k, z], 0.46 * k, 0.36 * k, 'c28054', 8);
        ellipsoid(b, x, y + 2.75 * k, z, 0.56 * k, 0.16 * k, 0.56 * k, 'e6be6a', 0, 8, 4);
        crystal(b, x, y + 2.95 * k, z, 0.38 * k, 'c97eff');
        });
      } else if (i % 5 === 1) {
        // Layered sandstone mesa outcrop with glowing rune crack
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,k>.9?.95*k:0,1.58*k,'desert-rock',b=>{
        ellipsoid(b, x, y + 0.45 * k, z, 1.38 * k, 0.6 * k, 0.96 * k, 'c58355', i, 8, 5);
        ellipsoid(b, x + 0.2 * k, y + 0.98 * k, z, 0.88 * k, 0.42 * k, 0.66 * k, 'd89b6a', i + 1, 8, 5);
        ellipsoid(b, x + 0.1 * k, y + 1.32 * k, z, 0.48 * k, 0.22 * k, 0.42 * k, 'e2ab79', i, 7, 4);
        },1.4*k);
      } else if (i % 5 === 2) {
        // Ruined terracotta archway with gold keystone
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,3.17*k,'desert-arch',b=>{
          branch(b, [x - 0.95 * k, y, z], [x - 0.95 * k, y + 2.05 * k, z], 0.3 * k, 0.24 * k, 'b3734a', 7);
          branch(b, [x + 0.95 * k, y, z], [x + 0.95 * k, y + 2.05 * k, z], 0.3 * k, 0.24 * k, 'b3734a', 7);
          ellipsoid(b, x, y + 2.15 * k, z, 1.28 * k, 0.28 * k, 0.38 * k, 'cf8f60', 0, 8, 5);
          crystal(b, x, y + 2.38 * k, z, 0.28 * k, 'e8c066');
        },1.3*k);
      } else if (i % 5 === 3) {
        // Ancient handcrafted clay amphora & scribe jars cluster
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,1.01*k,'desert-jars',b=>{
          ellipsoid(b, x, y + 0.42 * k, z, 0.38 * k, 0.48 * k, 0.38 * k, 'c97343', 0, 8, 5);
          ellipsoid(b, x, y + 0.86 * k, z, 0.22 * k, 0.14 * k, 0.22 * k, 'e8be6b', 0, 8, 4);
          ellipsoid(b, x + 0.56 * k, y + 0.3 * k, z + 0.24 * k, 0.28 * k, 0.34 * k, 0.28 * k, 'b4633a', 0, 7, 4);
        },0.84*k);
      } else {
        // Desert clay agave/cactus + buried gold shard
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,1.62*k,'desert-agave',b=>{
          ellipsoid(b, x, y + 0.46 * k, z, 1.25 * k, 0.48 * k, 0.44 * k, 'ad6c46', (i % 4) * 0.75, 8, 5);
          crystal(b, x, y + 0.72 * k, z, 0.32 * k, 'd48cff');
        },1.26*k);
      }
    },
    encounters: [
      { kind: 'rachado', meshKey: 'xama', x: 56, z: -16, name: 'Xamã Caveira', maxHp: 260, damage: 28, multiShot: 3, scale: 1.62, clayDrop: 28, xpReward: 32 },
      { kind: 'errante', meshKey: 'errante', x: 74, z: -2, name: 'Sentinela de Terracota', tint: [0.92, 0.54, 0.24], tintAmt: 0.46, maxHp: 320, damage: 30, scale: 1.54, clayDrop: 30, xpReward: 34 },
      { kind: 'errante', meshKey: 'ourico', x: 84, z: -26, name: 'Escaravelho Espinhoso', maxHp: 280, damage: 31, speed: 3.55, rusher: true, scale: 1.5, clayDrop: 32, xpReward: 34 },
      { kind: 'rachado', meshKey: 'xama', x: 106, z: -24, name: 'Xamã do Zigurate', maxHp: 280, damage: 32, multiShot: 3, scale: 1.68, clayDrop: 34, xpReward: 38 },
      { kind: 'errante', meshKey: 'errante', x: 108, z: 4, name: 'Guarda do Obelisco', tint: [0.85, 0.48, 0.24], tintAmt: 0.48, maxHp: 370, damage: 34, scale: 1.64, flank: 1, clayDrop: 36, xpReward: 38 },
      { kind: 'rachado', meshKey: 'xama', x: 124, z: -30, name: 'Xamã Caveira Ancião', maxHp: 310, damage: 35, multiShot: 4, scale: 1.75, clayDrop: 40, xpReward: 42 },
      { kind: 'errante', meshKey: 'porcelana', x: 126, z: -4, name: 'Lâmina das Dunas', maxHp: 310, damage: 34, speed: 3.6, rusher: true, scale: 1.58, clayDrop: 36, xpReward: 40 },
      { kind: 'rachado', meshKey: 'xama', x: 104, z: 22, name: 'Profeta Rachado', maxHp: 285, damage: 32, multiShot: 3, scale: 1.64, clayDrop: 36, xpReward: 38 },
      { kind: 'errante', meshKey: 'errante', x: 132, z: -24, name: 'Colosso de Areia', tint: [0.95, 0.62, 0.3], tintAmt: 0.48, maxHp: 420, damage: 36, scale: 1.72, clayDrop: 42, xpReward: 44 },
      { kind: 'rachado', meshKey: 'xama', x: 132, z: 12, name: 'Invocador Rúnico', maxHp: 295, damage: 34, multiShot: 3, scale: 1.66, clayDrop: 38, xpReward: 40 },
      { kind: 'golem', meshKey: 'escriba', x: 146, z: -16, name: 'Arqui-Escriba do Vazio', isBiomeBoss: true, maxHp: 1450, scale: 3.15, speed: 2.3, damage: 40, clayDrop: 155, xpReward: 260 },
    ],
  },

  // ---- 3. PICOS DE PORCELANA (NORTHWEST · Nv. 6-8 · FREEZING CLIMATE!) ----
  {
    id: 'porcelain',
    name: 'Picos de Porcelana',
    shortName: 'Porcelana',
    badge: 'I',
    tier: 'outer',
    levelRange: 'Nv. 6–8',
    x: -116,
    z: -116,
    r: 13.5,
    domainRadius: 68,
    color: '#7ed8ff',
    kiln: { x: -78, z: -78 },
    palette: {
      ground: 'd4eaf4',
      groundAlt: '92aed6',
      trail: 'd5a669',
      accent: '52e2ff',
    },
    atmosphere: {
      fog: [0.78, 0.89, 0.96],
      sky: [0.8, 0.91, 0.98],
    },
    climate: {
      id: 'freeze',
      icon: '❄',
      label: 'Frio Glacial',
      dangerLabel: 'CONGELANDO!',
      cureLabel: 'Aqueça num Braseiro Sagrado ou Forno (só fogo cura o frio!)',
      weather: 'snow',
      rate: 0.9, // ~111s gradual buildup, gentle ticks at 85%+, fire melts it fast!
      dps: 3,
      slow: 0.16,
      color: '#6ce2ff',
      vignette: [0.35, 0.78, 1.0],
      shelters: [
        { x: -94, z: -96, r: 6.0, kind: 'fire', label: 'Braseiro dos Picos' },
        { x: -104, z: -120, r: 6.0, kind: 'fire', label: 'Braseiro da Arena' },
      ],
    },
    trails: [
      [[-26.5, 5], [-38, -24], [-54, -52], [-78, -78], [-94, -96], [-116, -116]],
      [[0, -27], [-28, -44], [-54, -52]],
      [[-78, -78], [-40, -104], [8, -106]],
    ],
    height(x, z) {
      const raw =
        hill(x, z, -116, -116, 56, 56, 4.4) +
        hill(x, z, -152, -142, 30, 30, 8.6) +
        hill(x, z, -88, -154, 24, 24, 7.2) +
        hill(x, z, -156, -92, 24, 24, 6.8);
      const stepped = Math.floor(raw * 1.25) / 1.25 + smooth(0.35, 0.95, (raw * 1.25) % 1) / 1.25;
      const arenaFlat = smooth(12.5, 22.0, Math.hypot(x + 116, z + 116));
      return mix(3.4, stepped, arenaFlat);
    },
    surface(x, z) {
      const vein = Math.abs(Math.sin(x * 0.24 + Math.cos(z * 0.2) * 1.4));
      if (vein < 0.062) return { hex: 'e2c26b', blend: 0.78 };
      return null;
    },
    buildLandmarks({ chunk, horizon, H, obstacles, cuttablePillars }) {
      buildBiomeKiln(chunk(-78, -78), -78, -78, H, obstacles, '57e7ff', 'cfdbe6');
      buildArenaRing(chunk(-116, -116), -116, -116, 13.2, H, '628bb5', 'ebd07a');
      for (const s of this.climate.shelters) buildShelterProp(chunk(s.x, s.z), s, H, obstacles);
      // 3 Grand Porcelain Archways framing the mountain climb!
      buildPorcelainArch(chunk(-62, -62), -62, -62, H, 0.78, 1.25, obstacles, cuttablePillars);
      buildPorcelainArch(chunk(-86, -86), -86, -86, H, 0.78, 1.35, obstacles, cuttablePillars);
      buildPorcelainArch(chunk(-102, -102), -102, -102, H, 0.78, 1.4, obstacles, cuttablePillars);
      // Towering snow-white porcelain crystal peaks behind the Mirror Arena
      for (const [px, pz, sy, rad] of [
        [-148, -140, 23.0, 10.5],
        [-118, -154, 19.0, 8.8],
        [-156, -108, 17.5, 8.2],
        [-88, -144, 15.5, 7.2],
        [-142, -78, 14.0, 6.8],
      ]) {
        const py = H(px, pz);
        peak(horizon,px,py,pz,rad,sy);
        crystal(horizon, px, py + sy - 0.6, pz, 2.3, '6be8ff');
      }
      // Ring of tall glowing cyan crystal clusters framing the Mirror Arena
      for (let c = 0; c < 10; c++) {
        const a = (c * TAU) / 10 + 0.25;
        const cx = -116 + Math.cos(a) * 16.0;
        const cz = -116 + Math.sin(a) * 16.0;
        const b = chunk(cx, cz);
        scatterBreakable(cuttablePillars,obstacles,b,cx,H(cx,cz),cz,1.05,4.06,'crystal-spire',b=>{
          crystal(b, cx, H(cx, cz), cz, 1.45, '59e6ff');
          crystal(b, cx + 0.75, H(cx + 0.75, cz), cz + 0.45, 0.85, '94f0ff');
        });
      }
    },
    scatterProp({ b, x, z, y, k, i, obstacles, addBush, cuttablePillars }) {
      if (i%3===1) {
        if(addBush) addBush(x+.58*k,z-.32*k,k*.70,this.id);
        else tuft(b,x+.44*k,y,z-.16*k,k,this.id);
      }
      if (i % 5 === 0) {
        // Faceted cyan ice crystal cluster with gold kintsugi pedestal
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,k>.95?.65*k:0,2.756*k,'porcelain-crystal',b=>{
        ellipsoid(b, x, y + 0.16 * k, z, 0.64 * k, 0.18 * k, 0.64 * k, 'e6c873', 0, 8, 4);
        crystal(b, x, y + 0.18 * k, z, 0.92 * k, '5be5ff');
        crystal(b, x + 0.42 * k, y + 0.12 * k, z + 0.24 * k, 0.52 * k, '9bf5ff');
        crystal(b, x - 0.36 * k, y + 0.12 * k, z - 0.22 * k, 0.46 * k, '7eeeff');
        },1*k);
      } else if (i % 5 === 1) {
        // Ornate kintsugi porcelain lantern column
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,.52*k,4.072*k,'porcelain-column',b=>{
        ellipsoid(b, x, y + 0.18 * k, z, 0.62 * k, 0.2 * k, 0.62 * k, 'd5e2ee', 0, 8, 4);
        branch(b, [x, y + 0.2 * k, z], [x, y + 2.85 * k, z], 0.42 * k, 0.32 * k, 'e6eff7', 8);
        ellipsoid(b, x, y + 2.9 * k, z, 0.64 * k, 0.2 * k, 0.64 * k, 'e4c268', 0, 8, 5);
        crystal(b, x, y + 3.12 * k, z, 0.34 * k, '74f0ff');
        });
      } else if (i % 5 === 2) {
        // Tiered snow-dusted clay pine with golden star ornament
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,.48*k,3.872*k,'ice-pine',b=>{
        branch(b, [x, y, z], [x, y + 2.9 * k, z], 0.26 * k, 0.1 * k, '6a798c', 6);
        ellipsoid(b, x, y + 1.38 * k, z, 1.18 * k, 0.64 * k, 1.18 * k, 'bfd6e8', 0, 9, 5);
        ellipsoid(b, x, y + 2.18 * k, z, 0.88 * k, 0.55 * k, 0.88 * k, 'dceaf5', 0, 9, 5);
        ellipsoid(b, x, y + 2.85 * k, z, 0.54 * k, 0.42 * k, 0.54 * k, 'f0f7fc', 0, 8, 5);
        crystal(b, x, y + 3.2 * k, z, 0.24 * k, 'f0d27a');
        });
      } else if (i % 5 === 3) {
        // Sculpted porcelain vase / kintsugi relic
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,1.29*k,'porcelain-vase',b=>{
          ellipsoid(b, x, y + 0.55 * k, z, 0.46 * k, 0.6 * k, 0.46 * k, 'edf4fa', 0, 9, 6);
          ellipsoid(b, x, y + 0.56 * k, z, 0.49 * k, 0.08 * k, 0.49 * k, 'e6c466', 0, 9, 4);
          ellipsoid(b, x, y + 1.12 * k, z, 0.26 * k, 0.16 * k, 0.26 * k, 'd5e4f0', 0, 8, 4);
        },0.51*k);
      } else {
        // Frosted porcelain boulder with golden seam
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,1.04*k,'porcelain-rock',b=>{
          ellipsoid(b, x, y + 0.45 * k, z, 1.05 * k, 0.58 * k, 0.88 * k, 'd5e2ee', i, 8, 5);
          ellipsoid(b, x, y + 0.48 * k, z, 1.07 * k, 0.09 * k, 0.9 * k, 'e6c56c', i, 8, 4);
        },1.11*k);
      }
    },
    encounters: [
      { kind: 'errante', meshKey: 'porcelana', x: -64, z: -66, name: 'Esculpido de Porcelana', maxHp: 330, damage: 34, speed: 3.6, rusher: true, scale: 1.56, clayDrop: 36, xpReward: 42 },
      { kind: 'rachado', meshKey: 'gargula', x: -72, z: -88, name: 'Gárgula Esmaltada', maxHp: 315, damage: 36, multiShot: 3, scale: 1.65, clayDrop: 38, xpReward: 44 },
      { kind: 'errante', meshKey: 'porcelana', x: -88, z: -72, name: 'Guarda Kintsugi', maxHp: 410, damage: 38, scale: 1.72, flank: 1, clayDrop: 42, xpReward: 46 },
      { kind: 'errante', meshKey: 'porcelana', x: -98, z: -90, name: 'Lâmina de Gelo', maxHp: 350, damage: 39, speed: 3.75, rusher: true, scale: 1.6, clayDrop: 40, xpReward: 46 },
      { kind: 'rachado', meshKey: 'gargula', x: -90, z: -108, name: 'Gárgula de Cristal', maxHp: 340, damage: 40, multiShot: 3, scale: 1.7, clayDrop: 44, xpReward: 48 },
      { kind: 'errante', meshKey: 'porcelana', x: -116, z: -94, name: 'Sentinela Branca', maxHp: 440, damage: 41, scale: 1.76, clayDrop: 44, xpReward: 48 },
      { kind: 'errante', meshKey: 'porcelana', x: -130, z: -110, name: 'Estilhaço Vivo', maxHp: 365, damage: 42, speed: 3.8, rusher: true, scale: 1.62, clayDrop: 44, xpReward: 50 },
      { kind: 'rachado', meshKey: 'gargula', x: -104, z: -130, name: 'Serafim de Geada', maxHp: 360, damage: 41, multiShot: 4, scale: 1.74, clayDrop: 46, xpReward: 50 },
      { kind: 'errante', meshKey: 'porcelana', x: -58, z: -86, name: 'Patrulheiro Glacial', maxHp: 340, damage: 36, flank: 1, scale: 1.58, clayDrop: 38, xpReward: 44 },
      { kind: 'rachado', meshKey: 'gargula', x: -132, z: -92, name: 'Vigia Esmaltada', maxHp: 350, damage: 40, multiShot: 3, scale: 1.68, clayDrop: 44, xpReward: 48 },
      { kind: 'golem', meshKey: 'imperatriz', x: -118, z: -118, name: 'Imperatriz de Porcelana', isBiomeBoss: true, maxHp: 1750, scale: 3.2, speed: 2.45, damage: 46, clayDrop: 190, xpReward: 340 },
    ],
  },

  // ---- 4. CRATERA DA FORNALHA (FAR NORTH · Nv. 8-10 · VOLCANIC HEAT!) ----
  {
    id: 'furnace',
    name: 'Cratera da Fornalha',
    shortName: 'Fornalha',
    badge: 'F',
    tier: 'outer',
    levelRange: 'Nv. 8–10',
    x: 14,
    z: -148,
    r: 14.2,
    domainRadius: 68,
    color: '#ff7338',
    kiln: { x: 8, z: -106 },
    palette: {
      ground: '533439',
      groundAlt: '272338',
      trail: 'a96044',
      accent: 'ff7a24',
    },
    atmosphere: {
      fog: [0.46, 0.28, 0.24],
      sky: [0.41, 0.23, 0.2],
    },
    climate: {
      id: 'heat',
      icon: '🔥',
      label: 'Calor Vulcânico',
      dangerLabel: 'QUEIMANDO!',
      cureLabel: 'Refresque-se numa Fonte Cristalina ou Forno!',
      weather: 'embers',
      rate: 0.85, // slow ~117s gradual buildup, cools instantly at fountains!
      dps: 3,
      slow: 0.08,
      color: '#ff6f2c',
      vignette: [1.0, 0.32, 0.1],
      shelters: [
        { x: 20, z: -124, r: 6.0, kind: 'water', label: 'Fonte Mineral Fria' },
        { x: -2, z: -146, r: 6.0, kind: 'water', label: 'Fonte da Cratera' },
      ],
    },
    trails: [
      [[0, -27], [2, -52], [4, -72], [8, -106], [12, -128], [14, -148]],
      [[8, -106], [52, -96], [92, -62]],
    ],
    height(x, z) {
      const dist = Math.hypot(x - 14, z + 148);
      const craterRim = Math.exp(-((dist - 34.0) ** 2) / 160) * 7.2;
      const peak = hill(x, z, 24, -184, 28, 22, 11.0) + hill(x, z, -24, -176, 22, 18, 7.6);
      const bridge = 1 - smooth(2.6, 5.4, ridgeLine(x, z, 2, -62, 14, -148, 1));
      return mix(craterRim + peak + 0.35, 0.65, Math.max(1 - smooth(13.0, 22.0, dist), bridge * 0.85));
    },
    surface(x, z) {
      const bridgeRoad = ridgeLine(x, z, 2, -62, 14, -148, 3.4);
      if (bridgeRoad < 1.0) return null;
      const river = Math.abs(Math.sin(x * 0.085 + z * 0.065) + 0.35 * Math.cos(z * 0.11));
      if (river < 0.25 && Math.hypot(x - 14, z + 148) > 14.0) {
        return { hex: river < 0.11 ? 'ffbe3d' : 'ff6318', blend: 0.94 };
      }
      return null;
    },
    buildLandmarks({ chunk, horizon, H, obstacles, cuttablePillars }) {
      buildBiomeKiln(chunk(8, -106), 8, -106, H, obstacles, 'ff8129', '4d3f3c');
      buildArenaRing(chunk(14, -148), 14, -148, 14.0, H, '54433e', 'ff7a22');
      for (const s of this.climate.shelters) buildShelterProp(chunk(s.x, s.z), s, H, obstacles);
      // Basalt bridge pylons lining the road over the lava rivers
      for (let bp = 0; bp < 5; bp++) {
        const bz = -80 - bp * 12;
        const bx = mix(4, 12, bp / 4);
        for (const side of [-4.2, 4.2]) {
          const px = bx + side;
          const b = chunk(px, bz);
          const py = H(px, bz);
          scatterBreakable(cuttablePillars,obstacles,b,px,py,bz,.62,3.83,'bridge-pylon',b=>{
            branch(b, [px, py, bz], [px, py + 2.6, bz], 0.55, 0.42, '3d312f', 7);
            crystal(b, px, py + 2.65, bz, 0.42, 'ff7d24');
          });
        }
      }
      // Double Smoking Clay Volcano Caldera (massive horizon landmark!)
      const vx = 22, vz = -182, vy = H(vx, vz);
      peak(horizon,vx,vy,vz,20,28,true);
      ellipsoid(horizon, vx, vy + 28.2, vz, 5.6, 1.4, 5.6, 'ff6c1e', 0, 12, 6);
      ellipsoid(horizon, vx + 2.0, vy + 32.5, vz - 0.8, 4.8, 3.4, 4.5, '695d5b', 0, 8, 5);
      // Secondary volcano spire
      const v2x = -24, v2z = -176, v2y = H(v2x, v2z);
      peak(horizon,v2x,v2y,v2z,13.5,19,true);
      ellipsoid(horizon, v2x, v2y + 19.2, v2z, 3.8, 1.0, 3.8, 'ff7b24', 0, 10, 5);
      // 8 industrial clay kiln chimneys flanking the volcanic crater & road
      for (const [kx, kz, sc] of [
        [-10, -162, 1.95],
        [-18, -138, 1.65],
        [36, -162, 2.0],
        [42, -138, 1.7],
        [-16, -114, 1.5],
        [34, -112, 1.55],
        [-12, -88, 1.35],
        [28, -86, 1.4],
      ]) {
        {
          scatterBreakable(cuttablePillars,obstacles,horizon,kx,H(kx,kz),kz,1.25*sc,7*sc,'kiln-chimney',
            b=>buildKilnChimney(b, kx, kz, H, sc),1.48*sc,185);
        }
      }
    },
    scatterProp({ b, x, z, y, k, i, obstacles, addBush, cuttablePillars }) {
      if (i%3===1) {
        if(addBush) addBush(x+.58*k,z-.32*k,k*.70,this.id);
        else tuft(b,x+.44*k,y,z-.16*k,k,this.id);
      }
      if (i % 4 === 0) {
        // Obsidian volcanic spire with glowing lava core seam
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,.62*k,3*k,'obsidian-spire',b=>{
        branch(b, [x, y, z], [x, y + 3.0 * k, z], 0.62 * k, 0.14 * k, '3a302e', 7);
        ellipsoid(b, x, y + 0.32 * k, z, 0.78 * k, 0.24 * k, 0.78 * k, 'ff6e1f', 0, 8, 4);
        crystal(b, x + 0.35 * k, y + 0.36 * k, z, 0.38 * k, 'ff9c2b');
        });
      } else if (i % 4 === 1) {
        // Mini bubbling magma geyser vent
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,0.81*k,'magma-vent',b=>{
          ellipsoid(b, x, y + 0.32 * k, z, 0.96 * k, 0.38 * k, 0.96 * k, '443836', 0, 9, 5);
          ellipsoid(b, x, y + 0.62 * k, z, 0.58 * k, 0.14 * k, 0.58 * k, 'ff781c', 0, 8, 4);
          ellipsoid(b, x, y + 0.7 * k, z, 0.32 * k, 0.1 * k, 0.32 * k, 'ffda58', 0, 7, 4);
        },0.98*k);
      } else if (i % 4 === 2) {
        // Forged basalt-iron anvil monolith
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,.75*k,1.66*k,'basalt-anvil',b=>{
        ellipsoid(b, x, y + 0.26 * k, z, 0.82 * k, 0.3 * k, 0.66 * k, '3f3432', i, 8, 5);
        branch(b, [x, y + 0.35 * k, z], [x, y + 1.35 * k, z], 0.34 * k, 0.56 * k, '524441', 6);
        ellipsoid(b, x, y + 1.42 * k, z, 0.84 * k, 0.22 * k, 0.42 * k, 'ff8526', i, 7, 4);
        });
      } else {
        // Basalt rock cluster with molten crack glow
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,k>1?.82*k:0,1.19*k,'basalt-rock',b=>{
        ellipsoid(b, x, y + 0.48 * k, z, 1.12 * k, 0.68 * k, 0.92 * k, '473b39', i, 8, 5);
        ellipsoid(b, x, y + 0.52 * k, z, 1.14 * k, 0.08 * k, 0.94 * k, 'ff691a', i, 8, 4);
        },1.12*k);
      }
    },
    encounters: [
      { kind: 'errante', meshKey: 'fundido', x: -6, z: -84, name: 'Bruto Fundido', maxHp: 440, damage: 42, scale: 1.66, clayDrop: 46, xpReward: 54 },
      { kind: 'rachado', meshKey: 'brasa', x: 16, z: -88, name: 'Brasa Viva', maxHp: 355, damage: 44, multiShot: 3, speed: 3.4, scale: 1.5, clayDrop: 46, xpReward: 54 },
      { kind: 'rachado', meshKey: 'brasa', x: -12, z: -116, name: 'Fagulha de Magma', maxHp: 390, damage: 46, multiShot: 3, scale: 1.58, clayDrop: 50, xpReward: 58 },
      { kind: 'errante', meshKey: 'fundido', x: 26, z: -114, name: 'Guardião de Basalto', maxHp: 540, damage: 47, scale: 1.78, flank: 1, clayDrop: 54, xpReward: 60 },
      { kind: 'errante', meshKey: 'fundido', x: -4, z: -132, name: 'Demônio de Escória', maxHp: 460, damage: 48, speed: 3.7, rusher: true, scale: 1.64, clayDrop: 52, xpReward: 60 },
      { kind: 'rachado', meshKey: 'brasa', x: 30, z: -134, name: 'Piromante da Fornalha', maxHp: 420, damage: 49, multiShot: 4, scale: 1.65, clayDrop: 54, xpReward: 62 },
      { kind: 'errante', meshKey: 'fundido', x: -16, z: -148, name: 'Colosso de Cinzas', maxHp: 600, damage: 52, scale: 1.85, clayDrop: 60, xpReward: 66 },
      { kind: 'rachado', meshKey: 'brasa', x: 36, z: -152, name: 'Núcleo Incandescente', maxHp: 440, damage: 50, multiShot: 4, scale: 1.68, clayDrop: 58, xpReward: 64 },
      { kind: 'errante', meshKey: 'fundido', x: 24, z: -98, name: 'Ferreiro Queimado', maxHp: 460, damage: 45, speed: 3.55, rusher: true, scale: 1.66, clayDrop: 50, xpReward: 58 },
      { kind: 'errante', meshKey: 'fundido', x: -14, z: -128, name: 'Titã Menor da Lava', maxHp: 560, damage: 50, scale: 1.8, clayDrop: 58, xpReward: 64 },
      { kind: 'golem', meshKey: 'fornalha', x: 14, z: -150, name: 'Senhor da Fornalha', isBiomeBoss: true, maxHp: 2250, scale: 3.6, speed: 2.5, damage: 54, clayDrop: 240, xpReward: 420 },
    ],
  },

  // ---- 5. O ABISMO DO MOLDE QUEBRADO (FAR SOUTH · Endgame · VOID CORRUPTION!) ----
  {
    id: 'abyss',
    name: 'Abismo do Molde Quebrado',
    shortName: 'Abismo',
    badge: 'A',
    tier: 'outer',
    levelRange: 'Endgame',
    x: 0,
    z: 148,
    r: 14.5,
    domainRadius: 68,
    color: '#c78cff',
    kiln: { x: 2, z: 102 },
    palette: {
      ground: '47346b',
      groundAlt: '261d42',
      trail: 'bb87c9',
      accent: 'd68cff',
    },
    atmosphere: {
      fog: [0.24, 0.18, 0.37],
      sky: [0.16, 0.11, 0.28],
    },
    climate: {
      id: 'corruption',
      icon: '✦',
      label: 'Corrupção do Vazio',
      dangerLabel: 'CORROMPIDO!',
      cureLabel: 'Purifique num Pilar de Luz Dourada ou Forno!',
      weather: 'void',
      rate: 0.92,
      dps: 3,
      slow: 0.12,
      color: '#d88cff',
      vignette: [0.56, 0.18, 0.92],
      shelters: [
        { x: -14, z: 124, r: 6.0, kind: 'light', label: 'Pilar de Luz do Abismo' },
        { x: 16, z: 138, r: 6.0, kind: 'light', label: 'Santuário da Luz' },
      ],
    },
    trails: [
      [[2, 27], [1, 50], [1, 72], [2, 102], [1, 126], [0, 148]],
      [[2, 102], [-42, 100], [-82, 76]],
      [[2, 102], [44, 100], [80, 68]],
    ],
    height(x, z) {
      const dist = Math.hypot(x, z - 148);
      const causeway = 1 - smooth(3.0, 6.2, ridgeLine(x, z, 2, 38, 0, 148, 1));
      const platform = 1 - smooth(13.8, 22.0, dist);
      const islands =
        hill(x, z, -34, 140, 14, 14, 2.5) +
        hill(x, z, 34, 140, 14, 14, 2.5) +
        hill(x, z, -30, 172, 14, 14, 3.0) +
        hill(x, z, 30, 172, 14, 14, 3.0) +
        hill(x, z, -32, 106, 12, 12, 2.2) +
        hill(x, z, 32, 106, 12, 12, 2.2);
      const base = Math.max(causeway * 1.6, platform * 1.9, islands);
      return base - (1 - clamp(base, 0, 1)) * 1.35;
    },
    surface(x, z) {
      const dist = Math.hypot(x, z - 148);
      const causeway = ridgeLine(x, z, 2, 38, 0, 148, 3.0);
      if (causeway < 1.0 && z > 42 && z < 132) {
        return { hex: 'b77dff', blend: 0.68 };
      }
      if (dist < 6.4) {
        return { hex: dist < 3.2 ? 'ffcb63' : 'b56bff', blend: 0.92 };
      }
      const voidPit = Math.sin(x * 0.15) * Math.cos(z * 0.15);
      if (dist > 17.0 && causeway > 1.5 && voidPit < 0.15) {
        return { hex: '1d142c', blend: 0.85 };
      }
      return null;
    },
    buildLandmarks({ chunk, horizon, H, obstacles, cuttablePillars }) {
      buildBiomeKiln(chunk(2, 102), 2, 102, H, obstacles, 'e094ff', '5a4d6d');
      buildArenaRing(chunk(0, 148), 0, 148, 14.2, H, '6b5786', 'ffd46b');
      for (const s of this.climate.shelters) buildShelterProp(chunk(s.x, s.z), s, H, obstacles);
      // Floating violet lanterns lining the grand causeway into the Abyss!
      for (let lp = 0; lp < 6; lp++) {
        const lz = 56 + lp * 14;
        for (const side of [-4.6, 4.6]) {
          const b = chunk(side, lz);
          const ly = H(side, lz);
          scatterBreakable(cuttablePillars,obstacles,b,side,ly,lz,.48,4.5,'abyss-lantern',b=>{
            branch(b, [side, ly, lz], [side, ly + 3.0, lz], 0.35, 0.25, '4b3e5e', 6);
            for(const dir of [-1,1]){
              const hinge=[side+.66*dir,ly+3.6,lz];
              branch(b,[side,ly+2.85,lz],hinge,.13,.11,'896293',6);
              branch(b,hinge,[side+.22*dir,ly+4.42,lz],.11,.04,'e6ae55',6);
            }
            crystal(b, side, ly + 3.1, lz, 0.45, lp % 2 ? 'ffd46b' : 'd288ff');
          });
        }
      }
      // 8 colossal emerging unfinished clay hands around the Abyss (visible from afar!)
      {
        const sc=2.75;
        scatterBreakable(cuttablePillars,obstacles,horizon,-34,H(-34,140),140,0,5.9*sc,'giant-hand',
          b=>buildGiantClayHand(b, -34, 140, H, sc, 0.45, '87758e'),1.95*sc,185);
      }
      {
        const sc=2.75;
        scatterBreakable(cuttablePillars,obstacles,horizon,34,H(34,140),140,0,5.9*sc,'giant-hand',
          b=>buildGiantClayHand(b, 34, 140, H, sc, -0.45, '87758e'),1.95*sc,185);
      }
      {
        const sc=3.15;
        scatterBreakable(cuttablePillars,obstacles,horizon,-26,H(-26,172),172,0,5.9*sc,'giant-hand',
          b=>buildGiantClayHand(b, -26, 172, H, sc, 0.2, '796782'),1.95*sc,185);
      }
      {
        const sc=3.15;
        scatterBreakable(cuttablePillars,obstacles,horizon,26,H(26,172),172,0,5.9*sc,'giant-hand',
          b=>buildGiantClayHand(b, 26, 172, H, sc, -0.2, '796782'),1.95*sc,185);
      }
      {
        const sc=2.25;
        scatterBreakable(cuttablePillars,obstacles,horizon,-32,H(-32,106),106,0,5.9*sc,'giant-hand',
          b=>buildGiantClayHand(b, -32, 106, H, sc, 0.72, '7e6c88'),1.95*sc,185);
      }
      {
        const sc=2.25;
        scatterBreakable(cuttablePillars,obstacles,horizon,32,H(32,106),106,0,5.9*sc,'giant-hand',
          b=>buildGiantClayHand(b, 32, 106, H, sc, -0.72, '7e6c88'),1.95*sc,185);
      }
      {
        const sc=1.85;
        scatterBreakable(cuttablePillars,obstacles,horizon,-26,H(-26,74),74,0,5.9*sc,'giant-hand',
          b=>buildGiantClayHand(b, -26, 74, H, sc, 0.9, '74647e'),1.95*sc,185);
      }
      {
        const sc=1.85;
        scatterBreakable(cuttablePillars,obstacles,horizon,26,H(26,74),74,0,5.9*sc,'giant-hand',
          b=>buildGiantClayHand(b, 26, 74, H, sc, -0.9, '74647e'),1.95*sc,185);
      }
      for (let m = 0; m < 12; m++) {
        const a = (m * TAU) / 12 + 0.14;
        const mx = Math.cos(a) * 16.5;
        const mz = 148 + Math.sin(a) * 16.5;
        const b = chunk(mx, mz);
        const my = H(mx, mz);
        scatterBreakable(cuttablePillars,obstacles,b,mx,my,mz,.7,5.36,'abyss-monolith',b=>{
          branch(b, [mx, my, mz], [mx, my + 3.9, mz], 0.6, 0.42, '493c59', 6);
          crystal(b, mx, my + 4.0, mz, 0.48, m % 2 ? 'd988ff' : 'ffd06b');
        });
      }
    },
    scatterProp({ b, x, z, y, k, i, obstacles, addBush, cuttablePillars }) {
      if (i%3===1) {
        if(addBush) addBush(x+.58*k,z-.32*k,k*.70,this.id);
        else tuft(b,x+.44*k,y,z-.16*k,k,this.id);
      }
      if (i % 4 === 0) {
        // Dual violet & gold creation crystal spire
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,0,2.59*k,'abyss-crystal',b=>{
          ellipsoid(b, x, y + 0.16 * k, z, 0.58 * k, 0.18 * k, 0.58 * k, '45375c', 0, 8, 4);
          crystal(b, x, y + 0.18 * k, z, 0.86 * k, i % 2 ? 'cf82ff' : 'ffcb63');
          crystal(b, x + 0.38 * k, y + 0.15 * k, z - 0.2 * k, 0.45 * k, i % 2 ? 'ffda75' : 'e09cff');
        },0.91*k);
      } else if (i % 4 === 1) {
        // Hovering broken monolith fragment with glowing void seam
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,k>1?.72*k:0,2.2*k,'abyss-stone',b=>{
        ellipsoid(b, x, y + 0.28 * k, z, 0.76 * k, 0.32 * k, 0.72 * k, '3c2f52', i, 8, 5);
        ellipsoid(b, x, y + 1.45 * k, z, 0.52 * k, 0.72 * k, 0.48 * k, '5b4978', i + 1, 8, 5);
        ellipsoid(b, x, y + 1.45 * k, z, 0.56 * k, 0.1 * k, 0.52 * k, 'f5cf6e', i, 8, 4);
        },.84*k);
      } else if (i % 4 === 2) {
        // Carved broken mold pillar with floating golden rune crown
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,.52*k,3.782*k,'abyss-pillar',b=>{
        branch(b, [x, y, z], [x, y + 2.2 * k, z], 0.4 * k, 0.28 * k, '4b3d63', 7);
        crystal(b, x, y + 2.55 * k, z, 0.44 * k, 'ffe07d');
        });
      } else {
        scatterBreakable(cuttablePillars,obstacles,b,x,y,z,k>1?.8*k:0,1.24*k,'abyss-stone',b=>{
        ellipsoid(b, x, y + 0.5 * k, z, 1.0 * k, 0.72 * k, 0.92 * k, '4a3e5e', i, 8, 5);
        ellipsoid(b, x, y + 0.54 * k, z, 1.02 * k, 0.08 * k, 0.94 * k, 'cf80ff', i, 8, 4);
        },.84*k);
      }
    },
    encounters: [
      { kind: 'rachado', meshKey: 'sombra', x: -12, z: 82, name: 'Moldador Corrompido', maxHp: 510, damage: 50, multiShot: 3, scale: 1.66, clayDrop: 58, xpReward: 68 },
      { kind: 'errante', meshKey: 'sombra', x: 12, z: 82, name: 'Eco Sem Forma', maxHp: 560, damage: 52, speed: 3.7, rusher: true, scale: 1.68, clayDrop: 58, xpReward: 68 },
      { kind: 'errante', meshKey: 'fundido', x: -18, z: 112, name: 'Titereiro do Abismo', maxHp: 640, damage: 55, scale: 1.78, flank: 1, clayDrop: 66, xpReward: 74 },
      { kind: 'rachado', meshKey: 'sombra', x: 18, z: 112, name: 'Sábio do Molde Partido', maxHp: 540, damage: 54, multiShot: 4, scale: 1.72, clayDrop: 66, xpReward: 74 },
      { kind: 'errante', meshKey: 'sombra', x: -8, z: 128, name: 'Sombra de Obsidiana', maxHp: 600, damage: 58, speed: 3.85, rusher: true, scale: 1.72, clayDrop: 68, xpReward: 78 },
      { kind: 'errante', meshKey: 'porcelana', x: 14, z: 128, name: 'Sentinela do Vazio', maxHp: 700, damage: 58, scale: 1.82, clayDrop: 72, xpReward: 80 },
      { kind: 'rachado', meshKey: 'gargula', x: -24, z: 136, name: 'Arauto Estelar', maxHp: 570, damage: 56, multiShot: 4, scale: 1.76, clayDrop: 70, xpReward: 78 },
      { kind: 'rachado', meshKey: 'xama', x: 24, z: 138, name: 'Arauto do Vazio', maxHp: 570, damage: 56, multiShot: 4, scale: 1.76, clayDrop: 70, xpReward: 78 },
      { kind: 'errante', meshKey: 'sombra', x: -18, z: 162, name: 'Guardião Inacabado', maxHp: 740, damage: 60, scale: 1.86, clayDrop: 76, xpReward: 84 },
      { kind: 'errante', meshKey: 'sombra', x: 18, z: 162, name: 'Flagelo de Argila', maxHp: 660, damage: 60, speed: 3.8, rusher: true, scale: 1.78, clayDrop: 76, xpReward: 84 },
      { kind: 'rachado', meshKey: 'sombra', x: 0, z: 120, name: 'Oráculo Sem Rosto', maxHp: 590, damage: 58, multiShot: 4, scale: 1.78, clayDrop: 74, xpReward: 82 },
      { kind: 'golem', meshKey: 'artesao', x: 0, z: 150, name: 'O Primeiro Artesão', isBiomeBoss: true, maxHp: 3000, scale: 3.7, speed: 2.6, damage: 64, clayDrop: 380, xpReward: 620 },
    ],
  },
];

if(typeof location!=='undefined'){
  const {biomes,mages}=organizeValeEncounters(BIOME_DEFS.map(placeValeBiome),VALE_AREAS);
  BIOME_DEFS.splice(0,BIOME_DEFS.length,...biomes);
  for(const [id,region] of Object.entries(INNER_REGIONS)){
    const a=VALE_AREAS[id];
    Object.assign(region,{x:a.x,z:a.z,...(id==='core'?{kiln:valeHome(3.1,1.7),r:a.r}:null),
      ...(id==='ruins'?{r:a.r,territoryRadius:VALE_HABITAT_RADIUS.ruins,encounters:mages}:null)});
  }
}

export const REGIONS = { ...INNER_REGIONS };

function syncBiomeToRegions(biome) {
  REGIONS[biome.id] = biome;
  const maxExtent = Math.max(Math.abs(biome.x), Math.abs(biome.z)) + (biome.domainRadius || 64);
  if (maxExtent > EXPLORE_LIMIT) {
    EXPLORE_LIMIT = Math.ceil(maxExtent);
  }
}

for (const biome of BIOME_DEFS) {
  syncBiomeToRegions(biome);
}

export function registerBiome(biomeDef) {
  if (!biomeDef || !biomeDef.id) throw new Error('Biome precisa de um id.');
  const existingIdx = BIOME_DEFS.findIndex((b) => b.id === biomeDef.id);
  const normalized = {
    tier: 'outer',
    r: 12.5,
    domainRadius: 64,
    levelRange: 'Nv. 10+',
    badge: biomeDef.id[0].toUpperCase(),
    shortName: biomeDef.name,
    color: '#d4b483',
    trails: [],
    encounters: [],
    climate: null,
    atmosphere: DEFAULT_ATMOSPHERE,
    palette: { ground: '7d9267', groundAlt: '6b8058', trail: 'cfaa76', accent: 'ffe099' },
    height: () => 0.2,
    surface: () => null,
    buildLandmarks: () => {},
    scatterProp: () => {},
    ...biomeDef,
  };
  if (existingIdx >= 0) BIOME_DEFS[existingIdx] = normalized;
  else BIOME_DEFS.push(normalized);
  syncBiomeToRegions(normalized);
  return normalized;
}

export function getOuterBiomes() {
  return BIOME_DEFS;
}

export function getAllKilns() {
  const list = [
    {
      id: 'core',
      name: INNER_REGIONS.core.name,
      shortName: 'Clareira',
      x: INNER_REGIONS.core.kiln.x,
      z: INNER_REGIONS.core.kiln.z,
      spawnX: typeof location==='undefined'?0:VALE_START.x,
      spawnZ: typeof location==='undefined'?1.5:VALE_START.z,
      color: INNER_REGIONS.core.color,
    },
  ];
  if(typeof location!=='undefined'){
    const b=INNER_REGIONS.ruins,k=valeGate('ruins');
    list.push({id:b.id,name:b.name,shortName:b.shortName,color:b.color,...k});
  }
  for (const b of BIOME_DEFS) {
    if (!b.kiln) continue;
    list.push({
      id: b.id,
      name: b.name,
      shortName: b.shortName,
      levelRange: b.levelRange,
      x: b.kiln.x,
      z: b.kiln.z,
      spawnX: b.kiln.spawnX ?? b.kiln.x,
      spawnZ: b.kiln.spawnZ ?? b.kiln.z+2.8,
      color: b.color,
    });
  }
  return list;
}

export function getAllShelters() {
  const list = [
    { x: INNER_REGIONS.core.kiln.x, z: INNER_REGIONS.core.kiln.z, r: 6.8, kind: 'fire', biomeId: 'core', label: 'Forno Central' },
  ];
  for (const b of BIOME_DEFS) {
    if (b.kiln) {
      list.push({ x: b.kiln.x, z: b.kiln.z, r: 6.2, kind: 'kiln', biomeId: b.id, label: `Forno de ${b.shortName}` });
    }
    if (b.climate?.shelters) {
      for (const s of b.climate.shelters) {
        list.push({ ...s, biomeId: b.id });
      }
    }
  }
  return list;
}

export function outerBiomeInfluence(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge <= INNER_RING_EDGE - 2) return { biome: null, weight: 0, weights: [] };

  const rawWeights = [];
  let sum = 0;
  let best = null;
  let bestScore = -1;
  for (const b of BIOME_DEFS) {
    const d = Math.hypot(x - b.x, z - b.z);
    const rad = b.domainRadius || 68;
    const normD = d / (rad * 0.85);
    const score = 1 / (1 + normD * normD * normD * normD);
    rawWeights.push({ biome: b, score, dist: d });
    sum += score;
    if (score > bestScore) {
      bestScore = score;
      best = b;
    }
  }
  const outerFade = smooth(INNER_RING_EDGE - 2, INNER_RING_EDGE + 14, edge);
  const weights = rawWeights.map((w) => ({
    biome: w.biome,
    w: (sum > 1e-6 ? w.score / sum : 0) * outerFade,
  }));
  return { biome: best, weight: outerFade, weights };
}

export function atmosphereAt(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge < INNER_RING_EDGE - 2) {
    return {
      fog: [...DEFAULT_ATMOSPHERE.fog],
      sky: [...DEFAULT_ATMOSPHERE.sky],
    };
  }
  const { weight, weights } = outerBiomeInfluence(x, z);
  let fr = DEFAULT_ATMOSPHERE.fog[0] * (1 - weight);
  let fg = DEFAULT_ATMOSPHERE.fog[1] * (1 - weight);
  let fb = DEFAULT_ATMOSPHERE.fog[2] * (1 - weight);
  let sr = DEFAULT_ATMOSPHERE.sky[0] * (1 - weight);
  let sg = DEFAULT_ATMOSPHERE.sky[1] * (1 - weight);
  let sb = DEFAULT_ATMOSPHERE.sky[2] * (1 - weight);
  for (const { biome, w } of weights) {
    if (w <= 0.0001) continue;
    const atmo = biome.atmosphere || DEFAULT_ATMOSPHERE;
    fr += atmo.fog[0] * w;
    fg += atmo.fog[1] * w;
    fb += atmo.fog[2] * w;
    sr += atmo.sky[0] * w;
    sg += atmo.sky[1] * w;
    sb += atmo.sky[2] * w;
  }
  return { fog: [fr, fg, fb], sky: [sr, sg, sb] };
}
