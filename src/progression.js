import { allocatePlayerStat, createPlayerXP, grantPlayerXP, playerStatBonuses, playerXPSummary } from './player-xp.js?v=034';
import { FRAGMENT_DEFS } from './world.js?v=vale10';

const SAVE_KEY = 'clay_magic_os_moldados_v1';

export const STAT_DEFS = [
  {
    key: 'maleabilidade',
    name: 'Maleabilidade',
    icon: '〰',
    desc: 'Aumenta velocidade de movimento e acelera a recarga de Avanço e Rebote.',
    costs: [15, 25, 40, 60, 85, 115, 150, 195, 245, 305, 380, 470],
  },
  {
    key: 'densidade',
    name: 'Densidade',
    icon: '⬡',
    desc: 'Aumenta Pontos de Vida máximos (+22 PV) e resistência a golpes.',
    costs: [15, 25, 40, 60, 85, 115, 150, 195, 245, 305, 380, 470],
  },
  {
    key: 'potencia',
    name: 'Potência',
    icon: '✦',
    desc: 'Aumenta o dano base de todos os personagens em 18% por nível.',
    costs: [15, 25, 40, 60, 85, 115, 150, 195, 245, 305, 380, 470],
  },
];

export const MODIFIER_DEFS = [
  {
    key: 'rasuraPerfurante',
    name: 'Rasura Perfurante',
    skill: 'Q · Rasura',
    cost: 30,
    desc: 'Rasura atravessa múltiplos inimigos em linha, aplicando Rachadura em todos.',
  },
  {
    key: 'avancoExplosivo',
    name: 'Avanço Explosivo',
    skill: 'E · Avanço',
    cost: 35,
    desc: 'Deixa ondas de choque arcanas no ponto de saída e chegada do Avanço.',
  },
  {
    key: 'exilioGravitacional',
    name: 'Exílio Gravitacional',
    skill: 'R · Exílio',
    cost: 40,
    desc: 'Puxa inimigos próximos para um núcleo central em vez de empurrar (ideal para Colapso).',
  },
];

export const LINE_CUT_PRICE = 45;
const HERO_IDS = ['energia', 'mage', 'cogumela', 'nexus'];
const SWAPPABLE_SLOTS = ['spell', 'dash', 'exile', 'ultimate'];

function createDefaultHeroSkills() {
  return {
    spell: 'default',
    dash: 'default',
    exile: 'default',
    ultimate: 'default',
  };
}

function createDefaultEquippedSkills() {
  return {
    energia: createDefaultHeroSkills(),
    mage: createDefaultHeroSkills(),
    cogumela: createDefaultHeroSkills(),
    nexus: createDefaultHeroSkills(),
  };
}

function normalizeEquippedSkills(raw, activeHero) {
  const result = createDefaultEquippedSkills();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;

  // Migrate legacy flat format ({ ultimate: 'mil_laminas' }) into only the active hero
  const isLegacyFlat = SWAPPABLE_SLOTS.some((slot) => typeof raw[slot] === 'string');
  if (isLegacyFlat) {
    const targetHero = HERO_IDS.includes(activeHero) ? activeHero : 'mage';
    for (const slot of SWAPPABLE_SLOTS) {
      if (typeof raw[slot] === 'string' && raw[slot]) {
        result[targetHero][slot] = raw[slot];
      }
    }
    return result;
  }

  for (const hero of HERO_IDS) {
    const heroMap = raw[hero];
    if (!heroMap || typeof heroMap !== 'object') continue;
    for (const slot of SWAPPABLE_SLOTS) {
      if (typeof heroMap[slot] === 'string' && heroMap[slot]) {
        result[hero][slot] = heroMap[slot];
      }
    }
  }
  return result;
}

function createDefaultState() {
  return {
    version: 1,
    character: 'energia',
    arenaXp: 0,
    playerXp: createPlayerXP(),
    rawClay: 0,
    lineCutPurchased: false,
    lineCutEquipped: false,
    fragments: FRAGMENT_DEFS.map(() => false),
    stats: {
      maleabilidade: 0,
      densidade: 0,
      potencia: 0,
    },
    modifiersUnlocked: {
      rasuraPerfurante: false,
      avancoExplosivo: false,
      exilioGravitacional: false,
    },
    modifiersEquipped: {
      rasuraPerfurante: false,
      avancoExplosivo: false,
      exilioGravitacional: false,
    },
    equippedSkills: createDefaultEquippedSkills(),
    quest: {
      act: 1,
      talkedElder: false,
      trainingDefeated: false,
      sealOpened: false,
      bossDefeated: false,
    },
  };
}

