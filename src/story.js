import { FRAGMENT_DEFS } from './world.js';

/**
 * 3-Act Narrative & Quest Tracker led by the Ancião Moldado.
 * Act 1 — O Teste: Talk to Elder & defeat Mago de Treino.
 * Act 2 — A Exploração: Recover all 8 Arcane Fragments across clearings, ruins & platforms.
 * Act 3 — O Clímax: Return to the Northern Portal, break the seal & defeat Golem de Terracota.
 */

export function getQuestStatus(progression) {
  const q = progression.state.quest;
  const count = progression.fragmentCount();
  const total = FRAGMENT_DEFS.length;

  if (q.bossDefeated) {
    return {
      actLabel: 'EPÍLOGO · FLORESTA RESTAURADA',
      objective: 'A Secura foi contida! Continue explorando ou reenfrente o Golem no Portal.',
      targetKind: 'elder',
    };
  }
  if (!q.talkedElder) {
    return {
      actLabel: 'ATO 1 · O TESTE',
      objective: 'Converse com o Ancião Moldado perto da entrada.',
      targetKind: 'elder',
    };
  }
  if (!q.trainingDefeated) {
    return {
      actLabel: 'ATO 1 · O TESTE',
      objective: 'Derrote o Mago de Treino usando combos (Q Rachadura + F Colapso).',
      targetKind: 'training',
    };
  }
  if (count < total) {
    return {
      actLabel: 'ATO 2 · A EXPLORAÇÃO',
      objective: `Recupere os Fragmentos Arcanos (${count}/${total}) e fortaleça-se na Mesa de Escultura.`,
      targetKind: 'fragment',
    };
  }
  if (!q.sealOpened) {
    return {
      actLabel: 'ATO 3 · O CLÍMAX',
      objective: 'Os 8 fragmentos brilham! Vá ao Portal Norte para abrir o selo do Guardião.',
      targetKind: 'portal',
    };
  }
  return {
    actLabel: 'ATO 3 · O GUARDIÃO CORROMPIDO',
    objective: 'Derrote o Golem de Terracota! Quebre sua casca com Exílio (nos pilares) ou Colapso.',
    targetKind: 'boss',
  };
}

export function getElderDialogue(progression) {
  const q = progression.state.quest;
  const count = progression.fragmentCount();

  if (q.bossDefeated) {
    return {
      speaker: 'Ancião Moldado',
      subtitle: 'Guardião das Antigas Formas',
      lines: [
        'Você conseguiu, jovem Moldador! A casca do Golem se desfez e a umidade vital voltou a correr pela Floresta dos Moldados.',
        'Os 8 Fragmentos Arcanos agora sustentam o núcleo do Portal. A Secura recuou graças à sua arte.',
        'Se desejar aperfeiçoar sua maestria, pode continuar forjando na Mesa de Escultura ou invocar novamente o Golem no Portal Norte.',
      ],
      actions: [
        { id: 'close', label: 'Continuar explorando' },
        { id: 'rematch', label: 'Reinvocar Golem de Terracota' },
      ],
    };
  }

  if (!q.talkedElder) {
    return {
      speaker: 'Ancião Moldado',
      subtitle: 'Guardião das Antigas Formas',
      lines: [
        'Bem-vindo à Floresta dos Moldados, aprendiz. Uma praga chamada A Secura está rachando nossa argila e despertando golens hostis.',
        'Antes de adentrar as clareiras, prove seu domínio das quatro magias contra o Mago de Treino logo à frente.',
        'Lembre-se da sinergia: use Rasura (Q) para acumular Rachadura, Avanço (E) para atravessar golpes e recarregar mais rápido, Exílio (R) contra árvores para impacto extra e Colapso (F) para detonar todas as rachaduras!',
      ],
      actions: [{ id: 'start_test', label: 'Aceitar o Teste' }],
    };
  }

  if (!q.trainingDefeated) {
    return {
      speaker: 'Ancião Moldado',
      subtitle: 'Ato 1 · O Teste',
      lines: [
        'O Mago de Treino espera na clareira norte. Desvie de seus projéteis com Avanço (E) e finalize com Colapso (F).',
        'Se precisar recuperar fôlego ou evoluir atributos com Argila Bruta, visite a Mesa de Escultura ao lado.',
      ],
      actions: [{ id: 'close', label: 'Voltar ao combate' }],
    };
  }

  if (count < FRAGMENT_DEFS.length) {
    return {
      speaker: 'Ancião Moldado',
      subtitle: `Ato 2 · A Exploração (${count}/8 Fragmentos)`,
      lines: [
        'Excelente maestria! Agora a floresta precisa de você. Os 8 Fragmentos Arcanos estão espalhados pelas clareiras, ruínas e platôs elevados.',
        'Alguns fragmentos ficam sobre pilares altos — combine Pular (Espaço) com Avanço (E) no ar para alcançá-los!',
        'Cada fragmento fortalece sua argila permanentemente. Use a Argila Bruta dos inimigos na Mesa de Escultura para cozinhar atributos e modificadores.',
      ],
      actions: [
        { id: 'close', label: 'Explorar a Floresta' },
        { id: 'respawn_training', label: 'Chamar Mago de Treino' },
      ],
    };
  }

  return {
    speaker: 'Ancião Moldado',
    subtitle: 'Ato 3 · O Selo do Portal',
    lines: [
      'Todos os 8 Fragmentos Arcanos ressoam em harmonia! O selo do Portal Norte agora responderá à sua presença.',
      'Cuidado: o Golem de Terracota guarda o portal. Sua casca dura absorve quase todo dano comum.',
      'Arremesse-o contra os pilares da arena usando Exílio (R) ou atinja-o com Colapso (F) para estilhaçar a casca e expor seu núcleo incandescente!',
    ],
    actions: [{ id: 'close', label: 'Enfrentar o Guardião!' }],
  };
}
