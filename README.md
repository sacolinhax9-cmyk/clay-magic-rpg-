# Clay Magic — Os Moldados (Beta 0.37 · Terra Viva)

## Prévia de melhorias v5

Esta branch é uma prévia separada do beta. [Jogar](https://clay-magic-previa-melhorias.esteemedperiwinkle16.chatgpt.site/) · [Antes e depois dos chefes](https://clay-magic-previa-melhorias.esteemedperiwinkle16.chatgpt.site/chefes/). Os links da prévia podem pedir login.

- Seis novas skins 3D de chefes, com o modelo original do Titã Primordial preservado.
- Combate com avisos mais legíveis, combos e esquiva mais responsivos e efeitos cartoon.
- Nuvens independentes do mouse, barra de chefe ajustada para telas menores, carregamento de modelos em segundo plano e recuperação manual após perda de WebGL.
- Mago 2.0 entra com carregamento progressivo.

Para rodar esta branch localmente: `python3 -m http.server 8080`. Jogo em `/`, galeria em `/chefes/`. Testes de regressão da prévia: `node --test tests/boss-clay.test.mjs tests/encounter-signatures.test.mjs`.


- **Ninja da Lua**: katana, combo com os dois clipes aprovados, Corte Traçado de cinco segundos e dash com cambalhota para frente.
- **Cortes no cenário**: corte apenas na geometria atingida; os fragmentos dos objetos ficam no chão durante a sessão. O terreno ganha cicatrizes e lascas; interações de missão preservadas. Chefes sofrem dano sem se dividir.
- **Nexus**: Abismo acompanha o inimigo hostil mais próximo; Dobra captura e devolve projéteis, inclusive o pedregulho do Titã; Órbita permite retorno; Horizonte termina em explosão de partículas.
- **Mapa e combate**: dez regiões com visual em massinha, arbustos atravessáveis que balançam e Rachadura Viva do Titã. Mago, Nexus e Cogumela recebem as novas animações de cajado integradas na prévia Terra Viva.

A partida normal abre na Clareira. Use `?arena=1` para ir direto ao Titã, `?campo=ruinas` para ir às Ruínas, e combine com `&ninja=1` ou `&nexus=1` para escolher o personagem. O save usa a mesma chave das betas anteriores.

Action RPG 3D em estética de argila (*stop-motion clay*) para navegador web (PC e Mobile via WebGL1 puro, zero dependências externas), com modelos 3D esculpidos no **Blender 5.2**.

![Modelos esculpidos no Blender](./blender/preview_models.png)

[Jogar no GitHub Pages](https://sacolinhax9-cmyk.github.io/clay-magic-rpg-/)

## Personagens

Use **P**, toque em **Personagens** ou interaja com o arco perto do ponto inicial para entrar no **Santuário dos Moldes**. Experimente as poses **Parado**, **Andar**, **Correr** e **Pular** antes de equipar. O Santuário não consome vida nem avança o combate. Arraste para girar o modelo, selecione o personagem e confirme. No teclado, use as setas para escolher e Enter para confirmar no botão de equipar. A partida pausa enquanto você escolhe. Os personagens compartilham a vida, os atributos, a argila e o progresso da campanha. Cada um mantém suas recargas durante a partida. A escolha fica salva no navegador.

| Tecla | Mago | Cogumela |
| --- | --- | --- |
| J ou 5 | **Golpe de cajado** abre uma rachadura no terceiro acerto consecutivo. | **Colheita** recebe um impulso ao acertar de perto. |
| Q ou 1 | **Rasura** aproxima e marca o alvo. | **Enxerto** paralisa e rouba dois impulsos, ou três se interromper um ataque. |
| E ou 2 | **Avanço** atravessa inimigos e reduz recargas. | **Rebote** consome uma carga obtida ao acertar Enxerto. |
| R ou 3 | **Exílio** arremessa o alvo. | **Repasse** lança um fungo que torna um inimigo aliado por 6 s. Chefes são imunes. |
| F ou 4 | **Colapso** detona as marcas em área. | **Jardim da Inércia** captura movimento e projéteis no círculo por quatro segundos. Use F de novo para liberar a força antes do fim. |

Segure J ou o botão de ataque para repetir os golpes. Cogumela guarda até cinco impulsos. Durante o Jardim ou o Colapso, termine a habilidade antes de trocar de personagem.

O modelo original do Cogumela está em `assets/cogumello.glb`. As poses do esqueleto ficam em `src/cogumela.js`, as habilidades em `src/enxerto.js` e a clareira em `src/stage.js`. Para testar o combate, execute `node tests/combat.test.mjs` com Node.js 22.7 ou superior.

### Ninja da Lua

**J** corpo a corpo, **Q** armamento do corte (arraste e solte no cenário), **E** cambalhota. No celular, use os botões correspondentes.

### Nexus

O único visual jogável do Nexus é o arquivo original em 4K, incluído no HTML completo. O jogo carrega o modelo automaticamente no Santuário. Não há substituto nem seletor de modelo. O original não tem esqueleto: usa deformação localizada e exige WebGL com índices de 32 bits e suporte a texturas 4K.

- **Q:** Abismo; **E:** Órbita; **R:** Dobra Gravitacional; **F:** Horizonte.
- O Nexus compartilha a progressão e os PV dos demais, mas mantém suas próprias recargas e densidade.
- O Santuário fica ao sul do Portal Norte, com um arco lilás, e é independente da campanha.

### Exportação para testar sem servidor

Para gerar o HTML completo: `python3 export_html.py Clay_Magic_Beta_0_23.html /caminho/para/Nexus.glb`. Sem o segundo argumento, o HTML de desenvolvimento não inclui um Nexus jogável.

A Beta 0.10 sincroniza passada, corrida, salto e pouso nos três heróis. As magias têm paletas e efeitos próprios, com partículas e faixas desenhadas em lote.

Na Beta 0.11, Abismo e Horizonte usam uma distorção óptica da própria cena, com sombra central e disco de plasma. Órbita e Massa usam padrões de refração próprios. No Jardim da Inércia, cada inimigo capturado ganha uma roda de cogumelos com brotação escalonada e chapéus elásticos. Alcance, dano, recargas e progressão não foram alterados.

Testes: `node --test tests/combat.test.mjs tests/locomotion.test.mjs`.

## Recursos Implementados

- **Modelos 3D Esculpidos no Blender 5.2 (`blender/sculpt_models.py`):**
  - Pipeline real de escultura em argila com `Voxel Remesh`, `Smooth`, deslocamento de argila (`CLOUDS`), rachaduras da Secura (`VORONOI`), retopologia para mobile WebGL (`DECIMATE`) e pintura de *vertex colors* com sombreamento de cavidade/AO:
  - `moldado_errante.glb` — Inimigo corpo a corpo de argila ressecada
  - `mago_rachado.glb` — Inimigo à distância corrompido
  - `golem_terracota.glb` — Chefe da floresta com casca dura e núcleo incandescente
  - `anciao_moldado.glb` — NPC guia dos 3 atos
  - `mesa_escultura.glb` — Altar / Forno central de cozimento
  - `fragmento_arcano.glb` — Cristais arcanos sobre base de lótus em argila
- **Sistema de Combate com Sinergias (`src/combat.js`):**
  - `Q` **Rasura:** ataque rápido que acumula até 3 marcas de **Rachadura** (com veias brilhantes no shader).
  - `E` **Avanço:** esquiva com 5 cargas que atravessa inimigos, deixando rastro arcano e acelerando a recarga das magias.
  - `R` **Exílio:** empurra inimigos; colidir contra árvores, pedras ou pilares causa **dano extra de impacto**, atordoamento e **quebra a Casca Dura do Golem**.
  - `F` **Colapso:** habilidade suprema em área que detona todas as marcas de **Rachadura** e quebra a casca do chefe.
- **Progressão — A Mesa de Escultura (`src/progression.js`):**
  - **8 Fragmentos Arcanos** espalhados por clareiras, ruínas e plataformas elevadas (`Pular` + `Avanço`), cada um concedendo bônus permanente real.
  - **Argila Bruta** dropada por inimigos para evoluir **Maleabilidade**, **Densidade** e **Potência**, além de moldar e equipar 3 modificadores (*Rasura Perfurante*, *Avanço Explosivo* e *Exílio Gravitacional*).
  - **Save automático** em `localStorage`.
- **Narrativa em 3 Atos & Chefe (`src/story.js`, `src/enemies.js`):**
  - **Ato 1 — O Teste:** diálogo com o Ancião Moldado e duelo contra o *Mago de Treino*.
  - **Ato 2 — A Exploração:** recuperação dos 8 Fragmentos Arcanos enfrentando *Moldados Errantes* e *Magos Rachados*.
  - **Ato 3 — O Clímax:** abertura do selo do Portal Norte e batalha em fases contra o *Golem de Terracota*.

## Como Rodar Localmente

Como o jogo usa ES Modules e carrega arquivos `.glb` via `fetch`, sirva a pasta com qualquer servidor HTTP estático:

```bash
python3 -m http.server 8080
```

Abra `http://localhost:8080` no navegador.

## Controles

| Ação | PC | Mobile |
| :--- | :--- | :--- |
| Mover | `WASD` / Setas | Joystick virtual |
| Correr / Pular | `Shift` / `Espaço` | Botões **Correr** / **Pular** |
| Escolher personagem | `P` | **Personagens** |
| Corpo a corpo | `J` ou `5` | **Golpe** ou **Colheita** |
| Magias | `Q` / `E` / `R` / `F` ou `1` a `4` | Pad mágico |
| Mesa / Centralizar câmera / Som | `M` / `C` / `V` | Botões no canto superior direito |
| Interagir (Ancião / Mesa / Portal) | `T` ou `Enter` | Botão contextual |
| Câmera / Zoom | Arrastar / Scroll | Arrastar / Pinça |

## Regerar os Modelos 3D no Blender

```bash
blender --background --python blender/sculpt_models.py
```

Na Beta 0.12, a passada alterna apoio e balanço, anda e corre com ciclos conectados, reage às curvas e muda de postura na subida, no ar e no pouso. O núcleo é compartilhado entre Mago, Cogumela e Nexus sem alterar controles, velocidade ou habilidades.

Na Beta 0.13, uma inversão forte do joystick em movimento ativa uma passada de frenagem, giro sobre um pé e arrancada. Curvas leves, saltos e habilidades mantêm o comportamento anterior.

Na Beta 0.14, o corpo a corpo tem preparação, contato sincronizado e recuperação. O treino inicial guia uma esquiva e uma habilidade para premiar o fragmento da Clareira. O Investidor trava a direção da investida antes de atacar. A edição distribuída inclui o Nexus original em 4K, sem importação manual.


## Beta 0.15: direção de animação

Escopo visual: locomoção, apoio dos pés, recuo, golpes e habilidades dos três heróis, além da preparação, reações e queda dos inimigos. A prévia em Personagens reproduz as mesmas poses usadas em jogo. Velocidade, dano, hitboxes, controles, recargas e progressão continuam como na Beta 0.14.

Referências de estudo, sem importar código ou recursos: [Kena: Bridge of Spirits, Ember Lab](https://emberlab.com/bridge/), para contraste entre postura de repouso e ação, [Hades, trailer oficial da Supergiant](https://www.youtube.com/watch?v=Bz8l935Bv0Y), para legibilidade e ritmo do combate, e [Ozz, exemplo de mistura de animações](https://github.com/guillaumeblanc/ozz-animation/blob/master/samples/blend/README.md) e [Ozz, exemplo de articulação em dois segmentos](https://github.com/guillaumeblanc/ozz-animation/blob/master/samples/two_bone_ik/README.md) como referências técnicas.

## Beta 0.16: pousos e correções

A pose de voo se mistura com a passada ao pousar. O botão Correr mantém a entrada enquanto houver outro dedo pressionado ou Shift ativo. O Ancião e o objetivo usam as habilidades do personagem selecionado também para Nexus. A regra de dano e o alcance dos ataques permanecem iguais.

## Beta 0.17: tronco na caminhada

Quadril, caixa torácica e ombros acompanham a fase da passada em momentos diferentes no Mago, na Cogumela e no Nexus, incluindo o original 4K. O ajuste vive acima das pernas e não muda o caminho dos pés, a velocidade, os controles, os golpes ou a progressão.

## Beta 0.19: objetivos e Mesa de Escultura

O objetivo da missão continua legível no celular deitado, com expansão por toque. A Mesa informa a recarga efetiva da Órbita e identifica os modificadores exclusivos do Mago. As regras de combate, as recargas e as compras já gravadas não mudam.

## Beta 0.20: direção do objetivo

O HUD mostra uma seta relativa à câmera apontando para o próximo objetivo. Na fase de exploração, orienta para um fragmento por vez e avisa se estiver numa plataforma acima. A indicação some perto do alvo ou ao abrir menus; missões e progressão seguem iguais.

## Beta 0.21: dicas do Golem por personagem

A barra da casca dá a dica apropriada para Mago, Cogumela ou Nexus. O aviso de endurecimento remete à dica do personagem. A Mesa explica o que Maleabilidade e Potência realmente fazem para quem está equipado. Nenhuma regra de dano, casca, recarga ou progressão foi alterada.

## Beta 0.22: locomoção mais suave

O Mago ganha uma barra de tecido independente dos passos: a frente abre espaço para a passada e a parte traseira acompanha perto do chão. A Cogumela corre mais ereta, com menos balanço rápido no tronco e no chapéu. No Nexus original 4K, o cajado acompanha a mão e deixa de ser deformado junto de um pé. Os três preservam brevemente a pose ao decolar e suavizam a transição de volta ao chão. Velocidade, física, controles, combate e progressão não foram alterados.

## Beta 0.23: Rasura luminosa

A Rasura abre uma fenda azul-violeta com núcleo claro, rastro afilado e faíscas curtas no impacto, em vez de um corte escuro. A versão perfurante usa o mesmo efeito em cada alvo acertado. Dano, alcance, puxão, Rachadura, recarga e demais habilidades permanecem iguais.

## Beta 0.24 Leve

A edição leve inclui uma cópia otimizada do mesmo Nexus: cerca de 380 mil triângulos e texturas de 2048 px. Os arquivos do Mago, da Cogumela e do cenário não foram alterados. Para reproduzir, execute `node tools/optimize-nexus.mjs /caminho/Nexus.glb Nexus-Mobile.glb` conforme os requisitos documentados no script e depois `python3 export_html.py Clay_Magic_Beta_0_24_Leve.html Nexus-Mobile.glb --mobile`. Para manter a edição de 4K, passe o Nexus.glb original ao exportador sem `--mobile`.

## Beta 0.25

O Mago conserva a capa comprida e a passada original, com as pernas visíveis apenas abaixo da abertura da barra. Na Cogumela, a coluna, o peito e o chapéu acompanham a passada em tempos levemente diferentes. Controles, velocidade, modelos e combate não mudaram.

## Beta 0.26

A Cogumela usa uma transferência de peso na cintura e balanço de braços em oposição aos pés. A barra traseira da capa do Nexus acompanha a passada sem mudar o modelo. O cajado do Nexus tem uma sequência de três golpes: varrida, revés e golpe descendente. O dano, o alcance, o tempo de recuperação e as habilidades não mudaram.

## Beta 0.27

Repasse arremessa o primeiro alvo e passa o impulso a um segundo inimigo se houver contato no caminho. O primeiro para na batida; o segundo recebe uma parte do impacto e é lançado. Paredes interrompem a passagem, e o arremesso ainda funciona contra um alvo sozinho. Jardim da Inércia e o custo em impulsos não mudaram.

## Beta 0.28

O Repasse agora dispara um fungo: quem for atingido vira aliado por 6 s e luta contra os outros inimigos. Paredes barram o fungo e o Golem é imune; para quebrar a casca, capture-o no Jardim e libere a força. Rebote só consome impulsos roubados com Enxerto, nunca os de Colheita. A interface mostra as cargas disponíveis.

## Beta 0.29 — Floresta aberta

Área jogável cerca de três vezes maior, com trilhas conectadas e um mapa que abre pelo botão **Mapa** (B). Os Magos Rachados ficam nas Ruínas a leste; os Moldados Errantes habitam o Bosque a oeste; o Mirante dos Esporos fica ao sul. Ao entrar no círculo da **Arena do Golem** ao norte, o combate começa. Cada vitória rende 100 XP de Arena, gravados no save. Saia do círculo e volte para repetir. Esse XP é separado: não altera os atributos nem avança a missão. O Golem da história, o Portal Norte, a clareira inicial e os oito fragmentos continuam no jogo.

### Prévia do Vale de Argila

Esta branch é independente do beta principal. O mapa jogável usa a Clareira e o bosque como ponto de partida, biomas grandes nas bordas, trilhas de ligação e uma arena plana para a Imperatriz no pico nevado. Cada família de inimigos permanece no próprio bioma.

Para testar: sirva a raiz deste checkout por HTTP estático (por exemplo, `python3 -m http.server 8080`) e abra a página no navegador. Testes automatizados: `node --test tests/*.test.mjs`.

Créditos dos recursos do Vale:
- Relevo adaptado de [Terrain 002, ambientCG](https://ambientcg.com/view?id=Terrain002), CC0 1.0.
- Vegetação e objetos adaptados do Stylized Nature MegaKit Standard, de [Quaternius](https://quaternius.com/), CC0 1.0 (conforme licença distribuída no pacote).
