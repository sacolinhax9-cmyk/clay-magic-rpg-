import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getQuestStatus, getElderDialogue } from '../src/story.js';
import { FRAGMENT_DEFS } from '../src/world.js';

const progression = (character, quest, fragments = 1) => ({
  state: { character, quest }, fragmentCount: () => fragments,
});
const otherMoves = /Rasura|Avanço|Exílio|Colapso|Repasse|Rebote/;

test('Nexus instructions name his own moves before and after the intro', () => {
  const newGame = progression('nexus', {}, 0);
  const afterIntro = progression('nexus', { introCompleted: true });
  assert.match(getElderDialogue(newGame).lines.join(' '), /Abismo \(Q\).*Órbita \(E\).*Massa Infinita \(R\).*Horizonte \(F\)/);
  assert.doesNotMatch(getElderDialogue(newGame).lines.join(' '), otherMoves);
  assert.match(getQuestStatus(afterIntro).objective, /Abismo \(Q\).*Massa Infinita \(R\)/);
  assert.match(getElderDialogue(afterIntro).lines.join(' '), /Órbita \(E\).*Abismo \(Q\)/);
});

test('Nexus exploration and boss guidance do not claim he breaks shell', () => {
  const exploration = progression('nexus', { trainingDefeated: true });
  assert.match(getElderDialogue(exploration).lines.join(' '), /Órbita \(E\) no ar/);
  const boss = progression('nexus', { trainingDefeated: true, sealOpened: true }, FRAGMENT_DEFS.length);
  assert.match(getQuestStatus(boss).objective, /desgaste o Golem.*Abismo \(Q\).*Horizonte \(F\)/);
  assert.match(getElderDialogue(boss).lines.join(' '), /não quebram a casca/);
  assert.doesNotMatch(getElderDialogue(boss).lines.join(' '), otherMoves);
});

test('other heroes keep their training and shell-breaking guidance', () => {
  const training = { introCompleted: true };
  const boss = { trainingDefeated: true, sealOpened: true };
  assert.match(getQuestStatus(progression('mage', training)).objective, /Rasura e Colapso/);
  assert.match(getQuestStatus(progression('cogumela', training)).objective, /Acerte Enxerto para carregar o Rebote/);
  assert.match(getQuestStatus(progression('mage', boss, FRAGMENT_DEFS.length)).objective, /Exílio.*Colapso/);
  assert.match(getQuestStatus(progression('cogumela', boss, FRAGMENT_DEFS.length)).objective, /Abra o Jardim perto do Golem/);
});
