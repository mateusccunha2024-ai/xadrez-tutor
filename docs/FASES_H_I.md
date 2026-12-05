# Fases H e I — especificação

Regras gerais: PT-BR, conteúdo original (nada copiado do Chess.com/Lichess), tutor Clever Hans, sem segredos no código,
só var(--...) no CSS, economizar tokens (grep, abrir só o necessário). Não fazer commit (o coordenador faz).

## Fase H — Escola até nível mestre (estende src/content/escola e a aba Escola em src/screens/train/)
- H1. Currículo em 8 níveis com meta de rating e prova de passagem: 1 Peão (0–800), 2 Cavalo (800–1100), 3 Bispo
  (1100–1400), 4 Torre (1400–1700), 5 Dama (1700–1900), 6 Rei (1900–2100, partidas modelo de clássicos em domínio
  público: Morphy, Capablanca, Alekhine, Tal), 7 Mestre (2100–2300), 8 Grande Mestre (2300+). Cada lição: objetivo,
  explicação do Clever Hans, posição de demonstração, 5–10 exercícios graduados (FEN + solução), partida temática
  contra o bot. Linhas e soluções validadas por chess.js em teste.
- H2. Método: plano diário (15/30/60 min) gerado pelos pontos fracos (temas que mais erra), repetição espaçada
  (src/progress/srs.ts), treino de visualização (peças somem após X s), "jogue como o mestre" (adivinhar lance da
  partida clássica, pontos pela proximidade), 3 exercícios gerados de cada partida perdida, provas de nível, painel
  radar por área (tática, finais, abertura, estratégia, cálculo).
- H3. Bots de treino por nível (Stockfish limitado + Maia) com explicação depois da partida.
- H4. Testes unitários (conteúdo, plano diário determinístico) e cenário e2e abrindo uma lição de cada nível.

## Fase I — Jogo online entre pessoas
Protocolo (compartilhado entre servidor e app; tipos em server/src/online/protocol.ts, copiados para
src/online/protocol.ts):
- HTTP: POST /online/conta {apelido} -> {id, token, apelido, rating}; GET /online/me (Authorization: Bearer token);
  POST /online/fila {ritmo:"3+2", valendo:boolean} -> {jogoId}|{esperando:true}; DELETE /online/fila;
  POST /online/desafio {ritmo} -> {codigo}; POST /online/desafio/:codigo -> {jogoId}.
- WebSocket: GET /online/jogo/:id?token=... Mensagens do cliente: {t:"lance",uci}, {t:"empate"}, {t:"desistir"},
  {t:"revanche"}, {t:"msg",id} (só frases prontas). Do servidor: {t:"estado",fen,pgn,brancas,pretas,relogio:{b,p},vez,
  fim?:{resultado,motivo}}, {t:"erro",msg}, {t:"msg",de,id}.
- I1. Servidor (server/, Cloudflare Workers + Durable Objects, 1 objeto por partida + 1 para a fila): lances
  validados com chess.js no servidor, relógio no servidor (1+0, 3+2, 5+0, 10+0, 15+10, 30+0), reconexão, tempo
  esgotado, abandono, empate, desistir, revanche.
- I2. Conta: apelido único + token aleatório por aparelho; sem dados pessoais; filtro de apelidos ofensivos.
- I3. Fila por ritmo e faixa de rating (Glicko-2 próprio), desafio por código/link, casual ou valendo rating.
- I4. Fair Play: em partida online o Clever Hans, motor, dicas e análise ficam DESLIGADOS até o fim. Servidor marca
  para revisão precisão anormal + tempo por lance (sem banir automático).
- I5. Sem chat livre (frases prontas), denunciar e bloquear, limite de taxa por IP/aparelho, docs/PRIVACIDADE.md
  atualizado.
- I6. Tela "Online" (rota #/online, botão na aba Jogar): ritmo, fila, desafiar amigo, partida com relógio,
  histórico e rating online. Partida terminada vai para a análise e gera exercícios. Se o servidor não estiver
  configurado (VITE_COACH_URL vazio), a tela explica que o online ainda não foi ativado.
- I7. Testes: Glicko-2, validação de lances, servidor com 2 clientes simulados (partida completa, tempo, reconexão,
  lance ilegal) e e2e da tela com servidor falso.
- I8. docs/ONLINE.md: passo a passo para publicar o Worker (wrangler), com link direto de cada tela da Cloudflare e
  valores para copiar e colar; custo esperado no plano grátis.
