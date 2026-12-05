# Xadrez Tutor ♟

App Android para aprender xadrez em português, com o professor **Clever Hans**: joga com você, explica os erros
perguntando antes de dar a resposta e monta uma aula curta por dia.

**Baixar:** [última versão (APK)](https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/latest) — Android 6.0 ou mais novo.

## O que tem
- **Jogar** contra o computador (Stockfish, 5 níveis), contra um bot que joga como gente (Maia) ou com um amigo no mesmo aparelho.
- **Análise com o professor**: nota de cada lance, precisão e explicação socrática.
- **Treinar**: puzzles do Lichess com rating próprio, "Meus erros" com repetição espaçada, trilha de lições e treino de visão do tabuleiro.
- **Chess.com**: busca partidas já terminadas e guia dentro do site (nunca ajuda em partida em andamento — Fair Play; o app nunca vê sua senha).
- **Perfil**: progresso, conquistas, temas de cores, lembrete diário, backup.
- Atualização automática e puzzles novos sem reinstalar.

## Desenvolvimento
```bash
npm ci
node scripts/fetch-maia.mjs   # modelos do bot humano (não versionados)
npm test                      # testes (Vitest)
npm run e2e                   # fluxos no navegador (Playwright)
npm run dev                   # app no navegador
```
O APK é gerado pelo GitHub Actions a cada push na `main` (`.github/workflows/build-apk.yml`).
Servidor opcional do professor com IA em `server/` (Cloudflare Worker). Plano e histórico: `docs/ROADMAP.md`, `docs/CHANGELOG.md`.

## Privacidade
Veja [docs/PRIVACIDADE.md](docs/PRIVACIDADE.md). O progresso fica só no aparelho.

## Licença e créditos
GPL-3.0-or-later (arquivo `LICENSE`).
- [Stockfish](https://stockfishchess.org) — GPL-3.0.
- [Maia Chess](https://maiachess.com) (modelos maia-1100/1500/1900) — GPL-3.0.
- [chess.js](https://github.com/jhlywa/chess.js) — BSD-2-Clause · [chessground](https://github.com/lichess-org/chessground) — GPL-3.0.
- Puzzles do [banco aberto do Lichess](https://database.lichess.org/#puzzles) — CC0.
- Peças em `public/pieces/` (do repositório [lichess-org/lila](https://github.com/lichess-org/lila), `public/piece/`): cburnett (Colin M.L. Burnett, GPLv2+), chessnut (Alexis Luengas, Apache 2.0), rhosgfx (RhosGFX, CC0 1.0) e fantasy (Maurizio Monge, MIT). Detalhes em `public/pieces/LICENSES.md`. Os tabuleiros (`src/ui/boards.ts`) e os sons dos lances são originais.
- Agentes de desenvolvimento baseados no everything-claude-code (MIT), em `.claude/agents/`.

Xadrez Tutor não é afiliado ao Chess.com nem ao Lichess.
