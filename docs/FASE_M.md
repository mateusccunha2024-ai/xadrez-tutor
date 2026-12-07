# Fase M — design animado, professor didático, progressão da Escola, moedas e app de ADM

## Contexto
O Metchess (repo `mateusccunha2024-ai/xadrez-tutor`, clonado em `Metchess/xadrez-tutor`) já tem: Escola com 8 níveis e provas
(`src/screens/train/escolaMetodo.ts`, `EscolaMapa.tsx`), 100 títulos (`src/progress/titulos.ts`), coleção de tabuleiros/peças
(`src/ui/collection.ts`), acessórios do Clever Hans (`src/ui/MascotAcessorios.tsx`), animações com liga/desliga
(`src/ui/motion.ts`, `motion.css`), contas no servidor Cloudflare (Durable Object `Conta` em `server/src/online/conta.ts`) e
um painel de ADM **dentro do jogo** ativado pelo `ADMIN_SECRET` (`src/screens/admin/index.tsx`, rotas `/online/admin/*` em
`server/src/online/routes.ts`).

O Mateus pediu: mais efeitos/animações suaves e designs alternativos; professor com design melhor e falas mais didáticas;
progressão da Escola com níveis, recompensas e retenção (circuito de recompensa); moedas só para skins e títulos —
**compráveis com dinheiro e também ganhas aos poucos com missões**; e um **app de ADM separado (site)** com login do GitHub,
que edita tudo de cada usuário (títulos, jogar ilimitado etc.), **removendo o painel de dentro do jogo**.

Decisões já tomadas: moedas compráveis + ganhas em missões · app de ADM = site · painel interno sai do jogo.

## Regras de projeto (CLAUDE.md do repo)
Trabalhar numa branch `fase-m` a partir da `main` (a `main` gera o APK; merge só no fim, com o ok do Mateus). Uma etapa = plano
curto → implementação → `typescript-reviewer` (só CRITICAL/HIGH) → `npm test` + `npm run build` (+ testes do `server/`) →
commit. Registrar em `docs/ROADMAP.md` (nova "Fase M") e no topo de `docs/CHANGELOG.md`. Especificação em `docs/FASE_M.md`.

## Guarda-corpos de retenção e moedas (valem para todas as etapas)
- Recompensas variáveis (baú diário, bônus surpresa) **só grátis** e só cosméticas/moedas; **nada aleatório comprado com dinheiro** (sem caixa-surpresa paga).
- Itens da loja com **preço fixo** e visível; pacotes de moedas com preço em R$ da Play Store e confirmação.
- Contas **menores de 13** (a idade já existe no app) não compram moedas; podem ganhar jogando.
- Sem contagem regressiva falsa nem "oferta acaba em" para coisas pagas; o detector de tilt (`src/progress/tilt.ts`) sugere pausa.
- Moedas e compras ficam **no servidor** (o aparelho só mostra), para não haver trapaça nem perda de dinheiro.

## Etapas

### M1. Servidor: carteira, loja, missões, permissões e ADM pelo GitHub (`server/src/`)
- `ContaRec` (conta.ts) ganha: `moedas`, `inventario` (ids de skins/títulos comprados), `permissoes` (`ilimitado`, `premium` manual com validade, outras), `xp`/`nivelJogador`, `missoes` (estado do dia/semana), `historicoMoedas` (últimas N movimentações).
- Novo módulo `server/src/economia/`: catálogo da loja e regras de missões/recompensas guardados no KV (padrão no código, **editável pelo ADM**); rotas `/online/loja`, `/online/loja/comprar` (débito atômico no DO da conta), `/online/missoes`, `/online/missoes/resgatar` (servidor confere o progresso com limites), `/online/moedas/compra` (verifica a compra do pacote na Google Play como a assinatura de A9 em `server/src/play.ts`; item consumível, idempotente por `purchaseToken`).
- `permissoes.ilimitado` / `premium` manual entram em `server/src/limits.ts` (cota do professor IA) e no que hoje usa o plano premium.
- **ADM v2**: login com GitHub OAuth no Worker (`/admin/oauth/login` → GitHub → `/admin/oauth/callback`), aceita só os logins da var `ADMIN_GITHUB_LOGINS` (o do Mateus), emite JWT de ADM curto (reaproveitar `server/src/jwt.ts`). Rotas `/admin/v2/*`: listar/buscar usuários, ver tudo de um usuário, editar qualquer campo editável (títulos/conquistas dados, moedas ± com motivo, inventário, permissões, suspensão, senha, e-mail, apelido, título equipado, progresso da Escola), economia (preços, pacotes, missões, eventos tipo "moedas em dobro"), aviso global, moderação (reusa `server/src/social/admin`). **Registro de auditoria** de toda ação de ADM no KV.
- Remover `/online/admin/virar` e o modo "ADM pela conta"; `ADMIN_SECRET` fica só para backup/restauração (CI).
- Testes no padrão de `server/test/*.test.ts`: débito sem saldo negativo, compra repetida não duplica, missão não resgata duas vezes, login GitHub fora da lista = 404, auditoria gravada.

