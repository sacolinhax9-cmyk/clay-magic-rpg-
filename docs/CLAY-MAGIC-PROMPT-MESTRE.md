# Prompt mestre — Clay Magic: combate e mundo vivo II

Trabalhe sobre a versão oficial do GitHub (não crie uma versão separada que elimine o trabalho anterior). Preserve todos os quatro heróis, seus poderes, seus modelos e texturas, o grimório, as expedições, os 19 inimigos/bosses e a arte em massinha/cartoon. Corrija problemas reais antes de prometer resultados. Faça seis frentes simultâneas, com revisão cruzada e integração de segurança.

## Objetivo de combate
Crie um RPG de ação responsivo que combine a leitura das animações e o compromisso de ações de Dark Souls/Elden Ring com o ritmo veloz e os padrões reconhecíveis de Hollow Knight. Referências de experiência, não de copiar recursos, personagens ou ataques. Cada boss deve ter personalidade de movimento, ataques em sequência e aberturas reais; o desafio deve resultar de leitura e decisão, não de dano inevitável, inconsistência ou controle travado. O timing do contato precisa coincidir com o efeito e a telegraph.

- Prepare, acione, recupere: movimentos diferentes em cada fase; ataques rápidos com sinais visuais claros, pausas e retomadas. Bosses pesados transferem peso e afundam o corpo na antecipação, leves aceleram e mudam de direção sem teletransportar. Bosses de conjuração conservam seus poderes e padrões, evitando golpes genéricos idênticos.
- Use as poses reais de Blender e seus F-curves; escale o movimento nos esqueletos corretos (bípede, quadrúpede, membros destacados ou criaturas gelatinosas). Roteiros de combo temporizados no mesmo relógio que a IA e o dano. O Titã mantém encaixe da pedra; Artesão mantém quatro mãos; Matriarca/Imperatriz flutuam; Ouriço mantém rolagem; Slime mantém gelatina e um coin por morte.
- A esquiva universal deve ter silhueta distinta da corrida: baixar o corpo, transferir peso, executar ação evasiva e recuperar postura. Não criar teleporte por cima de obstáculo; sincronizar janela de proteção e custo de fôlego, com controle de toque/teclado e feedback visual.
- Corrida de frente, trás, esquerda e direita para os quatro heróis. Tronco alinhado ao rumo pretendido/câmera ou mira fixada, pernas articuladas, pés plantados e velocidades proporcionais. Sem giro brusco para trás, sem deslizamento e sem mudar as magias antigas.
- Manter tecidos e pés: medir interseções reais na caminhada/corrida/esquiva com a malha original. Corrigir pesos, curvatura, contato e/ou formas corretivas sem encurtar a roupa ou mascarar o problema por textura.
- Mira opcional no inimigo, sem alterar as habilidades originais, permite movimentação lateral e recuo com referência ao boss; soltar mira quando morre, se distancia ou some atrás de obstáculo.

## Mundo e exploração
- Todas as árvores do Tripo permanecem disponíveis no cenário desde a inicialização, próximas e distantes. Culling apenas quando fora da visão; LOD e instanciamento reduzem custo sem árvores sumindo/aparecendo. Árvores proporcionais aos magos: espécies menores e largas ~7–10 m, altas e pinheiros ~10–15 m, variação orgânica. Recalcular as verdadeiras dimensões, raízes, copas e obstáculos, conservando a distribuição e evitando interseções árvore–árvore/rocha.
- Corrigir botão do mapa e validar toque, teclado, abertura, fechamento, foco e viagem existentes. Não colocar mapa ou NPCs dentro do grimório.
- NPCs distintos e espalhados em locais seguros, com modelos 3D visíveis e interagíveis. Quadro de tarefas/bancada, conversa contextual, tarefas aceitas pelo jogador, caçada de slimes, coleta e exploração; acompanhamento e entrega ao NPC, XP e moedas reais, persistência e prevenção de recompensa duplicada. O jogador pode explorar para evoluir sem ser obrigado a derrotar um boss imediatamente.
- Respeitar a física do terreno, biomas, posicionamento dos props, corte e gravidade; nenhuma mudança que repinte/destrua a grama aprovada.

## Direção visual
- Preservar look de argila/massinha original, facetas e traços cartoon limpos. Melhorar material, contrastes, cores das folhas, luz principal/ambiente, sombras, neblina e contornos; eliminar grão e ruído temporal/dither visível. Água e efeitos mágicos continuam distintos.
- Usar shaders GLSL/WebGL, AA e LOD estável e orçamento mobile. Nunca tentar resolver qualidade apenas multiplicando geometria/resolução. Priorizar iluminação clara, atmosfera e imagem estável: qualidade alta com caminho compatível quando o dispositivo não suporta extensões.

## Ferramentas de produção
- Blender (modelagem, rig, F-curves, IK, colisões, renders); Godot (importação, animações, testes de esqueleto e movimento); dados existentes do Tripo e referências de arte já produzidas, sem Meshy. Krea e geração de imagens são opcionais para referência e recursos que realmente faltam, não substituem a malha real; novos processamentos pagos só mediante autorização exigida pelo serviço. 
- Assets/referências gratuitos licenciados do GitHub, Python/NumPy para medições e conversões, JavaScript/WebGL/GLSL para jogo final, meshoptimizer e simplificação/instanciamento para eficiência. Sites/lab, Replit/Sprites/Codex e navegador/testes locais podem ser usados conforme a disponibilidade e necessidade, sem migrar a versão web nem duplicar trabalho só para contabilizar ferramentas. 
- Seis agentes com donos de arquivos claros: renderização/mundo, tecido, locomoção, coreografia/IA, esquiva e NPCs; integração, mapa, mira e regressão no responsável principal.

## Critérios de aceite
1. Modelos reais e animações amostradas, nenhuma declaração falsa de render ou teste. Cada direção e pose deve se mover de forma coerente, contato e loops verificados.
2. Ataques de bosses seguem timings previsíveis, invulnerabilidade e dano consistentes, sem golpes simultâneos impossíveis ou teleporte. Testar combos real-time, interrupção, morte, recuperação e preservação de poderes.
3. Mapa toca/abre/fecha, tarefas e recompensas reais persistem; inventário e progressão anteriores preservados.
4. Árvores e terra visíveis à distância sem pop, testes de colisões e escala no terreno completo, não apenas um diorama; shader validado e geometria real preservada.
5. Regressões automatizadas, teste da entrada publicada via GitHub, distinguir Android físico de navegador remoto sem WebGL. Publicar commit verificável no GitHub Pages e fornecer link depois da publicação.

## Referências
- [PlayStation Studio: bosses FromSoftware](https://blog.playstation.com/2022/02/04/the-best-fromsoftware-bosses-as-picked-by-playstation-studio-devs/).
- [Bandai Namco: guia de combate Elden Ring](https://www.bandainamcoent.com/pt_br/news/elden-ring-introduction-part-4-combat-guide).
- [Team Cherry: padrões de luta e desafios opcionais em Hollow Knight](https://www.teamcherry.com.au/blog/hollow-knights-mega-may-update).
