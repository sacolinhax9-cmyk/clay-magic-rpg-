import { test } from 'node:test';
import assert from 'node:assert/strict';
import { altarDashCooldown, altarModifierControl } from '../src/ui.js';
import { createProgression } from '../src/progression.js';
import { COGUMELA_SKILLS } from '../src/enxerto.js';

test('Nexus Mesa uses the actual Órbita cooldown and applies fragment bonuses', () => {
  const progression = createProgression();
  assert.equal(altarDashCooldown('nexus', progression.getDerivedStats()), 4);
  progression.collectFragment(2);
  progression.collectFragment(5);
  const stats = progression.getDerivedStats();
  assert.equal(altarDashCooldown('nexus', stats).toFixed(2), '3.44');
  assert.equal(altarDashCooldown('mage', stats), stats.dashRechargeTime);
  assert.equal(altarDashCooldown('cogumela', stats), COGUMELA_SKILLS.dash.cooldown * stats.cdMult / stats.moveSpeedMult);
});

test('Mesa labels and blocks Mago-only spending and equipment on other heroes', () => {
  for (const hero of ['nexus', 'cogumela']) {
    for (const [unlocked, equipped] of [[false, false], [true, false], [true, true]]) {
      const control = altarModifierControl(hero, unlocked, equipped, 30, 300);
      assert.equal(control.disabled, true);
      assert.match(control.label, /apenas para o Mago/);
    }
  }
  assert.equal(altarModifierControl('mage', false, false, 30, 29).disabled, true);
  assert.deepEqual(altarModifierControl('mage', false, false, 30, 30), {disabled:false, label:'Moldar · 30 Argila'});
  assert.match(altarModifierControl('mage', true, false, 30, 0).label, /Equipar/);
  assert.match(altarModifierControl('mage', true, true, 30, 0).label, /Equipado/);
});
