# Jogo online + Social — publicar o servidor (Fases I e J)

O servidor online mora no MESMO Worker do professor (`server/`). Se você já publicou o professor, só faltam os passos 4 e 5. O social (Fase J: amigos, chat, ligação, moderação) usa o mesmo Worker; ao publicar de novo a migração `v3` cria a classe `Chat` sozinha.
Cada passo tem o link direto da tela; é só copiar e colar.

## O que existe
- `POST /online/conta` · `GET /online/me` · `POST|DELETE /online/fila` · `POST /online/desafio` · `GET|POST /online/desafio/:codigo`
- `POST /online/bloquear` · `POST /online/desbloquear` · `POST /online/denuncia` · `GET /online/jogo/:id?token=...` (WebSocket)
- `GET /online/admin/revisao` (só com `ADMIN_SECRET`): lista marcações de Fair Play e denúncias.
- Durable Objects: `Conta` (1 por apelido), `Game` (1 por partida), `Fila` (1 só), `Chat` (1 por conversa, Fase J). Protocolos em `server/src/online/protocol.ts` e `server/src/social/protocol.ts` (cópia idêntica em `src/social/protocol.ts`).
- Social e moderação: ver a seção "Social (Fase J)" abaixo.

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
6. Publicar (cria `Conta`, `Game` e `Fila` pela migração `v2` e `Chat` pela `v3`):
   ```
   npx wrangler deploy
   ```
   O endereço aparece no fim, tipo `https://xadrez-tutor-server.SEU-SUBDOMINIO.workers.dev`.
   Painel do Worker: https://dash.cloudflare.com/?to=/:account/workers/services/view/xadrez-tutor-server/production
   Conferir os objetos: https://dash.cloudflare.com/?to=/:account/workers/durable-objects
