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
  assert.equal(blades.swords.filter(s => s.active).length, 8);
  assert.equal(hits.length, 0);
  for (let i = 0; i < 230; i++) blades.update(.01, player);
  const summoned = blades.swords.filter(s => 'target' in s);
  assert.equal(summoned.length, 25);
  assert.equal(summoned.filter(s => s.giant).length, 1);
  assert.deepEqual([0, 1, 2].map(w => summoned.filter(s => !s.giant && s.wave === w).length), [8,8,8]);
  const giant = summoned.find(s => s.giant);
  assert.equal(giant.phase, 'hover');
  assert.ok(giant.portalRadius > 3);
  assert.equal(hits.length, 3);
  assert.equal(boss.darkBladePin, undefined);

  for (let i = 0; i < 65; i++) blades.update(.01, player);
  assert.equal(giant.phase, 'fly');
  assert.equal(hits.length, 3);
  boss.x += 0.6;
  while (giant.phase !== 'stuck') blades.update(.01, player);
  assert.equal(giant.x, boss.x);
  assert.equal(giant.z, boss.z);
  assert.deepEqual([giant.dx, giant.dy, giant.dz], [0,-1,0]);
  assert.equal(hits.length, 4);
  assert.equal(giant.stuckDur, 5);
  assert.equal(boss.darkBladePin, true);
  assert.equal(blades.state.active, null); // casting pose ends on impact, not after the pin
  assert.equal(boss.shellActive, false);
  assert.ok(boss.cracks >= 1);
  for (let i = 0; i < 499; i++) blades.update(.01, player);
  assert.equal(giant.active, true);
  assert.equal(boss.darkBladePin, true);
  blades.update(.01, player);
  assert.equal(giant.active, false);
  assert.equal(boss.darkBladePin, undefined);
  assert.ok(blades.state.cd < CUSTOM_SKILLS.mil_laminas.cooldown);
});


test('the finisher never pins a bystander or ally, and reset releases a pinned enemy', () => {
  mockStorage();
  const prog = createProgression();
  const enemy = (z, allyTime = 0) => ({x:0,z,radius:1,scale:1,stun:0,alive:true,cracks:0,allyTime});
  const a = enemy(-3), b = enemy(-5), ally = enemy(-2, 10);
  const hits = [];
  const system = createDarkBladesSystem({
    enemies: [a,b,ally], applyDamage(e,power,opts) { hits.push([e,opts]); return power; },
  }, prog);
  const player = {x:0,y:0,z:0,rot:Math.PI};
  system.cast(player, ally);
  for (let i = 0; i < 240; i++) system.update(1/60, player);
  assert.equal(a.darkBladePin, true);
  assert.equal(b.darkBladePin, undefined);
  assert.equal(ally.darkBladePin, undefined);
  assert.deepEqual(hits.filter(([, o]) => o.breaksShell).map(([e]) => e), [a]);
  system.reset();
  assert.equal(a.darkBladePin, undefined);
  assert.equal(system.swords.some(s => s.active), false);
  assert.equal(system.state.cd, 0);
});
