// Global XP is independent of the historical arena subtotal (which remains in the save).
export const PLAYER_XP_VERSION = 1;
export const MAX_PLAYER_XP = Number.MAX_SAFE_INTEGER;

const stat = (label, description, cap, increment) => Object.freeze({label, description, cap, increment});
export const PLAYER_STATS = Object.freeze({
  vitalidade: stat('Vitalidade', 'Aumenta a vida máxima.', 100, .01),
  tecnica: stat('Técnica', 'Aumenta o dano das habilidades.', 100, .0075),
  vigor: stat('Vigor', 'Reduz o tempo de recarga da esquiva.', 60, .005),
  precisao: stat('Precisão', 'Aumenta o dano corpo a corpo.', 100, .0075),
});
const keys = Object.keys(PLAYER_STATS);

function numeric(value) {
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim() !== '')) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
function integer(value, cap = MAX_PLAYER_XP) {
  return Math.min(cap, Math.max(0, Math.floor(numeric(value))));
}
function counter(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export function xpCostForLevel(level) {
  const n = Math.max(1, integer(level)) - 1;
  return 60 + 25 * n + 3 * n * n;
}

function cumulativeExact(level) {
  const n = BigInt(level - 1);
  return 60n*n + 25n*n*(n-1n)/2n + (n-1n)*n*(2n*n-1n)/2n;
}

export function totalXPAtLevel(level) {
  const value = cumulativeExact(Math.max(1, integer(level)));
  return value > BigInt(MAX_PLAYER_XP) ? Infinity : Number(value);
}

function levelOf(totalXp) {
  let high = 2;
  while (totalXPAtLevel(high) <= totalXp) high *= 2;
  let low = high / 2;
  while (low + 1 < high) {
    const mid = Math.floor((high + low) / 2);
    if (totalXPAtLevel(mid) <= totalXp) low = mid;
    else high = mid;
  }
  return low;
}

export function attributePointsAtLevel(level) {
  const n = Math.max(1, integer(level));
  return 10 * Math.min(9, n) + 5 * Math.max(0, n - 9);
}

function normalizeStats(stats, initialPoints) {
  const result = {};
  let remaining = initialPoints;
  for (const key of keys) {
    result[key] = Math.min(remaining, integer(stats?.[key], PLAYER_STATS[key].cap));
    remaining -= result[key];
  }
  return result;
}

/**
 * Lift existing arena XP only when global XP has never been saved. Once a
 * versioned global envelope exists, legacy XP is a subtotal, not another grant.
 */
export function createPlayerXP(savedState = null, legacyArenaXp = 0) {
  const versioned = numeric(savedState?.version) >= PLAYER_XP_VERSION;
  const hasGlobal = versioned || (savedState != null && Object.hasOwn(savedState, 'totalXp'));
  const totalXp = integer(hasGlobal ? savedState.totalXp : legacyArenaXp);
  const points = attributePointsAtLevel(levelOf(totalXp));
  return {version:PLAYER_XP_VERSION, totalXp, stats:normalizeStats(savedState?.stats, points)};
}

export function playerXPSummary(state) {
  const totalXp = integer(state?.totalXp);
  const level = levelOf(totalXp);
  const xpIntoLevel = totalXp - totalXPAtLevel(level);
  const xpForNextLevel = xpCostForLevel(level);
  const pointsEarned = attributePointsAtLevel(level);
  const stats = normalizeStats(state?.stats, pointsEarned);
  const pointsSpent = keys.reduce((sum, key) => sum + stats[key], 0);
  return {
    level, totalXp, xpIntoLevel, xpForNextLevel, xpToNextLevel: xpForNextLevel - xpIntoLevel,
    pointsEarned, pointsSpent, pointsAvailable: pointsEarned - pointsSpent,
  };
}

export function grantPlayerXP(state, amount) {
  const delta = counter(amount);
  if (!delta) return state;
  const xp = createPlayerXP(state);
  const totalXp = xp.totalXp + Math.min(delta, MAX_PLAYER_XP - xp.totalXp);
  return totalXp === xp.totalXp ? state : {...xp, totalXp};
}

export function allocatePlayerStat(state, key, quantity = 1) {
  const points = counter(quantity);
  if (!points || !Object.hasOwn(PLAYER_STATS, key)) return state;
  const xp = createPlayerXP(state);
  const current = xp.stats[key];
  if (points > PLAYER_STATS[key].cap - current || points > playerXPSummary(xp).pointsAvailable) return state;
  return {...xp, stats:{...xp.stats, [key]:current + points}};
}

export function playerStatBonuses(state) {
  const {stats} = createPlayerXP(state);
  const impact = (key) => stats[key] * PLAYER_STATS[key].increment;
  return {
    maxHealthMultiplier:1+impact('vitalidade'),
    abilityDamageMultiplier:1+impact('tecnica'),
    dodgeCooldownMultiplier:1-impact('vigor'),
    meleeDamageMultiplier:1+impact('precisao'),
  };
}
