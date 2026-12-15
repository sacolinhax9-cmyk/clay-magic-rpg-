import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgression } from '../src/progression.js';
import { createDarkBladesSystem, CUSTOM_SKILLS, getCustomSkillForSlot } from '../src/dark-blades.js';

function mockStorage() {
  const map = new Map();
  globalThis.localStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
  return map;
}

test('skill swap equips Mil Lâminas Negras per character independently and persists across reloads', () => {
  mockStorage();
  const prog = createProgression();
  assert.equal(getCustomSkillForSlot(prog.state.equippedSkills, 'ultimate', 'mage'), null);
  assert.equal(getCustomSkillForSlot(prog.state.equippedSkills, 'ultimate', 'cogumela'), null);
  assert.equal(getCustomSkillForSlot(prog.state.equippedSkills, 'ultimate', 'nexus'), null);

  // Equip on Mago only
  const res = prog.equipSkill('ultimate', 'mil_laminas', 'mage');
  assert.equal(res.ok, true);
  assert.equal(getCustomSkillForSlot(prog.state.equippedSkills, 'ultimate', 'mage')?.id, 'mil_laminas');
  // Cogumela and Nexus keep their own native ultimates
  assert.equal(getCustomSkillForSlot(prog.state.equippedSkills, 'ultimate', 'cogumela'), null);
  assert.equal(getCustomSkillForSlot(prog.state.equippedSkills, 'ultimate', 'nexus'), null);

  const reloaded = createProgression();
  assert.equal(reloaded.getEquippedSkills('mage').ultimate, 'mil_laminas');
  assert.equal(reloaded.getEquippedSkills('cogumela').ultimate, 'default');
  assert.equal(reloaded.getEquippedSkills('nexus').ultimate, 'default');
  assert.equal(getCustomSkillForSlot(reloaded.state.equippedSkills, 'ultimate', 'mage')?.name, 'Mil Lâminas');
  assert.equal(getCustomSkillForSlot(reloaded.state.equippedSkills, 'ultimate', 'cogumela'), null);

  // Equip on Nexus separately without touching Mago or Cogumela
  reloaded.equipSkill('ultimate', 'mil_laminas', 'nexus');
  assert.equal(getCustomSkillForSlot(reloaded.state.equippedSkills, 'ultimate', 'nexus')?.id, 'mil_laminas');
  assert.equal(getCustomSkillForSlot(reloaded.state.equippedSkills, 'ultimate', 'cogumela'), null);

  // Restore Mago back to native ultimate; Nexus keeps Mil Lâminas
  reloaded.equipSkill('ultimate', 'default', 'mage');
  assert.equal(getCustomSkillForSlot(reloaded.state.equippedSkills, 'ultimate', 'mage'), null);
  assert.equal(getCustomSkillForSlot(reloaded.state.equippedSkills, 'ultimate', 'nexus')?.id, 'mil_laminas');
});

test('legacy flat equippedSkills save migrates only to the active character', () => {
  const store = mockStorage();
  store.set('clay_magic_os_moldados_v1', JSON.stringify({
    version: 1,
    character: 'cogumela',
    equippedSkills: { ultimate: 'mil_laminas' },
  }));
  const prog = createProgression();
  assert.equal(getCustomSkillForSlot(prog.state.equippedSkills, 'ultimate', 'cogumela')?.id, 'mil_laminas');
  assert.equal(getCustomSkillForSlot(prog.state.equippedSkills, 'ultimate', 'mage'), null);
  assert.equal(getCustomSkillForSlot(prog.state.equippedSkills, 'ultimate', 'nexus'), null);
});

test('Mil Lâminas Negras summons sword volleys, hits in waves, breaks boss shell and respects cooldown', () => {
  mockStorage();
  const prog = createProgression();
  const hits = [];
  const boss = {
    id: 1,
    x: 0,
    z: -4,
    radius: 1.15,
    scale: 2.88,
    hp: 460,
    maxHp: 460,
    alive: true,
    isBoss: true,
    shellActive: true,
    stun: 0,
    cracks: 0,
  };
  const enemySys = {
    enemies: [boss],
    applyDamage(enemy, amount, opts = {}) {
      hits.push({ enemy, amount, opts });
      if (opts.breaksShell) enemy.shellActive = false;
      if (opts.addCrack) enemy.cracks = Math.min(3, enemy.cracks + opts.addCrack);
      enemy.hp = Math.max(0, enemy.hp - Math.round(amount));
      return amount;
    },
  };

  const blades = createDarkBladesSystem(enemySys, prog);
  const player = { x: 0, y: 0, z: 0, rot: Math.PI, invuln: 0 };

  assert.equal(blades.cast(player, boss), true);
  // Cannot re-cast while active / on cooldown
  assert.equal(blades.cast(player, boss), false);
  assert.ok(blades.state.cd > 0);
  // Initial volley spawned active 3D swords
  assert.ok(blades.swords.filter((s) => s.active).length >= 30);

  // Step through entire duration (waves + finisher)
  for (let i = 0; i < 60; i++) {
    blades.update(0.05, player);
  }

  // 7 rapid waves + 1 heavy finisher = 8 hits
  assert.equal(hits.length, 8);
  assert.equal(boss.shellActive, false);
  assert.ok(boss.cracks >= 1);
  assert.equal(blades.state.active, null);
  assert.ok(blades.state.cd < CUSTOM_SKILLS.mil_laminas.cooldown);
});
