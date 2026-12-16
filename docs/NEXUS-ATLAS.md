# Alfa Nexus e Atlas

Base Terra Viva 0.37, 632aec7. Abra index.html por HTTP com ?nexus=1&area=core, trocando core por furnace, swamp ou arena (&arena=1 para combate). Use o botão VFX do ambiente para comparar na mesma posição. A preferência persiste localmente e mantém os sinais de combate.

O modelo original recebe poses distintas. F Horizonte concentra a luz no gesto, forma o disco assimétrico com lente e termina em partículas. Mantém a órbita rápida e o campo de 4,5 s. R Dobra Gravitacional sinaliza a captura, a órbita e a devolução. Q Abismo acompanha o alvo mais próximo e marca a queda do meteoro. E Órbita abre a volta por dois segundos. J preserva o combo de cajado.

## Terreno

tools/pack-atlas.py empacota as 49 peças leves do Clay-Magic-Atlas-10-biomas.zip, 108.912 triângulos. A altura vem das faces por interpolação baricêntrica. A expansão horizontal comum triplica a área visual da Clareira. A simulação conserva coordenadas lógicas para distâncias de combate, obstáculos, portais e missões. Objetos originais vêm dos geradores do jogo. Cortes distantes usam aproximação local da transformação. Sem MegaKit ou Vale de Argila.

## Verificação

Execute node --test tests/*.test.mjs. Foram 173 aprovações. Conferimos 187.489 pontos de altura e comparamos obstáculos, arbustos e alvos nas dez regiões. Não houve perda nas contagens. Os grupos podem se sobrepor. Não auditamos cada malha decorativa ou trajeto.

Chromium com SwiftShader, toque emulado 390 × 740 e teclado 660 × 410. Comparamos Clareira, Arena, Fornalha e Pântano com a câmera fixa e até 28 partículas ambientais adicionais no móvel. A devolução de pedra e projéteis foi verificada por testes automatizados. Falta avaliação em aparelho físico.

## Referências

- [NASA Goddard, Jeremy Schnittman](https://science.nasa.gov/svs/black-hole-accretion-disk-visualization/). Quatro quadros orientaram o arco distante, a sombra central e o contraste lateral.
- [Galeria oficial de Elden Ring](https://www.eldenring.jp/movieandimages.html) e [notas da Bandai Namco](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-patch-notes-107). Imagens e texto orientaram postura, preparação e recuperação. Sem análise contínua de gameplay ou extração de recursos. Gestos e efeitos autorais.
