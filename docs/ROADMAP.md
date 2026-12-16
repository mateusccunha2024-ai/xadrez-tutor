# Roadmap — Metchess

Mapa visual: https://claude.ai/artifact/S5wVNbmspB8zdePEwadtH5

Ordem: **Fase A (back-end) inteira, depois Fase B (front-end e design)**.
Cada parte: construir → testar → corrigir → próxima. Tudo na branch `dev`;
a `main` (que gera o APK) só recebe o merge depois de B7.

## Fase A — back-end: lógica, dados e servidor
Pronta quando cada módulo tem testes passando, revisão sem achados CRITICAL/HIGH
e um contrato (interface TS) para a Fase B usar. Nenhuma tela nova antes disso.

- [x] A1. Motor e regras (`src/chess/`) — Stockfish, 5 níveis, avaliação, dica
- [x] A2. Análise de partida (`src/analysis/`) — classifica lances; táticas: peça solta, garfo, cravada, mate; curva da vantagem
- [x] A3. Cérebro do professor offline (`src/coach/`) — fatos do motor → falas; pergunta antes de responder; roteiros
- [x] A4. Dados do aluno (`src/progress/`) — perfil, histórico, temas fracos, repetição espaçada 1/3/7 dias, IndexedDB
- [x] A5. Conteúdo (`src/content/`, `scripts/`) — puzzles do Lichess pré-filtrados no build; lições validadas
- [x] A6. Bot humano (`src/bots/`) — Maia (ONNX no celular), um modelo por faixa
- [x] A7. Chess.com (`src/chesscom/`) — API pública de partidas terminadas; detector de partida em andamento (desliga ajuda: Fair Play); mapa de guias da interface; o app nunca lê nem guarda a senha
- [x] A8. Servidor do professor IA (`server/`) — guarda a chave da API, login, limite de uso, todo lance conferido pelo motor
- [x] A9. Assinatura — Google Play Billing com verificação no servidor

## Fase B — front-end e design
- [x] B1. Wireframes de todas as telas e do fluxo (início → aula → jogo → análise)
- [x] B2. Design system: tokens (cores, fontes, espaços), componentes (botão, cartão, balão do professor, tabuleiro), cor + ícone por tipo de lance
- [x] B3. Mascote professor original, ícone do app, tela de abertura
- [x] B4. Telas finais: Início, Jogar, Análise, Puzzles, Lições, Progresso, Chess.com, Premium
- [x] B5. Implementação em Preact + TypeScript, ligada aos contratos da Fase A; animações e voz
- [x] B6. Revisão de design (ui-review, a11y-architect), celular pequeno e Android antigo, polimento
- [x] B7. Entrega final: teste de ponta a ponta, prints da Play Store, APK/AAB publicado

## Fase C — próximas melhorias
- [x] C1. Temas de cores alternativos escolhidos pelo usuário no Perfil (ex.: escuro, claro, madeira clássica, azul, alto contraste):
  troca das cores do app e do tabuleiro pelos tokens do design system, escolha salva no aparelho, contraste conferido (a11y)
- [x] C2. Atualização automática: o app verifica no GitHub Releases se há versão nova, avisa o usuário e baixa/instala o APK
  (com confirmação do Android); conteúdo (puzzles, lições) atualizado sem precisar de APK novo; na Play Store, usar a atualização in-app do Google

## Estratégia
- **Arquitetura:** núcleo em TypeScript puro e testado; a UI só chama o núcleo. Tudo roda no celular; servidor só para IA e assinatura.
- **Agentes:** `planner` planeja cada módulo · `chess-engine-dev` A1, A2, A6, A7 · `lesson-author` A5 e falas do professor ·
  `architect` contratos e servidor (A8, A9) · `tdd-guide` testa · `typescript-reviewer`/`security-reviewer` revisam ·
  design com ui-review/ui-polish e `a11y-architect`.
- **Qualidade:** pronto = testes + revisão sem achados graves. Fim da A: tudo testado por código. Fim da B: E2E em celular emulado e Android real.
- **Custo:** implementação em modelo mais barato; o mais forte só planeja. Cada agente recebe só a sua tarefa.
- **Riscos:** GPL (Stockfish, Maia) · termos do chess.com · custo por uso da IA · tamanho do APK com os modelos.

