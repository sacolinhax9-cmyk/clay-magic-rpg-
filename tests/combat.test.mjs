// Node 22.7+ • node --test tests/combat.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCombatSystem } from '../src/combat.js';
import { createEnxerto } from '../src/enxerto.js';
import { ENEMY_TEMPLATES, createEnemySystem } from '../src/enemies.js';
import { H } from '../src/world.js';

function arena({ kind = 'errante', z = 1.2, obstacle = Infinity } = {}) {
  let maxTrace = obstacle;
  const renderer = { mesh: () => ({}), draw() {} };
  const progression = {
    state: { modifiersEquipped: {} },
    getDerivedStats: () => ({ damageMult: 1, cdMult: 1, moveSpeedMult: 1, dashRechargeTime: 7.5 }),
  };
  const world = {
    collide: () => false,
    groundHeight: H,
    tracePath(x, z, ax, az, length) {
      const dist = Math.min(length, maxTrace);
      return { x: x + ax * dist, z: z + az * dist, dist, hitWall: false, hitObstacle: dist < length ? {} : null };
    },
  };
  // Um único alvo controlado. O dano e a resistência da casca passam pelas regras reais.
  const enemies = createEnemySystem(world, progression, {});
  const tpl = ENEMY_TEMPLATES[kind];
  const target = {
    ...tpl, id: 1, x: 0, z, hp: tpl.maxHp, alive: true, isBoss: !!tpl.isBoss,
    shellActive: !!tpl.isBoss, aiState: 'chase', moving: 1, stun: 0, cracks: 0, attackCD: 0,
  };
  enemies.enemies.push(target);
  const player = { x: 0, z: 0, y: H(0, 0), rot: 0, jump: 0, vx: 0, vy: 0, vz: 0, invuln: 0 };
  const args = [renderer, world, enemies, progression, {}];
  const mage = createCombatSystem(...args);
  const graft = createEnxerto(...args);
  const cast = (id, dir = null) => graft.cast(id, player, dir);
  function tick(seconds, active = true) {
    for (let i = 0; i < Math.ceil(seconds * 60); i++) graft.update(1 / 60, player, active);
  }
  return { player, target, enemies, mage, graft, cast, tick, progression, setObstacle: d => { maxTrace = d; } };
}

test('Mago • Rasura preserva dano, puxão, marca e recarga', () => {
  const { mage, player, target } = arena({z:5});
  assert.equal(mage.castRasura(player),true);
  assert.equal(target.hp,target.maxHp-24);
  assert.equal(target.cracks,1);
  assert.ok(Math.abs(target.z-1.75)<1e-9);
  assert.equal(mage.state.rasuraCD,1.35);
  assert.equal(mage.state.castCount,1);
  assert.equal(mage.castRasura(player),false);
  assert.equal(target.hp,target.maxHp-24);
});

test('Mago • Rasura Perfurante aplica uma marca em cada alvo alinhado', () => {
  const { mage, player, target, enemies, progression } = arena({z:4});
  const aligned={...target,id:2,z:6}, offLine={...target,id:3,x:4,z:6};
  enemies.enemies.push(aligned,offLine);
  progression.state.modifiersEquipped.rasuraPerfurante=true;
  assert.equal(mage.castRasura(player),true);
  for(const e of [target,aligned]){
    assert.equal(e.hp,e.maxHp-Math.round(24*.92));
    assert.equal(e.cracks,1);
  }
  assert.equal(offLine.hp,offLine.maxHp);
  assert.equal(offLine.cracks,0);
  assert.equal(mage.state.rasuraCD,1.35);
  assert.equal(mage.state.castCount,1);
});

test('Mago • ataque próximo causa dano e respeita a recarga mesmo com repetição imediata', () => {
  const { mage, player, target } = arena();
  assert.ok(mage.castMelee(player));
  const hp = target.hp;
  assert.ok(hp < target.maxHp);
  assert.ok(mage.state.meleeCD > 0);
  assert.equal(mage.castMelee(player), false);
  assert.equal(target.hp, hp);
  mage.update(mage.state.meleeCD + 0.01, player);
  assert.equal(mage.state.meleeCD, 0);
  assert.ok(mage.castMelee(player));
});

