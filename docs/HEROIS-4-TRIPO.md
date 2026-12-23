# Heróis 4.0 (Tripo)
- Mago Espacial, Maga de Energia e Nexus: malhas 3D geradas das próprias artes com Tripo HD v3.1, textura base 2K, rigs Mixamo de 65 ossos.
- 19.274, 19.732 e 19.134 triângulos, respectivamente. As versões mobile incluem o albedo original; os mapas PBR completos ficam nos modelos de produção.
- Os quatro clipes ativos da Cogumela V11 (Raildo V11 e Sophia, licenças preservadas em `vale-doom/assets/locomocao`) foram transferidos às proporções de cada esqueleto. Mantidas as durações originais e a física, inclusive a lógica de salto.
- Correções locais de pesos em áreas de manto, sem alterar a arte. Shader de material cartoon do Vale, ativado apenas nesses três novos modelos. Os caminhos anteriores permanecem como fallback.
- Cogumela V11, mapas, grimório, feitiços e gramado não alterados.
- Testes: `node --test tests/vale-herois4*.test.mjs tests/vale-raildo-v11.test.mjs`. Quatro testes passaram; cada arquivo e poses inspecionados no Blender, shader GLSL conferido em GLES. Android físico não testado.