7. Testar: abra `https://xadrez-tutor-server.SEU-SUBDOMINIO.workers.dev/health` (deve mostrar `{"ok":true}`).
8. Ligar o app: coloque o endereço em `VITE_COACH_URL` (arquivo `.env` ou segredo do GitHub Actions: https://github.com/SEU-USUARIO/xadrez-tutor/settings/secrets/actions) e gere o app de novo. Sem isso, a tela Online avisa que o online não foi ativado.

## Ritmos e latência (Fase K3)
- Ritmos: Bullet `1+0 1+1 2+1`, Blitz `3+0 3+2 5+0 5+3`, Rápida `10+0 10+5 15+10`, Clássica `30+0 30+20`, Diária `1d 2d 3d` (dias por lance). Os valores antigos continuam válidos; padrão `5+0`.
- Rating Glicko-2 por pool: `bullet`, `blitz`, `rapida` (rápida + clássica) e `diaria`. O rating antigo (`rating/rd/vol` da conta) vale como o de blitz; pool sem partidas começa dele, então ninguém perde rating. `/online/me` devolve `ratings` e `diarias`.
- Diária: sem relógio correndo; o servidor guarda o prazo do lance (`prazo`, ms) no Durable Object e usa o alarme para dar derrota por tempo, mesmo com o app fechado. Sem abandono por desconexão. Máximo de 10 diárias por conta. A lista "Minhas partidas diárias" vem de `/online/me`; reabrir usa o mesmo WebSocket. A cada lance o servidor manda push `vez` ("Sua vez em <adversário>") pelo FCM (tipo permitido também a menores; `dados`: `tipo`, `jogoId`, `ritmo`).
- Latência: o WebSocket com `?v=2` recebe `{t:'lance', uci, ply, vez, relogio, ts}` em vez do estado completo (quem não manda `v=2` continua recebendo `estado`). O servidor envia o lance aos dois ANTES de gravar (a gravação e o alarme saem em paralelo; o estado fica em memória, sem leitura por lance). O estado completo vai na (re)conexão, no fim da partida e em `sync` com `ply` diferente.
- App: lance otimista (desfeito se vier `erro`), `ping` a cada 20 s com `rtt` (o servidor devolve `pong` e credita até 300 ms de latência no relógio), indicador de sinal, reconexão com backoff 250 ms até 4 s. Premove segue funcionando.
- Sem migração nova do wrangler (nenhuma classe de Durable Object nova).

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
- Durante a partida só há frases prontas; o chat livre é do social (Fase J), só entre amigos. Quem foi bloqueado não recebe frases nem é pareado nem aceita desafio.
- Fair Play: o app desliga o Clever Hans, motor, dicas e análise durante a partida online; o servidor só marca para revisão.

## Social (Fase J)
Tudo exige o token da conta (`Authorization: Bearer <token>`; nos WebSockets e no GET de mídia pode ir `?token=`). Erros: `{ erro, codigo }`. Tipos em `server/src/social/protocol.ts`.

**Idade** — `POST /online/social/idade {maior13, confirmar?}`. Sem resposta (`maior13: null`) nada do social funciona, só `/estado` e `/idade`.
"Sim" nunca volta a "não"; de "não" para "sim" exige `confirmar: true`. Menor de 13: só amigos, frases prontas e desafio (sem texto, imagem, áudio, ligação nem grupos).
Se qualquer um dos dois de uma conversa 1:1 for menor, a conversa inteira fica restrita a frases/desafio (`restrita: true`).

**Amigos** (só entre amigos aceitos)
- `GET /estado` (amigos com `online`/`jogoId`, pedidos recebidos/enviados, código) · `POST /codigo` (código curto `#ABC234`, vale 7 dias; o link de convite é `?amigo=<código ou apelido>`)
- `POST /amigos/pedir {codigo}` (apelido ou `#código`) · `/amigos/aceitar|recusar|remover {id}` · `POST /bloquear|desbloquear {id}` (bloquear desfaz a amizade e fecha o 1:1; quem foi bloqueado pede amizade e "dá certo", mas nada chega; o `/online/bloquear` antigo faz o mesmo)
- `POST /amigos/desafiar {id, ritmo, valendo?}` cria o desafio da Fase I e manda um convite (mensagem `desafio`) no 1:1; o amigo aceita com `POST /online/desafio/:codigo`.
- Presença: online = visto há menos de 90 s. Limites: 100 amigos, 50 pedidos pendentes, 30 pedidos/dia.

**Chat** (um Durable Object `Chat` por conversa; mensagens e mídia no SQLite dele)
- `GET /conversas` · `POST /conversas/dm {id}` · `POST /grupos {nome, membros[ids de amigos]}`
- `GET /conversa/:id/ws` (WebSocket, hibernação) · `GET /conversa/:id/mensagens?antes=&limite=` (paginado) · `POST /conversa/:id/mensagem {texto}|{frase}`
- `POST /conversa/:id/midia?tipo=imagem|audio[&dur=s]` (corpo = arquivo; JPEG/PNG/WebP ou webm/ogg/mp4; confere o conteúdo; ≤ 1 MB; áudio ≤ 60 s) · `GET /conversa/:id/midia/:midiaId` (só membros, com token)
- `POST /conversa/:id/lido {ate}` · `/apagar {id}` (só o autor, até 1 h depois) · `/limpar` (só para mim) · `/temporarias {opcao: off|24h|7d|90d}` (apaga no servidor pelo `alarm` do objeto)
- Grupos: até 30 membros, só amigos do criador, só maiores de 13; admin: `/membros {id}`, `/remover {id}`, `/admin {id}`, `/nome {nome}`; qualquer um: `/sair` (se o último admin sair, o mais antigo vira admin; grupo vazio some).
- Texto: ≤ 2000 caracteres, palavrões viram `****` (mesmo dicionário dos apelidos), 8 mensagens/10 s por pessoa por conversa, 100 mídias/dia por conta.
- Mensagens WebSocket (cliente→servidor): `msg`, `frase`, `digitando`, `lido`, `apagar`, `chamar`, `aceitar`, `recusar`, `desligar`, `oferta`, `resposta`, `ice`. Servidor→cliente: `oi`, `msg`, `apagada`, `expirou`, `digitando`, `lido`, `resumo`, `chamada`, `aceitou`, `recusou`, `desligou`, `oferta`, `resposta`, `ice`, `erro`, `expulso`.

**Ligação (voz/vídeo, só 1:1 entre amigos adultos)** — WebRTC ponto a ponto; o servidor só repassa a sinalização pelo WebSocket do chat: `chamar` → o outro recebe `chamada` → `aceitar` → quem chamou manda `oferta` → `resposta` → `ice` dos dois lados → `desligar`. Sem resposta em 45 s vira "perdida". O fim vira uma mensagem `ligacao` (duração/perdida). STUN `stun:stun.cloudflare.com:3478`; **sem TURN**, então algumas redes não conectam (o app mostra aviso). Só toca se o amigo estiver com o chat aberto (sem push com o app fechado).

**Denúncia** — `POST /denunciar {conversa, motivo: assedio|ofensivo|conteudo_improprio|spam|menor|outro, msgId?, texto?}` guarda no KV (`repsoc:<id>`, 30 dias) cópia das últimas 30 mensagens (texto + ids de mídia, mesmo as temporárias) e preserva as mídias dessas mensagens por 30 dias no objeto da conversa. Limite 10/dia por conta.

**Moderação** (todas com `Authorization: Bearer SEU_ADMIN_SECRET`; sem o segredo respondem 404)
```
BASE=https://xadrez-tutor-server.SEU-SUBDOMINIO.workers.dev
curl -H "Authorization: Bearer SEU_ADMIN_SECRET" "$BASE/online/admin/denuncias"                    # abertas (?estado=todas)
curl -H "Authorization: Bearer SEU_ADMIN_SECRET" "$BASE/online/admin/denuncias/ID"                 # com as 30 mensagens
curl -H "Authorization: Bearer SEU_ADMIN_SECRET" "$BASE/online/admin/denuncias/ID/midia/MIDIA_ID" -o midia.bin
curl -X POST -H "Authorization: Bearer SEU_ADMIN_SECRET" -d '{"nota":"ok"}' "$BASE/online/admin/denuncias/ID/resolver"
curl -X POST -H "Authorization: Bearer SEU_ADMIN_SECRET" -d '{"apelido":"Fulano","duracao":"7d"}' "$BASE/online/admin/suspender"   # 1d | 7d | permanente
curl -X POST -H "Authorization: Bearer SEU_ADMIN_SECRET" -d '{"apelido":"Fulano"}' "$BASE/online/admin/suspensao/remover"
curl -H "Authorization: Bearer SEU_ADMIN_SECRET" "$BASE/online/admin/conta?apelido=Fulano"
```
Conta suspensa recebe 403 `conta_suspensa` (com `ate`) em tudo, menos `GET /online/me`: não entra na fila, no chat nem em ligação; suspender também sai da fila e derruba os chats abertos. A suspensão de 1 ou 7 dias termina sozinha.

**Custo (grátis):** cada mensagem é 1 requisição de WebSocket (conta 1 para cada 20) e 1 gravação no SQLite do objeto; mídia ≤ 1 MB fica no objeto até expirar. Pouco uso de KV (só denúncias e códigos de convite). Sem R2.

## Notificações (Firebase)

Avisos fora do app (mensagem de amigo, desafio, pedido de amizade e amizade aceita) via Firebase Cloud Messaging (FCM). Sem a configuração abaixo o app funciona igual: o pedido de permissão some e o servidor não envia nada.

**Passo a passo (uma vez):**
1. Console do Firebase: crie um projeto, adicione um app Android com o pacote `com.cunhac.xadreztutor` e baixe o `google-services.json`.
2. Firebase, Configurações do projeto, Contas de serviço, "Gerar nova chave privada": baixa um JSON.
3. No GitHub, Settings, Secrets and variables, Actions, crie dois segredos:
   - `GOOGLE_SERVICES_JSON`: conteúdo inteiro do `google-services.json` (o CI grava em `android/app/google-services.json` antes do build do app).
   - `FCM_SERVICE_ACCOUNT`: conteúdo inteiro do JSON da conta de serviço (o CI publica no Worker com `wrangler secret put FCM_SERVICE_ACCOUNT`).
4. Na API Google Cloud do projeto, confirme que "Firebase Cloud Messaging API" está ativa.

**Como funciona:**
- App: um cartão "Permitir notificações?" aparece uma vez (depois de criar a conta ou ao abrir Amigos). Também há o interruptor Perfil, Notificações. Ao permitir, o app pega o token FCM e manda `POST /online/push {token, plataforma:'android'}`; ao desligar, `DELETE /online/push {token}`.
- Se o build não tem `google-services.json`, o `register()` falha: o app marca "indisponível" e esconde o pedido.
- Servidor (`server/src/push.ts`): guarda até 3 tokens por conta; assina um JWT RS256 com WebCrypto a partir de `FCM_SERVICE_ACCOUNT`, troca por access token OAuth2 (cache de 50 min) e envia pela API HTTP v1. Token que o FCM recusa (404/UNREGISTERED) é removido.
- Quem recebe: membros sem a conversa aberta (sem WebSocket), que não bloquearam o remetente. Menor de 13 (ou idade não informada) só recebe frase pronta, desafio e amizade aceita.
- Texto curto e sem mídia: `Ana: 📷 Foto`, `Ana: 🎤 Áudio`, texto truncado em 80 caracteres.
- Tocar na notificação abre a conversa (mensagem), o pop-up de desafio (desafio) ou Amigos (pedido/amizade).
- O lembrete diário continua sendo notificação local, independente disso.

## Texto para docs/PRIVACIDADE.md (copiar e colar)
> **Jogo online.** Ao jogar online você escolhe um apelido (único, sem dados pessoais) e o aparelho recebe um código aleatório. O servidor guarda: apelido,
> rating, histórico das últimas 30 partidas, lista de bloqueados, e, de cada partida, os lances com o tempo de cada um (30 dias). Denúncias guardam
> quem denunciou, quem foi denunciado, a partida e o motivo (90 dias). O IP é usado só para limitar abusos e some dos contadores em até 3 horas. Não há chat livre.
> Para apagar sua conta, peça pelo contato do app informando o apelido.