test('Mago • o terceiro golpe de uma sequência causa dano extra e aplica Rachadura', () => {
  const { mage, player, target } = arena();
  const hits = [];
  for (let i = 0; i < 3; i++) {
    const hp = target.hp;
    assert.ok(mage.castMelee(player));
    hits.push(hp - target.hp);
    mage.update(mage.state.meleeCD + 0.01, player);
  }
  assert.ok(hits[2] > hits[0] && hits[2] > hits[1]);
  assert.equal(target.cracks, 1);
});

test('Mago • o golpe não atinge alvos distantes nem interrompe o próprio Colapso', () => {
  const { mage, player, target } = arena({ z: 8 });
  assert.ok(mage.castMelee(player));
  assert.equal(target.hp, target.maxHp);
  mage.update(2, player);
  target.z = 1;
  assert.ok(mage.castColapso(player));
  assert.equal(mage.castMelee(player), false);
  assert.equal(target.hp, target.maxHp);
});

test('Mago • um obstáculo impede o golpe mesmo com o inimigo próximo', () => {
  const { mage, player, target } = arena({ obstacle: 0.3 });
  mage.castMelee(player);
  assert.equal(target.hp, target.maxHp);
  assert.equal(mage.state.combo, 0);
});

test('Mago • trocar de personagem interrompe a sequência mas mantém a recarga', () => {
  const { mage, player } = arena();
  mage.castMelee(player);
  assert.equal(mage.state.combo, 1);
  mage.update(1 / 60, player, false);
  assert.equal(mage.state.combo, 0);
  assert.equal(mage.castMelee(player), false);
  mage.update(1, player, false);
  assert.ok(mage.castMelee(player));
});

test('Enxerto • J só gera impulso quando acerta e não pode duplicá-lo na recarga', () => {
  const { cast, graft, target, tick } = arena({ z: 10 });
  cast('melee');
  assert.equal(graft.state.energy, 0);
  tick(2);
  target.z = 1;
  assert.ok(cast('melee'));
  assert.ok(target.hp < target.maxHp);
  assert.equal(cast('melee'), false);
  assert.equal(graft.state.energy, 1);
  assert.equal(graft.state.reboteCharges, 0);
});

test('Enxerto • Q interrompe uma investida, limita a reserva e recarrega durante a troca', () => {
  const { cast, target, enemies, graft, tick } = arena({ z: 3 });
  target.aiState = 'lunge';
  enemies.telegraphs.push({ owner: target });
  assert.ok(cast('spell'));
  assert.ok(target.stun > 0);
  assert.equal(target.aiState, 'chase');
  assert.equal(enemies.telegraphs.length, 0);
  assert.equal(graft.state.energy, 3);
  assert.equal(graft.state.reboteCharges, 3);
  assert.equal(cast('spell'), false);
  tick(graft.state.cd.spell + 0.1, false);
  assert.equal(graft.state.cd.spell, 0);
  target.stun = 0;
  target.aiState = 'windup';
  assert.ok(cast('spell'));
  assert.equal(graft.state.energy, 5);
  assert.equal(graft.state.reboteCharges, 5);
});

test('Rebote • só aceita impulso de Enxerto, segue o joystick e gasta uma carga', () => {
  const { cast, player, graft } = arena();
  assert.equal(cast('dash', { ax:1, az:0 }),false);
  assert.equal(graft.state.cd.dash,0);
  assert.ok(cast('melee'));
  assert.equal(graft.state.energy,1);
  assert.equal(graft.state.reboteCharges,0);
  const castsBefore=graft.state.castCount;
  assert.equal(cast('dash', { ax:1, az:0 }),false);
  assert.equal(player.x,0);
  assert.equal(graft.state.castCount,castsBefore);
  assert.equal(graft.state.cd.dash,0);
  assert.ok(cast('spell'));
  assert.equal(graft.state.energy,3);
  assert.equal(graft.state.reboteCharges,2);
  assert.ok(cast('dash', { ax:1, az:0 }));
  assert.ok(player.x>5 && player.z===0);
  assert.equal(graft.state.energy,2);
  assert.equal(graft.state.reboteCharges,1);
  assert.ok(graft.state.cd.dash>0);
  assert.equal(cast('dash'),false);
  assert.equal(graft.state.reboteCharges,1);
});

