# Auditoria de segurança do Metchess (15/12/2026)

Feita sobre a `main` em `5c84083` (+ correções de bugs da bateria de testes), branch `seguranca-auditoria`.
Segue o roteiro de 11 etapas do `PROMPT-1-SEGURANCA.md`. Retoma a auditoria de 10/12/2026 (feita só lendo o código).

> **Não publicar antes de corrigir o que está aberto.** O repositório é público; esta branch não foi enviada ao GitHub.

## Resumo

| Gravidade | Qtde |
|---|---|
| Crítica | 0 |
| Alta | 0 |
| Média | 3 (1 corrigida aqui) |
| Baixa | 6 (1 corrigida aqui) |
| Informativa | 4 |

Não achei nada que deixe alguém entrar na conta de outro, virar ADM, ler conversa alheia ou criar moedas.
Isso não quer dizer que não existam falhas: quer dizer que nenhuma apareceu nos testes e na leitura abaixo.

## Etapa 1: mapa da superfície de ataque

- **App:** Preact + TypeScript + Vite, Capacitor (Android). Stockfish WASM e Maia (ONNX) rodam no aparelho.
  Hospedado no Cloudflare Pages (`metchess.pages.dev`), cabeçalhos em `public/_headers`. Sem Pages Functions.
- **Site de ADM:** `admin/` (Preact), Pages separado (`metchess-admin.pages.dev`), cabeçalhos em `admin/public/_headers`.
- **Servidor:** um Worker (`server/`) com Durable Objects `Conta`, `Game`, `Fila`, `Chat`, `Ranking` (+ contador), KV,
  D1 (só métricas anônimas) e Rate Limiting nativo. Rotas:
  - `/v1/*` professor de IA (Anthropic), sessão grátis/premium, compra (`/v1/verify`), RTDN (`/v1/rtdn`, segredo próprio);
  - `/online/*` conta (criar, login, senha, e-mail com código), progresso, avatar, fila, desafio, jogo (WebSocket),
    social (amigos, chat, grupos, mídia, duelo), economia (carteira, loja, baús, missões, compra de moedas), rankings e liga;
  - `/online/admin/backup|restaurar` (backup do CI, segredos próprios);
  - `/admin/oauth/*` e `/admin/v2/*` (login com GitHub, JWT de 30 min, CORS só para o site de ADM).
- **Integrações externas:** Anthropic, Google Play (compras, estornos, Play Integrity), FCM (push), Resend (e-mail),
  API pública do Chess.com, explorer do Lichess, GitHub (atualizações e login do ADM).
- **Deploy:** GitHub Actions (`.github/workflows/`), Actions fixadas por hash, `wrangler deploy` com `CLOUDFLARE_API_TOKEN`.

## A. Vulnerabilidades encontradas

| # | Gravidade | Nome | Onde | Estado |
|---|---|---|---|---|
| 1 | Média | Sem como excluir a própria conta (LGPD art. 18 e regra da Play) | servidor e Perfil; `docs/PRIVACIDADE.md` mandava abrir issue pública | **Corrigida** |
| 2 | Média | Professor grátis pode ser esgotado por robô (`REQUIRE_INTEGRITY = "false"`) | `server/wrangler.toml`, `src/index.ts` | Aberta (depende do Mateus) |
| 3 | Média | Canal para pedidos de dados de crianças é uma issue pública do GitHub | `docs/PRIVACIDADE.md` (Contato) | Aberta (depende do Mateus) |
| 4 | Baixa | Token da conta na URL do WebSocket e da mídia do chat (`?token=`) | `server/src/online/routes.ts:114` | Aberta |
| 5 | Baixa | Trava de login por conta (10/h) pode ser usada para travar o login de outra pessoa | `server/src/online/routes.ts` (`/online/login`) | Aberta (troca consciente) |
| 6 | Baixa | `connect-src https://*.workers.dev` (app) e `connect-src https:` (ADM) aceitam qualquer Worker | `public/_headers`, `admin/public/_headers` | Aberta |
| 7 | Baixa | Dependências de build com falhas conhecidas: `tar` (Capacitor CLI, alta) e `css-what` (prerender, moderada) | `package-lock.json` | Aberta (não vão para o app) |
| 8 | Baixa | Sem HSTS explícito nos dois sites | `public/_headers`, `admin/public/_headers` | **Corrigida** |
| 9 | Baixa | Chat aceita 120 mensagens/min por conta (o limite nativo é o mesmo das outras rotas) | `server/wrangler.toml` (`RATE_LIMITER`) | Aberta |
| 10 | Info | `state` do OAuth do ADM é assinado mas não preso ao navegador | `server/src/admin/oauth.ts` | Sem impacto: só logins da lista viram ADM |
| 11 | Info | Login sem conta não gasta PBKDF2: dá para saber pelo tempo se o apelido existe | `/online/login` | Apelidos já são públicos (ranking) |
| 12 | Info | Token da conta fica no `localStorage` | `src/online/api.ts` | Normal em app Capacitor; a CSP reduz o risco |
| 13 | Info | O código de e-mail conta tentativas no KV (pode ter corrida) | `server/src/online/emailcod.ts` | 6 dígitos, 10 min, 5 envios/h por e-mail |

