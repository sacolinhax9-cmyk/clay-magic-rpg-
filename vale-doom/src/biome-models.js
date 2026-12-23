import { blank, branch, crystal, ellipsoid } from './gl.js?v=vale-vivo2-fix1';
import { PI, TAU } from './math.js';

/**
 * 10 bespoke, handcrafted stop-motion clay articulated 3D rigs for the 5 outer biomes:
 *  - Pântano dos Esporos:  ourico (Ouriço de Barro), matriarca (Matriarca Micélio)
 *  - Deserto de Terracota: xama (Xamã Caveira), escriba (Arqui-Escriba do Vazio)
 *  - Picos de Porcelana:   porcelana (Esculpido de Porcelana), imperatriz (Imperatriz de Porcelana)
 *  - Cratera da Fornalha:  fundido (Bruto Fundido), fornalha (Senhor da Fornalha / Titã de Obsidiana)
 *  - Abismo do Molde:      sombra (Eco Sem Forma), artesao (O Primeiro Artesão)
 *
 * Every rig follows the exact `{ texture: null, list: [{ name, pivot, mesh }] }`
 * contract consumed by `drawArticulatedEnemy()` in `src/enemy_anim.js`, so every
 * creature gets full walk/lunge/cast/recoil/death/Rachadura animations automatically.
 */

function makeRig(renderer, partsDef) {
  const list = [];
  for (const def of partsDef) {
    const b = blank();
    def.build(b);
    list.push({
      name: def.name,
      pivot: def.pivot,
      mesh: renderer.mesh(b),
    });
  }
  return { texture: null, list };
}

function addClayHand(b, ox, oy, oz, scale, flip = 1, hex = '8a7284', glowHex = 'ffcf68') {
  ellipsoid(b, ox, oy, oz, 0.16 * scale, 0.14 * scale, 0.08 * scale, hex, 0, 9, 6);
  // Glowing sculpted energy seam on palm
  ellipsoid(b, ox, oy, oz + 0.055 * scale, 0.06 * scale, 0.06 * scale, 0.04 * scale, glowHex, 0, 6, 4);
  const fingers = [
    [-0.14 * flip, -0.02, 0.02, -0.22 * flip, 0.12, 0.08, 0.036],
    [-0.09 * flip, 0.11, 0.01, -0.11 * flip, 0.28, 0.07, 0.033],
    [-0.02 * flip, 0.13, 0.01, -0.02 * flip, 0.32, 0.08, 0.035],
    [0.05 * flip, 0.12, 0.01, 0.07 * flip, 0.28, 0.07, 0.033],
    [0.11 * flip, 0.09, 0.02, 0.15 * flip, 0.22, 0.06, 0.028],
  ];
  for (const [bx, by, bz, tx, ty, tz, r] of fingers) {
    const mx = (bx + tx) * 0.5;
    const my = (by + ty) * 0.52 + 0.02;
    const mz = (bz + tz) * 0.45;
    branch(b, [ox + bx * scale, oy + by * scale, oz + bz * scale], [ox + mx * scale, oy + my * scale, oz + mz * scale], r * scale, r * 0.82 * scale, hex, 6);
    branch(b, [ox + mx * scale, oy + my * scale, oz + mz * scale], [ox + tx * scale, oy + ty * scale, oz + tz * scale], r * 0.8 * scale, r * 0.55 * scale, hex, 6);
  }
}

