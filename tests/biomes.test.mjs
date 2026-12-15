import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  BIOME_DEFS,
  EXPLORE_LIMIT,
  REGIONS,
  atmosphereAt,
  getAllKilns,
  getOuterBiomes,
  outerHeight,
  outerTrail,
  regionAt,
  registerBiome,
} from '../src/overworld.js?v=029';
import { createWorld } from '../src/world.js';
import { createEnemySystem } from '../src/enemies.js';
import { selectQuestTarget } from '../src/quest-navigation.js';
import { createClimateSystem } from '../src/climate.js';
import { createBiomeEnemyModels } from '../src/biome-models.js';

const progress = () => ({ state: { quest: { trainingDefeated: false } }, addClay() {} });
const flat = { collide: () => false, tracePath: (x, z, a, b, d) => ({ x: x + a * d, z: z + b * d, dist: d }) };

test('expanded world ships all 5 distinct outer biomes with kilns, trails, chunks and atmosphere blending', () => {
  const expectedIds = ['swamp', 'desert', 'porcelain', 'furnace', 'abyss'];
  for (const id of expectedIds) {
    const b = REGIONS[id];
    assert.ok(b, `missing biome ${id}`);
    assert.equal(regionAt(b.x, b.z), b);
    assert.ok(outerTrail(b.x, b.z) < 0.01, `trail must connect to ${id} center`);
    assert.ok(b.kiln, `biome ${id} must have a fast-travel kiln`);
    assert.ok(Number.isFinite(outerHeight(b.x, b.z)));
  }

  // Distinct atmospheric fog colors across biomes
  const coreAtmo = atmosphereAt(0, 0);
  const furnaceAtmo = atmosphereAt(REGIONS.furnace.x, REGIONS.furnace.z);
  const porcelainAtmo = atmosphereAt(REGIONS.porcelain.x, REGIONS.porcelain.z);
  const abyssAtmo = atmosphereAt(REGIONS.abyss.x, REGIONS.abyss.z);
  assert.ok(furnaceAtmo.fog[0] > furnaceAtmo.fog[2], 'furnace fog should be warm volcanic');
  assert.ok(porcelainAtmo.fog[2] > porcelainAtmo.fog[0], 'porcelain fog should be cool ice-blue');
  assert.ok(abyssAtmo.fog[2] > abyssAtmo.fog[1] && abyssAtmo.fog[0] < coreAtmo.fog[0], 'abyss fog should be dark violet');

  // Kilns list includes central clearing + all 5 biomes
  const kilns = getAllKilns();
  assert.ok(kilns.length >= 6);

  // Chunked overworld builds cleanly with many chunks and horizon landmarks
  const world = createWorld({ mesh: (b) => ({ count: b.p.length / 3 }), draw() {} });
  assert.ok(world.overworld.chunkCount >= 40);
  assert.ok(world.overworld.vertexCount > 40000);
});

test('biome bosses populate independently without hijacking Act 3 story Golem quest navigation', () => {
  const enemySys = createEnemySystem(flat, progress(), {});
  enemySys.populateForest();
  // Biome bosses + dense packs populate independently without hijacking Act 3 story Golem quest navigation
  const biomeBosses = enemySys.enemies.filter((e) => e.biomeBoss);
  const outerMobs = enemySys.enemies.filter((e) => e.zone?.tier === 'outer' && !e.biomeBoss);
  assert.equal(biomeBosses.length, 5);
  assert.ok(outerMobs.length >= 40, `expected >=40 outer biome mobs, got ${outerMobs.length}`);
  assert.equal(selectQuestTarget({ kind: 'boss', player: { x: 0, z: 0 }, enemies: enemySys.enemies }), null);

  const storyBoss = enemySys.spawnBoss();
  assert.equal(storyBoss.biomeBoss, undefined);
  const target = selectQuestTarget({ kind: 'boss', player: { x: 10, z: -108 }, enemies: enemySys.enemies });
  assert.equal(target.z, storyBoss.z);
});

