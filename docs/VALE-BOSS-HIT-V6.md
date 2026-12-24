# Reações de chefes — laboratório V6 aprovado

Fonte: treino-colosso/colosso-reacoes.glb (65 ossos), treino-v8/combo-data.json e treino-v8-colosso-v6/arena.js. Não usa a réplica de vídeo rejeitada. Os SHA-256 exatos estão em boss-hit-v6-data.mjs.

O bake em tools/vale-doom-release/bake-boss-hit-v6.mjs usa o mixer Three.js 0.170.0, a mesma sequência V6, amplificação de tronco/cabeça/braços, cauda de retorno, defasagem V6 da cabeça e ombros, e amostra a 120 Hz. São nove reações distintas (frames-fonte 10, 20, 45, 74, 102, 131, 157, 170 e 198) e a reação carregada do frame 102 em intensidade maior. A pose cambaleante deriva do frame 104 e dura de 1,15 a 1,8 segundos conforme carga, com entradas/saídas suaves.

A jogabilidade usa grupos de articulações ponderados na GPU, não o esqueleto nativo de 65 ossos do laboratório. O retarget traz deltas rotacionais torso/cabeça/braços/antebraços, ajuste normalizado do quadril e limita amplitude em cada silhueta. Os pés e a física permanecem no sistema de apoio original do jogo; portanto os deltas de perna foram medidos no bake mas não substituem a locomoção. A Matriarca e Imperatriz usam o mesmo perfil temporal sem pernas fictícias e preservam a flutuação/ornamentos; o Artesão adapta os braços e as quatro mãos separadas. O Titã usa a mesma resposta no seu rig dedicado, mantendo a trajetória de projéteis independente.

Sem reação ativa, os movimentos Codex, as conjurações, o retorno da marcha e os gatilhos de ataque do chefe são mantidos. A API é startV6BossReaction(e, index, strong, power) após contato válido, tickV6BossReaction(e, dt) por tick, clearV6BossReaction(e) ao reiniciar o inimigo. O módulo anima apenas; dano e atordoamento real são responsabilidade da lógica do jogo.

Validação: node --test tests/vale-boss-hit-v6.test.mjs verifica os dez clipes em cada rig original empacotado, a pose de recuperação, a continuidade do combo, os apoios das pernas e as matrizes finitas. As verificações avaliadas em vértices reais não substituem teste visual completo no aparelho do jogador.
