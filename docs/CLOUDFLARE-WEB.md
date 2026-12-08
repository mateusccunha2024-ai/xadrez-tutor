# Publicação web na Cloudflare

O app principal já é uma aplicação web/PWA em Preact + TypeScript + Vite. O mesmo código é usado no Android via Capacitor; a publicação web gera uma build separada em `dist/` e não altera o APK.

## Cloudflare Pages

O workflow `.github/workflows/cloudflare-pages.yml` executa `npm ci`, `npm test`, `npm run build` e publica `dist/` no projeto Pages `metchess`.

- Push em `main`: produção.
- Push em `dev`: preview.
- Também pode ser iniciado manualmente em Actions.

### GitHub Actions secrets

Em GitHub → Settings → Secrets and variables → Actions → Secrets, crie:

- `CLOUDFLARE_API_TOKEN`: token da Cloudflare com permissão **Account / Cloudflare Pages / Edit**.
- `CLOUDFLARE_ACCOUNT_ID`: ID da conta Cloudflare.

Não coloque tokens ou chaves em arquivos do repositório.

### GitHub Actions variables

Em Settings → Secrets and variables → Actions → Variables, configure:

- `VITE_COACH_URL`: URL pública do Worker do professor (ex.: `https://xadrez-tutor-server.<subconta>.workers.dev`).
- `VITE_ONLINE_URL`: URL do Worker que atende o jogo online. Se o mesmo Worker atende ambos, pode ficar vazio.

As variáveis Vite são incorporadas ao bundle público. **Nunca** coloque API keys privadas nelas.

## Backend (Cloudflare Workers)

O backend já existe em `server/` e usa Worker, KV, D1 e Durable Objects (jogo online, chat e ranking). Ele não é o site estático e precisa ser provisionado separadamente.

Antes do primeiro deploy do Worker:
1. Criar o namespace KV e substituir `COLE_AQUI_O_ID_DO_KV` em `server/wrangler.toml`.
2. Criar o banco D1 `xadrez-tutor-metricas` e substituir `COLE_AQUI_O_ID_DO_D1`.
3. Conferir as migrations dos Durable Objects e as configurações de produção.
4. Configurar os secrets do Worker via Wrangler: `ANTHROPIC_API_KEY`, `JWT_SECRET` e, conforme os recursos ativados, `GOOGLE_SERVICE_ACCOUNT_JSON`, `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `FCM_SERVICE_ACCOUNT`, `BREVO_API_KEY` e demais segredos documentados em `server/README.md`.
5. Ajustar `ALLOWED_ORIGINS` para incluir o domínio de produção do Pages (por exemplo, `https://metchess.pages.dev`) e `ADMIN_SITE_URL` para o site administrativo já existente.
6. Fazer deploy a partir de `server/` com `npx wrangler deploy`.

O arquivo `server/wrangler.toml` contém IDs placeholder de KV e D1. Por isso, o Worker não deve ser publicado automaticamente antes do provisionamento: isso evita substituir bindings de produção por valores inválidos.

## Primeiro deploy

Depois de salvar os dois secrets Cloudflare e as variáveis opcionais, faça push desta branch e acompanhe Actions. O deploy da branch `cloudflare-web` será um preview; o deploy de produção ocorre quando as alterações chegarem à `main`.

## Verificação

- Abra a URL `https://metchess.pages.dev`.
- Confirme carregamento do app, assets do tabuleiro, Stockfish e navegação.
- Recursos locais (motor, puzzles, lições e progresso local) não precisam de chave de API.
- Professor IA, contas/jogo online, loja e recursos de servidor só funcionam quando o Worker e os respectivos serviços/segredos estiverem provisionados.