test('Porcelain Peaks freezing climate builds up slowly, slows, deals gentle frostbite, and ONLY fire cures it', () => {
  const hits = [];
  const clim = createClimateSystem({
    onHazardDamage: (dmg, c) => hits.push({ dmg, id: c.id }),
  });

  // Stand out in freezing Picos de Porcelana away from any fire brazier (slow ~111s gradual buildup)
  const player = { x: -116, z: -116 };
  for (let i = 0; i < 1200; i++) clim.update(0.1, player);
  assert.equal(clim.state.climateId, 'freeze');
  assert.equal(clim.state.meter, 100);
  assert.equal(clim.state.takingDamage, true);
  assert.ok(clim.state.speedMult < 0.9, 'freezing should slow movement');
  assert.ok(hits.length >= 2 && hits.every((h) => h.id === 'freeze'));

  // Stepping near a Fire Brazier immediately stops frostbite and melts the freeze meter!
  const fire = REGIONS.porcelain.climate.shelters[0];
  player.x = fire.x + 1.5;
  player.z = fire.z;
  const hitsBeforeFire = hits.length;
  for (let i = 0; i < 30; i++) clim.update(0.1, player);
  assert.equal(clim.state.sheltered?.kind, 'fire');
  assert.equal(clim.state.takingDamage, false);
  assert.equal(hits.length, hitsBeforeFire, 'no more frostbite damage near fire');
  assert.equal(clim.state.meter, 0, 'fire melts freezing completely');
  assert.equal(clim.state.speedMult, 1);
});

test('all 12 Blender-sculpted biome creature GLBs and Cycles-baked PNG skins exist and are valid binaries', () => {
  const expected = [
    'ourico', 'matriarca', 'xama', 'escriba', 'porcelana', 'gargula',
    'imperatriz', 'fundido', 'brasa', 'fornalha', 'sombra', 'artesao',
  ];
  const assetsDir = path.resolve(import.meta.dirname, '../assets');
  for (const key of expected) {
    const glbPath = path.join(assetsDir, `biome_${key}.glb`);
    const pngPath = path.join(assetsDir, `biome_${key}.png`);
    assert.ok(fs.existsSync(glbPath), `missing sculpted GLB ${glbPath}`);
    assert.ok(fs.existsSync(pngPath), `missing Cycles baked PNG ${pngPath}`);
    const glbBuf = fs.readFileSync(glbPath);
    assert.equal(glbBuf.readUInt32LE(0), 0x46546c67, `${glbPath} must have valid glTF magic`);
    assert.ok(glbBuf.length > 40_000, `${glbPath} should contain sculpted high-detail geometry`);
    const pngBuf = fs.readFileSync(pngPath);
    assert.equal(pngBuf.readUInt32BE(0), 0x89504e47, `${pngPath} must have valid PNG magic`);
    assert.ok(pngBuf.length > 100_000, `${pngPath} should contain Cycles baked texture`);
  }
});

test('all 12 bespoke biome creature rigs build valid articulated WebGL geometry with zero NaNs', () => {
  const models = createBiomeEnemyModels({
    mesh(b) {
      assert.ok(b.p.length >= 9);
      for (let i = 0; i < b.p.length; i++) assert.ok(Number.isFinite(b.p[i]));
      for (let i = 0; i < b.c.length; i++) assert.ok(Number.isFinite(b.c[i]));
      return { count: b.p.length / 3 };
    },
  });
  const expected = [
    'ourico', 'matriarca', 'xama', 'escriba', 'porcelana', 'gargula',
    'imperatriz', 'fundido', 'brasa', 'fornalha', 'sombra', 'artesao',
  ];
  for (const key of expected) {
    assert.ok(models[key], `missing bespoke model ${key}`);
    assert.ok(models[key].list.length >= 4, `model ${key} should have articulated parts`);
  }
});

test('registerBiome enables seamless future map expansion beyond current biomes', () => {
  const beforeCount = getOuterBiomes().length;
  const prevLimit = EXPLORE_LIMIT;
  const custom = registerBiome({
    id: 'amber_caverns_test',
    name: 'Cavernas de Âmbar',
    shortName: 'Âmbar',
    badge: 'Â',
    x: 118,
    z: 74,
    r: 8.5,
    domainRadius: 30,
    kiln: { x: 102, z: 68 },
    trails: [[[68, -8], [102, 68], [118, 74]]],
    atmosphere: { fog: [0.9, 0.72, 0.3], sky: [0.9, 0.72, 0.3] },
  });

  try {
    assert.equal(getOuterBiomes().length, beforeCount + 1);
    assert.equal(REGIONS.amber_caverns_test, custom);
    assert.equal(regionAt(118, 74), custom);
    assert.ok(outerTrail(118, 74) < 0.01);
    assert.ok(getAllKilns().some((k) => k.id === 'amber_caverns_test'));
    assert.ok(EXPLORE_LIMIT >= prevLimit);
  } finally {
    // Clean up test registration so shared module state stays clean
    const idx = BIOME_DEFS.findIndex((b) => b.id === 'amber_caverns_test');
    if (idx >= 0) BIOME_DEFS.splice(idx, 1);
    delete REGIONS.amber_caverns_test;
  }
});