test('Rebote • parede não gasta carga e Enxerto sem alvo não concede uma', () => {
  const { cast, graft, enemies, setObstacle } = arena({ z: 4 });
  assert.ok(cast('spell'));
  assert.equal(graft.state.reboteCharges,2);
  setObstacle(.05);
  assert.equal(cast('dash'),false);
  assert.equal(graft.state.energy,2);
  assert.equal(graft.state.reboteCharges,2);
  assert.equal(graft.state.cd.dash,0);
  graft.reset();
  assert.equal(cast('spell'),false,'an enemy behind a wall did not grant stolen impulse');
  assert.equal(graft.state.reboteCharges,0);
  enemies.enemies.length=0;
  assert.equal(cast('spell'),false);
  assert.equal(graft.state.reboteCharges,0);
  assert.equal(graft.state.cd.spell,0);
});

test('Enxerto • impulsos roubados ocupam espaço dentro da reserva cheia de Colheita', () => {
  const { cast, graft } = arena();
  graft.state.energy=5;
  assert.equal(graft.state.reboteCharges,0);
  assert.ok(cast('spell'));
  assert.equal(graft.state.energy,5);
  assert.equal(graft.state.reboteCharges,2);
  assert.ok(cast('dash',{ax:1,az:0}));
  assert.equal(graft.state.energy,4);
  assert.equal(graft.state.reboteCharges,1);
  graft.reset();
  assert.equal(graft.state.reboteCharges,0);
});

test('Enxerto • F absorve projéteis dentro do jardim e pode ser reativado para liberar o impulso', () => {
  const { cast, enemies, graft, target, tick } = arena({ z: 2 });
  const [near, far] = enemies.projectiles;
  for (const p of [near, far]) Object.assign(p, { active: true, x: 0, y: 1, vz: -4 });
  near.z = 1;
  far.z = 12;
  assert.ok(cast('ultimate'));
  tick(0.6);
  assert.equal(near.active, false);
  assert.equal(far.active, true);
  assert.ok(graft.state.garden.charge > 0);
  const hp = target.hp;
  assert.ok(cast('ultimate', { ax: 0, az: 1 }));
  assert.ok(target.hp < hp);
  assert.equal(graft.state.garden, null);
  assert.ok(graft.state.cd.ultimate > 0);
  assert.equal(cast('ultimate'), false);
});

test('Enxerto • jardim expira sozinho e reset limpa as cargas e recargas', () => {
  const { cast, graft, tick } = arena();
  assert.ok(cast('ultimate'));
  tick(4.2);
  assert.equal(graft.state.garden, null);
  assert.ok(graft.state.cd.ultimate > 0);
  graft.reset();
  assert.equal(graft.state.energy, 0);
  assert.ok(Object.values(graft.state.cd).every(cd => cd === 0));
  assert.ok(cast('ultimate'));
});

test('Rebote • a aterrissagem não sobrepõe o alvo paralisado e permite Colheita', () => {
  const { target, cast, player, graft } = arena({ kind: 'training', z: 6.1 });
  cast('spell');
  assert.ok(cast('dash'));
  assert.ok(player.z > 3.6 && target.z - player.z >= target.radius + 0.29);
  const hp = target.hp;
  assert.ok(cast('melee'));
  assert.ok(target.hp < hp);
  assert.equal(graft.state.energy, 2);
  assert.equal(graft.state.reboteCharges, 1);
});

test('Colheita • uma barreira bloqueia o golpe e o ganho de impulso', () => {
  const { target, cast, graft } = arena({ obstacle: 0.2 });
  cast('melee');
  assert.equal(target.hp, target.maxHp);
  assert.equal(graft.state.energy, 0);
});

test('Jardim • um alvo e um projétil logo após a borda ficam livres', () => {
  const { target, cast, enemies, tick } = arena({ z: 6.81 });
  const pr = enemies.projectiles[0];
  Object.assign(pr, { active: true, x: 0, y: 1, z: 6.81, r: 0.25 });
  cast('ultimate');
  tick(0.2);
  assert.equal(target.stun, 0);
  assert.equal(pr.active, true);
  target.z = pr.z = 6.79;
  tick(0.1);
  assert.ok(target.stun > 0);
  assert.equal(pr.active, false);
  target.z = 6.81;
  cast('ultimate');
  assert.equal(target.hp, target.maxHp);
});