export function createProgression() {
  let preserveInvalidSave = false;
  let state = loadState();
  let summary = playerXPSummary(state.playerXp);
  let bonuses = playerStatBonuses(state.playerXp);
  const refreshXP = () => { summary = playerXPSummary(state.playerXp); bonuses = playerStatBonuses(state.playerXp); };

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Save inválido');
      if (!parsed.playerXp) {
        try { if (!localStorage.getItem(SAVE_KEY + '_before_xp')) localStorage.setItem(SAVE_KEY + '_before_xp', raw); } catch {}
      }
      const def = createDefaultState();
      const character = HERO_IDS.includes(parsed.character) ? parsed.character : def.character;
      return {
        ...def,
        character,
        rawClay: Number(parsed.rawClay) || 0,
        lineCutPurchased: parsed.lineCutPurchased === true,
        lineCutEquipped: parsed.lineCutPurchased === true && parsed.lineCutEquipped === true,
        arenaXp: Number.isSafeInteger(Number(parsed.arenaXp)) ? Math.max(0,Number(parsed.arenaXp)) : 0,
        playerXp: createPlayerXP(parsed.playerXp, parsed.arenaXp),
        fragments: def.fragments.map((_, i) => Boolean(parsed.fragments?.[i])),
        stats: {
          maleabilidade: Math.min(12, Math.max(0, Number(parsed.stats?.maleabilidade) || 0)),
          densidade: Math.min(12, Math.max(0, Number(parsed.stats?.densidade) || 0)),
          potencia: Math.min(12, Math.max(0, Number(parsed.stats?.potencia) || 0)),
        },
        modifiersUnlocked: { ...def.modifiersUnlocked, ...(parsed.modifiersUnlocked || {}) },
        modifiersEquipped: { ...def.modifiersEquipped, ...(parsed.modifiersEquipped || {}) },
        equippedSkills: normalizeEquippedSkills(parsed.equippedSkills, character),
        quest: { ...def.quest, ...(parsed.quest || {}) },
      };
    } catch {
      preserveInvalidSave = true;
      return createDefaultState();
    }
  }

  function save() {
    if (preserveInvalidSave) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota / private mode errors
    }
  }

  function reset() {
    state = createDefaultState();
    preserveInvalidSave = false;
    refreshXP();
    save();
    return state;
  }

  function fragmentCount() {
    return state.fragments.filter(Boolean).length;
  }

  function collectFragment(id) {
    if (state.fragments[id]) return false;
    state.fragments[id] = true;
    if (fragmentCount() === FRAGMENT_DEFS.length && state.quest.act < 3) {
      state.quest.act = 3;
    }
    save();
    return true;
  }

  function awardXP(amount, arena=false) {
    const before = summary;
    state.playerXp = grantPlayerXP(state.playerXp, amount);
    refreshXP();
    if (arena && summary.totalXp > before.totalXp) state.arenaXp += summary.totalXp - before.totalXp;
    if (summary.totalXp !== before.totalXp) save();
    return { gained: summary.totalXp - before.totalXp, levels: summary.level - before.level, level: summary.level, points: summary.pointsEarned - before.pointsEarned };
  }

  function awardArenaXP(amount) { awardXP(amount, true); return state.arenaXp; }

  function spendPlayerPoint(key, quantity = 1) {
    const next = allocatePlayerStat(state.playerXp, key, quantity);
    if (state.playerXp === next) return false;
    state.playerXp = next;
    refreshXP();
    save();
    return true;
  }

  function addClay(amount) {
    state.rawClay += amount;
    save();
  }

  function upgradeStat(key) {
    const def = STAT_DEFS.find((s) => s.key === key);
    if (!def) return { ok: false, reason: 'Atributo inválido.' };
    const lvl = state.stats[key];
    if (lvl >= def.costs.length) return { ok: false, reason: 'Nível máximo atingido.' };
    const cost = def.costs[lvl];
    if (state.rawClay < cost) return { ok: false, reason: 'Argila Bruta insuficiente.' };
    state.rawClay -= cost;
    state.stats[key] = lvl + 1;
    save();
    return { ok: true, level: lvl + 1, cost };
  }

  function toggleOrBuyModifier(key) {
    const def = MODIFIER_DEFS.find((m) => m.key === key);
    if (!def) return { ok: false, reason: 'Modificador inválido.' };
    if (!state.modifiersUnlocked[key]) {
      if (state.rawClay < def.cost) return { ok: false, reason: 'Argila Bruta insuficiente.' };
      state.rawClay -= def.cost;
      state.modifiersUnlocked[key] = true;
      state.modifiersEquipped[key] = true;
      save();
      return { ok: true, action: 'unlocked', equipped: true };
    }
    state.modifiersEquipped[key] = !state.modifiersEquipped[key];
    save();
    return { ok: true, action: 'toggled', equipped: state.modifiersEquipped[key] };
  }

  function toggleOrBuyLineCut() {
    if (preserveInvalidSave) return { ok: false, reason: 'Progresso protegido.' };
    if (!state.lineCutPurchased) {
      if (state.rawClay < LINE_CUT_PRICE) return { ok: false, reason: 'Argila Bruta insuficiente.' };
      state.rawClay -= LINE_CUT_PRICE;
      state.lineCutPurchased = true;
      state.lineCutEquipped = true;
    } else {
      state.lineCutEquipped = !state.lineCutEquipped;
    }
    save();
    return { ok: true, equipped: state.lineCutEquipped };
  }

  function getDerivedStats() {
    let fragHp = 0;
    let fragDmg = 0;
    let fragCd = 0;
    for (let i = 0; i < FRAGMENT_DEFS.length; i++) {
      if (!state.fragments[i]) continue;
      const f = FRAGMENT_DEFS[i];
      if (f.bonusType === 'hp') fragHp += f.bonusValue;
      else if (f.bonusType === 'dmg') fragDmg += f.bonusValue;
      else if (f.bonusType === 'cd') fragCd += f.bonusValue;
    }
    const { maleabilidade, densidade, potencia } = state.stats;
    return {
      maxHp: Math.round((100 + densidade * 22 + fragHp) * bonuses.maxHealthMultiplier),
      damageMult: (1 + potencia * 0.18 + fragDmg) * bonuses.abilityDamageMultiplier,
      meleeDamageMult: (1 + potencia * 0.18 + fragDmg) * bonuses.meleeDamageMultiplier,
      dodgeCooldownMult: bonuses.dodgeCooldownMultiplier,
      moveSpeedMult: 1 + maleabilidade * 0.065,
      dashRechargeTime: Math.max(2.4, (7.5 - maleabilidade * 0.65) * bonuses.dodgeCooldownMultiplier),
      cdMult: Math.max(0.55, 1 - fragCd),
      damageReduction: Math.min(0.58, densidade * 0.055),
      fragHp,
      fragDmg,
      fragCd,
    };
  }

  function getEquippedSkills(hero = state.character) {
    const h = HERO_IDS.includes(hero) ? hero : 'mage';
    state.equippedSkills = normalizeEquippedSkills(state.equippedSkills, state.character);
    return state.equippedSkills[h];
  }

  function equipSkill(slot, skillId, hero = state.character) {
    if (!SWAPPABLE_SLOTS.includes(slot)) {
      return { ok: false, reason: 'Slot inválido.' };
    }
    const h = HERO_IDS.includes(hero) ? hero : 'mage';
    state.equippedSkills = normalizeEquippedSkills(state.equippedSkills, state.character);
    state.equippedSkills[h] = { ...state.equippedSkills[h], [slot]: skillId || 'default' };
    save();
    return { ok: true, hero: h, slot, skillId: state.equippedSkills[h][slot] };
  }

  return {
    get state() {
      return state;
    },
    save,
    reset,
    fragmentCount,
    collectFragment,
    addClay,
    awardArenaXP,
    awardXP,
    get playerXP() { return summary; },
    get saveProtected() { return preserveInvalidSave; },
    spendPlayerPoint,
    upgradeStat,
    toggleOrBuyModifier,
    toggleOrBuyLineCut,
    getEquippedSkills,
    equipSkill,
    getDerivedStats,
  };
}
