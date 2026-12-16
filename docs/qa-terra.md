# Terra Viva II · verificação da arte

A linha de arte partiu de `1b942f1` e recebeu a Beta 0.37 `632aec7`. A comparação usa a Beta 0.37 como base para isolar as mudanças artísticas. O código do jogo testado está em `2cb8d35`.

## Cenas e escopo

- As dez vistas foram renderizadas em Chromium com WebGL, toque, DPR 1 e 393 × 760. Usam a mesma câmera de inspeção em cada par e excluem a interface e os atores para mostrar a paisagem. As vistas de combate mostram poses reproduzidas no motor, com o tempo e o alvo controlados. Há um par adicional do jogo com interface e Ninja usando `?campo=ruinas&ninja=1`.
- A prancha autoral de formas orientou troncos curvos, raízes abertas, pedras em estratos, brotos enrolados e relevos nas criaturas. A prancha de regiões orientou o arco de raízes, o pavilhão, as ruínas, o musgo, as coroas suspensas, os veios, as fissuras e as joias. As pranchas ficam na galeria de revisão. Nenhuma entra no carregamento do jogo.
- O shader do cenário calcula pigmento, rugosidade, pressão e microvariação das normais. As malhas repetidas da clareira compartilham três níveis de detalhe, com limiares diferentes na ida e na volta. Com `ANGLE_instanced_arrays` são desenhadas em grupos. O caminho de compatibilidade usa as mesmas malhas e transformações com desenhos individuais. Os adornos usam os pivôs do GLB apenas quando correspondem à família conhecida.
- A pedra norte mantém 15.492 triângulos no nível mais alto e os dois módulos da ruína têm 15.236 e 13.988. As malhas são construídas diretamente em triângulos. Os modelos menores usam orçamentos próprios. Nem todo objeto do mapa tem LOD ou instanciamento.
- O registro de corte recebe a malha transformada do exemplar no nível visível. A peça cortada sai do lote e a simulação da Beta 0.37 controla os fragmentos. O teste de posicionamento compara o hash de obstáculos, plataformas e fragmentos com o da versão anterior. Os 55 arquivos em `assets/` são idênticos aos da Beta 0.37, inclusive os modelos do Ninja, do Titã e dos outros heróis.

## Medições nas Ruínas

Chromium headless com ANGLE/Vulkan SwiftShader, em duas execuções locais separadas. A tabela mostra a mediana de quatro quadros consecutivos depois do primeiro com o Ninja carregado. O teste contou também os desenhos instanciados e sincronizou a renderização com uma leitura de um pixel por quadro. Os bytes de arquivos são os corpos das respostas locais, incluindo HTML, sem cabeçalhos. Os bytes de buffers somam as chamadas de `bufferData` e incluem reenvios. Não representam memória residente da GPU.

| Medida | Beta 0.37 | Terra Viva II | Variação |
| --- | ---: | ---: | ---: |
| Arquivos solicitados, bytes | 24792726 | 24819830 | +0.1% |
| Chamadas de desenho | 360 | 343 | -4.7% |
| Triângulos enviados | 397535 | 416043 | +4.7% |
| Bytes enviados a buffers até o quadro | 27878874 | 28434650 | +2.0% |
| Tempo com leitura síncrona, ms | 7542.2 | 8733.6 | +15.8% |

Esta amostra mede uma cena e inclui a espera pela renderização em software. Não permite estimar FPS, uso de memória ou tempo de GPU em um Android físico. Também não mede travessia contínua de todos os limites de LOD.

## Regressão

- `node --test tests/*.mjs` passou em 185 de 185 testes, incluindo corte individual de árvores compartilhadas, compatibilidade sem instanciamento e colisão.
- No ensaio de toque com joystick, o herói cruzou o limite da arena, venceu com um golpe corpo a corpo, recebeu 100 XP sem mudança na missão e reencontrou o chefe após sair e voltar. O XP persistiu depois de recarregar. Para isolar a lógica, o chefe começou com 1 ponto de vida e o ensaio suprimiu as chamadas de desenho e o instanciamento. As capturas e a medição acima usam renderização real no navegador.
- Os quadros de ataque são amostras controladas. Não validam uma campanha inteira, todas as combinações de defesa e esquiva nem o equilíbrio de cada luta.
