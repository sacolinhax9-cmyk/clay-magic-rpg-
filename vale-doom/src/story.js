import { FRAGMENT_DEFS } from './world.js?v=vale-vivo2-fix1';

/**
 * 3-Act Narrative & Quest Tracker led by the Ancião Moldado.
 * Act 1 — O Teste: Talk to Elder & defeat Mago de Treino.
 * Act 2 — A Exploração: Recover all 8 Arcane Fragments across clearings, ruins & platforms.
 * Act 3 — O Clímax: Return to the Northern Portal, break the seal & defeat Golem de Terracota.
 */

export function getQuestStatus(progression) {
  const mushroom = progression.state.character === 'cogumela';
  const nexus = progression.state.character === 'nexus';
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
  if (!q.talkedElder && !q.trainingDefeated && !q.introCompleted) {
    return {
      actLabel: 'ATO 1 · O TESTE',
      objective: 'Converse com o Ancião Moldado perto da entrada.',
      targetKind: 'elder',
    };
  }
  if (!q.trainingDefeated) {
    return {
      actLabel: 'ATO 1 · O TESTE',
      objective: nexus ? 'Derrote o Mago de Treino com Abismo (Q) e Massa Infinita (R).'
        : mushroom ? 'Use Jardim no Mago de Treino. Acerte Enxerto para carregar o Rebote.' : 'Derrote o Mago de Treino com Rasura e Colapso.',
      targetKind: 'training',
    };
  }
  if (count < total) {
    return {
      actLabel: 'ATO 2 · A EXPLORAÇÃO',
      objective: `Recupere os Fragmentos Arcanos (${count}/${total}) e fortaleça-se na aba Atributos do Grimório.`,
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
    objective: nexus ? 'Desvie com Órbita (E) e desgaste o Golem com Abismo (Q) e Horizonte (F).'
      : mushroom ? 'Abra o Jardim perto do Golem e libere o impulso para quebrar a casca.' : 'Quebre a casca do Golem com Exílio nos pilares ou Colapso.',
    targetKind: 'boss',
  };
}

export function getElderDialogue(progression) {
  const mushroom = progression.state.character === 'cogumela';
  const nexus = progression.state.character === 'nexus';
  const q = progression.state.quest;
  const count = progression.fragmentCount();

  if (q.bossDefeated) {
    return {
      speaker: 'Ancião Moldado',
      subtitle: 'Guardião das Antigas Formas',
      lines: [
        'Você conseguiu, jovem Moldador! A casca do Golem se desfez e a umidade vital voltou a correr pela Floresta dos Moldados.',
        'Os 8 Fragmentos Arcanos agora sustentam o núcleo do Portal. A Secura recuou graças à sua arte.',
        'Se desejar aperfeiçoar sua maestria, pode continuar evoluindo seus atributos no Grimório ou invocar novamente o Golem no Portal Norte.',
      ],
      actions: [
        { id: 'close', label: 'Continuar explorando' },
        { id: 'rematch', label: 'Reinvocar Golem de Terracota' },
      ],
    };
  }

  if (!q.talkedElder && !q.trainingDefeated && !q.introCompleted) {
    return {
      speaker: 'Ancião Moldado',
      subtitle: 'Guardião das Antigas Formas',
      lines: [
        'Bem-vindo à Floresta dos Moldados, aprendiz. Uma praga chamada A Secura está rachando nossa argila e despertando golens hostis.',
        'Antes de entrar nas clareiras, mostre o que sabe contra o Mago de Treino logo à frente.',
        nexus
          ? 'Puxe o inimigo com Abismo (Q), desvie com Órbita (E) e use Massa Infinita (R) para prendê-lo. Horizonte (F) atrai alvos em área.'
          : mushroom
          ? 'Acerte Enxerto (Q) para carregar Rebote (E). Use Repasse (R) para lançar um fungo: o inimigo atingido luta ao seu lado por 6 s. Com Jardim (F), capture projéteis e aperte F de novo para soltar a energia!'
          : 'Use Rasura (Q) e o cajado (J) para abrir rachaduras. Avanço (E) atravessa golpes, Exílio (R) arremessa inimigos e Colapso (F) detona as marcas!',
      ],
      actions: [{ id: 'start_test', label: 'Aceitar o Teste' }],
    };
  }

  if (!q.trainingDefeated) {
    return {
      speaker: 'Ancião Moldado',
      subtitle: 'Ato 1 · O Teste',
      lines: [
        nexus
          ? 'O Mago de Treino espera na clareira norte. Saia da área do ataque com Órbita (E) e use Abismo (Q) para puxá-lo.'
          : mushroom
          ? 'O Mago de Treino espera ao norte. Esquive do ataque e prenda-o com Jardim (F). Use Enxerto (Q) para carregar Rebote (E).'
          : 'O Mago de Treino espera na clareira norte. Desvie de seus projéteis com Avanço (E) e finalize com Colapso (F).',
        'Para recuperar fôlego, descanse no Forno. Abra o Grimório para investir seus pontos de atributo.',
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
        `Alguns fragmentos ficam sobre pilares altos. Combine Pular (Espaço) com ${nexus ? 'Órbita' : mushroom ? 'Rebote' : 'Avanço'} (E) no ar para alcançá-los!${mushroom ? ' Carregue o Rebote com Enxerto antes de subir.' : ''}`,
        'Cada fragmento fortalece sua argila permanentemente. As moedas das vitórias servem para comprar os dois feitiços extras no Grimório.',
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
      nexus
        ? 'As magias do Nexus não quebram a casca. Desvie com Órbita (E) e desgaste o Golem com Abismo (Q) e Horizonte (F), ou troque de personagem para quebrá-la.'
        : mushroom
        ? 'Use Jardim (F) perto do Golem e aperte F de novo para quebrar a casca. O Golem é imune ao fungo do Repasse.'
        : 'Arremesse-o contra os pilares com Exílio (R) ou atinja-o com Colapso (F) para estilhaçar a casca!',
    ],
    actions: [{ id: 'close', label: 'Enfrentar o Guardião!' }],
  };
}
