# Rachadura viva do Titã

O Titã fixa a direção ao iniciar o gesto. A distância inicial máxima para escolher o golpe é de 12 unidades. O trajeto termina no máximo a 9,6 unidades do Titã ou 1,85 além do alvo. A simulação testa obstáculos sólidos a cada 0,12 unidade com o raio integral da crista e respeita os limites do domínio. A origem usa a projeção do ponto entre as manoplas no contato, limitada ao trecho livre.

| Tempo | Sinal e efeito |
| --- | --- |
| 0 a 0,78 s | Braços levantados, flexão e contato dos punhos com a terra. Fendas escuras e margens segmentadas delimitam o trajeto. Sem dano. |
| 0,78 a 1,47 s | A crista percorre o trecho livre em 0,69 s. O anel segue o centro da colisão com raio de 1,04. As placas e a poeira que ficam atrás são decorativas. |
| 1,47 a 2,14 s | Recuperação. A terra baixa e os detritos desaparecem. Sem dano adicional. |

O teste entre a posição anterior e atual da crista impede que ela atravesse o jogador entre quadros. Há uma tentativa de dano por golpe, de 22 pontos ou 26 na segunda fase. Saia lateralmente mais de 1,04 unidade do eixo antes da chegada ou mantenha o salto em pelo menos 0,81 durante a passagem. A recarga começa no início do gesto e dura 2,62 s ou 2,42 s na segunda fase. O sorteio evita repetir o golpe quando há outra opção.

Os quatro lotes de geometria da onda são gerados localmente e reaproveitados. Abaixo de 640 pixels de largura há seis fragmentos e três volumes de poeira por lote, metade da camada maior. O aviso permanece completo. Não há partículas persistentes fora da lista de ataques.

## Reprodução

Execute `node --test tests/earth-wave.test.mjs`. O ensaio começa a seis unidades do guardião com `titanRandom` fixado em 0,42 e a recarga zerada. A cada passo de 1/60 s compara o anel desenhado com a zona de dano e testa desvio, salto, parede e interrupção em execuções separadas. O teste usa um renderizador de inspeção de matrizes.