Detalhes do que importa:

- **#1:** a exclusão só existia no ADM, e a política mandava pedir numa issue pública (expõe quem pede, às vezes uma criança).
  A Google Play exige caminho dentro do app para apagar a conta.
- **#2:** já apontado em 10/12. Com ~35 IPs dá para gastar as 500 perguntas grátis do dia de todo mundo. O gasto não passa do teto, mas o serviço cai.
- **#4:** o navegador não manda cabeçalho no WebSocket nem em `<img src>`. O token é o de longa duração da conta. Pode parar em logs da Cloudflare.
- **#5:** quem souber um apelido pode errar a senha 10 vezes por hora e travar o login da pessoa por essa hora. A trava protege contra adivinhar senha; é uma troca consciente.

## B. Correções implementadas (branch `seguranca-auditoria`)

- `server/src/online/routes.ts`: nova rota `POST /online/conta/excluir`. Exige token, o apelido exato e, se a conta tiver senha, a senha
  (um token roubado sozinho não apaga a conta). Limite de 5 por hora, e a senha conta no limite de login. Vale para conta suspensa.
  Usa a mesma limpeza do ADM (`excluirConta`: conta, amizades, chats anonimizados, push, rankings, KV) e registra `autoexclusao` na auditoria.
- `server/test/autoexclusao.test.ts`: 3 testes (sem token, apelido errado, senha errada ou ausente, sucesso derruba o token e o login).
- `src/online/api.ts` e `src/screens/profile/ContaCard.tsx`: botão **Excluir minha conta** em Perfil → Conta, com aviso, apelido para confirmar,
  senha quando houver, e saída da conta no aparelho depois.
- `docs/PRIVACIDADE.md`: explica como excluir a conta.
- `public/_headers` e `admin/public/_headers`: `Strict-Transport-Security: max-age=31536000; includeSubDomains`.

Na `main` (bugs, fora desta branch): revisão de partida entre amigos dizia "Derrota" (commit `6b4f1c2`).

## C. O que ficou aberto e por quê

- **#2 e #3:** dependem do Mateus (ver E).
- **#4:** a troca boa é um bilhete de uso único (`POST /online/ticket` → `?t=` válido por 30 s) no WebSocket, e a mídia baixada por `fetch` com cabeçalho.
  Mexe no jogo online e no chat, e os APKs antigos continuam mandando `?token=`. Fica para uma tarefa própria, com teste em dois aparelhos.
- **#5:** trocar por atraso crescente em vez de trava exige outro desenho; o risco é pequeno.
- **#6:** fixar o host do Worker quebra a migração de servidor (`restaurar-servidor.yml` aponta para outro `*.workers.dev`).
  Dá para gerar o `_headers` no build a partir de `VITE_COACH_URL`. Sem XSS conhecido, o ganho é pequeno.
- **#7:** só existe uma correção do `tar` na linha 8, e o Capacitor CLI pede `^7.5.3`; forçar pode quebrar o build do APK.
  As duas rodam só no CI, com arquivos nossos. Rever quando o Capacitor atualizar.
