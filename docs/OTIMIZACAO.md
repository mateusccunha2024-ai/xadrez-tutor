# Otimização do app e do servidor (2026-12-11)

Branch `otimizacao`. Uma melhoria por commit. Os números de "chamadas de DO" vêm de `server/test/custo.test.ts`.

## App

| Melhoria | Antes | Depois |
|---|---|---|
| Telas sob demanda (`src/app/lazy.tsx`): só o Início no pacote principal; abas pré-carregadas com o app parado; GIF (gifenc) e tela Online fora do pacote inicial | JS inicial 969 KB (333 KB gzip), CSS 240 KB | JS inicial 558 KB (199 KB gzip, −40%), CSS 197 KB |
| Vigias de conversa dividem um pedido (`conversasRecentes`) e desaceleram fora da tela (`repetirVisivel`) | ~13,5 pedidos/min por app aberto, igual em segundo plano | ~8/min na tela, ~1,5/min em segundo plano |

Já estava bom: Stockfish e Maia só carregam quando precisam; fontes woff2; não há service worker (o APK serve os arquivos do próprio aparelho).

## Servidor (Cloudflare)

| Melhoria | Antes | Depois |
|---|---|---|
| Autenticação devolve a parte social junto (mesmo objeto Conta) | 2 chamadas de DO à conta por pedido social | 1 |
| `/online/social/estado?leve=1` (vigia de amizades) | 1 + 1 por amigo | 1 |
| `/online/avisos` (serviço do Android, todo aparelho a cada 5 min, mesmo com app fechado) usa o estado leve | 3 + 1 por amigo (+ conversas) | 1 (+ conversas) |
| `/online/me?fila=0` (app fora da fila) | 2 chamadas + 1 escrita na Fila em todo `/me` | 1 chamada, 0 escrita |
| `/online/carteira` (toda abertura) só grava se mudou | 1 escrita por consulta | 0 nas consultas repetidas |

Exemplo (5 amigos, 5 conversas, app aberto): ~95 chamadas de DO/min → ~38/min na tela e ~6/min em segundo plano.

Já estava bom: WebSocket com Hibernation API (Game e Chat); alarmes só nos prazos reais; limite por IP no Rate Limiting nativo; métricas em lote no D1; KV só grava em ações.

## Compatibilidade

Apps já instalados continuam iguais: sem `leve=1` / `fila=0` o servidor responde como antes. O app novo também funciona com o servidor antigo.

## Ficou para depois

- `/conversas` ainda abre um objeto Chat por conversa: dá para guardar um "carimbo de mudança" na conta e responder "nada mudou" com 1 chamada.
- Escola e lições (~145 KB) ainda vêm no pacote inicial pelo Início.
- Não testei no Galaxy J6 nem no navegador: só testes e build.