## Fase D — problemas encontrados e inovação (2026-12-05)
Problemas:
- [x] P1. Cada APK sai com uma chave de assinatura diferente → a atualização não instala por cima. Chave fixa (Secrets) e,
  sem chave, publicar só como pré-lançamento (não oferecido pela atualização automática).
- [x] P2. Repositório público sem LICENSE (GPL-3, por causa do Stockfish e do Maia) e com README desatualizado.
- [x] P3. Falta política de privacidade (exigida pela Play Store); link no Perfil.
- [x] P4. Falta o pacote AAB da Play Store (canal `play`) no CI.
- [x] P5. Acessibilidade: título (h1) no Início e nas Boas-vindas; puzzles e lições jogáveis sem tocar no tabuleiro (lista de lances).
Inovação:
- [x] I1. Compartilhar o desafio do dia estilo "Wordle" (sem spoiler) — marketing boca a boca.
- [x] I2. Lembrete diário com notificação local no horário escolhido (mantém a sequência de dias).
- [x] I3. Treino de visão do tabuleiro: achar a casa pedida em 30 s (mini-jogo de coordenadas).
- [x] I4. Conquistas (medalhas) por marcos: sequência, puzzles, lições, partidas, precisão.
- [x] I5. Jogar com um amigo no mesmo aparelho e analisar a partida com o professor depois.

## Fase E — recompensas e recursos "premium" próprios (pedido em 2026-12-05)
- [x] E1. Coleção de tabuleiros desbloqueáveis: modelos de design ORIGINAIS (cores, madeira, mármore, ardósia, neon, papel,
  alto contraste…) e conjuntos de peças de licença livre. O aluno ganha um modelo novo a cada vitória marcante contra os bots
  (cada nível do Stockfish e cada faixa do bot humano), com tela de "novo tabuleiro desbloqueado" e escolha no Perfil.
  Não copiar os tabuleiros/peças do Chess.com (são arte deles, com direitos autorais).
- [x] E2. Recursos inspirados nos planos pagos dos apps de xadrez, feitos do nosso jeito (ideias, não código nem acesso pago deles):
  - Corrida de puzzles (3 min) e Sobrevivência (3 vidas), com recorde.
  - "Tentar de novo" o lance errado direto na análise (momentos-chave).
  - Explorador de aberturas (API pública do Lichess) e repertório pessoal.
  - Estatísticas de desempenho: por abertura, fase da partida, cor, horário e tipo de erro.
  - Treino de finais contra o motor (ganhar finais ganhos, empatar os empatados).
  - Tabuleiro de análise livre (montar posição, colar FEN/PGN).
  - Análises e puzzles sem limite (já é assim no app).
  Sem engenharia reversa do Chess.com: não usar API privada, não liberar recursos pagos deles e não copiar o conteúdo deles.

## Fase F — tudo dos planos pagos (Gold/Platinum/Diamond) que dá para fazer no app (levantado em 2026-12-05)
Fonte: páginas públicas de ajuda e análises dos planos (o site do Chess.com bloqueia leitura automática; conferir lá antes
de divulgar comparações). Feito do nosso jeito: sem copiar textos, vídeos, arte, nomes de modos ou acessar o Chess.com.
Já temos: análise ilimitada com explicação do professor, puzzles e lições sem limite, sem anúncios, visão do tabuleiro,
conquistas, temas.
- [x] F1. Análise: "Momentos-chave" com "Tentar de novo" o lance errado e "Mostrar o melhor plano" (sequência animada).
- [x] F2. Professor durante a partida contra os BOTS (nunca no Chess.com nem contra pessoas): comenta ameaças e o lance
  ruim na hora, com opção de voltar o lance. Liga/desliga.
- [x] F3. Corrida de puzzles (3 e 5 min), Sobrevivência (3 vidas) e Duelo de puzzles contra o bot (placar lado a lado).
- [x] F4. Treinos de posição (drills): finais básicos e posições-chave contra o motor, com estrelas por desempenho.
- [x] F5. Explorador de aberturas sem limite de lances (API pública do Lichess) + "meu repertório" com revisão espaçada.
- [x] F6. Estatísticas avançadas: precisão média, desempenho por abertura, fase (abertura/meio/final), cor, horário,
  duração e tipo de erro; evolução do rating; comparação com o mês anterior.
