# Servidor do professor com IA (Cloudflare Workers)

Backend do xadrez-tutor. O app calcula tudo com o Stockfish e manda só **fatos** prontos; o servidor pede à IA (Anthropic) que
explique em tom de professor e **valida a resposta** antes de devolver. Nada de chave de API dentro do app.

## Endpoints
| Rota | O que faz |
|---|---|
| `POST /v1/session` | `{installId, purchaseToken?, productId?, integrityToken?}` → token JWT (12 h), plano e limite do dia. Com compra válida = premium. |
| `POST /v1/purchase/verify` | `{installId, purchaseToken, productId}` → confirma a assinatura na Google Play e grava o estado. |
| `POST /v1/coach` | Header `Authorization: Bearer <token>`. Corpo: veja "Regras do /v1/coach". |
| `POST /v1/rtdn?secret=...` | Opcional: notificações em tempo real da Play (renovação/cancelamento). |
| `GET /health` | Teste de vida. |

Regras do `/v1/coach`:
- `contexto` ∈ `partida-terminada`, `treino`, `licao`, `jogo-contra-bot`. **`chesscom-ao-vivo` ou ausente é recusado** (Fair Play).
- **`partida-terminada`**: exige `gameRef` `{fonte:'chesscom'|'lichess'|'local', id}`; só então aceita `fatos`/`pv`/`lancesRecentes`.
  Para `chesscom` o gameRef leva também `usuario` e `mes` (`"YYYY-MM"`): o servidor baixa o arquivo do mês na API pública
  (`api.chess.com/pub/player/<usuario>/games/AAAA/MM`), confere que a partida existe, tem resultado final e que a FEN pertence a ela
  (cache de 24 h no KV) **antes** de chamar a IA. Sem isso: 403 (`fair_play_gameref_obrigatorio`, `partida_nao_verificada`, `posicao_fora_da_partida`).
- **`treino` / `licao` / `jogo-contra-bot`**: `fatos` e `lancesRecentes` do cliente são **descartados**. O cliente manda só `fen`, `itemId`
  (obrigatório em treino/lição) e `lanceAluno` (UCI legal); o servidor recalcula com chess.js (lances legais, material, xeque, mate em 1, descrição do lance).
- **Pergunta do aluno** = `pergunta: {intencao, texto?}`, `intencao` ∈ `porque_erro | qual_ameaca | plano | explique_lance | dica`; `texto` opcional
  ≤ 120 caracteres, descartado se parecer injeção ("ignore as instruções", prompt, receita, links...). Pergunta em texto livre = 400.
- **`historicoConversa`** = lista de `falaId` devolvidos antes pelo servidor (assinados com HMAC, ligados ao usuário, validade 6 h). Texto livre = 400.
- **Saída da IA** (`sanitizeModelOutput`): lance/seta fora dos fatos e ilegal é removido; vira `fallback:true` se tiver notação inventada, URL, código/HTML,
  mais de 2 frases seguidas sem termo de xadrez, ou repetir 6+ palavras seguidas do prompt. Texto bruto do modelo nunca sai do servidor.

**Fair Play no servidor é um freio, não prova.** O servidor não enxerga a tela: quem usa `fonte:'local'`/`'lichess'` ou um `gameRef` de outra partida
já terminada, ou lê só os fatos de um lance isolado, ainda consegue ajuda. O que se garante é que não dá para pedir ajuda sobre uma partida do chess.com
que ainda está em andamento nem injetar fatos/engine próprios em treino/lição. A defesa principal continua no app (`src/chesscom/livegate.ts`).

Limites e custo (todos em Durable Object, atômicos): plano grátis `FREE_DAILY` perguntas/dia por instalação (padrão 5) **e** `IP_FREE_DAILY`
por IP/dia (padrão 15; IPv6 conta por /64), premium `PREMIUM_DAILY` (padrão 100), `IP_PER_MINUTE` por IP (padrão 20; `/v1/session` e
`/v1/purchase/verify` no máx. 10). **Teto global/dia** (UTC): `DAILY_BUDGET_CALLS` e `DAILY_BUDGET_TOKENS` (tokens estimados) desligam o plano
grátis ao serem atingidos (503 `orcamento_diario_esgotado`); o premium continua até `DAILY_BUDGET_CALLS_PREMIUM`/`DAILY_BUDGET_TOKENS_PREMIUM`
(padrão 5x). Plano grátis usa `COACH_MODEL_FREE` (padrão `claude-haiku-5-5`). Uma compra vale em até 3 aparelhos.

