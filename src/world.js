import {valeHome} from './vale-layout.js?v=vale10';
import { createCuttablePillars } from './cuttable-pillars.js?v=terra12';
import { createBushes } from './bushes.js?v=terra11';
import { branch, ellipsoid } from './scenery.js';
import { PI, TAU, clamp, color, createRng, mix } from './math.js';
import { blank, crystal, discRing, ellipsoid as sphere, triCols, vertex } from './gl.js';

import { makeValeHeight } from './vale-terrain.js';
import { valeGround, VALE_WORLD_LIMIT } from './vale-game-world.js?v=vale10';
import { createOverworld, EXPLORE_LIMIT, getAllShelters, getOuterBiomes, outerHeight, outerTrail } from './overworld.js?v=vale10';

export const isValeMap = typeof location !== 'undefined';
export const WORLD_LIMIT = isValeMap ? VALE_WORLD_LIMIT : EXPLORE_LIMIT;

const home=(x,z)=>isValeMap?valeHome(x,z):{x,z};
export const ALTAR_POS = { ...home(3.1,1.7), radius: 1.05, interactDist: 2.9 };
export const ELDER_POS = { ...home(-2.4,2.4), radius: 0.55, interactDist: 3.0 };
export const PORTAL_POS = { ...home(0,-13), radius: 1.65 };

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

export function originalHeight(x, z) {
  return 0.10 * Math.sin(x * 0.42) * Math.sin(z * 0.38) + 0.04 * Math.cos(z * 0.68 + x * 0.22) + outerHeight(x,z);
}


const valeHeight = makeValeHeight(originalHeight,getOuterBiomes(),getAllShelters());
export const H = isValeMap ? valeGround : valeHeight;

export function pathDist(x, z) {
  return Math.min(Math.abs(x - 1.3 * Math.sin(z * 0.22)), Math.abs(Math.hypot(x, z) - 9.2));
}