- **#9:** um limite próprio para mensagens (por exemplo 30/min) pede um segundo binding `[[ratelimits]]`. Hoje o bloqueio resolve para quem recebe.

## D. Testes executados (resultados reais)

- `tsc` do app, do ADM e do servidor: sem erros.
- `vitest` do servidor: **357 passaram** (inclui 3 novos). Já cobrem: concorrência nos limites, IPv6 /64, teto global,
  injeção no professor de IA, JWT de ADM (vencido, de outra finalidade, fora da lista), CORS do ADM, estorno e premium.
- `vitest` do app: 1460 passaram, 3 falharam: `maia.test` e os timeouts de `puzzles.test` (conhecidos neste PC)
  e `update.test` (timeout por carga; passa sozinho).
- `npm run build` e `admin:build`: ok.
- E2E Fase M (Playwright): 4/4, inclusive o app rodando **sob a CSP** de `public/_headers` (motor e telas sem bloqueio).
- Navegador (360 e 1280 px): botão de exclusão aparece e só libera com apelido e senha.
- `npm audit`: servidor 0; app em produção (`--omit=dev`) 0; app com dev 6 (#7).
- Segredos: nenhum no código, no histórico versionado nem no `dist/` (só chaves falsas nos testes); sem `.env`, keystore ou `google-services.json` versionados.
- Leitura de código: sem `innerHTML`, `eval`, `new Function` ou `dangerouslySetInnerHTML` no app e no ADM. D1 só com consultas parametrizadas.
  Lances online validados no servidor (chess.js). Mídia: tipo pelos bytes, `nosniff`, limite de tamanho. Restauração de backup com lista fechada de chaves.
  Atualização só aceita `.apk` de hosts permitidos. Grupos e chat checam membro, amizade, bloqueio e idade. Exclusão e moedas no ADM auditadas.
- Produção (só um GET em cada, passivo): o app responde com CSP, `nosniff`, `Referrer-Policy` e `Permissions-Policy`;
  o ADM com CSP rígida e `X-Frame-Options: DENY`; o servidor recusa outra origem (403) com `no-store` e `nosniff`.
- **Não feito:** teste de invasão no servidor de produção, força bruta, carga ou `wrangler dev` com ataques; a rota nova foi testada nos testes do servidor.

Itens da auditoria de 10/12 conferidos como **corrigidos**: idade só pelo ADM, backup com endereço fixo e retenção de 1 dia,
`RESTORE_SECRET` separado, `ANDROID_PACKAGE` real, CSP no app, `allowBackup="false"`, limite de chat por conta, Actions por hash,
foto de perfil bloqueada para menores.

## E. O que fazer no painel (só o Mateus)

1. **Play Integrity (#2):** configurar no Google Cloud e trocar `REQUIRE_INTEGRITY` para `"true"`.
   Para o site, exigir conta logada ou Turnstile no professor grátis.
2. **Contato privado (#3):** criar um e-mail só para privacidade e trocar a linha "Contato" do `PRIVACIDADE.md`.
   Na Play Console, preencher a URL de exclusão de conta (pode apontar para a seção nova do `PRIVACIDADE.md`).
3. **Cloudflare:** 2FA na conta; `CLOUDFLARE_API_TOKEN` só com Workers, Pages, KV e D1 desta conta;
   conferir se o Workers Logs/Logpush guarda URL (por causa do #4) e, se guardar, reduzir a retenção.
4. **GitHub:** 2FA; proteger a `main` contra push forçado; o `ADMIN_SECRET` com 32+ caracteres aleatórios.
5. **Chaves:** nenhuma vazou, então não há nada a rotacionar por causa desta auditoria.

## F. Avaliação final

O nível de segurança é **bom para o porte do projeto**. O servidor faz todas as checagens que importam (dono da conta, membro da conversa,
ADM, saldo, lances) e há testes automáticos para os ataques mais comuns. Os pontos abertos são de disponibilidade (#2),
de privacidade de crianças (#3) e de defesa em profundidade (#4, #6). Nenhum permite tomar conta alheia hoje.
Esta auditoria não substitui um teste de invasão feito por terceiros. Também não cobriu o código nativo do Android nem as configurações
dos painéis, que não consigo ver daqui.
