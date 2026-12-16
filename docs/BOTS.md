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

## Temperatura do Maia e correspondência oponente ↔ motor
- **Temperatura** (`src/bots/maia.ts`): softmax(logit/T). Medida com `npm run maia-temperatura` (200 posições por modelo, resultados em `docs/calibracao/maia-temperatura.json`). Com T=0,2 o bot só fugia do lance principal em 9–14% das posições; T=1 dá 43–52% mas dobra os erros graves; **T=0,5** (agora o padrão) dá 22–27% com custo pequeno. Sem lances ilegais em nenhuma temperatura; T inválida (NaN, ≤0, enorme) é limitada a 0,05–2; saída de rede inutilizável sorteia entre os legais.
- **Oponente = motor** (`src/screens/play/oponente.ts`): `resolverOponente` (o que a tela mostra) e `lanceDoOponente` (o que joga) partem do mesmo objeto. Persona desconhecida gera erro (antes caía na 1ª personalidade). Se o Maia falhar no meio da partida, o Stockfish limitado responde **e a tela avisa** (`reserva`); antes era silencioso.
- Ratings, curvas de força e Elo dos bots não foram alterados.
