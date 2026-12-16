# Bots: como a força é montada

**Os ratings são estimativas.** Nenhum foi calibrado em partidas reais; tratar como "ordem de dificuldade" até haver validação.

## Um modelo só (`src/bots/forca.ts`)
`forcaDoRating(rating)` dá os parâmetros-padrão (100–3200). Perfis próprios passam `ajustes` e cada valor vale:

| Parâmetro | Vai para | Efeito |
|---|---|---|
| `depth`, `movetimeMs`, `skill` | motor (Stockfish) | quão fundo calcula; avaliações rasas deixam passar táticas |
| `multiPv` | motor | quantas linhas o bot enxerga; 1 = o próprio Stockfish escolhe |
| `tolerancia` | escolha | só entram lances até N cp piores que o melhor |
| `distracao` | escolha | chance de um deslize plausível (captura, xeque ou peça solta), nunca pior que `erroMax` |
| `pesos` (estilo) | escolha | bônus de captura, xeque, troca, segurança e peão dentro da janela |

Até 1800 o bot escolhe o lance (multiPv > 1); acima, o Stockfish limitado escolhe (multiPv = 1).
Só os ratings abaixo de ~500 têm chance (≤ 5%) de um lance legal qualquer.

## Quem usa o quê
- **Personalidades** (`personalities.ts`): parâmetros e pesos próprios, todos respeitados (`perfilDaPersonalidade`).
- **Liga** (`liga.ts`): 100 bots gerados da mesma curva do rating (+31 pontos por bot), com 6 estilos em rodízio.
- **Stockfish** (8 níveis): rating de `STOCKFISH_RATING` + `depth`, `movetimeMs` e `skill` de `LEVELS` (`perfilDoNivel`).
- **Maia**: modelos ONNX intactos; o Stockfish só entra se o modelo não carregar.

## Testes
`forca.test.ts` usa um motor de brinquedo (`testkit.ts`, material em 2 lances) e posições com semente fixa: confere progressão de força, legalidade, que o iniciante não joga ao acaso, estilos e os 8 níveis. Não substitui medir partidas reais.

## Calibração por partidas reais
Infraestrutura em `src/bots/calibracao/` + `scripts/calibrar-bots.ts` (`npm run calibrar`). Relatórios e dados em `docs/calibracao/` (ver o LEIA-ME de lá). O Elo medido é relativo e não substitui os ratings exibidos; nenhum rating foi alterado por falta de amostra.
