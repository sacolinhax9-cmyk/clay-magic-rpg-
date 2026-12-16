import { trailMargins } from './trail-art.js';
import { decoratePost } from './inner-monuments.js';
import { createNorth } from './north.js?v=terra12';
import { branch, ellipsoid } from './scenery.js';
import { blank, crystal, tri, triCols } from './gl.js';
import { color, createRng, identity, mix, smooth, TAU } from './math.js';
import {
  BIOME_DEFS,
  CORE_EDGE,
  EXPLORE_LIMIT,
  INNER_RING_EDGE,
  REGIONS,
  atmosphereAt,
  getAllKilns,
  getAllShelters,
  getOuterBiomes,
  outerBiomeInfluence,
  registerBiome,
} from './biomes.js?v=terra12';

export {
  BIOME_DEFS,
  CORE_EDGE,
  EXPLORE_LIMIT,
  INNER_RING_EDGE,
  REGIONS,
  atmosphereAt,
  getAllKilns,
  getAllShelters,
  getOuterBiomes,
  registerBiome,
};

export const ARENA_XP = 100;

const INNER_TRAILS = [
  [[0, -18], [0, -23], [0, -27]],
  [
    [7.4, -17], [14, -19], [21, -19], [26, -13], [26.4, -4.5], [27, 6], [22, 13], [14, 21],
    [2, 27], [-10, 26], [-20, 19], [-26, 13], [-26.5, 5], [-28, -8], [-22, -19], [-13, -23],
    [0, -27], [12, -24], [21, -19],
  ],
  [[16, -4.5], [21, -4.5], [26.4, -4.5]],
  [[-17, 5], [-21, 6], [-26.5, 5]],
  [[0, 18], [0.3, 22], [2, 27]],
];

export function getAllTrails() {
  const all = [...INNER_TRAILS];
  for (const b of BIOME_DEFS) {
    if (Array.isArray(b.trails)) all.push(...b.trails);
  }
  return all;
}

export const TRAILS = getAllTrails();

function segment(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lenSq = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / lenSq));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

export function outerTrail(x, z) {
  let d = Infinity;
  for (const t of INNER_TRAILS) {
    for (let i = 1; i < t.length; i++) d = Math.min(d, segment(x, z, t[i - 1], t[i]));
  }
  for (const b of BIOME_DEFS) {
    if (!Array.isArray(b.trails)) continue;
    for (const t of b.trails) {
      for (let i = 1; i < t.length; i++) d = Math.min(d, segment(x, z, t[i - 1], t[i]));
    }
  }
  return d;
}

export function regionAt(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge < 19.5) return REGIONS.core;
  if (edge <= INNER_RING_EDGE) {
    if (z < -21 && Math.abs(x) < 12) return REGIONS.arena;
    if (x >= 20) return REGIONS.ruins;
    if (x <= -20) return REGIONS.woods;
    if (z >= 19.5) return REGIONS.ridge;
    return z < 0 ? REGIONS.arena : REGIONS.ridge;
  }
  // Outer biomes: pick closest normalized domain
  let best = BIOME_DEFS[0] || REGIONS.woods;
  let bestScore = Infinity;
  for (const b of BIOME_DEFS) {
    const score = Math.hypot(x - b.x, z - b.z) / (b.domainRadius || 34);
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best;
}

function hill(x, z, a, b, rx, rz, height) {
  return height * Math.exp(-(((x - a) / rx) ** 2 + ((z - b) / rz) ** 2));
}

function innerRingHeight(x, z, far) {
  const reveal = smooth(CORE_EDGE, 24.5, far);
  const arena = Math.hypot(x, z + 27);
  const land =
    hill(x, z, 2, 29, 10, 7, 2.65) +
    hill(x, z, -32, -20, 8, 10, 2.6) +
    hill(x, z, 29, -20, 8, 9, 2.45) -
    hill(x, z, 28, 12, 5, 8, 0.65) +
    0.22 * Math.sin(x * 0.29 + z * 0.15) * Math.cos(z * 0.24);
  const apron = 0.18 + Math.max(0, Math.min(far, 34) - 30) * 0.03;
  return reveal * mix(apron, land, smooth(4.8, 8.2, arena));
}

export function outerHeight(x, z) {
  const far = Math.max(Math.abs(x), Math.abs(z));
  if (far <= CORE_EDGE) return 0;
  const inner = innerRingHeight(x, z, far);
  if (far <= INNER_RING_EDGE - 2) return inner;

  const { weight, weights } = outerBiomeInfluence(x, z);
  let biomeH = 0;
  for (const { biome, w } of weights) {
    if (w <= 0.0001) continue;
    biomeH += biome.height(x, z) * w;
  }
  return inner * (1 - weight) + biomeH;
}

