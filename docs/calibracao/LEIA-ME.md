# Calibração dos bots por partidas reais

Reproduzir: `npm run calibrar -- --jogos 4 --vizinhos 3 --semente 2026 --fatia 0/3 --saida a.json` (rodar as fatias 0/3, 1/3, 2/3) e juntar com
`npm run calibrar -- --juntar a.json b.json c.json --relatorio rel.md --resultados res.json`.
Requer `node scripts/fetch-maia.mjs` (modelos Maia, não versionados). Cada partida usa abertura e cores determinadas pela semente.

## Rodadas incluídas
- `relatorio-rodada1.md` — 432 partidas, 36 bots, cada um contra os 3 vizinhos (semente 2026).
- `relatorio-pares-distantes.md` — Liga 60/70/80/90/100, cada um contra os 4 seguintes, 6 partidas por par (semente 77).

## Leitura honesta
- Elo é **relativo** (só entre estes bots) e **não é rating oficial**; com 4–6 partidas por par o erro é de ±80–125.
- Pares distantes mostram progressão monotônica na Liga alta (2271 → 2329 → 2616 → 2684 → 2970), mas comprimida (~700 Elo para 1250 nominais). Vizinhos a 150 pontos quase não se distinguem a profundidade limitada.
- Bots humanizados (Pipo, Dora, Lia, Vera) jogam acima do nominal contra os níveis de Stockfish e Liga equivalentes; Maia 1500/1900 ficam bem abaixo contra motores (Maia imita erros humanos).
- Em Node o limite por profundidade encerra a busca antes do `movetime`; em celulares o tempo limita mais, então a força real lá tende a ser menor.
- Nenhum rating exibido foi alterado: faltam amostras para isso. Próximo passo: rodadas maiores (≥ 20 partidas por par) antes de ajustar curvas.
