# Servidor do professor com IA (Cloudflare Workers)

Backend do xadrez-tutor. O app calcula tudo com o Stockfish e manda só **fatos** prontos; o servidor pede à IA (Anthropic) que
explique em tom de professor e **valida a resposta** antes de devolver. Nada de chave de API dentro do app.

## Endpoints
| Rota | O que faz |
|---|---|
| `POST /v1/session` | `{installId, purchaseToken?, productId?}` → token JWT (12 h), plano e limite do dia. Com compra válida = premium. |
| `POST /v1/purchase/verify` | `{installId, purchaseToken, productId}` → confirma a assinatura na Google Play e grava o estado. |
| `POST /v1/coach` | Header `Authorization: Bearer <token>`. Corpo: `contexto`, `fen`, `lancesRecentes`, `fatos[]`, `pergunta?`, `perfil?`, `historicoConversa?`. |
| `POST /v1/rtdn?secret=...` | Opcional: notificações em tempo real da Play (renovação/cancelamento). |
| `GET /health` | Teste de vida. |

Regras do `/v1/coach`: só aceita `contexto` = `partida-terminada`, `treino`, `licao` ou `jogo-contra-bot`. **`chesscom-ao-vivo` ou contexto
ausente é recusado** (Fair Play). Todo lance/seta devolvido é conferido: precisa ser legal na FEN (chess.js) e estar nos `fatos`/`pv`
enviados; senão é removido. Resposta que não for JSON válido, ou que cite lance em notação que não veio dos fatos, vira `fallback:true`
(o app então usa o professor offline). Texto bruto do modelo nunca sai do servidor.

Limites (KV): plano grátis `FREE_DAILY` perguntas/dia (padrão 5), premium `PREMIUM_DAILY` (padrão 100), `IP_PER_MINUTE` por IP
(padrão 20; `/v1/session` e `/v1/purchase/verify` no máx. 10). Uma compra vale em até 3 aparelhos.

## O que o dono precisa criar
1. **Conta Cloudflare** (plano grátis serve para começar) e `npm i` dentro de `server/`.
2. **Chave da API Anthropic** em console.anthropic.com (com limite de gasto mensal configurado lá).
3. **Google Play Console** (taxa única de cadastro) com o app publicado (ao menos em teste interno) e uma **assinatura** criada
   (anote o ID, ex.: `premium_mensal`).
4. **Service account** no Google Cloud (mesmo projeto vinculado à Play Console): ative a *Google Play Android Developer API*, crie a conta
   de serviço, baixe a chave JSON e, em Play Console → Usuários e permissões, convide o e-mail da conta com permissão
   "Ver informações do app e baixar relatórios em massa" e "Gerenciar pedidos e assinaturas".

## Configuração e deploy
```bash
cd server
npm install
npx wrangler login
npx wrangler kv namespace create KV          # copie o id para wrangler.toml
# edite wrangler.toml: ALLOWED_ORIGINS (domínio do Pages), ANDROID_PACKAGE, PRODUCT_IDS

npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put JWT_SECRET            # 32+ caracteres aleatórios: openssl rand -base64 48
npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON < chave-da-service-account.json
npx wrangler secret put RTDN_SECRET           # opcional (só se usar RTDN)

npx wrangler deploy
```
Depois ponha a URL `https://xadrez-tutor-server.<sua-conta>.workers.dev` no app (`criarCoachClient({ baseUrl })`, em `src/coachclient/`).
Para testar local: `npx wrangler dev` (segredos em `server/.dev.vars`, que o `.gitignore` já ignora).

### RTDN (opcional)
Play Console → Monetização → Configuração → Notificações do desenvolvedor em tempo real: crie um tópico Pub/Sub e uma assinatura
**push** apontando para `https://<worker>/v1/rtdn?secret=<RTDN_SECRET>`. O servidor reconsulta a Google quando chega aviso de uma
compra já conhecida. Sem RTDN, o estado é reverificado a cada hora quando o app renova a sessão.

## Testes
`npx vitest run` e `npx tsc --noEmit` (nenhum teste usa a rede; fetch e KV são falsos).

## Custos a observar
- **Anthropic**: cobra por token de cada pergunta (entrada = fatos + FEN; saída ≤ `COACH_MAX_TOKENS`). Sonnet é mais caro; `claude-haiku-5-5`
  é a opção barata (`COACH_MODEL`, ou só para o plano grátis em `COACH_MODEL_FREE`). Defina limite mensal no console da Anthropic.
- **Cloudflare Workers/KV**: o plano grátis tem limite diário de requisições e de gravações no KV (cada pergunta grava 2-3 chaves). Acima disso, plano pago (~US$ 5/mês).
- **Google Play**: 15% (até US$ 1 milhão/ano) de taxa sobre assinaturas; a API de verificação é gratuita.
- Faça as contas: custo por pergunta × `PREMIUM_DAILY` × preço da assinatura precisa fechar.

## Limitações conhecidas
- KV não é atômico: em rajadas simultâneas o limite pode ser ultrapassado em poucas chamadas. Para rigor total, migrar contadores para Durable Objects ou usar as regras de *Rate Limiting* da Cloudflare na frente.
- Plano grátis é por `installId` anônimo: reinstalar zera o contador (o limite por IP freia abuso em massa).
- Lance escrito só em português/palavras na `fala` não é checado contra os fatos (o prompt proíbe e a notação em inglês é verificada).
- A assinatura precisa ser confirmada (*acknowledge*) pelo app via Play Billing em até 3 dias, senão o Google reembolsa.
