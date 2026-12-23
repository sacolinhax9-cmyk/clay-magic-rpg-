# Vale Vivo — roteiro de integração

Atualização sobre `7c1e4031`: conserva modelos de personagens jogáveis, as 19 artes/rigs de inimigos, habilidades e progressão que já estavam no jogo.

## Esquiva universal
C (PC) ou botão Esquivar no controle de toque. Usar com joystick/teclado para escolher a direção; sem direção, o mago recua. Cada esquiva custa 30 de 100 de fôlego, recuperado com o tempo. Tem uma janela breve de invulnerabilidade durante o movimento, recuperação e compromisso de ataque, sem substituir Órbita, Rebote, os dashes ou outros feitiços. O movimento é varrido contra o chão e os obstáculos, sem atravessar pedras, árvores ou grandes degraus. As animações são independentes da transformação dos feitiços. Três esquivas sucessivas são possíveis a partir do fôlego cheio.

## Referência de combate
Inspirado pelo ritmo de preparação, reação e abertura dos jogos Souls, sem copiar animações, assets ou personagens de outros jogos. As fases e poderes do Clay Magic permanecem próprios. Referência: [os bosses da FromSoftware segundo os desenvolvedores da PlayStation](https://blog.playstation.com/2022/02/04/the-best-fromsoftware-bosses-as-picked-by-playstation-studio-devs/) e [guia PlayStation de jogos desafiadores](https://www.playstation.com/en-us/editorial/the-most-challenging-games-on-ps4-essential-buyers-guide/).

## Exploração
O caderno Expedições oferece desafios diferentes nos biomas, incluindo enigmas, cartografia e percurso por tempo. Os pontos têm marcadores 3D e são interativos pelo botão de contexto/T, sem bloquear a jornada principal. As recompensas usam progressão persistente e não podem ser duplicadas por recarga.

## Validação
Testes de simulação e regressão do projeto, com verificação de modelos, geometrias, colisões, estados e entradas. O ambiente remoto não tinha executável Chromium/WebGL para confirmar desempenho no Android físico. O jogador deve testar a fluidez e usabilidade do novo ritmo no dispositivo real.

## Revisão do cenário
A revisão detectou originalmente sobreposições de 29 pares de raízes de árvores, 9 pares de árvores/rochas e 8 pares de rochas, além de hitboxes pequenas para rochas. A distribuição usa um resolvedor determinístico de posições e coliders baseados na largura real de malhas, preserva a flora, recoloca pontos inseguros na região e troca também os modelos antigos que estavam escondidos na cenografia. A colisão vertical usa a altura real da rocha, permitindo subir quando a geometria permite. O teste de inicialização do mapa verifica polígonos sólidos não sobrepostos, posição segura, salto sobre rocha e integração do corte/gravidade.
