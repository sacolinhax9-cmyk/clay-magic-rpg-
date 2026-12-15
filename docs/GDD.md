# Clay Magic — Os Moldados (Game Design Document)

**Versão Base:** Alpha 0.4 → Beta 0.7 (WebGL1 modular + Blender 5.2)  
**Direção de Arte Travada:** *Stop-Motion Massinha Fosca* (acabamento aveludado de argila moldada à mão, granulação tátil, iluminação suave de diorama pastel, animação quantizada em 12 fps e brilho reservado apenas aos cristais arcanos/runas)  
**Gênero:** Action RPG 3D de Exploração e Combate em Zonas  
**Plataforma:** Navegador Web (PC e Mobile via WebGL)  
**Referências de Escopo:** *Zelda* clássico, *Tunic*, *Hades* (adaptado para 3D leve)

---

## 1. Conceito e Premissa

### A História
A **Floresta dos Moldados** foi esculpida por antigos artesãos arcanos, mas uma praga chamada **A Secura** (ou *Rachadura*) está endurecendo e corrompendo as criaturas de argila, transformando-as em golens hostis.

### O Papel do Jogador
Você é um **Moldador** que precisa explorar a floresta, recuperar os **8 Fragmentos Arcanos** para estabilizar o núcleo mágico da região e derrotar o **Golem de Terracota** (Guardião Corrompido) que bloqueia o portal central.

---

## 2. Sistema de Combate e Sinergias

| Tecla | Habilidade | Função Tática | Sinergia / Mecânica RPG |
| :--- | :--- | :--- | :--- |
| **Q** | **Rasura** | Ataque rápido principal | Desgasta a argila do inimigo e aplica acúmulos de **Rachadura** (até 3 marcas). |
| **E** | **Avanço** | Esquiva rápida (5 cargas) | Atravessar um inimigo durante o *dash* deixa um rastro arcano e acelera a recarga de energia/habilidades. |
| **R** | **Exílio** | Controle de grupo | Empurra inimigos para longe; jogar inimigos contra árvores, pedras ou paredes causa **dano extra de impacto** e atordoamento. |
| **F** | **Colapso** | Habilidade Suprema | Detona todas as marcas de **Rachadura** em área, causando dano massivo proporcional aos acúmulos. |

---

## 3. Progressão de RPG: "A Mesa de Escultura"

### Recursos
1. **Fragmentos Arcanos (`0 / 8`):** Espalhados pelo mapa em pontos de interesse. Cada fragmento coletado concede um bônus permanente (PV máximo, dano mágico ou taxa de recarga) e desbloqueia o selo da arena do chefe.
2. **Argila Bruta:** Recurso deixado por inimigos derrotados, usado para evoluir atributos e comprar modificadores.

### Atributos ("Cozimento")
Evoluídos ao interagir com o **Altar/Forno (Mesa de Escultura)** no centro da floresta:
* **Maleabilidade:** Aumenta velocidade de movimento e reduz o tempo de recarga das cargas de *Avanço*.
* **Densidade:** Aumenta os Pontos de Vida (PV) máximos e a resistência a golpes.
* **Potência:** Aumenta o dano base de *Rasura*, *Exílio* e *Colapso*.

### Modificadores de Magia (Builds)
* **Rasura Perfurante:** Atravessa múltiplos inimigos em linha.
* **Avanço Explosivo:** Deixa uma onda de choque no ponto de saída e chegada.
* **Exílio Gravitacional:** Puxa os inimigos para o centro em vez de empurrar (ideal para preparar o *Colapso*).

---

## 4. Bestiário (Esculpido no Blender)
1. **Moldado Errante (Corpo a corpo):** Argila escura/ressecada. Patrulha áreas e realiza investidas telegrafadas.
2. **Mago Rachado (Distância):** Evolução do *Mago de Treino*. Mantém distância e dispara projéteis lentos.
3. **Golem de Terracota (Chefe da Floresta):** Escala gigante, coloração terracota. Possui **casca dura** que reduz dano normal até ser quebrada por *Exílio* (contra obstáculos) ou *Colapso*. Alterna fases de ataque em área.

---

## 5. Estrutura de Missões (3 Atos)
Conduzida pelo NPC **Ancião Moldado** na entrada da floresta:
1. **Ato 1 — O Teste:** Conversar com o Ancião e derrotar o *Mago de Treino*.
2. **Ato 2 — A Exploração:** Coletar os 8 Fragmentos Arcanos em clareiras, ruínas e pequenas plataformas (`Pular` + `Avanço`).
3. **Ato 3 — O Clímax:** Retornar ao Portal/Altar Central, abrir o selo com os 8 fragmentos e derrotar o *Golem de Terracota*.

---

## 6. Roadmap
* **Fase 1 (Alpha 0.5):** Combate com sinergias, barra de PV do jogador, IA de ataque e bestiário patrulhando a floresta.
* **Fase 2 (Alpha 0.6):** Bônus reais nos 8 Fragmentos Arcanos, drop de Argila Bruta, Mesa de Escultura (atributos + modificadores) e save em `localStorage`.
* **Fase 3 (Beta 0.7):** NPC Ancião com diálogos por ato, rastreador de missão no HUD, plataformas de exploração e batalha contra o Golem de Terracota.
