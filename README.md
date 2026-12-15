# Clay Magic — Os Moldados (Beta 0.8)

Action RPG 3D em estética de argila (*stop-motion clay*) para navegador web (PC e Mobile via WebGL1 puro, zero dependências externas), com modelos 3D esculpidos no **Blender 5.2**.

![Modelos esculpidos no Blender](./blender/preview_models.png)

[Jogar no GitHub Pages](https://sacolinhax9-cmyk.github.io/clay-magic-rpg-/)

## Personagens

Use **P** ou toque em **Personagens** para entrar na clareira. Arraste para girar o modelo, selecione o personagem e confirme. No teclado, use as setas e Enter. A partida pausa enquanto você escolhe. Os personagens compartilham a vida, os atributos, a argila e o progresso da campanha. Cada um mantém suas recargas durante a partida. A escolha fica salva no navegador.

| Tecla | Mago | Cogumela |
| --- | --- | --- |
| J ou 5 | **Golpe de cajado** abre uma rachadura no terceiro acerto consecutivo. | **Colheita** recebe um impulso ao acertar de perto. |
| Q ou 1 | **Rasura** aproxima e marca o alvo. | **Enxerto** paralisa e rouba dois impulsos, ou três se interromper um ataque. |
| E ou 2 | **Avanço** atravessa inimigos e reduz recargas. | **Rebote** usa um impulso, se disponível, para ir mais longe e causar mais dano. |
| R ou 3 | **Exílio** arremessa o alvo. | **Repasse** devolve até três impulsos. Uma colisão ou três impulsos quebram a casca do Golem. |
| F ou 4 | **Colapso** detona as marcas em área. | **Jardim da Inércia** captura movimento e projéteis no círculo por quatro segundos. Use F de novo para liberar a força antes do fim. |

Segure J ou o botão de ataque para repetir os golpes. Cogumela guarda até cinco impulsos. Durante o Jardim ou o Colapso, termine a habilidade antes de trocar de personagem.

O modelo original do Cogumela está em `assets/cogumello.glb`. As poses do esqueleto ficam em `src/cogumela.js`, as habilidades em `src/enxerto.js` e a clareira em `src/stage.js`. Para testar o combate, execute `node tests/combat.test.mjs` com Node.js 22.7 ou superior.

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
