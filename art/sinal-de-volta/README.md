# Sinal de Volta — arte editável

- `cenario.aseprite`: 288 × 112 px, quatro camadas: céu, serras, torres e trilho. Os PNGs RGBA correspondentes são `sky.png`, `ridges.png`, `towers.png` e `track.png`. Exporte uma camada visível por vez, mantendo as dimensões completas e a transparência. As camadas repetem na horizontal; use o modo de mosaico para conferir a emenda.
- `gatinho.aseprite`: cinco quadros de 24 × 18 px, nesta ordem: corrida A, corrida B, salto, agachamento e impacto. Exporte como uma única faixa horizontal, sem espaçamento ou aparar bordas, para `gatinho.png` (120 × 18 px).
- Os PNGs usados pelo navegador ficam em `ui/assets/sinal-de-volta/` e são mostrados em escala 2× sem suavização. Os fontes editáveis não fazem parte do pacote da interface.

Os arquivos foram gerados no [formato documentado do Aseprite](https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md); nenhuma licença do editor é necessária para rodar o jogo.
