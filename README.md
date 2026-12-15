# Clay Magic — Os Moldados (Beta 0.7)

Action RPG 3D em estética de argila (*stop-motion clay*) para navegador web (PC e Mobile via WebGL1 puro, zero dependências externas), com modelos 3D esculpidos no **Blender 5.2**.

![Modelos esculpidos no Blender](./blender/preview_models.png)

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
| Rasura / Avanço / Exílio / Colapso | `Q` / `E` / `R` / `F` | Pad mágico |
| Interagir (Ancião / Mesa / Portal) | `T` ou `Enter` | Botão contextual |
| Câmera / Zoom | Arrastar / Scroll | Arrastar / Pinça |

## Regerar os Modelos 3D no Blender

```bash
blender --background --python blender/sculpt_models.py
```
