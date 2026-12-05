# Roadmap — Xadrez Tutor

Mapa visual: https://claude.ai/artifact/S5wVNbmspB8zdePEwadtH5

Regra: uma etapa por vez. Construir → testar (navegador e Android) → corrigir → próxima.
Tudo na branch `dev`. A `main` (que gera o APK) só recebe o merge depois da etapa 11.

## Produto
1. [x] Jogar contra o computador (5 níveis, barra de avaliação, dica, desfazer)
2. [ ] Análise pós-partida (bom/imprecisão/erro/capivarada, melhor lance e porquê, gráfico)
3. [ ] Professor sem internet (mascote, balão de conversa, pergunta antes de responder, setas)
4. [ ] Puzzles do Lichess por tema + treino dos próprios erros (repetição 1/3/7 dias)
5. [ ] Trilha de lições
6. [ ] Progresso e hábito (teste de nível, sequência de dias, meta diária, temas fracos)
7. [ ] Bot que joga como gente (Maia)
8. [ ] Chess.com dentro do app
   - Navegador no app; o login é feito no próprio site do chess.com (o app nunca lê nem guarda a senha)
   - Professor guia na interface do chess.com (onde ficam puzzles, análise, configurações)
   - Analisa só partidas terminadas (API pública de partidas)
   - Desligado em partida em andamento (regra de Fair Play do chess.com)
9. [ ] Professor com IA (servidor próprio com a chave, memória, voz; lances conferidos pelo motor)
10. [ ] Premium e Play Store (assinatura, chave de assinatura definitiva, AAB, política de privacidade)
11. [ ] Entrega final (teste completo no Android, correções, publicação)

## Design
- Identidade: mascote professor original, nome e voz próprios, tema escuro
- Telas: Início (Aula de hoje, Jogar, Desafio), jogo com balão do professor, guia sobre o chess.com
- Interação: cor fixa por tipo de lance, setas desenhadas, pequenas animações
- Acessibilidade: contraste, botões de 44 px, cor + ícone, voz e texto juntos
- Marketing visual: ícone, prints da Play Store, Reels com o mascote, página de venda jogável
