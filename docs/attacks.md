# Ataques das cinco famílias

A cada quatro oportunidades de ataque de chefe, a quarta acrescenta um padrão ao ciclo. As outras três avançam o repertório original. Para inimigos comuns a cadência é de um a cada três. Um obstáculo na direção do alvo cancela o início e libera o ataque habitual. As novas sequências usam apenas criaturas dos biomas externos com as chaves abaixo.

| Família e modelos | Preparação até o primeiro impacto | Aviso e direção a partir do alvo | Discos do chefe e intervalo | Raio do chefe | Recarga do chefe desde o início |
|---|---:|---|---:|---:|---:|
| Botões de turfa · ourico, matriarca | 0,99 s | Esporos verdes brotam em leque e fecham a ponta | 4 × 0,14 s | 1,25 m | 2,95 s |
| Tear de areia · xama, escriba | 0,89 s | Grãos de âmbar riscam uma fileira transversal alternando os lados | 5 × 0,13 s | 1,05 m | 2,95 s |
| Forquilha de gelo · porcelana, gargula, imperatriz | 1,08 s | Cristais celestes se abrem em V para longe do atacante | 5 × 0,10 s | 1,12 m | 3,02 s |
| Veio de brasa · fundido, brasa, fornalha | 0,92 s | Pontas laranjas avançam em linha para longe do atacante | 4 × 0,17 s | 1,16 m | 2,97 s |
| Eco côncavo · sombra, artesao | 1,15 s | Gotas violetas alternam os flancos e retornam em direção ao atacante | 4 × 0,19 s | 1,22 m | 3,26 s |

O alvo fica fixo desde o primeiro quadro. Os braços se recolhem e abrem no contato. O anel vermelho delimita o dano e o preenchimento colorido chega à borda no impacto. A janela para sair de cada disco corresponde à preparação mais o intervalo multiplicado pelo índice do disco, começando em zero. Cada disco verifica o centro do jogador uma vez. Sair da área, obter cobertura ou saltar pelo menos 0,85 evita o contato. A defesa passa pelo cálculo comum de dano do jogo.

Cada sequência permite um único acerto de 84% do dano base do chefe ou 72% do dano base do inimigo comum. O relevo dissipa em 0,33 s. A recuperação termina 0,44 s após o último impacto. Até a próxima oportunidade de ataque ainda passam 1,10 s para chefes ou 0,85 s para os demais. Inimigos comuns usam os dois primeiros discos, com raio e espaçamento a 76%. Se houver cobertura, descartam-se os pontos obstruídos antes do início e a duração diminui conforme o número restante.

## Reprodução

Execute `node --test tests/family-attacks.test.mjs` para repetir cada sequência. Em jogo, mantenha o inimigo à vista e dentro da distância de ataque indicada pela IA por quatro ciclos. Para reproduzir em uma cena de inspeção use o inimigo real do encontro com `familyTurn` em 3 para chefes ou 2 para os demais e recarga zerada. Inicie com `tryFamilyCast(e, player, world)` e avance `updateFamilyCast(e, dt, player, damagePlayer, world)`. Compare o começo, 0,01 s antes do primeiro contato, 0,12 s após o contato e 0,44 s depois do último. O desenho usa `createFamilyFX(renderer,world,H)` uma vez por cena e a função retornada a cada quadro durante a mistura de transparências.

Formas e animações procedurais originais, sem arquivos de terceiros. A malha de partículas é criada na primeira utilização de cada família e compartilhada entre todos os discos. Cada disco usa três desenhos, com até cinco discos por chefe ou dois por inimigo comum.