const grass = color('62a653');

export function createOverworld(renderer, H, obstacles, addBush, cuttablePillars) {
  const north = createNorth(renderer,H,cuttablePillars);
  const chunks = new Map();
  const horizons = [];
  const rng = createRng(29913);
  const CHUNK_SIZE = 28;
  const outerStep = 2.0;
  const worldSpan = Math.ceil((EXPLORE_LIMIT + 16) / outerStep) * outerStep;

  const chunk = (x, z) => {
    const i = Math.floor((x + worldSpan) / CHUNK_SIZE);
    const j = Math.floor((z + worldSpan) / CHUNK_SIZE);
    const key = i + ':' + j;
    if (!chunks.has(key)) {
      chunks.set(key, {
        b: { ...blank(), scenery: true },
        x: (i + 0.5) * CHUNK_SIZE - worldSpan,
        z: (j + 0.5) * CHUNK_SIZE - worldSpan,
      });
    }
    return chunks.get(key).b;
  };

  const innerPalettes = {
    arena: color('9a9676'),
    ruins: color('806ca0'),
    woods: color('44915e'),
    ridge: color('c1ad54'),
    core: color('62a653'),
  };
  const biomeColors = new Map();
  for (const b of BIOME_DEFS) {
    biomeColors.set(b.id, {
      ground: color(b.palette.ground),
      groundAlt: color(b.palette.groundAlt || b.palette.ground),
      trail: color(b.palette.trail || 'e6ad70'),
    });
  }
  const clayRoad = color('e6ad70');
  const creekCol = color('779d9b');

  function sampleTerrainColor(mx, mz, jitter = 1) {
    const edge = Math.max(Math.abs(mx), Math.abs(mz));
    const d = outerTrail(mx, mz);
    const v = jitter;

    if (edge <= INNER_RING_EDGE) {
      const land = regionAt(mx, mz);
      const id = land.id || 'woods';
      const soil = innerPalettes[id] || innerPalettes.woods;
      const water =
        mx > 22 && mz > 7 && mz < 19
          ? 0.9 * smooth(3.0, 0.7, Math.abs(mx - 27 - 1.2 * Math.sin(mz * 0.6)))
          : 0;
      const road = Math.max(1 - smooth(0.8, 2.2, d), 1 - smooth(4.1, 5.3, Math.hypot(mx, mz + 27)));
      return [0, 1, 2].map(
        (k) => v * mix(mix(mix(grass[k], soil[k], smooth(20.25, 23.5, edge)), creekCol[k], water), clayRoad[k], road)
      );
    }

    // Outer Biomes: smoothly blended ground + surface accents (lava, mud pools, kintsugi, cracks) + roads
    const { biome: dom, weight, weights } = outerBiomeInfluence(mx, mz);
    const innerBase = innerPalettes.woods;
    const soil = [innerBase[0] * (1 - weight), innerBase[1] * (1 - weight), innerBase[2] * (1 - weight)];
    const trailCol = [clayRoad[0] * (1 - weight), clayRoad[1] * (1 - weight), clayRoad[2] * (1 - weight)];
    const altNoise = 0.5 + 0.5 * Math.sin(mx * 0.14 + mz * 0.11);

    for (const { biome, w } of weights) {
      if (w <= 0.0001) continue;
      const pal = biomeColors.get(biome.id);
      if (!pal) continue;
      for (let k = 0; k < 3; k++) {
        soil[k] += mix(pal.ground[k], pal.groundAlt[k], altNoise * 0.55) * w;
        trailCol[k] += pal.trail[k] * w;
      }
    }

    // Optional biome surface feature (lava rivers, turquoise mud pools, kintsugi gold seams, desert cracks)
    if (dom && dom.surface) {
      const surf = dom.surface(mx, mz, rng);
      if (surf && surf.blend > 0) {
        const sc = color(surf.hex);
        const bAmt = surf.blend * weight;
        for (let k = 0; k < 3; k++) soil[k] = mix(soil[k], sc[k], bAmt);
      }
    }

    // Road & boss arena clearing blend
    let arenaClear = 0;
    for (const b of BIOME_DEFS) {
      const ad = Math.hypot(mx - b.x, mz - b.z);
      const ar = b.r || 8.5;
      arenaClear = Math.max(arenaClear, 1 - smooth(ar - 1.2, ar + 1.0, ad));
    }
    const road = Math.max(1 - smooth(0.95, 2.5, d), arenaClear * 0.43);
    return [0, 1, 2].map((k) => v * mix(soil[k], trailCol[k], road));
  }

  // Deterministic subtle clay grain variation per vertex coordinate (seamless across adjacent quads)
  const colors = new Map();
  const vertexCol = (vx, vz) => {
    const key = vx + ':' + vz;
    if (colors.has(key)) return colors.get(key);
    const grain = 0.97 + 0.06 * (0.5 + 0.5 * Math.sin(vx * 1.7 + vz * 2.3));
    const paint = sampleTerrainColor(vx, vz, grain);
    colors.set(key, paint);
    return paint;
  };

  // 1. Inner-ring high-res clay terrain ([-36, +36] @ 1.5m step, skipping core [-20.25, +20.25])
  const INNER_SPAN = 36.0;
  const innerCount = Math.round((INNER_SPAN * 2) / 1.5);
  for (let i = 0; i < innerCount; i++) {
    for (let j = 0; j < innerCount; j++) {
      const x = -INNER_SPAN + i * 1.5;
      const z = -INNER_SPAN + j * 1.5;
      const mx = x + 0.75;
      const mz = z + 0.75;
      if (Math.max(Math.abs(mx), Math.abs(mz)) < CORE_EDGE) continue;
      const cp = vertexCol(x, z);
      const cq = vertexCol(x + 1.5, z);
      const cr = vertexCol(x + 1.5, z + 1.5);
      const cs = vertexCol(x, z + 1.5);
      const p = [x, H(x, z), z];
      const q = [x + 1.5, H(x + 1.5, z), z];
      const r = [x + 1.5, H(x + 1.5, z + 1.5), z + 1.5];
      const s = [x, H(x, z + 1.5), z + 1.5];
      const b = chunk(mx, mz);
      triCols(b, p, s, q, cp, cs, cq);
      triCols(b, q, s, r, cq, cs, cr);
    }
  }

  // 2. Outer multi-biome terrain ([-worldSpan, +worldSpan] @ 2.0m step, smooth per-vertex clay gradients)
  const outerCount = Math.round((worldSpan * 2) / outerStep);
  for (let i = 0; i < outerCount; i++) {
    for (let j = 0; j < outerCount; j++) {
      const x = -worldSpan + i * outerStep;
      const z = -worldSpan + j * outerStep;
      const mx = x + outerStep * 0.5;
      const mz = z + outerStep * 0.5;
      if (Math.max(Math.abs(mx), Math.abs(mz)) < INNER_SPAN) continue;
      const cp = vertexCol(x, z);
      const cq = vertexCol(x + outerStep, z);
      const cr = vertexCol(x + outerStep, z + outerStep);
      const cs = vertexCol(x, z + outerStep);
      const p = [x, H(x, z), z];
      const q = [x + outerStep, H(x + outerStep, z), z];
      const r = [x + outerStep, H(x + outerStep, z + outerStep), z + outerStep];
      const s = [x, H(x, z + outerStep), z + outerStep];
      const b = chunk(mx, mz);
      triCols(b, p, s, q, cp, cs, cq);
      triCols(b, q, s, r, cq, cs, cr);
    }
  }

  colors.clear();

  function rock(x, z, k = 0.8, hex = '9c927b', block = false) {
    const y = H(x, z);
    const yaw = rng.rnd(0, TAU);
    const hidden=x===-8&&z===-31;
    const build=b=>ellipsoid(b,x,y+.32*k,z,k,.55*k,.66*k,hex,yaw,8,5);
    if(cuttablePillars&&!hidden){
      const id=cuttablePillars.add(x,y,z,k*.74,k*.9,()=>{
        const data=blank();data.scenery=true;build(data);return {data};
      });
      if(block)obstacles.push(Object.defineProperty([x,z,k*.74,'outer-rock'],'cutId',{value:id}));
    }else{
      if(!hidden)build(chunk(x,z));
      if(block)obstacles.push([x,z,k*.74,'outer-rock']);
    }
  }

  function post(x, z, size, hex) {
    const collider=[x,z,.33,'outer-post'];
    obstacles.push(collider);
    if (Math.abs(x) === 4.4 && z === -27.2) return;
    const y=H(x,z);
    const build=b=>{
      if(decoratePost(b,x,y,z,size,hex)) return;
      for(const t of [.12,.82])ellipsoid(b,x,y+t*size,z,.39,.1,.39,t<.5?'746173':hex,0,8,4);
      branch(b,[x,y,z],[x,y+size,z],.35,.26,'a49986',8);
      ellipsoid(b,x,y+size,z,.45,.16,.45,'c4b29b',0,8,5);
      crystal(b,x,y+size+.09,z,.33,hex);
    };
    if(cuttablePillars){
      const id=cuttablePillars.add(x,y,z,.45,size+1.02,()=>{
        const data=blank();data.scenery=true;build(data);return {data};
      });
      Object.defineProperty(collider,'cutId',{value:id});
    }else build(chunk(x,z));
  }

  // 3. Inner-ring props (preserved from Beta 0.36)
  for (let i = 0; i < 125; i++) {
    const x = rng.rnd(-34.5, 34.5);
    const z = rng.rnd(-34.5, 34.5);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge < 21.4 || outerTrail(x, z) < 2.25 || Math.hypot(x, z + 27) < 5.6) continue;
    const b = chunk(x, z);
    const y = H(x, z);
    const k = rng.rnd(0.65, 1.32);
    const region = regionAt(x, z);
    if (region === REGIONS.woods && i % 3 !== 0) {
      const build=b=>{
      branch(b, [x, y, z], [x + 0.1, y + 2.15 * k, z], 0.26 * k, 0.12 * k, '896449', 7);
      for (let l = 0; l < 3; l++) {
        const a = (l * TAU) / 3;
        ellipsoid(
          b,
          x + Math.sin(a) * 0.61 * k,
          y + (2.35 + l * 0.14) * k,
          z + Math.cos(a) * 0.63 * k,
          0.94 * k,
          0.83 * k,
          0.94 * k,
          ['317766', '599e59', '9cc85a'][l],
          a,
          9,
          6
        );
      }
      };
      if(cuttablePillars){
        const id=cuttablePillars.add(x,y,z,k*.28,k*3.58,()=>{
          const data=blank();data.scenery=true;build(data);return {data};
        });
        obstacles.push(Object.defineProperty([x,z,k*.28,'outer-tree'],'cutId',{value:id}));
      }else{
        build(b);
        obstacles.push([x,z,k*.28,'outer-tree']);
      }
    } else if (region === REGIONS.ridge && i % 3 !== 0) {
      const build=b=>{
        ellipsoid(b, x, y + 0.43 * k, z, 0.18 * k, 0.49 * k, 0.19 * k, 'f1d7ae', 0, 8, 5);
        ellipsoid(b, x, y + 0.94 * k, z, 0.66 * k, 0.26 * k, 0.64 * k, i % 2 ? 'c57854' : 'b585be', 0, 12, 6);
        for (let n = 0; n < 4; n++) {
          const a = (n * TAU) / 4;
          ellipsoid(b, x + Math.cos(a) * 0.33 * k, y + 1.15 * k, z + Math.sin(a) * 0.33 * k, 0.09 * k, 0.045 * k, 0.09 * k, 'ffdf9c', a, 6, 4);
        }
      };
      if(cuttablePillars)cuttablePillars.add(x,y,z,.68*k,1.23*k,()=>{
        const data=blank();data.scenery=true;build(data);return {data};
      });
      else build(b);
    } else {
      rock(x, z, k * 0.76, region === REGIONS.ruins ? 'a89ab2' : 'a59c84', i % 4 === 0);
    }
  }

  for (const [x, z, k, h] of [
    [24.1, -8, 2.9, 'bb96f0'], [28.5, -7.8, 3.5, 'b99bf0'], [29.8, -3, 2.5, 'ab87d5'], [26.8, -0.5, 2.4, 'd1aff9'],
    [-24.1, 2.6, 1.7, 'a6d292'], [-23.8, 8.5, 1.7, 'a6d292'], [-2.2, -24, 2.9, 'e6a867'], [2.2, -24, 2.9, 'e6a867'],
    [-4.4, -27.2, 1.8, 'e6aa64'], [4.4, -27.2, 1.8, 'e6aa64'], [1.8, 28.4, 3.7, 'ffc994'], [-1.8, 27.3, 1.6, 'f2c391'],
  ]) {
    post(x, z, k, h);
  }
  for (const [x, z, k] of [
    [-8, -31, 2.7], [8, -32, 2.9], [-6, -33, 2], [5, -34, 2.6], [29, -10, 1.7], [31, -6, 1.6],
  ]) {
    rock(x, z, k, 'a29489', true);
  }

  // 4. Outer Biome Landmarks, Fast-Travel Kilns & Boss Arena Rings (declarative per biome!)
  const landmarkCtx = { chunk, H, obstacles, rng, addBush, cuttablePillars };
  for (const biome of BIOME_DEFS) {
    if (typeof biome.buildLandmarks === 'function') {
      const horizon = {...blank(), scenery:true};
      biome.buildLandmarks({...landmarkCtx,horizon});
      if(horizon.p.length) horizons.push({b:horizon,x:biome.x,z:biome.z,landmark:true});
    }
  }

  // 5. Outer Biome Scatter Props (skip roads, kilns, shelters, and boss arena interiors)
  const scatterBound = EXPLORE_LIMIT - 6;
  for (let i = 0; i < 960; i++) {
    const x = rng.rnd(-scatterBound, scatterBound);
    const z = rng.rnd(-scatterBound, scatterBound);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge < INNER_SPAN + 1.5) continue;
    if (outerTrail(x, z) < 3.4) continue;

    let blockedByFeature = false;
    for (const b of BIOME_DEFS) {
      if (Math.hypot(x - b.x, z - b.z) < (b.r || 10.5) + 3.4) {
        blockedByFeature = true;
        break;
      }
      if (b.kiln && Math.hypot(x - b.kiln.x, z - b.kiln.z) < 4.8) {
        blockedByFeature = true;
        break;
      }
      if (b.climate?.shelters) {
        for (const s of b.climate.shelters) {
          if (Math.hypot(x - s.x, z - s.z) < 4.5) {
            blockedByFeature = true;
            break;
          }
        }
        if (blockedByFeature) break;
      }
    }
    if (blockedByFeature) continue;

    const biome = regionAt(x, z);
    if (!biome || typeof biome.scatterProp !== 'function') continue;
    biome.scatterProp({
      b: chunk(x, z),
      x,
      z,
      y: H(x, z),
      k: rng.rnd(0.7, 1.45),
      i,
      obstacles,
      rng,
      addBush,
      cuttablePillars,
    });
  }

  trailMargins(getAllTrails(),chunk,H,regionAt,REGIONS);

  // 6. Original engraved Arena do Golem ring (Beta 0.36)
  const ring = blank();
  ring.scenery = true;
  for (let i = 0; i < 60; i++) {
    const a = (i * TAU) / 60;
    const b = ((i + 1) * TAU) / 60;
    const at = (t, r) => {
      const px = Math.sin(t) * r;
      const pz = -27 + Math.cos(t) * r;
      return [px, H(px, pz) + 0.035, pz];
    };
    const c = color(i % 5 ? '905537' : 'ffda86');
    const p = at(a, 4.67);
    const q = at(a, 4.87);
    const r = at(b, 4.87);
    const s = at(b, 4.67);
    tri(ring, p, s, q, c);
    tri(ring, q, s, r, c);
  }
  const ringMesh = renderer.mesh(ring);

  // Keep remote chunks packed on CPU until the existing view test admits them.
  const baked = [...chunks.values(), ...horizons].map(({ b, x, z, landmark }) => {
    for (const key of ['p', 'n', 'c', 'uv']) b[key] = new Float32Array(b[key]);
    return { data: b, count: b.p.length / 3, mesh: null, x, z, landmark };
  });
  chunks.clear();

  let viewFx = 0;
  let viewFz = 0;
  let hasViewDir = false;

  return {
    setViewDir(fx, fz) {
      viewFx = fx;
      viewFz = fz;
      hasViewDir = true;
    },
    draw(x, z) {
      north.draw(x,z);
      if (Math.hypot(x, z + 27) < 36) renderer.draw(ringMesh, identity, {});
      // Each skyline spans a whole region. Only skip it when completely
      // behind the viewer. Nearby terrain retains its original range.
      const maxR2 = 76 * 76;
      for (const c of baked) {
        const dx = c.x - x;
        const dz = c.z - z;
        const d2 = dx * dx + dz * dz;
        if (!c.landmark && d2 > maxR2) continue;
        // Frustum cull chunks well behind the camera (chunk half-diagonal ~20m)
        if (hasViewDir && d2 > 26 * 26 && dx * viewFx + dz * viewFz < (c.landmark ? -105 : -24)) continue;
        if (!c.mesh) {
          c.mesh = renderer.mesh(c.data);
          c.data = null;
        }
        renderer.draw(c.mesh, identity, {});
      }
    },
    chunkCount: baked.length,
    vertexCount:
      baked.reduce((sum, c) => sum + c.count, (ringMesh.count || 0)),
  };
}