- [x] F7. Personalidades de bot (todos liberados): estilos diferentes (agressivo, defensivo, posicional), com nome e
  avatar originais, sobre Stockfish/Maia.
- [x] F8. Aulas animadas narradas pelo Mestre Bispo (no lugar da biblioteca de vídeos): setas e lances animados com voz.
- [x] F9. Tabuleiro de análise livre: montar posição, colar FEN/PGN, motor ligado, setas e salvar estudos.
- [x] F10. Plano família: uma assinatura Premium compartilhada por até 6 pessoas (Google Play Family Library/servidor).
- [x] F11. Partidas diárias por correspondência contra o bot (1 lance por dia, com lembrete) para quem tem pouco tempo.
- [x] F12. Coleção de tabuleiros e peças desbloqueáveis (ver E1) e escolha de som dos lances.

## Fase G — novo mascote (pedido em 2026-12-05)
- [x] G1. Imagem do cavalo de óculos (`assets/clever-hans.png`) como ícone do app (todas as densidades do Android + PWA).
- [x] G2. O tutor passa a ser o cavalo **Clever Hans** (no lugar do Mestre Bispo): nome em todas as falas, telas, voz,
  servidor do professor IA, política de privacidade, prints e textos da loja; expressões do mascote a partir da nova imagem.

## Fase H e I (2026-12-05) — especificação em docs/FASES_H_I.md
- [x] H1–H4. Escola até nível mestre: 8 níveis, provas, plano diário, visualização, "jogue como o mestre", radar, bots por nível.
- [x] I1–I7. Jogo online: servidor (Durable Objects, Glicko-2, fila, desafio, fair play, frases prontas, denúncia) e tela #/online.
- [ ] I8. Publicar o servidor: o CI publica sozinho quando existir o secret CLOUDFLARE_API_TOKEN.

## Fase J (2026-12-05) — docs/FASE_J.md
- [x] J1–J7. Amigos, chat, grupos, mídia, temporárias, ligação, idade, moderação.
- [ ] Push com app fechado (Firebase) e TURN para ligações em redes restritas.

## Afazeres guardados (2026-12-06)
- [ ] Voz de mordomo gravada no Voice Studio (PC do Mateus via Remote Control): escolher modelo com licença comercial, amostra de 3 falas, gerar as 928 falas de public/voz/falas.json (npm run voz:falas) como public/voz/<id>.mp3 e listar os ids em public/voz/index.json.
- [ ] Notificações fora do app: Mateus cria o projeto Firebase e os secrets GOOGLE_SERVICES_JSON e FCM_SERVICE_ACCOUNT.
- [x] Ajuste separado de fonte e de layout: controles para aumentar ou diminuir a fonte e, à parte, aumentar ou diminuir o layout (botões, espaços, tabuleiro), indo além do "Tamanho do texto e da tela" atual (Normal/Grande/Maior), por exemplo um controle deslizante com prévia ao vivo e opção menor que o Normal.

## Fase K (2026-12-06) — design, social estilo Instagram, tablet, ritmos e ping
- [x] K1. Tabuleiro: peças, cores, coordenadas, animações fluidas; layout de tablet automático.
- [x] K2. Mensagens e ligações com visual inspirado no Instagram, ícones de gravação, sons de envio/recebimento, letra "k" liberada no chat, pedido de notificação quando estiver desligada.
- [x] K3. Ritmos de 1 minuto a 3 dias por lance; menos atraso nas partidas online.

## Fase L — sugestões mais inovadoras (2026-12-06) — lista completa em docs/SUGESTOES_100.md
Design visual
- [x] L1. Peças com sombra e leve 3D que acompanham a inclinação do celular (giroscópio), com opção de desligar.
- [x] L2. Mapa de calor das casas onde você mais erra, sobreposto ao tabuleiro.
- [x] L3. Clever Hans com acessórios desbloqueáveis por conquistas.
- [x] L4. Widget Android com o puzzle do dia.
- [x] L5. Cartão de compartilhar gerado (posição + frase) para status/stories.
- [x] L6. Mapa da Escola com cenário diferente por nível.
- [x] L7. Peças que reagem (rei treme em xeque, cavalo empina no garfo).
Interface e mecanismos
- [x] L8. Jogar falando os lances, sem internet.
- [x] L9. Fotografar um tabuleiro físico e reconhecer a posição.
- [x] L10. Duelo de puzzles assíncrono com amigos.
- [x] L11. Bot que imita o seu próprio estilo.
- [x] L12. "Pensar alto": áudio explicando o lance e o coach comenta.
- [x] L13. Montar uma posição e achar puzzles e lições parecidos.
- [x] L14. Detector de "tilt" que sugere pausa ou treino leve.
- [x] L15. Lembrete inteligente que aprende o melhor horário.
- [x] L16. "Lance da turma": amigos votam no lance contra o bot.
- [x] L17. Puzzles novos gerados a partir dos seus erros.
- [x] L18. Espelhar o tabuleiro na TV (modo aula).

