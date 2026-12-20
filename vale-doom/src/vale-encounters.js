// Vale-only encounter districts. Boss platforms and patrol territory are
// different: minor packs own the slopes outside each flat boss platform.
export const VALE_HABITAT_RADIUS = Object.freeze({
  ruins: 23, desert: 47, swamp: 48, porcelain: 67, furnace: 47, abyss: 46,
});

const TAU = Math.PI * 2;
const stoneTint = [0.86, 0.56, 0.32];

function ring(area, index, count, start, stride, theta) {
  const angle = theta + index * TAU / count;
  const r = start + (index % 3) * stride;
  return {
    x: area.x + Math.cos(angle) * r,
    z: area.z + Math.sin(angle) * r,
  };
}

function stoneSentries(area) {
  const names = [
    'Moldado de Arenito', 'Moldado do Deserto', 'Moldado Investidor',
    'Sentinela das Dunas', 'Vigia de Terracota',
  ];
  return names.map((name, i) => ({
    kind: 'errante', name, ...ring(area, i, names.length, 30, 2.4, 0.24),
    tint: stoneTint, tintAmt: 0.49, patrolRadius: 1.8,
    maxHp: 180 + i * 12, damage: 18 + i, xpReward: 18,
    ...(i === 2 ? { rusher: true, speed: 3.12 } : {}),
    ...(i === 4 ? { flank: 1 } : {}),
  }));
}

export function organizeValeEncounters(definitions, areas) {
  const desert = definitions.find(b => b.id === 'desert');
  const mageArea = areas.ruins;
  const mageBoss = desert?.encounters.find(e => e.meshKey === 'escriba' && e.isBiomeBoss);
  const desertMages = desert?.encounters.filter(e => !e.isBiomeBoss && e.kind === 'rachado') ?? [];
  const starterNames = ['Mago Rachado', 'Mago Sentinela', 'Mago Errante'];
  const mageNames = [
    ...starterNames,
    'Mago dos Selos', 'Mago do Arquivo', 'Mago Ancião', 'Profeta Rachado', 'Invocador Rúnico',
  ];
  const mages = [...starterNames.map(() => ({})), ...desertMages].map((e, i, all) => ({
    ...e, kind: 'rachado', meshKey: 'magoRachado', name: mageNames[i] ?? e.name,
    ...ring(mageArea, i, all.length, 13.9, 1.04, 0.1),
    // Preserve early-game pacing even though the casters now share a district.
    maxHp: 85 + Math.max(0, i - 2) * 9, damage: 16 + Math.floor(i / 3),
    scale: 1.58 + (i % 3) * 0.08, multiShot: i < 5 ? 1 : 2,
    tint: [0.79, 0.49, 0.99], tintAmt: 0.43,
    aggroRange: 8.9, attackRange: 8.6, patrolRadius: 1.2,
    xpReward: 24, clayDrop: 15 + (i % 3),
  }));
  if (mageBoss) mages.push({
    ...mageBoss, x: mageArea.x, z: mageArea.z, maxHp: 720, damage: 26,
    scale: 2.65, xpReward: 135, clayDrop: 78, aggroRange: 11.7, patrolRadius: 0,
  });

  const biomes = definitions.map(b => {
    const area = areas[b.id], radius = VALE_HABITAT_RADIUS[b.id];
    if (!area || !radius) return b;
    let encounters = b.encounters;
    if (b === desert) {
      const others = encounters.filter(e => !e.isBiomeBoss && e.kind !== 'rachado' && e.name !== 'Colosso de Areia');
      const colossus = encounters.find(e => e.name === 'Colosso de Areia');
      encounters = others.map(e => ({
        ...e, meshKey: 'errante', tint: stoneTint, tintAmt: 0.52,
        name: e.name === 'Escaravelho Espinhoso' ? 'Pedregulho Rolador'
          : e.name === 'Lâmina das Dunas' ? 'Lâmina de Arenito' : e.name,
      }));
      encounters.push(...stoneSentries(area));
      if (colossus) encounters.push({
        ...colossus, kind: 'golem', meshKey: 'golem', isBiomeBoss: true,
        x: area.x, z: area.z, maxHp: 1450, damage: 40, scale: 3.25, speed: 2.1,
        tint: stoneTint, tintAmt: 0.54, clayDrop: 155, xpReward: 260,
      });
    } else if (b.id === 'swamp') {
      encounters = encounters.map(e => e.meshKey === 'xama'
        ? {...e, tint: [0.42, 0.90, 0.59], tintAmt: 0.62} : e);
    } else if (b.id === 'abyss') {
      // Echoes belong to the Abyss rather than reusing ice/pumice/spore skins.
      encounters = encounters.map(e => e.isBiomeBoss ? e : {...e, meshKey: 'sombra'});
    }
    const locals = encounters.filter(e => !e.isBiomeBoss).length;
    let index = 0;
    return {...b, r: area.r, territoryRadius: radius, encounters: encounters.map(e => e.isBiomeBoss
      ? {...e, x: area.x, z: area.z, patrolRadius: 0} : {
        ...e,
        ...(b.id === 'porcelain' ? null : ring(area, index++, locals, area.r + 4.2, 3.4, 0.21)),
        patrolRadius: b.id === 'porcelain' ? 1.7 : 2.3,
      })};
  });
  return {biomes, mages};
}

export function valeEncounterLimit(zone, isBoss) {
  return isBoss ? zone.r - 0.15 : zone.territoryRadius - 0.65;
}

// An obstructed spawn can nudge up to 23 units in the normal world, which
// may silently put a pack outside its biome. Only accept a safe in-zone point.
export function valeEncounterSpawn(world, x, z, zone, isBoss) {
  const limit = valeEncounterLimit(zone, isBoss);
  const minRoom = isBoss ? 0 : 1.05;
  const allowed = (a, b) => Math.hypot(a - zone.x, b - zone.z) <= limit - minRoom;
  const radius = isBoss ? 2.2 : 0.72;
  const valid = (a, b) => allowed(a, b) && !world.collide(a, b, radius);
  if (isBoss && valid(x, z)) return {x, z};
  const safe = (a, b) => valid(a, b) && (!world.groundHeight ||
    Math.max(Math.abs(world.groundHeight(a + 1, b) - world.groundHeight(a - 1, b)),
      Math.abs(world.groundHeight(a, b + 1) - world.groundHeight(a, b - 1))) < 2.2);
  if (safe(x, z)) return {x, z};
  for (let r = 1.6; r <= 11.3; r += 1.6) {
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, nx = x + r * Math.cos(a), nz = z + r * Math.sin(a);
      if (safe(nx, nz)) return {x: nx, z: nz};
    }
  }
  if (valid(x, z)) return {x,z};
  // The maps reserve the boss platform and trails from solid vegetation.
  if (valid(zone.x, zone.z)) return {x: zone.x, z: zone.z};
  return {x: zone.x, z: zone.z};
}
