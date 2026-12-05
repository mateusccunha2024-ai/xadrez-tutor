# Changelog

## Etapa 1 (2026-12-05) · Jogar contra o computador + primeiro APK
- Tabuleiro (chessground) com regras do chess.js; promoção automática para dama.
- Stockfish 19 lite (WASM, single-thread) em Web Worker; 5 níveis, barra de avaliação, dica com seta, desfazer.
- App Android via Capacitor 7 (Android 6.0+), APK compilado no GitHub Actions e publicado em Releases.
- Núcleo `src/chess/` feito pelo agente chess-engine-dev, com 18 testes.

## Etapa 0 (2026-12-05) · Estrutura e equipe de agentes
- CLAUDE.md com o plano e o fluxo de delegação.
- 8 agentes do ECC (everything-claude-code, MIT) + 2 do projeto: chess-engine-dev e lesson-author.
