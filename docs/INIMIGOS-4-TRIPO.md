# Inimigos 4.0 — Clay Magic
Os 19 modelos são gerados a partir das artes aprovadas do jogo no Tripo HD, com albedo original preservado. Os modelos de produção incluem seus mapas PBR; os arquivos de execução mobile conservam a geometria, UV, rig e textura base. O carregamento usa grupos de arquivos, e só cria os buffers e texturas de cada inimigo quando ele é necessário. Em controles de toque o upload de textura privilegia 1024 px, sem alterar os arquivos de origem de 2048 px.

Os modelos reutilizam o sistema de poses, temporização, ataques, vida, IA, colisões, recompensas, cutscenes e efeitos já presentes no jogo. Humanoides foram rigados como bípede; criaturas com outras anatomias usam rig adequado. A Matriarca permanece flutuante sem pernas. O Artesão possui quatro mãos independentes; a Imperatriz usa a arte nova e os cristais orbitam com a conjuração. O Titã tem adaptação própria da malha e dos encaixes de mãos para os ataques originais. O Slime conserva sua animação elástica, transparência e vida/recompensa.

Os arquivos anteriores ficam apenas como fallback em caso de falha de carregamento; o mapa, os personagens jogáveis e o grimório não foram substituídos nesta atualização.

Validação automatizada: `node --test tests/vale-enemy-tripo-v4.test.mjs tests/vale-herois4*.test.mjs tests/vale-raildo-v11.test.mjs tools/vale-doom-release/arvores-v12.test.mjs`. Os testes exercitam os modelos reais nos estados originais de repouso, caminhada, preparação, golpe, impactos e morte. Não substituem o teste em um Android físico.