### M2. App de ADM (site) — pasta `admin/` no mesmo repo
- Vite + Preact com entrada própria (`admin/index.html`, `admin/src/`), reaproveitando os tokens visuais de `src/ui/tokens.css`. Publicado no **Cloudflare Pages** pelo CI (passo novo em `.github/workflows/`, com o `CLOUDFLARE_API_TOKEN` que já existe); origem adicionada ao `ALLOWED_ORIGINS`.
- Telas: Entrar com GitHub · Usuários (busca, online agora, filtros) · Ficha do usuário (todas as edições do M1, com confirmação nas destrutivas) · Economia e loja (preços, itens à venda, pacotes, missões, eventos) · Títulos e skins (catálogo) · Avisos globais · Moderação · Auditoria.
- Remover `src/screens/admin/` e o atalho no Perfil do jogo (`#/moderacao` passa para o site).

### M3. Progressão da Escola e retenção (`src/progress/`, `src/screens/train/`)
- Núcleo puro e testado `src/progress/jornada.ts`: XP por ação (lição, exercício certo, prova, revisão, puzzle, partida), **nível do jogador** com curva crescente, recompensa a cada nível (moedas + às vezes item), combo de acertos seguidos com multiplicador, **missões diárias (3) e semanais (3)** do catálogo do servidor, **baú diário grátis** com recompensa variável, metas curtas sempre visíveis ("faltam 40 XP para o nível 7 → baú").
- UI: barra de XP animada no topo da Escola e no Início, tela "Subiu de nível!" com confete, cartões de missão com progresso, baú que abre com animação, "+XP"/"+moedas" voando até o contador, mapa da Escola (`EscolaMapa.tsx`) mostrando a próxima recompensa no caminho.
- Sincroniza com a conta (XP e missões contam no servidor quando há conta; sem conta, guarda local e envia depois).

### M4. Loja e moedas no app (`src/screens/loja/`, `src/platform/billing.ts`)
- Contador de moedas no topo; tela **Loja**: tabuleiros, peças, acessórios e roupas do Clever Hans, efeitos de lance, molduras de avatar e **títulos de loja** (grupo novo em `titulos.ts`; os 100 títulos de conquista continuam só por mérito).
- Comprar moedas: pacotes consumíveis no Play Billing (estender `billing.ts`, que hoje só tem a assinatura), servidor confere; bloqueado para menores de 13; histórico de moedas no Perfil.
- Itens comprados entram na coleção existente (`collection.ts`, `MascotAcessorios.tsx`) e no Perfil para equipar.

### M5. Professor Clever Hans: design e falas didáticas (`src/coach/`, `src/ui/Mascot.tsx`, `CoachBubble.tsx`)
- Mascote com estados animados (parado respirando, falando, pensando, comemorando, preocupado, apontando) e troca suave entre eles; balão com texto aparecendo aos poucos e destaque das casas citadas no tabuleiro.
- Falas reescritas pelo `lesson-author` num roteiro didático fixo: **observar → perguntar → dica → resposta com o porquê → regra geral para levar → mini-checagem**; linguagem simples, exemplos concretos, tom de mordomo calmo (como a voz escolhida). Arquivos: `persona.ts`, `socratic.ts`, `explain.ts`, `src/screens/train/escolaDicas.ts`, `escolaPorque.ts`. Atualizar `public/voz/falas.json` com as falas novas (a voz fica para depois).

### M6. Design: efeitos, animações e designs alternativos (`src/ui/`)
- Transições entre telas, micro-interações (toque, acerto/erro no tabuleiro, contadores), partículas leves em recompensas, esqueletos de carregamento; tudo via `motion.css`/`motion.ts`, desligando com "Animações" off e `prefers-reduced-motion`.
- **Designs alternativos**: novos temas completos em `src/ui/themes.ts` (alguns grátis, outros na Loja), conferidos no contraste (a11y).
- Revisão final com `ui-review` e `a11y-architect`, celular pequeno e Android antigo (desempenho das animações).

## Ordem e paralelismo
M1 primeiro (M2, M3-servidor e M4 dependem dele). M5 e M6 não dependem do servidor e podem andar em paralelo com M1.
Depois M2, M3 e M4. No fim: revisão, testes, E2E e merge na `main` com o ok do Mateus.

## O que o Mateus precisa fazer (eu guio)
1. GitHub → Settings → Developer settings → **OAuth App** (callback = URL do servidor `/admin/oauth/callback`) e colocar `GITHUB_OAUTH_CLIENT_ID`/`SECRET` nos secrets do repo.
2. Play Console: criar os **produtos consumíveis** dos pacotes de moedas (ids que eu passar).
3. Conferir que o `CLOUDFLARE_API_TOKEN` tem permissão de Pages (para publicar o site de ADM).

## Verificação
- `npm test` e `npm run build` no app; `npm test` no `server/`; `npm run e2e` (fluxo: completar lição → ganhar XP → subir de nível → abrir baú → comprar item na loja com moedas).
- Rodar o servidor local (`wrangler dev`) + `npm run dev` do jogo + o site de ADM local: entrar com GitHub (login fora da lista recusado), dar moedas/título/ilimitado a uma conta de teste e ver mudar no jogo.
- Conferir no navegador do app (preview) as animações com "Animações" ligada e desligada, e um tema alternativo.
