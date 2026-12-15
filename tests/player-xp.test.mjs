import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  allocatePlayerStat, attributePointsAtLevel, createPlayerXP, grantPlayerXP, MAX_PLAYER_XP,
  PLAYER_STATS, playerStatBonuses, playerXPSummary, totalXPAtLevel, xpCostForLevel,
} from '../src/player-xp.js';

test('cost formula and cumulative thresholds agree across level boundaries', () => {
  assert.equal(totalXPAtLevel(1),0);
  let total = 0;
  for (let level = 1; level < 60; level++) {
    const state = createPlayerXP({totalXp:total});
    assert.equal(playerXPSummary(state).level, level);
    const n = level - 1;
    const need = 60 + 25*n + 3*n*n;
    assert.equal(xpCostForLevel(level), need);
    assert.equal(playerXPSummary(state).xpToNextLevel, need);
    assert.equal(playerXPSummary(grantPlayerXP(state, need - 1)).level, level);
    total += need;
    assert.equal(totalXPAtLevel(level + 1), total);
    assert.equal(playerXPSummary(grantPlayerXP(state, need)).level, level+1);
  }
});

test('grants level-one points once and grants five rather than ten on entering level 10', () => {
  const root = createPlayerXP();
  assert.deepEqual([1,9,10,11].map(attributePointsAtLevel),[10,90,95,100]);
  assert.equal(playerXPSummary(root).pointsAvailable, 10);
  const allocated = allocatePlayerStat(root,'precisao',4);
  const next = grantPlayerXP(allocated, totalXPAtLevel(11));
  assert.equal(playerXPSummary(next).level, 11);
  assert.equal(playerXPSummary(next).pointsAvailable, 96);
  const reloaded = createPlayerXP(JSON.parse(JSON.stringify(next)), 500);
  assert.deepEqual(reloaded,next);
});

test('legacy arena migration retains historical amount without adding it twice', () => {
  const fromLegacy = createPlayerXP(null, '100');
  assert.equal(fromLegacy.totalXp,100);
  assert.equal(playerXPSummary(fromLegacy).level, 2);
  assert.equal(playerXPSummary(fromLegacy).xpIntoLevel, 40);
  const afterNewWin = grantPlayerXP(fromLegacy,100);
  assert.equal(afterNewWin.totalXp,200);
  assert.deepEqual(createPlayerXP(afterNewWin,200),afterNewWin);
  assert.equal(createPlayerXP({version:1,totalXp:0},999).totalXp,0);
  assert.equal(createPlayerXP({totalXp:12},999).totalXp,12);
});

test('sanitizes malformed saved XP and over-allocated stat points', () => {
  const legacy = createPlayerXP(null, Infinity);
  assert.equal(legacy.totalXp,0);
  const cleaned = createPlayerXP({version:1,totalXp:'-42',stats:{vitalidade:99,tecnica:50,vigor:-1,precisao:'9',admin:20}});
  assert.deepEqual(cleaned.stats,{vitalidade:10,tecnica:0,vigor:0,precisao:0});
  assert.equal(playerXPSummary(cleaned).pointsAvailable,0);
  assert.equal(createPlayerXP({version:1,totalXp:10.95}).totalXp,10);
  assert.deepEqual(createPlayerXP(cleaned),cleaned);
});

test('allocations are bounded, immutable, and reject insufficient or invalid input', () => {
  const start = createPlayerXP();
  const next = allocatePlayerStat(start, 'vitalidade', 10);
  assert.equal(next.stats.vitalidade,10);
  assert.equal(start.stats.vitalidade,0);
  assert.equal(playerXPSummary(next).pointsAvailable,0);
  for (const key of ['tecnica','__proto__','toString','bad-key']) assert.equal(allocatePlayerStat(next,key),next);
  for (const quantity of [-1,0,1.5,NaN,Infinity,'2']) assert.equal(allocatePlayerStat(start,'precisao',quantity),start);
  for (const amount of [-1,0,1.5,NaN,Infinity,'2']) assert.equal(grantPlayerXP(start,amount),start);
  const high = grantPlayerXP(start,totalXPAtLevel(25));
  const capped = allocatePlayerStat(high,'vigor',PLAYER_STATS.vigor.cap);
  assert.equal(allocatePlayerStat(capped,'vigor'),capped);
  assert.ok(Math.abs(playerStatBonuses(capped).dodgeCooldownMultiplier - (1 - PLAYER_STATS.vigor.cap * PLAYER_STATS.vigor.increment)) < 1e-9);
  assert.deepEqual(playerStatBonuses(start),{maxHealthMultiplier:1,abilityDamageMultiplier:1,dodgeCooldownMultiplier:1,meleeDamageMultiplier:1});
});

test('very high XP is safe and still derives bounded stats and a valid level', () => {
  const s = grantPlayerXP(createPlayerXP({totalXp:MAX_PLAYER_XP-10}),1e9);
  assert.equal(s.totalXp,MAX_PLAYER_XP);
  assert.equal(grantPlayerXP(s,1),s);
  const summary = playerXPSummary(s);
  assert.ok(totalXPAtLevel(summary.level) <= s.totalXp);
  assert.ok(totalXPAtLevel(summary.level+1) > s.totalXp);
  assert.ok(summary.xpToNextLevel > 0);
});
