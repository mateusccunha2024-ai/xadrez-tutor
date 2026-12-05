# Jogo online — publicar o servidor (Fase I)

O servidor online mora no MESMO Worker do professor (`server/`). Se você já publicou o professor, só faltam os passos 4 e 5.
Cada passo tem o link direto da tela; é só copiar e colar.

## O que existe
- `POST /online/conta` · `GET /online/me` · `POST|DELETE /online/fila` · `POST /online/desafio` · `GET|POST /online/desafio/:codigo`
- `POST /online/bloquear` · `POST /online/desbloquear` · `POST /online/denuncia` · `GET /online/jogo/:id?token=...` (WebSocket)
- `GET /online/admin/revisao` (só com `ADMIN_SECRET`): lista marcações de Fair Play e denúncias.
- Durable Objects: `Conta` (1 por apelido), `Game` (1 por partida), `Fila` (1 só). Protocolo em `server/src/online/protocol.ts`.

## Passo a passo
1. Entrar na Cloudflare (conta grátis): https://dash.cloudflare.com/sign-up
2. No computador, na pasta do projeto:
   ```
   cd server
   npm install
   npx wrangler login
   ```
3. Criar o KV (guarda cache do professor, desafios, denúncias e marcações) — só se ainda não criou:
   ```
   npx wrangler kv namespace create KV
   ```
   Cole o `id` que aparecer em `server/wrangler.toml`, no lugar de `COLE_AQUI_O_ID_DO_KV`.
   Conferir depois em: https://dash.cloudflare.com/?to=/:account/workers/kv/namespaces
4. Segredos (o terminal pergunta o valor; nada vai para o código):
   ```
   npx wrangler secret put JWT_SECRET
   npx wrangler secret put ADMIN_SECRET
   ```
   `JWT_SECRET` (já usado pelo professor): qualquer texto aleatório de 40+ caracteres. `ADMIN_SECRET`: outro texto aleatório, guarde-o para ver denúncias.
   (Se for só o online, `ANTHROPIC_API_KEY` também é pedida pelo tipo `Env`, mas o online não usa; pode pôr um valor qualquer com `wrangler secret put ANTHROPIC_API_KEY`.)
5. Ajustar `ALLOWED_ORIGINS` em `server/wrangler.toml` (origens do app e do site, separadas por vírgula):
   ```
   ALLOWED_ORIGINS = "capacitor://localhost,https://localhost,https://SEU-USUARIO.github.io"
   ```
6. Publicar (cria as classes `Conta`, `Game` e `Fila` pela migração `v2`):
   ```
   npx wrangler deploy
   ```
   O endereço aparece no fim, tipo `https://xadrez-tutor-server.SEU-SUBDOMINIO.workers.dev`.
   Painel do Worker: https://dash.cloudflare.com/?to=/:account/workers/services/view/xadrez-tutor-server/production
   Conferir os objetos: https://dash.cloudflare.com/?to=/:account/workers/durable-objects
7. Testar: abra `https://xadrez-tutor-server.SEU-SUBDOMINIO.workers.dev/health` (deve mostrar `{"ok":true}`).
8. Ligar o app: coloque o endereço em `VITE_COACH_URL` (arquivo `.env` ou segredo do GitHub Actions: https://github.com/SEU-USUARIO/xadrez-tutor/settings/secrets/actions) e gere o app de novo. Sem isso, a tela Online avisa que o online não foi ativado.

## Ver denúncias e partidas marcadas
```
curl -H "Authorization: Bearer SEU_ADMIN_SECRET" https://xadrez-tutor-server.SEU-SUBDOMINIO.workers.dev/online/admin/revisao
```
Marcação = só sinal para revisão humana; nunca bane sozinho. Sinais medidos: `tempo-uniforme` e `rapido-complexas`.
A precisão (perda em centipeões) NÃO é calculada no servidor, pois o Workers não roda Stockfish: o campo `precisao` fica `null` e
o registro dos lances com tempos fica no objeto da partida por 30 dias para você rodar o motor offline se quiser.

## Limites e custo esperado (plano grátis)
- Durable Objects no plano grátis exigem as classes SQLite (já é o que a migração `v2` usa). Limite grátis: 100 mil requisições/dia e 13 mil GB-s/dia de duração.
- WebSocket com hibernação: o objeto da partida "dorme" entre lances, então não gasta duração enquanto ninguém joga. Mensagens WebSocket contam 1 para cada 20.
- Estimativa: uma partida de 10 minutos usa uns 100 a 300 pedidos (lances, relógio, fila). Cabem folgado centenas de partidas por dia no grátis.
- KV grátis: 1.000 gravações/dia. O online grava no KV só ao criar desafio (2 a 3), denúncia (1) e marcação (1): poucos por dia.
- Se passar do grátis, o plano Workers Paid (US$ 5/mês) cobre milhares de partidas por dia sem mudar nada.
- Se algum limite grátis acabar, o servidor responde erro e o app mostra aviso; nada quebra o resto.
- Freios no código: 120 pedidos/min por IP (`ONLINE_IP_PER_MINUTE`), 5 contas novas/hora por IP (`ONLINE_CONTAS_POR_HORA`), 90 pedidos/min por conta,
  40 mensagens/10 s por conexão, 10 denúncias/dia por conta, frases prontas com intervalo de 2 s.

## Regras que o servidor impõe
- Lances validados com chess.js; relógio no servidor (começa quando os dois entram); desconexão por mais de 60 s = abandono; menos de 2 lances = partida abortada (sem rating).
- Rating Glicko-2 próprio (começa em 1500, RD 350), só em partida "valendo"; fila casa o mesmo ritmo e modo por faixa de rating (±100, +50 a cada 10 s, até ±500).
- Sem chat livre: só as frases prontas. Quem foi bloqueado não recebe frases nem é pareado nem aceita desafio.
- Fair Play: o app desliga o Clever Hans, motor, dicas e análise durante a partida online; o servidor só marca para revisão.

## Texto para docs/PRIVACIDADE.md (copiar e colar)
> **Jogo online.** Ao jogar online você escolhe um apelido (único, sem dados pessoais) e o aparelho recebe um código aleatório. O servidor guarda: apelido,
> rating, histórico das últimas 30 partidas, lista de bloqueados, e, de cada partida, os lances com o tempo de cada um (30 dias). Denúncias guardam
> quem denunciou, quem foi denunciado, a partida e o motivo (90 dias). O IP é usado só para limitar abusos e some dos contadores em até 3 horas. Não há chat livre.
> Para apagar sua conta, peça pelo contato do app informando o apelido.