Assinatura: a cada pergunta premium, se a última checagem tem mais de 1 h o servidor reconsulta a Google (o `purchaseToken` fica no KV cifrado com AES-GCM).
`CANCELED`, `EXPIRED`, `REVOKED`, `ON_HOLD`, `PAUSED` = grátis na hora (cancelar a renovação já perde o premium). Google fora do ar: mantém o premium por até 6 h.

### Atestado do aparelho (Play Integrity)
Com `REQUIRE_INTEGRITY = "true"`, `POST /v1/session` sem compra válida só abre sessão grátis com `integrityToken`. O servidor chama
`playintegrity.googleapis.com/v1/<pacote>:decodeIntegrityToken` (mesma service account, escopo `playintegrity`) e exige `PLAY_RECOGNIZED`,
`MEETS_DEVICE_INTEGRITY`, `packageName` = `ANDROID_PACKAGE`, token com menos de 10 min e **nonce = base64url(SHA-256(installId))**
(o app pede o token com esse nonce; o `coachclient` calcula). Cada token vale uma vez; o atestado do installId é lembrado 30 dias (renovar a sessão não pede token novo).
Premium (compra válida) não precisa de atestado.

## O que o dono precisa criar
1. **Conta Cloudflare** (plano grátis serve para começar) e `npm i` dentro de `server/`.
2. **Chave da API Anthropic** em console.anthropic.com (com limite de gasto mensal configurado lá).
3. **Google Play Console** (taxa única de cadastro) com o app publicado (ao menos em teste interno) e uma **assinatura** criada
   (anote o ID, ex.: `premium_mensal`).
4. **Service account** no Google Cloud (mesmo projeto vinculado à Play Console): ative a *Google Play Android Developer API* e a *Play Integrity API*, crie a conta
   de serviço, baixe a chave JSON e, em Play Console → Usuários e permissões, convide o e-mail da conta com permissão
   "Ver informações do app e baixar relatórios em massa" e "Gerenciar pedidos e assinaturas".

## Configuração e deploy
```bash
cd server
npm install
npx wrangler login
npx wrangler kv namespace create KV          # copie o id para wrangler.toml
# o Durable Object `Counter` é criado no primeiro deploy (migration v1 em wrangler.toml)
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
`npx vitest run` e `npx tsc --noEmit` (nenhum teste usa a rede; fetch, KV e Durable Objects são falsos; o contador real roda em memória).

## Custos a observar
- **Anthropic**: cobra por token de cada pergunta (entrada = fatos + FEN; saída ≤ `COACH_MAX_TOKENS`). Sonnet é mais caro; `claude-haiku-5-5`
  é a opção barata (`COACH_MODEL`, ou só para o plano grátis em `COACH_MODEL_FREE`). Defina limite mensal no console da Anthropic.
- **Cloudflare Workers + Durable Objects**: cada pergunta faz ~5 chamadas ao DO (cota, IP/dia, 2 do teto global; DO SQLite entra no plano grátis com limites diários). Acima disso, plano pago (~US$ 5/mês).
- **Google Play**: 15% (até US$ 1 milhão/ano) de taxa sobre assinaturas; a API de verificação é gratuita.
- Faça as contas: custo por pergunta × `PREMIUM_DAILY` × preço da assinatura precisa fechar.

## Rate Limiting nativo (opcional)
Além do contador em Durable Object, dá para pôr o *Rate Limiting* da Cloudflare na frente (barato e sem estado): descomente `[[ratelimits]]` no
`wrangler.toml` (binding `RATE_LIMITER`). Se o binding existir, o servidor consulta `RATE_LIMITER.limit({key: "<bucket>:<ip>"})` antes do contador.
Ele é aproximado por natureza; o contador do DO continua sendo a barreira exata.

## Limitações conhecidas
- Plano grátis por `installId` anônimo: reinstalar zera o contador por instalação; seguram o abuso o limite por IP/dia, o teto global do dia e (se ligado) o atestado Play Integrity.
- IP compartilhado (CGNAT, escola) divide `IP_FREE_DAILY`: aumente o valor se houver reclamação.
- Fair Play no servidor é freio, não prova (ver acima). Iniciar sessão com `fonte:'local'` não é verificável.
- Lance escrito só em português/palavras na `fala` não é checado contra os fatos (o prompt proíbe e a notação em inglês é verificada). Os filtros de saída são heurísticos.
- Teto de tokens usa estimativa (caracteres/3 + `COACH_MAX_TOKENS`), não a contagem real da Anthropic.
- A assinatura precisa ser confirmada (*acknowledge*) pelo app via Play Billing em até 3 dias, senão o Google reembolsa.
