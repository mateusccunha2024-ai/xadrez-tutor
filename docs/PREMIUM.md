# Premium e plano família

## Como o servidor valida
`server/src/play.ts` consulta `purchases.subscriptionsv2.get` com o `purchaseToken` do aparelho e só dá premium se o estado for
`ACTIVE` ou `IN_GRACE_PERIOD` e o `expiryTime` estiver no futuro. Reconsulta a Google a cada 1 h.

## Plano família (até 6 pessoas)
Usa a **Biblioteca da família** do Google Play: o dono compra uma vez e os membros do grupo familiar recebem a assinatura.
- Cada membro recebe a compra com o **próprio `purchaseToken`**; o servidor trata como uma compra normal (cada uma com seus 3 aparelhos). Nenhuma mudança no app.
- Quando uma compra substitui outra (reassinatura/upgrade), a Google devolve `linkedPurchaseToken`: o servidor desativa a compra antiga e herda os aparelhos dela.
- Se o dono cancelar ou a assinatura expirar, todos os membros voltam ao plano grátis (o estado vem da Google).

### Passo na Play Console
1. Play Console → app → **Monetizar** → **Produtos** → **Assinaturas** → escolha a assinatura (ex.: `premium_mensal`).
2. Abra o plano base/oferta e, em **Compartilhamento com a família** (Family sharing / Biblioteca da família), ative a opção e salve.
3. O limite de 6 pessoas é do grupo familiar do Google (Google Family Group); não há configuração no app nem no servidor.
4. Teste com contas de teste de licença em um grupo familiar de teste antes de divulgar.

Observação: o Google só deixa compartilhar assinaturas em países/contas elegíveis; confira a ajuda da Play Console antes de divulgar "até 6 pessoas".