export function createWorld(renderer) {
  const { rnd } = createRng(832);
  const obstacles = [];
  const bushes = createBushes(renderer,H);
  const cuttablePillars = createCuttablePillars(renderer,H);
  function cutProp(x,y,z,r,height,build){
    return cuttablePillars.add(x,y,z,r,height,()=>{
      const data=blank();data.scenery=true;build(data);return {data};
    });
  }
  const withCutId=(obstacle,id)=>Object.defineProperty(obstacle,'cutId',{value:id});
  const shadows = [];
  const platforms = [];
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
    // Give the shell real debris while keeping the quest's usable foothold.
    cutProp(x,baseY,z,r*1.08,height+.07,data=>{
      branch(data,[x,baseY-.1,z],[x,topY-.12,z],r*1.06,r*.96,hex,14);
      ellipsoid(data,x,topY-.08,z,r*1.03,.14,r*1.03,'c4b393',0,14,6,.02);
    });
    // A low-profile fixed ledge, hidden inside the intact shell; its top
    // stays at the same height when the decorative clay breaks away.
    ellipsoid(world,x,topY-.037,z,r*.9,.037,r*.9,'a7a2ba',0,14,6);
    shadows.push([x,z,r*1.25]);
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
    const b=blank();b.scenery=true;
    branch(b, [px, py, pz], [px, py + 2.35, pz], 0.56, 0.44, '968478', 10);
    ellipsoid(b, px, py + 2.4, pz, 0.54, 0.22, 0.54, 'b6987e', 0, 10, 6, 0.03);
    crystal(b, px, py + 2.55, pz, 0.16, 'd89262');
    const id=cuttablePillars.add(px,py,pz,.56,3.0,()=>({data:b}));
    obstacles.push(withCutId([px,pz,0.56,'pillar'],id));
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
    shadows.push([x, z, k * 1.2]);
    const lean = rnd(-0.35, 0.35) * k;
    const canopyY=Array.from({length:5},()=>rnd(-0.15,0.25)*k);
    const id=cuttablePillars.add(x,y,z,k*.43,k*3.82,()=>{
    const data=blank();data.scenery=true;
    branch(data, [x, y, z], [x + lean, y + 2.15 * k, z], 0.36 * k, 0.2 * k, '754138');
    ellipsoid(data, x, y + 0.17 * k, z, 0.53 * k, 0.28 * k, 0.5 * k, '886347');
    for (let j=0;j<4;j++) {
      const t=j*TAU/4+lean;
      branch(data,[x,y+.64*k,z],[x+.68*k*Math.cos(t),y-.05*k,z+.68*k*Math.sin(t)],.17*k,.045*k,'754138',6);
    }
    const cols = ['256853', '408653', '79a744', 'bad65f'];
    for (let j = 0; j < 5; j++) {
      const ang = (j * TAU) / 5;
      const cx = x + Math.cos(ang) * 0.58 * k + lean;
      const cz = z + Math.sin(ang) * 0.58 * k;
      ellipsoid(data, cx, y + 2.15 * k + canopyY[j], cz, 0.86 * k, 0.72 * k, 0.83 * k, cols[j % 4], ang);
    }
    ellipsoid(data, x + lean, y + 2.85 * k, z, 0.92 * k, 0.85 * k, 0.89 * k, '96c84e');
    for (let j = 0; j < 3; j++) {
      const a = (j * TAU) / 3;
      branch(
        data,
        [x, y + 1.0 * k, z],
        [x + Math.cos(a) * 0.72 * k, y + 1.97 * k, z + Math.sin(a) * 0.72 * k],
        0.15 * k,
        0.065 * k,
        '754138'
      );
    }
    return {data};
    });
    obstacles.push(Object.defineProperty([x,z,k*.43,'tree'],'cutId',{value:id}));
  }

  function mushroom(x,z,k,hex) {
    const y=H(x,z);
    cutProp(x,y,z,.57*k,1.12*k,data=>{
      ellipsoid(data,x,y+.38*k,z,.19*k,.45*k,.19*k,'e4cba0');
      ellipsoid(data,x,y+.82*k,z,.55*k,.29*k,.52*k,hex,0,14,8);
      for(let j=0;j<5;j++){
        const a=j*TAU/5,rr=.29*k;
        ellipsoid(data,x+Math.cos(a)*rr,y+1.055*k,z+Math.sin(a)*rr,
          .085*k,.053*k,.08*k,'ffe3b6',a,8,5);
      }
    });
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
      const yaw=rnd(0,TAU);
      const stone=data=>ellipsoid(data,x,y+k*.31,z,k,k*.55,k*.70,'969b82',yaw);
      const id=cutProp(x,y,z,k,k*.88,stone);
      if(k>.48)obstacles.push(withCutId([x,z,k*.75,'rock'],id));
    } else {
      const strokes=[rnd(.18,.34),rnd(.18,.34),rnd(.18,.34)]; // Preserve original scene RNG order.
      bushes.add(x,z,.49+(strokes[0]+strokes[1]+strokes[2])/3);
    }
  }

  // Entrance rolled clay stones around spawn
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36;
    const x = 3.1 * Math.cos(a);
    const z = 3.1 * Math.sin(a);
    if (Math.abs(x) < 1.4 || Math.hypot(x - ALTAR_POS.x, z - ALTAR_POS.z) < 1.6) continue;
    const y=H(x,z);
    cutProp(x,y,z,.23,.22,data=>ellipsoid(data,x,y+.08,z,.22,.14,.19,'d2b98c',a,8,5));
  }

  // Ancient Portal at z = -13
  const pz = PORTAL_POS.z;
  for (let j = 0; j < 13; j++) {
    const a = (j * PI) / 12;
    const x = Math.cos(a) * 1.75;
    const y = 0.5 + Math.sin(a) * 1.95;
    cutProp(x,y-.36,pz,.55,.72,data=>
      ellipsoid(data,x,y,pz,.38,.36,.52,['9186a3','aa9ab3','807b95'][j%3],0,12,8));
  }
  for (const side of [-1, 1]) {
    const footX=side*1.75;
    const id=cutProp(footX,-.08,pz,.58,.92,data=>{
      for(let j=0;j<2;j++)
        ellipsoid(data,footX,.2+j*.36,pz,.5,.28,.55,'988b9e');
    });
    obstacles.push(withCutId([footX,pz,.52,'portal'],id));
    const x=side*2.35,z=pz+.65,y=.03;
    cutProp(x,y,z,.26,.728,data=>crystal(data,x,y,z,.26,'b28bdf'));
  }
  cutProp(0,-.10,pz,1.08,.24,data=>ellipsoid(data,0,.02,pz,1.05,.12,.85,'a99ab6'));
  for (let j = 0; j < 7; j++) {
    const a = (j * TAU) / 7;
    const cx = Math.cos(a) * 3.5;
    const cz = pz + Math.sin(a) * 2.6;
    const y=H(cx,cz);
    cutProp(cx,y,cz,.15,.42,data=>crystal(data,cx,y,cz,.15,'b39cd8'));
  }

  // Replace freestanding decorative green volumes, not the terrain underneath.
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24;
    const x = 21.2 * Math.cos(a);
    const z = 21.2 * Math.sin(a);
    const sx=rnd(2.2,3.8), sy=rnd(1.2,2.8), sz=rnd(2.1,3.2); // Preserve scene RNG.
    if (outerTrail(x,z)<3.9) continue;
    if (z < -17.8 && Math.abs(x) < 11) {
      const side=Math.sign(x);
      for (const [dx,dz,k] of [[0,0,2.6],[1.45,-.65,1.9],[.8,1.35,1.65]]) {
        const bx=x+side*dx,bz=z+dz;
        if (outerTrail(bx,bz)>2.15) bushes.add(bx,bz,k,'meadow');
      }
      continue;
    }
    bushes.add(x,z,Math.min(2.65,1.13+sy*.47),'meadow');
    const bx=x-Math.sin(a)*sx*.53,bz=z+Math.cos(a)*sz*.53;
    if(outerTrail(bx,bz)>2.15) bushes.add(bx,bz,1.12+sz*.15,'meadow');
  }

  const sceneMesh = renderer.mesh(world);
  const overworld=createOverworld(renderer,H,obstacles,(x,z,k,palette)=>bushes.add(x,z,k,palette),cuttablePillars);
  // North's sculpted meshes replace the outer-post/rock placeholder visuals;
  // pair the remaining placeholder colliders with the actual sculpt IDs.
  for(const [x,z,kind] of [[-8,-31,'outer-rock'],[-4.4,-27.2,'outer-post'],[4.4,-27.2,'outer-post']]){
    const target=cuttablePillars.targets.find(v=>v.x===x&&v.z===z);
    const collider=obstacles.find(o=>o[0]===x&&o[1]===z&&o[3]===kind);
    if(target&&collider&&collider.cutId===undefined)withCutId(collider,target.id);
  }
  // These border the stone approach, outside the fight and without adding colliders.
  for(const [x,z,k] of [[-1.77,-21.17,1.14],[1.89,-21.34,.97],[-3.61,-22.19,.81],[3.73,-23.03,.86],
    [-5.5,-24.17,.96],[5.55,-24.48,.82],[-1.55,3.3,.92],[-2.28,3.86,.70]])
    bushes.add(x,z,k,'meadow');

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
      if (o.cutId!==undefined && cuttablePillars.active(o.cutId)) continue;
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
    sceneMesh,
    overworld,
    bushes,
    cuttablePillars,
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
