# CLAUDE.md — xadrez-tutor

App web (PWA) de aprendizado de xadrez, em português do Brasil. Projeto separado do StomperBTC.
Responda sempre em português do Brasil, curto e direto.

## Stack
TypeScript + Vite, `chess.js`, `chessground`, Stockfish WASM (Web Worker), Vitest, Playwright.
Roda no aparelho (Capacitor/Android), progresso em IndexedDB; servidor opcional do professor IA em `server/` (Cloudflare Worker). APK: push na `main` → GitHub Actions → Releases.

## Equipe de agentes (`.claude/agents/`)
A sessão principal só coordena: divide a etapa, delega e junta o resultado. Não escreve o código grande ela mesma.

| Agente | Origem | Faz |
|---|---|---|
| `planner` | ECC | plano de cada etapa (arquivos, ordem, riscos) |
| `architect` | ECC | estrutura de pastas e decisões técnicas (só na etapa 1 ou mudança grande) |
| `chess-engine-dev` | projeto | regras, Stockfish, classificação de lances, puzzles, Lichess |
| `lesson-author` | projeto | lições e textos didáticos |
| `tdd-guide` | ECC | testes primeiro (Vitest) |
| `a11y-architect` | ECC | telas acessíveis (teclado, contraste, alvo de toque) |
| `typescript-reviewer` | ECC | revisão de código antes do commit |
| `security-reviewer` | ECC | revisão quando houver fetch externo ou entrada do usuário |
| `build-error-resolver` | ECC | só quando o build/tsc quebrar |
| `e2e-runner` | ECC | fluxo crítico no navegador |

## Fluxo de cada etapa
1. `planner` faz o plano curto.
2. Implementação pelo especialista da área (agentes independentes em paralelo).
3. `typescript-reviewer` revisa; corrige só CRITICAL/HIGH.
4. `npm test` e `npm run build` passando → um commit por etapa → push → link do Pages.

## Economia de tokens
- Passe a cada agente só a tarefa e os caminhos dos arquivos, não a conversa inteira.
- Não chame `architect`, `security-reviewer` ou `e2e-runner` em toda etapa; só quando a tarefa pedir.
- Agentes de revisão relatam; não reescrevem arquivos inteiros.

## Ajustes do projeto aos agentes do ECC
- `e2e-runner`: use o Playwright já instalado no ambiente; não instale `agent-browser` nem rode `npx e2e init`.
- Cobertura alvo de 80% vale para `src/chess/` e `src/progress/`; UI não precisa.
- Nunca desative ou pule teste para o CI ficar verde.

## Etapas (ordem)
O plano completo e atualizado está em `docs/ROADMAP.md` (Fase A back-end, depois Fase B front-end e design). Trabalhe na branch `dev`;
só faça merge na `main` (que gera o APK) depois de B7. Marque [x] no ROADMAP ao concluir cada etapa.

Resumo antigo:
1. Jogar contra o computador (5 níveis, barra de avaliação, dica)
2. Análise pós-partida (classificação + explicação de cada lance)
3. Puzzles do Lichess por tema e dificuldade
4. Trilha de lições
5. Progresso (rating de puzzles, sequência de dias, temas fracos)
6. Importar partidas do Lichess por usuário

Registre cada etapa no topo de `docs/CHANGELOG.md`.
