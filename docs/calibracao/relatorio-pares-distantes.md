# Pares distantes

Gerado em 2026-12-16. Semente 77; 60 partidas (6 por par, cada bot contra os 4 seguintes na ordem do rating anunciado); motor Stockfish 19 lite (single-thread, WASM em Node); referência de qualidade em profundidade 10.

> **Como ler.** O "Elo relativo" vem só destas partidas entre os próprios bots e foi deslocado para ter a mesma média dos ratings anunciados. Ele diz quem é mais forte que quem e por quanto; **não é rating oficial** nem equivale a Elo de jogadores humanos. Com poucas partidas por par o erro é grande (coluna ±, 1 erro padrão): só diferenças bem maiores que isso são confiáveis. Repita com mais partidas antes de mudar qualquer rating exibido.

## Resultado por bot

| Bot | Anunciado | Elo relativo | ± | Desvio | V/E/D | Pontos | Perda média (cp) | Erros graves | Penduradas/partida | Ilegais |
|---|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|
| Lara (Liga 60) | 1950 | 2271 | 102 | +321 | 1/5/18 | 14.6% | 13 | 0.0% | 3.21 | 0 |
| Wanda (Liga 70) | 2260 | 2329 | 96 | +69 | 1/8/15 | 20.8% | 14 | 0.1% | 4.25 | 0 |
| Gael (Liga 80) | 2570 | 2616 | 90 | +46 | 10/7/7 | 56.3% | 9 | 0.1% | 3.83 | 0 |
| Raquel (Liga 90) | 2890 | 2684 | 92 | -206 | 13/5/6 | 64.6% | 10 | 0.2% | 4.00 | 0 |
| Bobby Mega Blaster (Liga 100) | 3200 | 2970 | 125 | -230 | 21/3/0 | 93.8% | 4 | 0.0% | 3.88 | 0 |

Desvio = Elo relativo − rating anunciado. Erro grave = lance que perde ≥ 300 cp segundo o motor de referência; "penduradas" = lances que deixaram uma peça nova atacada sem defesa ou por peça menor.

## Níveis vizinhos

O bot mais forte (pelo anunciado) vence o vizinho de baixo com folga? "Sim" = limite inferior do intervalo de 95% acima de 50%.

| Mais fraco | Mais forte | Partidas | Pontos do mais forte | IC 95% | Diferença (Elo) | Distingue? |
|---|---|---:|---:|---|---:|---|
| Lara (Liga 60) | Wanda (Liga 70) | 6 | 50.0% | 10.0%–90.0% | +0 | não |
| Wanda (Liga 70) | Gael (Liga 80) | 6 | 75.0% | 40.4%–100.0% | +191 | não |
| Gael (Liga 80) | Raquel (Liga 90) | 6 | 50.0% | 10.0%–90.0% | +0 | não |
| Raquel (Liga 90) | Bobby Mega Blaster (Liga 100) | 6 | 83.3% | 53.5%–100.0% | +280 | sim |

## Por fase da partida

Perda média (cp) por lance e % de erros graves em cada fase.

| Bot | Abertura | Meio-jogo | Final |
|---|---|---|---|
| Lara (Liga 60) | 11 (0.0%) | 14 (0.0%) | 13 (0.0%) |
| Wanda (Liga 70) | 10 (0.0%) | 16 (0.1%) | 12 (0.0%) |
| Gael (Liga 80) | 7 (0.0%) | 9 (0.0%) | 10 (0.2%) |
| Raquel (Liga 90) | 7 (0.0%) | 9 (0.0%) | 14 (0.5%) |
| Bobby Mega Blaster (Liga 100) | 3 (0.0%) | 4 (0.0%) | 3 (0.0%) |

## Brancas e pretas

No total as brancas fizeram 53.3% dos pontos em 60 partidas (vantagem normal do xadrez: ~52–55%).

| Bot | Com brancas | Com pretas |
|---|---:|---:|
| Lara (Liga 60) | 8.3% (12) | 20.8% (12) |
| Wanda (Liga 70) | 20.8% (12) | 20.8% (12) |
| Gael (Liga 80) | 62.5% (12) | 50.0% (12) |
| Raquel (Liga 90) | 75.0% (12) | 54.2% (12) |
| Bobby Mega Blaster (Liga 100) | 100.0% (12) | 87.5% (12) |

## Integridade

- Lances ilegais devolvidos pelos bots: **0** (cada um foi trocado pelo primeiro lance legal para a partida continuar).
- Términos: limite 7, repeticao 7, adjudicado 46.
- Média de 107 meios-lances por partida.
