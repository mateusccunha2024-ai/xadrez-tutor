# Changelog

## C2 (2026-12-05) · Atualização automática
- O app procura versão nova sozinho (a cada 12 h) e avisa com as novidades; "Baixar e instalar" abre o APK no navegador.
- Puzzles novos chegam sem reinstalar: baixados, conferidos e guardados no aparelho.
- Perfil → "Atualização": versão instalada e botão "Procurar atualização".

## C1 (2026-12-05) · Temas de cores
- Perfil → "Cores do app": Escuro, Claro, Madeira, Azul e Alto contraste; trocam o app e as casas do tabuleiro na hora.
- Escolha salva no aparelho; barra do sistema acompanha o tema.
- Teste automático de contraste (WCAG AA) para textos, botões, foco e selos de lance de cada tema.

## Fase A + Fase B (2026-12-05) · App completo: professor Mestre Bispo, treino, Chess.com e assinatura
- Back-end (A2–A9): análise com win% e precisão; professor offline socrático; progresso em IndexedDB com repetição espaçada;
  puzzles do Lichess (CC0) e trilha de lições; bot humano Maia (ONNX); Chess.com (API pública, Fair Play);
  servidor do professor IA (Cloudflare Worker, cotas, Play Integrity) e assinatura Google Play verificada no servidor.
- Front-end (B1–B7): wireframes, design system, mascote Mestre Bispo; telas Boas-vindas (teste de nível), Início (aula do dia,
  desafio do dia), Jogar, Análise com o professor, Treinar (puzzles, meus erros, lições), Chess.com (navegador interno com guias), Perfil.
- Atalhos entre telas (`#/train?aba=…`, `#/play?nivel=N`), vez de jogar no tabuleiro, URL do servidor única (`VITE_COACH_URL`).
- Revisão de acessibilidade, teste de ponta a ponta no navegador e prints da Play Store em `docs/store/`.

## Etapa 1 (2026-12-05) · Jogar contra o computador + primeiro APK
- Tabuleiro (chessground) com regras do chess.js; promoção automática para dama.
- Stockfish 19 lite (WASM, single-thread) em Web Worker; 5 níveis, barra de avaliação, dica com seta, desfazer.
- App Android via Capacitor 7 (Android 6.0+), APK compilado no GitHub Actions e publicado em Releases.
- Núcleo `src/chess/` feito pelo agente chess-engine-dev, com 18 testes.

## Etapa 0 (2026-12-05) · Estrutura e equipe de agentes
- CLAUDE.md com o plano e o fluxo de delegação.
- 8 agentes do ECC (everything-claude-code, MIT) + 2 do projeto: chess-engine-dev e lesson-author.
