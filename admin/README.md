# Site de ADM (Metchess)

Painel separado do jogo: usuários, economia e loja, avisos, moderação, fair play e auditoria. Fala com o servidor em `/admin/v2/*`. Vite + Preact, reaproveita `src/ui/tokens.css`.

## Rodar local

```
npm run admin:dev     # http://localhost:5173
npm run admin:build   # gera admin/dist
```

Sem `VITE_API_URL`, a tela de login pede o endereço do servidor (fica guardado no navegador). Para fixar:

```
VITE_API_URL=https://SEU-WORKER.workers.dev npm run admin:dev
```

## Como o login funciona

"Entrar com GitHub" abre `<servidor>/admin/oauth/login`. O servidor volta para o site com `#token=<JWT>`; o site guarda o JWT em `sessionStorage` e apaga o fragmento da URL na hora. O token dura 30 minutos; se expirar (ou o servidor responder 401/404), volta para a tela de login.

## O que o dono precisa configurar

1. **GitHub OAuth App**: callback `https://<seu-worker>/admin/oauth/callback`. Segredos do Worker: `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET` (wrangler secret put); vars `ADMIN_GITHUB_LOGINS` e `ADMIN_GITHUB_IDS` (já preenchidas no wrangler.toml).
2. **`ADMIN_SITE_URL`** no `server/wrangler.toml` = URL do Pages (ex.: `https://metchess-admin.pages.dev`). É a única origem que o servidor aceita (CORS) e para onde o login volta.
3. **Cloudflare Pages**: projeto `metchess-admin` (o workflow cria na primeira publicação se o token tiver permissão de Pages).
4. **Segredos/variáveis do repositório (GitHub Actions)**: `CLOUDFLARE_API_TOKEN` (com permissão "Cloudflare Pages: Edit"), `CLOUDFLARE_ACCOUNT_ID` e a variável (ou secret) `ADMIN_API_URL` = endereço do Worker.

O workflow `.github/workflows/admin-site.yml` publica em cada push na `main` que mude `admin/**`.