export function createBiomeEnemyModels(renderer, ready = {}) {
  const models = {};

  // ---- 1. OURIÇO DE BARRO (Spore Swamp — direct from reference miniature!) ----
  models.ourico = makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.42, 0],
      build(b) {
        // Round purple-brown clay urchin body
        ellipsoid(b, 0, 0, 0, 0.34, 0.32, 0.34, '6b5163', 0, 14, 10, 0.05);
        // 16 sculpted clay spikes radiating around the body
        const spikes = [
          [0, 1, 0], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7],
          [0.95, 0.15, 0.2], [-0.95, 0.15, 0.2], [0.9, 0.1, -0.4], [-0.9, 0.1, -0.4],
          [0.5, 0.25, -0.85], [-0.5, 0.25, -0.85], [0, -0.1, -0.98],
          [0.65, -0.25, 0.65], [-0.65, -0.25, 0.65], [0.55, 0.6, 0.55], [-0.55, 0.6, 0.55],
        ];
        for (const [dx, dy, dz] of spikes) {
          const l = Math.hypot(dx, dy, dz) || 1;
          const nx = dx / l, ny = dy / l, nz = dz / l;
          branch(b, [nx * 0.26, ny * 0.24, nz * 0.26], [nx * 0.52, ny * 0.49, nz * 0.52], 0.075, 0.012, '88697c', 6);
        }
      },
    },
    {
      name: 'head',
      pivot: [0, 0.44, 0.26],
      build(b) {
        // Angry furrowed clay brows + bright glowing amber-yellow eyes
        ellipsoid(b, -0.11, 0.02, 0.06, 0.065, 0.055, 0.04, 'ffe24d', 0, 8, 6);
        ellipsoid(b, 0.11, 0.02, 0.06, 0.065, 0.055, 0.04, 'ffe24d', 0, 8, 6);
        branch(b, [-0.18, 0.1, 0.07], [-0.03, 0.05, 0.09], 0.034, 0.028, '584051', 6);
        branch(b, [0.18, 0.1, 0.07], [0.03, 0.05, 0.09], 0.034, 0.028, '584051', 6);
      },
    },
    {
      name: 'leg_L',
      pivot: [-0.14, 0.16, 0],
      build(b) {
        branch(b, [0, 0, 0], [0, -0.14, 0.02], 0.08, 0.07, '5e4656', 7);
        ellipsoid(b, 0, -0.14, 0.05, 0.085, 0.045, 0.1, '543e4d', 0, 8, 5);
      },
    },
    {
      name: 'leg_R',
      pivot: [0.14, 0.16, 0],
      build(b) {
        branch(b, [0, 0, 0], [0, -0.14, 0.02], 0.08, 0.07, '5e4656', 7);
        ellipsoid(b, 0, -0.14, 0.05, 0.085, 0.045, 0.1, '543e4d', 0, 8, 5);
      },
    },
  ]);

  // ---- 2. MATRIARCA MICÉLIO (Spore Swamp Boss) ----
  models.matriarca = ready.matriarca ?? makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.42, 0],
      build(b) {
        // Thick gnarled fungal trunk + roots skirt
        branch(b, [0, -0.4, 0], [0, 0.36, 0], 0.32, 0.24, '9d8b74', 12);
        for (let r = 0; r < 6; r++) {
          const a = (r * TAU) / 6;
          branch(b, [Math.cos(a) * 0.24, -0.18, Math.sin(a) * 0.24], [Math.cos(a) * 0.48, -0.4, Math.sin(a) * 0.48], 0.09, 0.05, '6f594c', 6);
        }
        // Glowing cyan core veins
        ellipsoid(b, 0, 0.06, 0.22, 0.14, 0.18, 0.08, '5cf5de', 0, 8, 6);
      },
    },
    {
      name: 'head',
      pivot: [0, 0.78, 0],
      build(b) {
        // Colossal layered spotted mushroom cap + bioluminescent cyan underside gills + glowing eyes!
        ellipsoid(b, 0, 0.04, 0, 0.62, 0.14, 0.62, '5cf5de', 0, 14, 7);
        ellipsoid(b, 0, 0.18, 0, 0.72, 0.24, 0.72, '7d546e', 0, 16, 8, 0.04);
        ellipsoid(b, 0, 0.36, 0, 0.42, 0.15, 0.42, '94667d', 0.4, 12, 6);
        for (let s = 0; s < 8; s++) {
          const a = (s * TAU) / 8;
          ellipsoid(b, Math.cos(a) * 0.42, 0.28, Math.sin(a) * 0.42, 0.09, 0.045, 0.09, 'ffe094', a, 7, 4);
        }
        // Menacing glowing cyan eyes under the mushroom brim
        ellipsoid(b, -0.13, -0.06, 0.24, 0.065, 0.045, 0.04, '78fff0', 0, 8, 5);
        ellipsoid(b, 0.13, -0.06, 0.24, 0.065, 0.045, 0.04, '78fff0', 0, 8, 5);
        ellipsoid(b, 0, -0.16, 0.23, 0.08, 0.055, 0.04, '2e242a', 0, 7, 4);
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.26, 0.46, 0.05],
      build(b) {
        // Twin writhing root-vine tentacles
        branch(b, [0, 0, 0], [-0.28, -0.18, 0.22], 0.095, 0.06, '6b5649', 7);
        branch(b, [-0.28, -0.18, 0.22], [-0.42, -0.34, 0.44], 0.06, 0.025, '5c856b', 7);
        crystal(b, -0.35, -0.25, 0.34, 0.075, '62f5de');
      },
    },
    {
      name: 'arm_R',
      pivot: [0.26, 0.46, 0.05],
      build(b) {
        branch(b, [0, 0, 0], [0.28, -0.18, 0.22], 0.095, 0.06, '6b5649', 7);
        branch(b, [0.28, -0.18, 0.22], [0.42, -0.34, 0.44], 0.06, 0.025, '5c856b', 7);
        crystal(b, 0.35, -0.25, 0.34, 0.075, '62f5de');
      },
    },
    {
      name: 'leg_L',
      pivot: [-0.18, 0.18, 0],
      build(b) {
        branch(b, [0, 0, 0], [-0.08, -0.18, 0.06], 0.11, 0.09, '735d4e', 7);
      },
    },
    {
      name: 'leg_R',
      pivot: [0.18, 0.18, 0],
      build(b) {
        branch(b, [0, 0, 0], [0.08, -0.18, 0.06], 0.11, 0.09, '735d4e', 7);
      },
    },
    {
      name: 'extra',
      pivot: [0, 0.56, 0],
      build(b) {
        // Orbiting bioluminescent spore bulbs (Casca / shield indicator!)
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6;
          ellipsoid(b, Math.cos(a) * 0.58, 0.05 * Math.sin(k * 2), Math.sin(a) * 0.58, 0.075, 0.075, 0.075, '6bf8e3', a, 7, 5);
        }
      },
    },
  ]);

  // ---- 3. XAMÃ CAVEIRA (Terracotta Desert — direct from reference miniature!) ----
  models.xama = makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.44, 0],
      build(b) {
        // Layered tattered purple cloak + moss-green shaman tunic + leather belt & pouch
        branch(b, [0, -0.4, 0], [0, 0.24, 0], 0.28, 0.16, '5d4473', 10);
        branch(b, [0, -0.34, 0.03], [0, 0.12, 0.03], 0.22, 0.14, '5d7552', 8);
        ellipsoid(b, 0, -0.02, 0, 0.21, 0.05, 0.19, '7b5239', 0, 10, 5);
        ellipsoid(b, 0.16, -0.08, 0.12, 0.075, 0.09, 0.06, '8a5d40', 0, 7, 5);
        crystal(b, 0, 0.16, 0.15, 0.06, 'c47dff');
      },
    },
    {
      name: 'head',
      pivot: [0, 0.72, 0],
      build(b) {
        // Purple hood + detailed bone-white horned skull mask!
        ellipsoid(b, 0, 0.05, -0.03, 0.2, 0.22, 0.2, '553f69', 0, 10, 7);
        ellipsoid(b, 0, 0.04, 0.08, 0.145, 0.155, 0.13, 'e9dec8', 0, 10, 7);
        ellipsoid(b, 0, -0.08, 0.11, 0.09, 0.075, 0.08, 'dfd1b8', 0, 8, 5);
        // Dark eye sockets with glowing violet pupils
        ellipsoid(b, -0.055, 0.04, 0.18, 0.038, 0.042, 0.025, '241b28', 0, 7, 4);
        ellipsoid(b, 0.055, 0.04, 0.18, 0.038, 0.042, 0.025, '241b28', 0, 7, 4);
        ellipsoid(b, -0.055, 0.04, 0.195, 0.018, 0.018, 0.018, 'd68aff', 0, 6, 4);
        ellipsoid(b, 0.055, 0.04, 0.195, 0.018, 0.018, 0.018, 'd68aff', 0, 6, 4);
        // Curved bone horns sweeping up and outward!
        branch(b, [-0.11, 0.14, 0.04], [-0.22, 0.26, 0.06], 0.042, 0.026, 'dfd0b6', 6);
        branch(b, [-0.22, 0.26, 0.06], [-0.25, 0.39, 0.1], 0.026, 0.008, 'c8b79d', 6);
        branch(b, [0.11, 0.14, 0.04], [0.22, 0.26, 0.06], 0.042, 0.026, 'dfd0b6', 6);
        branch(b, [0.22, 0.26, 0.06], [0.25, 0.39, 0.1], 0.026, 0.008, 'c8b79d', 6);
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.2, 0.56, 0],
      build(b) {
        branch(b, [0, 0, 0], [-0.08, -0.22, 0.1], 0.068, 0.05, '5c4472', 7);
        ellipsoid(b, -0.09, -0.24, 0.12, 0.055, 0.055, 0.055, '879c7b', 0, 7, 5);
      },
    },
    {
      name: 'arm_R',
      pivot: [0.2, 0.56, 0],
      build(b) {
        branch(b, [0, 0, 0], [0.09, -0.18, 0.12], 0.068, 0.05, '5c4472', 7);
        ellipsoid(b, 0.1, -0.2, 0.14, 0.055, 0.055, 0.055, '879c7b', 0, 7, 5);
        // Crooked wooden clay staff with coiled violet magic crystal!
        branch(b, [0.14, -0.52, 0.16], [0.15, 0.34, 0.18], 0.036, 0.028, '7b573d', 7);
        branch(b, [0.15, 0.34, 0.18], [0.06, 0.45, 0.22], 0.028, 0.018, '7b573d', 6);
        crystal(b, 0.14, 0.28, 0.22, 0.095, 'c878ff');
      },
    },
    {
      name: 'extra',
      pivot: [0, 0.74, 0],
      build(b) {
        for (let k = 0; k < 3; k++) {
          const a = (k * TAU) / 3;
          crystal(b, Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.36, 0.06, 'd288ff');
        }
      },
    },
  ]);

  // ---- 4. ARQUI-ESCRIBA DO VAZIO (Terracotta Desert Boss) ----
  models.escriba = ready.escriba ?? makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.52, 0],
      build(b) {
        // Levitating ancient dark-violet tattered sorcerer mantle + golden trim + glowing chest rune
        branch(b, [0, -0.34, 0], [0, 0.3, 0], 0.26, 0.2, '3d294f', 10);
        ellipsoid(b, 0, 0.24, 0, 0.34, 0.11, 0.24, '54396b', 0, 10, 6);
        ellipsoid(b, 0, 0.14, 0.18, 0.09, 0.13, 0.06, 'd688ff', 0, 8, 5);
        crystal(b, 0, 0.1, 0.21, 0.08, 'ffda75');
      },
    },
    {
      name: 'head',
      pivot: [0, 0.86, 0],
      build(b) {
        // Tall pointed sorcerer hood + shadowy void face + glowing violet eyes
        branch(b, [0, -0.05, 0], [0, 0.3, -0.06], 0.19, 0.04, '352347', 10);
        ellipsoid(b, 0, 0.04, 0.05, 0.13, 0.14, 0.12, '1a1026', 0, 9, 6);
        ellipsoid(b, -0.05, 0.05, 0.15, 0.032, 0.025, 0.02, 'e89eff', 0, 7, 4);
        ellipsoid(b, 0.05, 0.05, 0.15, 0.032, 0.025, 0.02, 'e89eff', 0, 7, 4);
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.28, 0.68, 0],
      build(b) {
        branch(b, [0, 0, 0], [-0.24, -0.18, 0.18], 0.1, 0.075, '4b3263', 8);
        ellipsoid(b, -0.28, -0.2, 0.22, 0.075, 0.075, 0.075, 'd88cff', 0, 7, 5);
      },
    },
    {
      name: 'arm_R',
      pivot: [0.28, 0.68, 0],
      build(b) {
        branch(b, [0, 0, 0], [0.24, -0.18, 0.18], 0.1, 0.075, '4b3263', 8);
        ellipsoid(b, 0.28, -0.2, 0.22, 0.075, 0.075, 0.075, 'd88cff', 0, 7, 5);
      },
    },
    {
      name: 'extra',
      pivot: [0, 0.72, 0],
      build(b) {
        // Orbiting dark-obsidian blades + glowing rune crown behind the Arch-Scribe!
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6;
          const ox = Math.cos(a) * 0.56;
          const oy = Math.sin(a) * 0.32 + 0.18;
          const oz = Math.sin(a) * 0.2 - 0.14;
          branch(b, [ox, oy - 0.16, oz], [ox, oy + 0.22, oz], 0.045, 0.008, '261936', 5);
          crystal(b, ox, oy - 0.18, oz, 0.06, i % 2 ? 'e294ff' : 'ffd66b');
        }
      },
    },
  ]);

  // ---- 5. ESCULPIDO DE PORCELANA (Porcelain Peaks mob) ----
  models.porcelana = makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.52, 0],
      build(b) {
        // Sleek white glazed ceramic armor + golden kintsugi ribs + cobalt shoulder crest
        branch(b, [0, -0.22, 0], [0, 0.26, 0], 0.14, 0.21, 'edf4fa', 10);
        ellipsoid(b, 0, 0.04, 0, 0.18, 0.045, 0.16, 'e3c164', 0, 10, 5);
        ellipsoid(b, -0.2, 0.24, 0, 0.11, 0.08, 0.11, '4e78b5', 0, 8, 5);
        ellipsoid(b, 0.2, 0.24, 0, 0.11, 0.08, 0.11, '4e78b5', 0, 8, 5);
      },
    },
    {
      name: 'head',
      pivot: [0, 0.84, 0],
      build(b) {
        // Smooth porcelain mask head + gold seam + glowing cyan eyes
        ellipsoid(b, 0, 0.04, 0, 0.135, 0.165, 0.135, 'f3f8fc', 0, 10, 7);
        ellipsoid(b, -0.048, 0.05, 0.125, 0.032, 0.022, 0.018, '57ecff', 0, 7, 4);
        ellipsoid(b, 0.048, 0.05, 0.125, 0.032, 0.022, 0.018, '57ecff', 0, 7, 4);
        crystal(b, 0, 0.18, 0, 0.065, 'e5c46a');
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.22, 0.72, 0],
      build(b) {
        branch(b, [0, 0, 0], [-0.04, -0.34, 0.06], 0.06, 0.048, 'e5eff7', 7);
        ellipsoid(b, -0.05, -0.18, 0.05, 0.075, 0.18, 0.04, '4d79b8', 0, 8, 5);
      },
    },
    {
      name: 'arm_R',
      pivot: [0.22, 0.72, 0],
      build(b) {
        branch(b, [0, 0, 0], [0.04, -0.32, 0.08], 0.06, 0.048, 'e5eff7', 7);
        // Gleaming cyan porcelain crystal blade!
        branch(b, [0.05, -0.32, 0.1], [0.06, -0.26, 0.56], 0.048, 0.01, '6beeff', 5);
      },
    },
    {
      name: 'leg_L',
      pivot: [-0.09, 0.3, 0],
      build(b) {
        branch(b, [0, 0, 0], [0, -0.3, 0], 0.065, 0.05, 'e5eff7', 7);
      },
    },
    {
      name: 'leg_R',
      pivot: [0.09, 0.3, 0],
      build(b) {
        branch(b, [0, 0, 0], [0, -0.3, 0], 0.065, 0.05, 'e5eff7', 7);
      },
    },
  ]);

  // ---- 6. IMPERATRIZ DE PORCELANA (Porcelain Peaks Boss) ----
  models.imperatriz = ready.imperatriz ?? makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.52, 0],
      build(b) {
        // Regal flowing white & cobalt ceramic gown with gold kintsugi belt & pauldrons
        branch(b, [0, -0.5, 0], [0, 0.05, 0], 0.42, 0.18, 'edf5fb', 12);
        branch(b, [0, -0.46, 0.04], [0, 0.04, 0.04], 0.28, 0.14, '3f67a8', 10);
        branch(b, [0, 0.04, 0], [0, 0.34, 0], 0.16, 0.22, 'f2f8fc', 10);
        ellipsoid(b, 0, 0.06, 0, 0.2, 0.05, 0.18, 'e6c56a', 0, 10, 5);
        ellipsoid(b, -0.24, 0.3, 0, 0.14, 0.09, 0.13, '4872b4', 0, 8, 5);
        ellipsoid(b, 0.24, 0.3, 0, 0.14, 0.09, 0.13, '4872b4', 0, 8, 5);
      },
    },
    {
      name: 'head',
      pivot: [0, 0.92, 0],
      build(b) {
        ellipsoid(b, 0, 0.04, 0, 0.14, 0.16, 0.14, 'f4f9fd', 0, 10, 7);
        ellipsoid(b, -0.05, 0.05, 0.13, 0.032, 0.022, 0.018, '63f0ff', 0, 7, 4);
        ellipsoid(b, 0.05, 0.05, 0.13, 0.032, 0.022, 0.018, '63f0ff', 0, 7, 4);
        // Tall 5-point royal porcelain & cobalt crown
        for (let k = -2; k <= 2; k++) {
          const ang = k * 0.48;
          const h = k === 0 ? 0.28 : Math.abs(k) === 1 ? 0.2 : 0.14;
          branch(b, [Math.sin(ang) * 0.11, 0.16, Math.cos(ang) * 0.08], [Math.sin(ang) * 0.15, 0.16 + h, Math.cos(ang) * 0.1], 0.032, 0.008, k === 0 ? 'e8c86e' : '4f7bbd', 5);
        }
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.26, 0.78, 0],
      build(b) {
        branch(b, [0, 0, 0], [-0.14, -0.32, 0.14], 0.07, 0.05, 'eaf3fa', 7);
        crystal(b, -0.16, -0.34, 0.18, 0.11, '6bf0ff');
      },
    },
    {
      name: 'arm_R',
      pivot: [0.26, 0.78, 0],
      build(b) {
        branch(b, [0, 0, 0], [0.14, -0.32, 0.14], 0.07, 0.05, 'eaf3fa', 7);
        crystal(b, 0.16, -0.34, 0.18, 0.11, '6bf0ff');
      },
    },
    {
      name: 'extra',
      pivot: [0, 0.78, 0],
      build(b) {
        // Orbiting floating mirror shards around the Empress!
        for (let m = 0; m < 8; m++) {
          const a = (m * TAU) / 8;
          const mx = Math.cos(a) * 0.54;
          const my = Math.sin(a * 2) * 0.16 + 0.08;
          const mz = Math.sin(a) * 0.54;
          ellipsoid(b, mx, my, mz, 0.085, 0.14, 0.02, m % 2 ? '9cf4ff' : 'e6c86e', a, 6, 4);
        }
      },
    },
  ]);

  // ---- 7. BRUTO FUNDIDO (Furnace Crater mob) ----
  models.fundido = makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.5, 0],
      build(b) {
        // Heavy jagged charcoal-basalt torso with glowing molten-orange magma core!
        ellipsoid(b, 0, 0.08, 0, 0.34, 0.32, 0.26, '362d2b', 0, 10, 7, 0.08);
        ellipsoid(b, 0, 0.08, 0.18, 0.18, 0.19, 0.12, 'ff741f', 0, 8, 6);
        ellipsoid(b, 0, 0.02, 0.22, 0.09, 0.12, 0.08, 'ffca45', 0, 6, 4);
      },
    },
    {
      name: 'head',
      pivot: [0, 0.84, 0.06],
      build(b) {
        ellipsoid(b, 0, 0.02, 0, 0.17, 0.15, 0.16, '3b302e', 0, 9, 6, 0.06);
        ellipsoid(b, -0.06, 0.03, 0.14, 0.04, 0.026, 0.025, 'ffae2b', 0, 6, 4);
        ellipsoid(b, 0.06, 0.03, 0.14, 0.04, 0.026, 0.025, 'ffae2b', 0, 6, 4);
        branch(b, [-0.12, 0.1, 0], [-0.22, 0.24, 0.04], 0.042, 0.012, '2a2220', 5);
        branch(b, [0.12, 0.1, 0], [0.22, 0.24, 0.04], 0.042, 0.012, '2a2220', 5);
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.36, 0.68, 0],
      build(b) {
        ellipsoid(b, -0.04, 0.02, 0, 0.16, 0.15, 0.15, '403432', 0, 8, 5);
        branch(b, [-0.04, -0.06, 0], [-0.08, -0.36, 0.06], 0.12, 0.14, '362c2a', 7);
        ellipsoid(b, -0.09, -0.38, 0.08, 0.15, 0.14, 0.15, 'ff6c1a', 0, 8, 5);
      },
    },
    {
      name: 'arm_R',
      pivot: [0.36, 0.68, 0],
      build(b) {
        ellipsoid(b, 0.04, 0.02, 0, 0.16, 0.15, 0.15, '403432', 0, 8, 5);
        branch(b, [0.04, -0.06, 0], [0.08, -0.36, 0.06], 0.12, 0.14, '362c2a', 7);
        ellipsoid(b, 0.09, -0.38, 0.08, 0.15, 0.14, 0.15, 'ff6c1a', 0, 8, 5);
      },
    },
    {
      name: 'leg_L',
      pivot: [-0.15, 0.24, 0],
      build(b) {
        branch(b, [0, 0, 0], [0, -0.24, 0], 0.11, 0.12, '382e2c', 7);
      },
    },
    {
      name: 'leg_R',
      pivot: [0.15, 0.24, 0],
      build(b) {
        branch(b, [0, 0, 0], [0, -0.24, 0], 0.11, 0.12, '382e2c', 7);
      },
    },
  ]);

  // ---- 8. SENHOR DA FORNALHA / TITÃ DE OBSIDIANA (Furnace Boss — right-side boss of reference!) ----
  models.fornalha = ready.fornalha ?? makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.52, 0],
      build(b) {
        // Obsidian armored demon-titan torso with blazing molten-orange furnace chest & ribs!
        ellipsoid(b, 0, 0.08, 0, 0.34, 0.34, 0.25, '2b2323', 0, 12, 8, 0.06);
        ellipsoid(b, 0, 0.08, 0.17, 0.22, 0.24, 0.12, 'ff6a18', 0, 10, 6);
        ellipsoid(b, 0, 0.1, 0.21, 0.11, 0.15, 0.08, 'ffc83b', 0, 8, 5);
        // Sculpted obsidian chest plates framing the molten core
        ellipsoid(b, -0.15, 0.18, 0.2, 0.12, 0.1, 0.08, '3a2f2e', 0.2, 8, 5);
        ellipsoid(b, 0.15, 0.18, 0.2, 0.12, 0.1, 0.08, '3a2f2e', -0.2, 8, 5);
        ellipsoid(b, 0, -0.14, 0.14, 0.2, 0.1, 0.12, '362b2a', 0, 8, 5);
      },
    },
    {
      name: 'head',
      pivot: [0, 0.88, 0.04],
      build(b) {
        // Fiery horned obsidian demon-skull helm!
        ellipsoid(b, 0, 0.04, 0, 0.16, 0.17, 0.16, '322727', 0, 10, 7);
        ellipsoid(b, -0.058, 0.05, 0.14, 0.04, 0.025, 0.024, 'ffaa24', 0, 6, 4);
        ellipsoid(b, 0.058, 0.05, 0.14, 0.04, 0.025, 0.024, 'ffaa24', 0, 6, 4);
        ellipsoid(b, 0, -0.05, 0.14, 0.07, 0.032, 0.03, 'ff741a', 0, 6, 4);
        // Giant curved obsidian horns
        branch(b, [-0.11, 0.12, 0], [-0.25, 0.26, 0.04], 0.052, 0.03, '2c2222', 6);
        branch(b, [-0.25, 0.26, 0.04], [-0.22, 0.42, 0.08], 0.03, 0.008, 'ff7420', 6);
        branch(b, [0.11, 0.12, 0], [0.25, 0.26, 0.04], 0.052, 0.03, '2c2222', 6);
        branch(b, [0.25, 0.26, 0.04], [0.22, 0.42, 0.08], 0.03, 0.008, 'ff7420', 6);
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.38, 0.72, 0],
      build(b) {
        // Huge spiked obsidian pauldron + magma-cracked gauntlet!
        ellipsoid(b, -0.06, 0.06, 0, 0.22, 0.19, 0.2, '352a29', 0, 9, 6);
        branch(b, [-0.14, 0.18, 0], [-0.28, 0.36, 0], 0.065, 0.012, 'ff741c', 6);
        branch(b, [-0.06, -0.06, 0], [-0.1, -0.44, 0.08], 0.13, 0.16, '2f2625', 8);
        ellipsoid(b, -0.1, -0.46, 0.1, 0.17, 0.15, 0.17, 'ff6c1a', 0, 8, 5);
      },
    },
    {
      name: 'arm_R',
      pivot: [0.38, 0.72, 0],
      build(b) {
        ellipsoid(b, 0.06, 0.06, 0, 0.22, 0.19, 0.2, '352a29', 0, 9, 6);
        branch(b, [0.14, 0.18, 0], [0.28, 0.36, 0], 0.065, 0.012, 'ff741c', 6);
        branch(b, [0.06, -0.06, 0], [0.1, -0.44, 0.08], 0.13, 0.16, '2f2625', 8);
        ellipsoid(b, 0.1, -0.46, 0.1, 0.17, 0.15, 0.17, 'ff6c1a', 0, 8, 5);
      },
    },
    {
      name: 'leg_L',
      pivot: [-0.16, 0.28, 0],
      build(b) {
        branch(b, [0, 0, 0], [-0.03, -0.28, 0], 0.12, 0.14, '322828', 8);
        ellipsoid(b, -0.03, -0.14, 0.08, 0.08, 0.08, 0.05, 'ff741e', 0, 6, 4);
      },
    },
    {
      name: 'leg_R',
      pivot: [0.16, 0.28, 0],
      build(b) {
        branch(b, [0, 0, 0], [0.03, -0.28, 0], 0.12, 0.14, '322828', 8);
        ellipsoid(b, 0.03, -0.14, 0.08, 0.08, 0.08, 0.05, 'ff741e', 0, 6, 4);
      },
    },
    {
      name: 'extra',
      pivot: [0, 0.56, 0],
      build(b) {
        // Volcanic obsidian spine spikes (Casca Dura!)
        for (let k = -1; k <= 1; k++) {
          branch(b, [k * 0.18, 0.28, -0.14], [k * 0.28, 0.54, -0.28], 0.075, 0.014, '3b2e2d', 6);
        }
      },
    },
  ]);

  // ---- 9. ECO SEM FORMA (Abyss of the Broken Mold mob) ----
  models.sombra = makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.54, 0],
      build(b) {
        // Levitating cracked dark-violet raw clay apparition
        branch(b, [0, -0.28, 0], [0, 0.24, 0], 0.08, 0.24, '39284f', 9);
        ellipsoid(b, 0, 0.12, 0.12, 0.12, 0.15, 0.08, 'ffcb63', 0, 8, 5);
      },
    },
    {
      name: 'head',
      pivot: [0, 0.86, 0],
      build(b) {
        // Cracked raw-clay mask with golden glowing fissure
        ellipsoid(b, 0, 0.04, 0, 0.15, 0.18, 0.14, '7e6b85', 0, 9, 6);
        ellipsoid(b, -0.05, 0.05, 0.13, 0.035, 0.025, 0.02, 'ffd875', 0, 6, 4);
        ellipsoid(b, 0.05, 0.05, 0.13, 0.035, 0.025, 0.02, 'ffd875', 0, 6, 4);
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.26, 0.7, 0],
      build(b) {
        branch(b, [0, 0, 0], [-0.16, -0.24, 0.2], 0.07, 0.045, '483363', 7);
        crystal(b, -0.18, -0.26, 0.24, 0.08, 'd288ff');
      },
    },
    {
      name: 'arm_R',
      pivot: [0.26, 0.7, 0],
      build(b) {
        branch(b, [0, 0, 0], [0.16, -0.24, 0.2], 0.07, 0.045, '483363', 7);
        crystal(b, 0.18, -0.26, 0.24, 0.08, 'd288ff');
      },
    },
    {
      name: 'extra',
      pivot: [0, 0.62, 0],
      build(b) {
        for (let k = 0; k < 4; k++) {
          const a = (k * TAU) / 4;
          crystal(b, Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42, 0.075, k % 2 ? 'c878ff' : 'ffd46b');
        }
      },
    },
  ]);

  // ---- 10. O PRIMEIRO ARTESÃO (Abyss Final Boss — Sculptor Deity + Giant Floating Clay Hands!) ----
  models.artesao = ready.artesao ?? makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.56, 0],
      build(b) {
        // Swirling golden-violet kiln vortex pedestal + colossal cracked-gold terracotta sculptor torso
        ellipsoid(b, 0, -0.44, 0, 0.58, 0.09, 0.58, 'a65cff', 0, 14, 5);
        ellipsoid(b, 0, -0.4, 0, 0.36, 0.08, 0.36, 'ffcf5e', 0, 12, 5);
        branch(b, [0, -0.38, 0], [0, 0.34, 0], 0.16, 0.32, '8d7480', 10);
        // Blazing golden creation fissures across torso
        ellipsoid(b, 0, 0.1, 0.18, 0.18, 0.22, 0.1, 'ffd15c', 0, 8, 6);
        ellipsoid(b, 0, 0.12, 0.23, 0.09, 0.14, 0.07, 'fff2b3', 0, 6, 4);
      },
    },
    {
      name: 'head',
      pivot: [0, 0.96, 0],
      build(b) {
        // Faceless cracked-gold sculptor deity head with glowing creation rift
        ellipsoid(b, 0, 0.06, 0, 0.17, 0.21, 0.16, '9e8592', 0, 12, 8);
        branch(b, [-0.04, 0.22, 0.14], [0.04, -0.06, 0.15], 0.025, 0.022, 'ffe078', 6);
        ellipsoid(b, -0.055, 0.08, 0.145, 0.035, 0.022, 0.02, 'fff0a8', 0, 6, 4);
        ellipsoid(b, 0.055, 0.08, 0.145, 0.035, 0.022, 0.02, 'fff0a8', 0, 6, 4);
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.42, 0.72, 0.06],
      build(b) {
        // Colossal floating sculpted clay left hand!
        addClayHand(b, -0.14, -0.08, 0.12, 1.35, -1, '99808e', 'ffd46b');
      },
    },
    {
      name: 'arm_R',
      pivot: [0.42, 0.72, 0.06],
      build(b) {
        // Colossal floating sculpted clay right hand!
        addClayHand(b, 0.14, -0.08, 0.12, 1.35, 1, '99808e', 'ffd46b');
      },
    },
    {
      name: 'extra',
      pivot: [0, 0.9, -0.14],
      build(b) {
        // Twin upper floating colossal sculpting hands + arcane halo!
        addClayHand(b, -0.44, 0.22, -0.06, 1.05, -1, '826d7c', 'd988ff');
        addClayHand(b, 0.44, 0.22, -0.06, 1.05, 1, '826d7c', 'd988ff');
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6;
          crystal(b, Math.cos(a) * 0.65, 0.15 + Math.sin(a) * 0.25, -0.08, 0.085, k % 2 ? 'ffd66b' : 'd288ff');
        }
      },
    },
  ]);

  // ---- 11. GÁRGULA ESMALTADA (Porcelain Peaks winged caster) ----
  models.gargula = makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.56, 0],
      build(b) {
        ellipsoid(b, 0, 0.04, 0, 0.2, 0.24, 0.16, 'e4eff7', 0, 10, 7);
        ellipsoid(b, 0, 0.06, 0.12, 0.11, 0.13, 0.07, '53e8ff', 0, 7, 5);
        ellipsoid(b, 0, -0.14, 0, 0.16, 0.06, 0.14, 'e4c268', 0, 8, 5);
      },
    },
    {
      name: 'head',
      pivot: [0, 0.86, 0.05],
      build(b) {
        ellipsoid(b, 0, 0.02, 0, 0.14, 0.15, 0.15, 'eef5fb', 0, 9, 6);
        ellipsoid(b, -0.05, 0.03, 0.13, 0.034, 0.025, 0.02, '61f0ff', 0, 6, 4);
        ellipsoid(b, 0.05, 0.03, 0.13, 0.034, 0.025, 0.02, '61f0ff', 0, 6, 4);
        // Sculpted cobalt gargoyle horns
        branch(b, [-0.09, 0.11, 0], [-0.2, 0.25, -0.08], 0.038, 0.01, '4873b5', 5);
        branch(b, [0.09, 0.11, 0], [0.2, 0.25, -0.08], 0.038, 0.01, '4873b5', 5);
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.18, 0.68, -0.06],
      build(b) {
        // Sculpted porcelain & cobalt wing!
        branch(b, [0, 0, 0], [-0.42, 0.18, -0.1], 0.055, 0.03, '4873b5', 6);
        branch(b, [-0.42, 0.18, -0.1], [-0.62, -0.06, -0.14], 0.032, 0.012, 'e5c46a', 5);
        ellipsoid(b, -0.32, 0.02, -0.11, 0.24, 0.14, 0.035, 'd8e8f5', -0.25, 8, 5);
      },
    },
    {
      name: 'arm_R',
      pivot: [0.18, 0.68, -0.06],
      build(b) {
        branch(b, [0, 0, 0], [0.42, 0.18, -0.1], 0.055, 0.03, '4873b5', 6);
        branch(b, [0.42, 0.18, -0.1], [0.62, -0.06, -0.14], 0.032, 0.012, 'e5c46a', 5);
        ellipsoid(b, 0.32, 0.02, -0.11, 0.24, 0.14, 0.035, 'd8e8f5', 0.25, 8, 5);
      },
    },
    {
      name: 'extra',
      pivot: [0, 0.68, 0],
      build(b) {
        for (let k = 0; k < 3; k++) {
          const a = (k * TAU) / 3;
          crystal(b, Math.cos(a) * 0.38, 0.08, Math.sin(a) * 0.38, 0.065, '66efff');
        }
      },
    },
  ]);

  // ---- 12. BRASA VIVA (Furnace Crater fast floating lava elemental) ----
  models.brasa = makeRig(renderer, [
    {
      name: 'torso',
      pivot: [0, 0.54, 0],
      build(b) {
        // Blazing molten magma core wrapped in jagged basalt shards
        ellipsoid(b, 0, 0, 0, 0.24, 0.28, 0.24, 'ff6c18', 0, 12, 8, 0.08);
        ellipsoid(b, 0, 0.04, 0.06, 0.16, 0.19, 0.16, 'ffd247', 0, 9, 6);
        crystal(b, 0, 0.22, 0, 0.16, 'ff9b26');
      },
    },
    {
      name: 'head',
      pivot: [0, 0.58, 0.18],
      build(b) {
        ellipsoid(b, -0.075, 0.04, 0.06, 0.048, 0.036, 0.03, 'fff4a3', 0, 7, 5);
        ellipsoid(b, 0.075, 0.04, 0.06, 0.048, 0.036, 0.03, 'fff4a3', 0, 7, 5);
        branch(b, [-0.14, 0.14, -0.02], [-0.22, 0.26, -0.05], 0.04, 0.01, '382d2b', 5);
        branch(b, [0.14, 0.14, -0.02], [0.22, 0.26, -0.05], 0.04, 0.01, '382d2b', 5);
      },
    },
    {
      name: 'arm_L',
      pivot: [-0.26, 0.56, 0],
      build(b) {
        crystal(b, -0.08, -0.06, 0.06, 0.12, 'ff7d20');
      },
    },
    {
      name: 'arm_R',
      pivot: [0.26, 0.56, 0],
      build(b) {
        crystal(b, 0.08, -0.06, 0.06, 0.12, 'ff7d20');
      },
    },
    {
      name: 'extra',
      pivot: [0, 0.54, 0],
      build(b) {
        // Orbiting charred basalt chunks around the lava core
        for (let k = 0; k < 5; k++) {
          const a = (k * TAU) / 5;
          ellipsoid(b, Math.cos(a) * 0.4, Math.sin(k * 1.7) * 0.1, Math.sin(a) * 0.4, 0.095, 0.085, 0.08, '3a2f2d', a, 6, 4);
        }
      },
    },
  ]);

  return models;
}