## Fase M (2026-12-06) — design animado, professor didático, progressão, moedas e app de ADM — docs/FASE_M.md
- [x] M1. Servidor: carteira de moedas, loja, missões, XP, permissões por usuário (ilimitado, premium manual) e ADM v2 com login do GitHub + auditoria; sai o "virar ADM" pelo código.
- [x] M2. App de ADM separado (site no Cloudflare Pages, pasta `admin/`) que edita tudo de cada usuário e a economia; sai o painel de dentro do jogo.
- [x] M3. Escola: XP, nível do jogador, missões diárias e semanais, baú diário grátis, combo, metas curtas visíveis, celebrações.
- [x] M4. Loja e moedas no app: skins, temas, acessórios do Clever Hans, títulos de loja; pacotes de moedas (Play Billing, servidor confere; menores de 13 não compram).
- [x] M5. Professor: mascote com estados animados e falas no roteiro observar → perguntar → dica → porquê → regra → checagem.
- [x] M6. Design: transições, micro-interações, confete, esqueletos e temas alternativos.

### Pendências da Fase M (antes do merge na main)
- [x] Compra de moedas (src/online/moedas.ts, CompraMoedas.tsx): fila de compras pendentes guardar a conta dona; try/finally no botão comprar; não tirar da fila com creditado:false; evitar envio duplo do mesmo token; mensagem certa se o servidor responder menor_de_13.
- [x] E2E no navegador: Escola (missões, baú), Loja, site de ADM (`npm run e2e:faseM`).
- [ ] Testar no aparelho e fazer uma compra real numa faixa de teste da Play.
- [ ] Atualizar os cenários antigos de `e2e/run.cjs` (9 falham porque a interface mudou).
- [x] Idade: quem declarou menos de 13 só muda pelo ADM.
- [x] Estorno (voided purchases): servidor consulta a Play 4x por dia.

## Fase P (2026-12-11) — progressão constante e motivação saudável — docs/PROGRESSAO.md
- [x] P1. 10 lições novas na Biblioteca + selos de maestria por trilha (Bronze/Prata/Ouro) com meta curta e XP ao concluir.
- [x] P2. Pausa saudável (aviso dispensável depois de ~40 min seguidos).
- [x] P3. Aula de hoje com fim claro.
- [x] P4. Revisão espaçada dos seus erros ("erros curados").
- [x] P5. Baú de estudo (só moedas do jogo/cosméticos, chances à mostra, sem compra).
- [x] P6. Coleção de aberturas (álbum de cartas).
- [x] P7. Marcos com amigos (opt-in).
- [x] P8. Desafios de domínio (selo Diamante).
- [x] P9. Painel "Minha evolução".
- [x] P10. Medir retenção por mecanismo no ADM.

## Versão para computador (desktop) — lista separada em docs/DESKTOP.md
- [ ] D1–D10. Metchess para Windows (depois Linux/macOS), instalador publicado no GitHub Releases. Começa depois da Fase M.

## Arte nível cinema (2026-12-16) — docs/ARTE.md
- [x] C1. Clever Hans: recorte por IA local, luz de contorno, palco de estúdio, troca de expressão sem fantasma.
- [x] C2. Tabuleiros: 11 texturas geradas (madeira marchetada e pedras), luz de cena e moldura em todos.
- [x] C3. Peças: Marfim e Ébano 3D e Prata e Ouro 3D renderizadas.
- [x] C4. Itens: vitrine da Loja com palco, tabuleiro em perspectiva, brilho de entrada; sombra nos acessórios do Hans.
- [ ] C5. Testar no aparelho (Android antigo): fluidez do Hans e da Loja (`npm run perf:anim`).
