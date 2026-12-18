# Changelog

## Torneio relâmpago de fim de semana

- Sábado e domingo, das 16h às 17h (Brasília): quem entra no torneio pontua nas partidas online de 1 a 5 minutos valendo rating começadas nessa hora. Vitória 2 pontos, empate 1; contra o mesmo adversário contam 2 partidas.
- Ranking por pontos (desempate: mais vitórias, depois quem chegou antes). O resultado final sai às 17h20.
- Os 3 primeiros, com pelo menos 3 partidas, pegam um baú (Real, Prata e Madeira) na aba Rankings; o baú vai para a Coleção.
- Cartão na aba Rankings e na tela de Jogar online (no dia do torneio ou com baú para pegar). Sem contagem regressiva: só o horário.
- Servidor: partida terminada manda o resultado ao Ranking (idempotente por partida); dados do torneio somem depois de 14 dias; conta apagada sai do torneio.

## Desafiar amigo por link

- Em Jogar online, depois de criar o desafio, o botão **Mandar link para o amigo** abre o compartilhar do celular (WhatsApp etc.) com um link e o código. Sem compartilhar, copia o texto.
- Quem toca no link cai em Jogar online com o convite em destaque: quem desafiou, o ritmo e se vale rating, e o botão **Aceitar e jogar**. Sem conta, cria a conta e o convite continua lá.
- No navegador do Android aparece "Abrir no app" (metchess://desafio/CÓDIGO); o APK novo abre o convite direto. Sem o app, segue no site.
- Servidor: quem não criou o desafio pode ver o convite (apelido, ritmo, valendo, já aceito). Bloqueio em qualquer lado esconde.
- Ao aceitar, a partida usa o ritmo de quem criou (antes usava o ritmo escolhido na tela de quem aceitou).

## Problema do dia com ranking

- Um problema por dia, o mesmo para todo mundo (400 problemas curtos do lichess, nível 800 a 1400, de 2 ou 3 lances).
- O servidor marca a hora em que a pessoa toca em Começar e confere a solução com o chess.js; o tempo até acertar vai para o ranking do dia. Errar só custa tempo.
- Na primeira vez que acerta no dia ganha 15 Gold. Abaixo de 0,7 s por lance não vale (robô).
- Tela nova em #/problema: sem relógio correndo, o tempo só aparece depois do acerto; ranking dos 10 mais rápidos e a sua posição.
- O cartão "Puzzle do dia" da tela inicial virou "Problema do dia" e abre essa tela.

## Leilão com lances

- Nova aba **Lances** no Leilão: leilões de 24 horas em que o maior lance leva o item. Em Vender, cada item agora pode ir a preço fixo ou a "Leilão com lances (24h)", com lance inicial escolhido pelo vendedor (até 3 leilões por vez).
- O Gold de cada lance fica guardado pelo servidor; quando alguém cobre, ele volta na hora e chega um aviso no celular ("Alguém cobriu seu lance…"). Cada lance precisa subir pelo menos 5% (mínimo 1 Gold).
- Lance nos últimos 5 minutos empurra o fim em 5 minutos, para ninguém ganhar no último segundo. A tela mostra a hora em que termina ("hoje às 20:00"), sem relógio correndo.
- No fim, o vencedor recebe o item (com a mesma espera para revender) e o vendedor recebe o lance menos a taxa do Leilão; sem lances, o item volta. Leilão sem lance pode ser cancelado; com lance, não.
- Seções "Seus lances" (Ganhando, Cobriram seu lance, Venceu, Outro jogador levou) e "Seus leilões". O cartão pula e o valor brilha quando você dá um lance.
- Vendas por lance entram na média da semana e no histórico de preço.

## Coleções com bônus

- Cada uma das 8 coleções históricas agora tem 3 prêmios: 40% dos itens dão 150 Gold, 70% dão 400 Gold e a coleção completa dá 1.000 Gold e a Moldura de Mestre, exclusiva da coleção.
- A Moldura de Mestre não sai de baú, vitrine, forja nem Trilha, e fica presa à conta (não vai para o Leilão, troca nem desmanche).
- Na Coleção, ao filtrar por uma coleção histórica, aparece o painel com o progresso, os 3 prêmios e a moldura. O filtro ganha um ponto dourado quando há prêmio pronto.
- Pegar o prêmio abre a cena de recompensa e as moedas voam até o saldo.
- Servidor: rota POST /online/colecao/conjunto; cada prêmio sai uma vez só, na ordem.

## Oferta relâmpago na loja

- A Vitrine ganha uma oferta relâmpago: 1 item épico, mítico ou, às vezes, lendário, com 40% de desconto, que troca a cada hora cheia (igual para todo mundo e nunca repetindo um item da vitrine da rodada).
- A Início mostra um cartão com o item, o desconto e até que horas a oferta vale; um toque abre a Loja. O cartão some quando o item já é seu.
- Por o jogo ter público jovem, mostramos o horário do fim ("até 14:00") e não uma contagem regressiva correndo, como a vitrine já fazia.
- O preço vem do servidor (preço da vitrine para a raridade, menos 40%); a compra usa a mesma rota da vitrine, com vaga própria, e recusa sem cobrar se a hora já virou.
## Histórico de preço no Leilão

- Ao comprar, vender, mudar o preço ou fazer um pedido de compra, aparece um gráfico com o preço médio de cada um dos últimos 7 dias, o mais barato, o mais caro e quantas vezes o item foi vendido.
- Uma linha tracejada mostra onde o preço que você está vendo ou digitando fica em relação à semana.
- Os cartões do Leilão mostram se o preço do item está subindo, caindo ou estável (compara os 3 últimos dias com os anteriores).
- O servidor passa a mandar mínimo, máximo e médias por dia junto da média da semana; apps antigos continuam lendo só a média.
## Reações na partida online

- Na partida online aparece uma barra com 6 reações rápidas (😮 Uau!, 👏 Boa!, 😅 Ops!, 🤔 Hmm…, 🔥 Que jogada!, 🤝 Bom jogo!).
- A reação sobe como uma bolha por cima do tabuleiro, para você e para o adversário.
- Segue as mesmas regras do chat (some para quem desligou o chat, para menores de 13 e para quem está bloqueado) e o servidor aceita no máximo uma a cada 1,5 s.

## Xeque e captura no tabuleiro (2026-12-18, branch feat/xeque-captura)
- **Captura**: a peça tomada não some de repente. Uma cópia dela, no conjunto de peças que você usa, salta, gira, clareia e se desfaz na casa em pouco mais de meio segundo (en passant incluído), junto com os estilhaços que já existiam.
- **Xeque**: o tabuleiro dá um tremor curto e leve, além do rei tremendo e da câmera que já havia.
- Só quando o lance acabou de ser jogado (navegar pela análise não dispara) e com animações liberadas. Lógica `pecaCapturada` em `src/ui/board-logic.ts`, com testes; CSS em `src/ui/boardfx.css`.
## Raros brilhando na Coleção (2026-12-18, branch feat/raros-brilham)
- **Na grade da Coleção**, os itens que você tem brilham conforme a raridade: Épico com um reflexo passando de tempos em tempos, Mítico com reflexo e a borda pulsando na cor da raridade, Lendário com tudo isso, fundo mais aceso e faíscas piscando. Cada item tem seu próprio tempo, para não brilharem todos juntos.
- **"Novo!"**: itens que entraram desde a última vez que você abriu a Coleção ganham um selo vermelho saltando e um contorno na cor da raridade, até a próxima visita. Itens ganhos durante a visita (baú, forja) também. A primeira visita num aparelho não marca nada; a lista fica por conta, no aparelho.
- Com "menos animação" ligado, nada se mexe. Regra em `src/screens/colecao/brilho.ts`, com testes.

## Vendido no Leilão (2026-12-18, branch feat/vendido-leilao)
- **Ao abrir o Leilão**, se algum anúncio seu foi comprado desde a última visita, a tela comemora uma vez: medalha com aperto de mão, carimbo "VENDIDO" batendo por cima, o Gold que entrou contando e cada item vendido com o preço (até 4, o resto vira "+N itens vendidos"). Ao fechar, as moedas voam até o saldo.
- Vale para vendas dos últimos 7 dias; as que já foram comemoradas ficam guardadas no aparelho (`leilao:vendas-vistas`). O Gold já cai na conta pelo servidor na hora da venda; isto é só o aviso.
- Lógica em `src/screens/loja/vendidos.ts`, com testes; carimbo novo (`carimbo`) no `RecompensaPalco`.

## Trilha acendendo (2026-12-18, branch feat/trilha-acende)
- **Ao abrir a Trilha da semana**, a barra sobe do XP que você viu da última vez até o de agora, com o número contando, e cada degrau alcançado nesse meio acende um por um: brilho, número saltando, um anel que se espalha e um sino que sobe de tom a cada degrau.
- A barra tem um reflexo passando de tempos em tempos.
- A primeira visita da semana (ou um aparelho novo) mostra direto o estado atual, sem animação. Com "menos animação" ligado, também.
- O XP visto fica guardado no aparelho por semana (`trilha:xp-visto`). Lógica em `src/screens/trilha/trilha.ts`, com testes; som `somDegrauAcende` em `src/platform/sound.ts`.

## Forja: 3 cópias viram 1 item da raridade de cima (2026-12-18, branch feat/forja)
- **Na ficha do item** (Coleção → Inventário), quem tem 3 cópias livres do mesmo item vê "Forjar 3 → 1 Raro" (ou Épico, Mítico, Lendário). Confirmando, as 3 cópias somem e sai 1 item da raridade de cima, sorteado entre os que a pessoa ainda não tem; se já tem todos, vira uma cópia extra.
- Cópias livres = as extras, mais a da coleção se não estiver presa (presente, item da equipe, compra com Fragmentos) nem em uso. Se a cópia da coleção entrar, o aviso diz que o item sai da Coleção.
- O resultado aparece com a mesma cena de abertura de baú, com o título "Forja" e o baú da raridade que saiu.
- No Inventário, o contador "×N" fica laranja e pulsando quando o item já dá para forjar.
- Servidor: `POST /online/colecao/forjar {itemId}` (sorteio no servidor, tudo ou nada; recusa Lendário, item da Loja, item preso e cópias em espera de compra recente). Regra em `server/src/economia/forja.ts`, com testes.

## Lance brilhante na partida contra bot (2026-12-18, branch feat/lance-brilhante)
- **"Lance brilhante!!"**: quando você joga exatamente o melhor lance do motor e ele entrega material (um sacrifício de 2 peões ou mais, contando a retomada), numa posição que ainda não estava ganha, o texto cai sobre o tabuleiro com uma onda na casa do lance, brilho azul nas bordas e um toque de sino subindo.
- **"Caminho do mate!"**: quando há mate forçado em 2 a 5 lances e você acha o lance certo. Aparece uma vez por partida.
- Usa a análise que a barra de avaliação já faz na sua vez, sem chamar o motor de novo. Não aparece entre amigos no mesmo aparelho nem revendo lances. Some sozinho em 1,8 s e não bloqueia o toque.
- Lógica em `src/screens/play/destaque.ts` (com testes); efeito `LanceDestaque` em `src/ui/fx/ComboFx.tsx`; sons `brilhante` e `mate` em `src/ui/fx/sons.ts`.

## Gold voando até o saldo (2026-12-18, branch feat/gold-voando)
- **Chuva de moedas** (`chuvaDeMoedas`, em `src/ui/fx/ChuvaMoedas.ts`): ao ganhar Gold, de 3 a 10 moedas desenhadas estouram num leque de onde veio o prêmio e voam uma atrás da outra até o contador de Gold. Cada moeda que chega faz um tique (que sobe de tom) e o contador pula e sobe aquele pedaço, número a número.
- **O saldo espera as moedas**: `reservarGold` segura o número antigo enquanto a tela de recompensa está aberta; ele só sobe quando as moedas chegam. Se a chuva não vier (tela fechada de outro jeito), o saldo volta ao certo sozinho em 20 segundos.
- Usado no baú do dia, nas missões e na Trilha da semana. Com "menos animação", nada voa e o saldo fica certo na hora.

## Telas de recompensa caprichadas: baú do dia, baú da liga, missões e Trilha (2026-12-18, branch feat/resgates-caprichados)
- **Nova tela de recompensa** (`RecompensaPalco`, em `src/ui/fx/Recompensa.tsx`): com baú, o baú desenhado da Coleção cai e quica, treme cada vez mais forte acendendo na cor da raridade, estoura com clarão, tampa voando, faíscas e onda, e os prêmios saltam um por um com os números contando de 0. Cada fase tem som próprio (toques de carga, estouro na força da raridade, moedas no Gold). Sem baú, uma medalha estoura no lugar. Tocar adianta para o fim; depois, tocar ou Continuar fecha. Animação e sons próprios.
- **Baú do dia** (Jornada) e **baú da liga** (Rankings) usam a nova tela no lugar do retângulo antigo. O botão do baú do dia agora mostra um baú de verdade (madeira, prata, real ou mestre conforme a raridade sorteada), que pula de leve e tem um brilho girando atrás quando está pronto.
- **Missões**: resgatar abre a tela "Missão concluída!" com o nome da missão, Gold e XP; o "+N" voando para o saldo e para a barra de XP vem quando ela fecha.
- **Trilha da semana**: pegar um degrau (ou Pegar tudo) abre a tela com o melhor baú do que veio, e cada prêmio aparece: Gold somado, baús agrupados, item com aviso de novo ou repetido, fichas e Fragmentos.
- Com "menos animação" ligado (ou o celular pedindo menos movimento), aparece direto o resultado, sem tremer nem girar.

## Baús: abrir 1, 3, 10 ou todos, com animação nova (2026-12-18, branch feat/baus-em-lote)
- **Abrir vários de uma vez**: cada baú mostra os botões Abrir 1, Abrir 3 (com 3 ou mais), Abrir 10 (com 10 ou mais) e Abrir todos (quando tem mais de 1 e o número não é 3 nem 10). Tocar no baú grande abre 1.
- **Um toque e abre sozinho**: não precisa mais tocar de novo no baú. A animação é própria (inspirada nas aberturas de caixa de jogos de celular, sem copiar arte, som ou código de ninguém): o baú cai e quica, treme cada vez mais forte e brilha na cor do melhor item que saiu, estoura com clarão, tampa voando e faíscas, e os itens aparecem um por um, do mais comum ao mais raro, com o contador "3 de 10". Tocar adianta e Pular vai direto ao resumo.
- **Resumo do lote**: grade com todos os itens e a marca Novo, Cópia ou +moedas, mais uma frase como "10 baús: 4 itens novos, 5 cópias extras e 60 moedas.".
- Com "menos animação" ligado (ou o celular pedindo menos movimento), vai direto ao resultado.
- Servidor: `POST /online/baus/abrir` aceita `qtd` (1 a 99) e devolve `aberturas` (um resultado por baú). Para no fim do estoque. Sem `qtd`, responde igual a antes (apps antigos seguem funcionando).

## Leilão: seus anúncios na vitrine, mudar preço e cancelar (2026-12-18, branch feat/leilao-meus-anuncios)
- **Por que seus anúncios não apareciam em Comprar**: o servidor manda na lista de compra só os anúncios dos outros jogadores; os do próprio jogador vinham à parte e só apareciam em "Seus anúncios", dentro da aba Vender. Quem anunciava e ia olhar em Comprar via a lista vazia.
- **Agora seus anúncios no ar aparecem em Comprar** junto com os dos outros, na mesma ordem e filtros, com o selo "Seu anúncio" e quanto você recebe se vender.
- **Tocar no seu anúncio** (em Comprar ou em Vender) abre Mudar preço ou Cancelar. Mudar o preço é grátis e mantém o mesmo prazo. Cancelar pede confirmação e devolve o item para a Coleção (a taxa de anunciar não volta, como antes).
- **Comprador protegido**: a compra manda o preço que o comprador viu; se o vendedor mudou o preço nesse meio tempo, a compra é recusada com o preço novo e nada é cobrado. Apps antigos (que não mandam o preço) são recusados por 10 minutos depois de uma mudança.
- Servidor: rota nova `POST /online/mercado/mudar-preco`.

## Correções do teste das novidades da 0.1.204 (2026-12-18, branch correcoes-textos-leilao-trilha)
- Teste de verdade num servidor local com duas contas de teste: 12 partidas online, baús comprados e abertos, anúncios a 1 e a 1.000.000 Gold, compra, pedido de compra atendido e cancelado, coleta da Trilha (um degrau, repetido e bloqueado), XP de partida contra bot e baú de Prata ao chegar no nível 5. As regras se comportaram como planejado; os erros eram de texto.
- **Leilão sem Gold suficiente** dizia "Você não tem Gold e Fragmentos suficientes", mas no Leilão só vale Gold. Agora: "Você não tem Gold suficiente. No Leilão só vale Gold, a moeda ganha jogando." O Enviar Gold ganhou a mesma correção.
- **Pedido para um item já à venda** mostrava o preço sem separador ("1000000 Gold"); agora "1.000.000 Gold".
- **Aviso de preço baixo ao vender**: com preço livre, um anúncio a 1 Gold rende 0 depois dos 10% e ainda custa 5 Gold para anunciar. A tela de vender agora avisa quando a venda não paga nem a taxa.
- **Trilha da semana**: o aviso dos prêmios entregues na virada aparecia a semana inteira e dizia "Os 1 prêmios" quando era um só. Agora aparece uma vez por semana e usa singular ou plural.
- README e notas do Release diziam Android 6.0; desde o Capacitor 9 o mínimo é Android 8.0 (minSdk 26).

## Atualização sem APK novo (2026-12-18, branch feat/atualizacao-sem-apk)
- **O app se atualiza sozinho, sem instalar APK**: depois de instalar esta versão uma vez, telas, regras, textos, preços, bots, lições e sons novos chegam pela internet. O app baixa em segundo plano só os arquivos que mudaram e a versão nova entra na próxima vez que o jogador abrir o Metchess (escolha do Mateus: "Na próxima abertura").
- **APK novo só quando precisa**: o aviso de APK aparece apenas quando muda a parte nativa (código Android, plugins, permissões, notificações, widget, versão do Capacitor ou Firebase). O CI calcula esse "id nativo" (`scripts/atualizacao-web.mjs nativo`) e o grava no `update.json`.
- **Segurança**: a cada versão o CI publica a pasta web do app (a mesma do APK) na Cloudflare Pages (`app-github.metchess.pages.dev` e `app-play.metchess.pages.dev`) com o manifesto `live.txt` (sha256 de cada arquivo) assinado pela mesma chave que assina o APK (`live.sig`). O app confere a assinatura com a chave pública que vem dentro do APK, o canal, o id nativo e o sha256 de cada arquivo; qualquer diferença e nada é trocado.
- **Volta sozinho se der errado**: se a versão nova não chegar a abrir direito (o JS não confirma em 3 s), na abertura seguinte o app volta para a anterior e não tenta mais aquela versão. Instalar um APK novo apaga as versões baixadas.
- Código: `android/.../PacoteWeb.java` (Java puro, testes em `PacoteWebTest.java`, rodam no CI com `:app:testDebugUnitTest`), `AtualizacaoWebPlugin.java` (escolhe a pasta antes do Capacitor abrir), `src/platform/atualizacaoWeb.ts`, `hasNewerApk` em `src/platform/update.ts`. Detalhes em `docs/ATUALIZACAO-WEB.md`.

## Trilha da semana e baús por nível (2026-12-18, branch feat/trilha-semanal)
- **Trilha da semana** (`#/trilha`, cartão na Início): um passe gratuito inspirado no do Brawl Stars, pedido do Mateus. 20 degraus de 100 XP com Gold (360 no total), 4 Baús de Madeira, 2 de Prata, 1 Real, 1 item raro da semana (sorteado pela semana, igual para todos), 1 ficha de troca, 50 Fragmentos (20 no degrau 10 e 30 no fim, escolha do Mateus) e o Baú do Grande Mestre no último degrau. Botão Pegar em cada degrau e Pegar tudo.
- **Toda segunda à 0h de Brasília** começa uma trilha nova. O que ficou alcançado e não foi pego é entregue sozinho, e a tela avisa. Sem contagem regressiva (público com menores).
- **Partidas dão XP no servidor**: online +20 e +15 na vitória; contra bot +10 e +10 na vitória; até 400 XP de partidas por dia. Missões e baú diário seguem dando XP, fora desse limite. Todo XP do servidor sobe o nível e a trilha juntos.
- **Baús por nível**: cada nível novo dá um baú (Madeira; Prata nos múltiplos de 5; Real nos de 10). Só níveis novos: contas antigas não ganham baús dos níveis que já tinham, e XP dado pelo ADM não paga baús depois.
- Fragmentos da trilha entram como Fragmentos (não abrem baú nem saem da conta). Item raro repetido vira cópia extra (ou Gold, se as cópias estiverem desligadas). Gold da trilha conta no ranking de Gold.
- Servidor: `server/src/economia/passe.ts` (`ganharXp`, `xpDeEvento`, `coletarPasse`, `visaoPasse`), campos novos na conta (`passe`, `nivelPremiado`, `bausNivel`, `xpPartidas`), rota `POST /online/passe/coletar {degrau}` (0 = todos), `passe` na carteira, `xp`/`ganhouXp`/`bausNivel` nas respostas de progresso, missão e baú. Testes em `server/test/passe.test.ts`.
- App: `src/screens/trilha/` (tela e textos), `TrilhaMini` na Início, `normalizarPasse` e `economia.coletarPasse` em `src/online/economia.ts`. A carteira passa a ser pedida uma vez só quando vários cartões abrem juntos.

## Leilão com preço livre (2026-12-18, branch feat/leilao-preco-livre)
- **O jogador escolhe o preço** no Leilão, sem piso nem teto por raridade (pedido do Mateus: "deixa o usuário escolher o preço que ele quer vender o item dele"). Vale para anúncios e para pedidos de compra. A única regra é ser Gold inteiro, de 1 a 1.000.000 (`PRECO_MAX_LEILAO`, limite técnico que a conta já usava, bem acima de qualquer saldo).
- O app sugere um preço (a média da semana, ou o preço de referência da raridade quando o item não tem vendas) e a pessoa troca à vontade. Os textos do passo a passo e da tela não falam mais em faixa.
- Atenção: sem teto, Gold pode passar de uma conta para outra pelo Leilão (comprar um item barato de outra conta por um preço alto) com menos regras que o Enviar Gold (nível 3 em vez de 10 e sem limite de valor por dia). A taxa de 10% e o limite de 10 compras por dia continuam valendo.
- `economia:v1` → `mercado.faixas` continua no config, mas agora é só referência para o preço sugerido e para os apps antigos, que ainda mostram a faixa até atualizar; o servidor não recusa mais preço fora dela.
- Servidor: `precoLeilaoValido` e `PRECO_MAX_LEILAO` em `server/src/economia/mercado.ts`; anunciar e pedir respondem `preco_invalido` (antes `preco_fora_da_faixa`). Testes em `mercado.test.ts`, `pedidos.test.ts` e `src/screens/loja/Mercado.test.ts`.

## Leilão numa aba própria e pedidos de compra (2026-12-18, branch feat/pedidos-compra, por cima de feat/gold-fragmentos)
- **Leilão com aba própria** (`#/leilao`, na barra de baixo e no menu do computador, tecla L), fora da Loja, no jeito dos leilões de servidor que o Mateus citou. Três abas: **Comprar** (busca pelo nome sem acento, filtro de raridade e ordem, o mais barato primeiro), **Vender** (os itens que dá para vender aparecem ali mesmo, com botão Vender, e os seus anúncios com Cancelar) e **Pedidos**. `?aba=vender` e `?aba=pedidos` abrem direto na aba.
- **Liberado a partir do nível 3, sem tempo mínimo de conta** (pedido do Mateus: nível 3 e "Tirar os 7 dias"). Seguem valendo 13 anos ou mais, e-mail e 3 partidas online; o ADM pode mudar em `economia:v1` → `mercado`. Se o KV já tiver um `mercado` salvo, os valores de lá valem até serem trocados no site de ADM. Trocas e Enviar Gold continuam com nível 10 e 7 dias.
- **Pedidos de compra**: quem quer um item oferece um preço em Gold dentro da faixa da raridade; o Gold fica guardado pelo jogo (mais a taxa de 5 Gold). Quem tem o item toca em Vender e recebe o preço menos 10%; o item vai direto para a Coleção de quem pediu. Pedido aberto por 48 horas; se ninguém vender, ou se cancelar, o Gold oferecido volta. Se o item já está à venda pelo preço oferecido ou menos, o servidor recusa o pedido e o app mostra o anúncio.
- **Barra de baixo**: o Leilão entra logo depois da Coleção. No padrão, Aberturas vai para o "Mais" (continua em Treinar); em barras já salvas, se passar de 6 itens, as Aberturas vão para o "Mais" (ou o Leilão, se elas já estavam lá).
- **Loja**: em Entre jogadores, o bloco do mercado virou um atalho para o Leilão. Os textos de "mercado" viraram "Leilão" no app, no extrato e nas mensagens do servidor (as rotas continuam `/online/mercado/...`).
- Servidor: passos novos da conta em `server/src/economia/mercado.ts` (`guardarOferta`, `entregar`, `receberPedido`, `reembolsar`), pedidos no Durable Object `Mercado` (prefixo `o:`, alarme conserta pedidos que caíram no meio), rotas `POST /online/mercado/{pedir,atender,cancelar-pedido}`. Testes em `server/test/pedidos.test.ts`.
- App: `src/screens/leilao/index.tsx`, `src/screens/loja/Mercado.tsx` (abas), `PedidosCompra.tsx` e `leilaoTextos.ts`. Testes em `Mercado.test.ts`, `tela.test.ts` e `ui.test.ts`.

## Gold e Fragmentos, e a seção Entre jogadores (2026-12-17, branch feat/gold-fragmentos)
- **Duas moedas**: **Gold** é o que se ganha jogando (missões, baú diário, vitórias, desmanche, Liga, vendas no mercado e Gold recebido). **Fragmentos** são o que se compra na Google Play. Por baixo é o mesmo saldo de antes (`moedas` = total, `moedasPagas` = Fragmentos), então ninguém perde nada e as contas antigas já saem divididas certo.
- **O que cada uma compra**: os dois compram tudo da Loja do jogo (vitrine e seções fixas); na compra, os Fragmentos saem primeiro e o Gold completa. Baús, mercado, taxa de anúncio e Enviar Gold aceitam só Gold (decisão do Mateus: "Só Gold entre jogadores"; baús seguem o ECA Digital). Item comprado com Fragmentos continua preso à conta.
- **Contador duplo** (Início, Jornada e Loja): Gold e Fragmentos lado a lado; o "+Gold" das missões e do baú voa até o Gold. Confirmação de compra mostra quanto sai de cada moeda e como fica depois.
- **Loja reorganizada**: atalhos no topo (Loja do jogo, Comprar Fragmentos, Entre jogadores), quadro "Gold e Fragmentos: qual é a diferença?", e a seção única **Entre jogadores** com Mercado, Trocas com amigos e Enviar Gold.
- **Passo a passo para anunciar** dentro do Mercado (aberto até você ter um anúncio): Coleção → item → Vender no mercado → preço na faixa → Anunciar, com a taxa, a porcentagem e a duração vindas do servidor, e um botão para abrir a Coleção.
- Textos trocados no app e no servidor (mensagens de erro, extrato, ranking "Gold", pacotes da Play viram Fragmentos). O ADM continua chamando o total de moedas.
- Servidor: as respostas de compra, missão, baú, desmanche e compra na Play passam a trazer `moedasGanhas` (o Gold). App: `src/online/posse.ts` guarda o Gold (`saldosLocais`, `goldEstimado`), `src/screens/loja/pagamento.ts` explica a divisão. Testes novos em `posse.test.ts`, `pagamento.test.ts` e `Mercado.test.ts`.

## Economia, fase 4: trocas com amigos e Enviar moedas (2026-12-17, branch feat/trocas)
- **Trocas com amigos** (Loja → Trocas com amigos): item por item, sem moedas, só entre amigos há 3 dias. Os dois lados precisam valer o mesmo: cada raridade vale 3 vezes a de baixo (3 Comuns = 1 Raro). Até 6 itens de cada lado e 3 propostas abertas; a proposta vale 24 horas.
- Quem propõe entrega os itens e 1 ficha de troca ao servidor; se o amigo recusar, cancelar ou não responder, tudo volta. Ao aceitar, os dois lados trocam na mesma operação ou nada muda. Item recebido espera 72 horas para sair da conta de novo.
- **Fichas de troca**: 1 por missão da semana, prêmio da Liga e Baú Real aberto (até 20 guardadas).
- **Enviar moedas** (Loja → Enviar moedas): pelo apelido, com frase pronta (Presente, Pagamento de troca, Obrigado!, Parabéns!). Só moedas ganhas jogando; mínimo 10, até 500 por dia e 2.000 por semana; cada jogador recebe até 1.000 por dia; taxa de 5% sai do que chega. Moedas recebidas ficam 24 horas sem poder ser enviadas de novo. Aviso extra quando quem recebe não está nos amigos.
- **Quem pode usar**: 13 anos ou mais, nível 10, conta com 7 dias, 3 partidas online e e-mail cadastrado. O motivo de um amigo não poder (como a idade) nunca aparece para o outro.
- **ADM**: `economia:v1` → `trocas` e `envio` (`ativa: false` fecha) e bloqueio por conta na ficha do jogador ("Trocas e envio de moedas").
- Servidor: Durable Object novo `Trocas` (`server/src/economia/trocas-do.ts`, migração `v6`), regras puras em `server/src/economia/trocas.ts`, rotas `GET /online/trocas`, `GET /online/trocas/amigo`, `POST /online/trocas/{propor,aceitar,recusar,cancelar}`, `GET /online/envio`, `GET /online/envio/alvo` e `POST /online/envio`. Cada passo tem id próprio (repetir não cobra duas vezes) e o alarme conserta trocas e envios que caíram no meio.
- App: `src/screens/loja/Trocas.tsx` e `Envio.tsx`; extrato com os novos motivos. Testes: `server/test/trocas.test.ts` e `src/screens/loja/Trocas.test.ts`.

## Economia, fase 3: mercado entre jogadores (2026-12-17, branch feat/mercado)
- **Mercado com preço fixo** (Loja → Mercado entre jogadores; anunciar pela ficha do item na Coleção → Vender no mercado). O item anunciado sai da Coleção e fica guardado pelo servidor; volta se o anúncio for cancelado ou ficar 48 horas sem venda.
- **Taxas que tiram moedas do jogo**: 10% do preço na venda e 5 moedas por anúncio. Só moedas ganhas jogando compram e pagam a taxa; o vendedor recebe como moedas ganhas.
- **Faixa de preço por raridade**: Comum 50–300, Raro 150–900, Épico 400–2.400, Mítico 1.000–6.000, Lendário 2.500–15.000. A Loja mostra a média de venda dos últimos 7 dias.
- **Limites**: 5 anúncios no ar por pessoa, 10 compras por dia, item comprado espera 72 horas para ser revendido, 60 ações por hora. Itens presos à conta (presentes, pagos com moedas da Play) não vão ao mercado.
- **Quem pode usar**: 13 anos ou mais, nível 10, conta com 7 dias, 3 partidas online e e-mail cadastrado. Tudo editável pelo ADM em `economia:v1` → `mercado` (`ativa: false` fecha o mercado).
- Servidor: Durable Object novo `Mercado` (`server/src/economia/mercado-do.ts`, migração `v5` no `wrangler.toml`), regras puras da conta em `server/src/economia/mercado.ts`, rotas `GET /online/mercado` e `POST /online/mercado/{anunciar,comprar,cancelar}`. Cada passo na conta tem id próprio (repetir não cobra duas vezes) e o alarme do mercado conserta vendas que caíram no meio, expira anúncios e refaz pagamentos e devoluções.
- Testes: `server/test/mercado.test.ts` (regras puras, compra em paralelo, cancelar e expirar, venda que caiu no meio, ADM fechando) e `src/screens/loja/Mercado.test.ts`.
## Chapéus das coleções no lugar (2026-12-17, branch design/chapeus-colecoes)
- Tricórnio, cartola, fedora, boina e peruca das coleções (`src/ui/MascotHistoria.tsx`) redesenhados para assentar no cabelo do Hans; antes ficavam flutuando acima da cabeça.
- Só a parte que faltava do PR 42. O tamanho do Hans e o encaixe dos acessórios já vieram no PR 67.


## Baús novos, recompensa contra bots e sons (2026-12-17, branch feat/baus-reforma)
- **Quatro baús**: Madeira (150), Prata (250, novo), Real (400) e Grande Mestre (1.000, novo, nunca dá Comum). Chances por raridade em `server/src/economia/skins.ts`; contas antigas ganham 0 nos baús novos ao carregar.
- **Área de toque grande**: na Coleção o baú inteiro é um botão (abre se você tem, senão mostra as chances). Na abertura, toque no baú para abrir; sem abrir sozinho.
- **Vitória contra bot** (`server/src/economia/bots.ts`, rota `POST /online/bots/vitoria`): 5 / 10 / 15 / 25 moedas ganhas por faixa do bot (Iniciante, Intermediário, Avançado, Mestre). Primeira vitória do dia no Avançado dá Baú de Prata e no Mestre dá Baú Real.
- Limites no servidor, porque o app é quem diz que venceu: até 10 vitórias pagas por dia e 60 s entre elas. Tudo editável pelo ADM em `economia:v1` → `bots` (`ativa: false` desliga).
- **Sons originais**, gerados em código (`src/platform/sound.ts`): batida no baú, abertura com acorde que cresce com a raridade, moedas e compra. Respeitam o ajuste de som.
- Testes: `server/test/bots.test.ts` (regras puras, rotas, ADM desligando, vitórias em paralelo) e `src/screens/play/RecompensaBot.test.ts`.

## Economia, fase 2: cópias e itens presos à conta (2026-12-17, branch feat/economia-copias)
- **Cópias extras** (`server/src/economia/copias.ts`): item repetido de baú agora vira uma cópia guardada na Coleção, em vez de moedas. Até 20 cópias por item (o ADM muda em `economia:v1` → `copias.maxPorItem`, de 1 a 99) e 500 no total; passou do teto, volta a pagar moedas como antes.
- `copias.ativa: false` no `economia:v1` desliga tudo e o repetido volta a virar moedas.
- **Desmanche por quantidade**: na ficha do item, "Desmanchar 1 cópia" ou "Desmanchar as N cópias". Cópias extras saem primeiro e o item continua na Coleção; a cópia da coleção só sai se não estiver presa nem em uso.
- **Itens dados pela equipe** (ADM) agora ficam presos à conta, como presente e compra com moedas da Play. Itens dados antes desta mudança continuam soltos.
- Contas antigas não perdem nada: `copias` é um campo novo e é reparado ao carregar (valores estranhos viram 0, ids sem item somem).
- Coleção mostra "×N" no card de quem tem cópias extras e o texto da abertura do baú explica onde a cópia foi parar.
- Testes: `server/test/copias.test.ts` (regras puras, rotas, ADM ligando e desligando, 12 aberturas em paralelo).

## Visual mais limpo: acessórios do Hans, peças e fundos (2026-12-17, branch design/acessorios-pecas-fundos)
- **Acessórios do Clever Hans** redesenhados num estilo só: paleta fechada, contorno fino, sombra e luz chapadas. Chapéus, óculos e golas medidos no recorte do Hans, então encaixam na cabeça e no pescoço.
- **Molduras** agora seguem a borda do palco do Hans e ficam atrás dos chapéus; molduras antigas foram reencaixadas.
- **Peças em SVG** (11 conjuntos gerados por `scripts/gen-pieces.mjs`): silhuetas novas estilo Staunton, mais finas e fáceis de ler; cavalo redesenhado. Materiais e o conjunto pixel iguais.
- **Fundos grátis** (13): sem emenda de ladrilho no mármore, aço e tábuas; jornal e folhas mais calmos; Sala de jogos sem a moldura dourada, com luz de abajur e vinheta.

## Economia, fase 1: vitrine de 12 em 12 horas e desmanche (2026-12-17, branch feat/vitrine-12h)
- **Vitrine da rodada** na Loja (`server/src/economia/vitrine.ts`): 6 itens da Coleção, iguais para todo mundo, trocados às 00h e às 12h de Brasília. Vaga 1 é presente grátis (comum); 3 vagas comuns ou raras; 1 destaque épico ou mítico; 1 especial com ~8% de chance de lendário.
- Preço fixo por raridade, editável pelo ADM em `economia:v1` (`vitrine.precos`, padrão 100 / 300 / 800 / 2.000 / 5.000) e com `vitrine.ativa` para desligar.
- O app manda só a vaga e o item; o servidor calcula a oferta da rodada atual, confere e debita no Durable Object sem `await` no meio. Oferta de rodada passada é recusada (`vitrine_mudou`).
- **Itens presos à conta** (`vinculados`): o presente e o que for pago com moedas da Play. Não desmancham e, nas próximas fases, não vão para troca nem mercado. Assim moeda paga nunca vira moeda ganha, que abre baú.
- **Desmanche** na Coleção (Detalhes do item): item da Coleção vira moedas ganhas pelo valor de repetido (20 / 50 / 120 / 300 / 800). Item preso, item em uso e item que também é vendido na Loja não desmancham.
- Sem contagem regressiva correndo: a vitrine só diz o horário da próxima troca e que os itens voltam em outras rodadas.

## Arte nível cinema — pacote Clever Hans (2026-12-16)
- Pipeline de arte com as ferramentas do tópico canva-alternative (`docs/ARTE.md`): recorte por IA local (U²-Net, receita do Doory Offline) e luz de contorno gravada (`scripts/arte/`).
- Clever Hans em palco de estúdio: contra-luz fria, preenchimento quente, vinheta e aro; cabeça e chapéus saem pela borda do círculo; troca de expressão sem fantasma; feixe de luz ao comemorar.
- Poses novas em `public/brand/cine/` (WebP com transparência, 320 e 640 px, ~15–40 KB).
- Tabuleiros: 11 texturas cinema geradas (`scripts/arte/tabuleiros.py` → `public/boards/`): madeira marchetada e pedras; luz de cena (luz principal, vinheta, chanfro por casa) e moldura com sombra em todos os tabuleiros.
- Peças: dois conjuntos renderizados em 3D (`scripts/arte/pecas3d.py`): Marfim e Ébano 3D e Prata e Ouro 3D, com luz de estúdio, reflexo, oclusão e sombra de contato; grátis na Coleção.
- Itens: vitrine da Loja com palco de luz, tabuleiro em perspectiva, peças sobrepostas e brilho de entrada; acessórios do Hans com sombra de contato.

## Calibração dos bots (branch feat/bots-calibracao)
- Torneio automatizado entre bots (Stockfish 8 níveis, Maia 1100/1500/1900, personalidades, Liga amostrada) com sementes fixas, perda média, erros graves, peças penduradas, fases e Elo relativo; relatórios em `docs/calibracao/`.
- Testes dos módulos de calibração e da integridade da Liga (100 bots).

## Evolução dos bots (2026-12-16, branch feat/evolucao-bots)

- **Inteligência**: um modelo só de força (`src/bots/forca.ts`). Antes, personalidades e Liga só usavam o rating e o estilo; `skill`, `depth`, `movetimeMs`, `multiPv`, `tolerancia` e `distracao` eram ignorados, e os 8 níveis do Stockfish nem liam `LEVELS`. Agora cada valor do perfil chega ao motor ou à escolha do lance (`perfilDaPersonalidade`, `perfilDoNivel`, `lanceDoBot`).
- Bots fracos erram como iniciantes: sorteiam entre lances razoáveis e, às vezes, cometem um deslize plausível (captura, xeque, peça solta) com custo limitado, em vez de jogar ao acaso. Lance qualquer só até ~500 de rating e raro.
- Liga gerada pela mesma curva de rating (progressão contínua de 100 a 3200); Maia preservado (só cai no Stockfish se o modelo não carregar, como antes).
- **Seleção de bots** (`MenuBots`, Liga): bot escolhido em destaque, cartões com força e estilo, busca por nome/rating (`1500`, `1200-1600`), filtros por nível e por tipo (Personalidades, Liga, Stockfish, Maia), bloqueios visíveis, duas colunas no desktop.
- Ratings são estimativas até validação em partidas reais (`docs/BOTS.md`).

## Computador, 2ª versão (2026-12-15, branch desktop-v2)

- Barra lateral com os 12 destinos à vista (Online, Computador, Escola, Amigos e Loja saíram do "Mais").
- Início: cartão da Escola; rating e XP no alto do painel direito.
- Partida no computador: nome de cada lado, de quem é a vez e histórico de lances no painel.
- Notebook com tela de toque conta como computador (`PC_MQ` com `any-hover`/`any-pointer`).

## Computador profissional: menu lateral e Início em três áreas (2026-12-15)

- No computador, o menu do topo virou uma barra lateral recolhível (Início, Jogar, Treinar, Aberturas, Liga, Coleção, Mais, Perfil). No tablet ela começa recolhida e abre por cima. O celular não mudou.
- Início no computador: conteúdo no centro (continuar, três jeitos de jogar, puzzle, aberturas, treinamento) e progresso no painel direito (semana, aula e meta, XP, Liga, missões, amigos).
- Partida no computador: o tabuleiro ocupa a altura disponível (em 1366×768 foi de 421 para 638 px).
- O tutorial aponta para os itens da barra lateral.

## Controles da partida (2026-12-15)
- Rever lances (botões, setas do teclado, deslizar), inverter o tabuleiro e compartilhar os lances.
- "Revisão da partida" em destaque no fim (bots, online, bot de espera, presencial).
- Nova classe Brilhante (!!); regra em src/analysis/brilhante.ts.
- Presencial: girar peças a cada lance (preferência salva) e girar à mão.

## Design mais compacto em todas as telas (2026-12-14)
- Botões, cartões, fontes, barras e espaçamentos menores e com menos borda, no PC e no celular (toque segue em 44 px). Tabuleiro maior na partida, com controles discretos.

## 2026-12-15 — Puzzles voltam a somar pontos na Liga
- Bug: com vários puzzles seguidos, o 2º envio da fila batia no intervalo mínimo do servidor (429) e o app tratava como falha, dobrando a espera até 10 min. Os pontos chegavam aos poucos e pareciam travados. Agora 429 só espera o próximo envio normal (12 s).
- Teto diário de puzzles que contam pontos: 100 → 300 (600 pontos de Liga por dia).
- Quando um tipo bate o teto do dia, o app avisa ("Amanhã volta a contar"), 1 vez por dia; antes era silencioso.
## Rating Glicko como o Chess.com (2026-12-14)
- Servidor: Glicko-1 (artigo de Glickman; o teste reproduz o exemplo 1464/151,4). O RD sobe com o tempo sem jogar em cada ritmo. Piso de 100, RD de 30 a 350. Detalhes e fontes em `docs/RATING.md`.
- Partida valendo: a tela "VS" mostra quanto se ganha ou perde (vitória/empate/derrota). Rating provisório (RD > 110) aparece com "?".
- Menu de ratings: recorde por ritmo e gráfico das últimas 60 partidas de cada ritmo.
- Puzzles: o rating local passa a ser Glicko (o valor atual é mantido).
- ADM → Ações em massa: "Reiniciar ratings de todos", com dupla confirmação, cópia em cada conta e Desfazer. Ainda não foi executado.

## Estorno de compras (2026-12-14)
- O servidor consulta a Voided Purchases API 4x por dia: assinatura estornada é desativada e moedas estornadas saem do saldo (nunca abaixo de zero). Compras de moedas feitas antes disto não têm dono registrado.

## Botão voltar do Android (2026-12-14)
- Voltar fecha o que está aberto (modal, menu, foto, busca, teclado) ou volta uma tela; no Início, "Toque de novo para sair".
- Partida ou ligação em andamento: pergunta antes de sair.

## 2026-12-14 — inatividade, um rating por ritmo e menu de ratings
- Online ao vivo: 1 min sem jogar encerra a partida ("inatividade"). Sem lance de resposta: empate, sem mexer no rating; senão ganha quem esperava. Contagem nos últimos 15 s. Não vale para diárias nem contra o bot.
- Rating: Bullet, Blitz, Rápida (inclui clássica) e Diária, cada um começando em 100 (piso 100).
- Migração das contas (automática, ao ler a conta; o valor antigo fica guardado em `ratingAntigo`): ritmos já registrados ficam como estão. Rating antigo sem registro por ritmo vai para o ritmo mais jogado quando o histórico cobre todas as partidas; senão, para a Blitz. Quem nunca jogou valendo fica com 100. APKs antigos recebem o da Blitz.
- Chat de amigos: sem os chips de respostas prontas (menores de 13 continuam com as frases, o único jeito de escreverem).
- Menu "Seus ratings" no Perfil, no Início, no Jogar online e na coluna do PC.

## Segurança, privacidade e CI (2026-12-14)
- App Android sem backup do sistema (`allowBackup=false`).
- Chat: teto contra enxurrada por conta (120 mensagens por minuto).
- Site: Content-Security-Policy e cabeçalhos de segurança (`public/_headers`).
- CI: Actions fixadas por SHA; publicação do servidor que falha agora derruba o build.
- Privacidade: seção "Crianças", conta online e métricas anônimas.
- E2E da Fase M (Escola, Loja, ADM e CSP): `npm run e2e:faseM`; `e2e/run.cjs` roda no Windows.

## Coleções históricas (2026-12-13)
- 25 itens por coleção (9/7/5/3/1) nos baús: tabuleiros, peças, fundos, molduras e itens do Hans, com "Saiba mais"; filtro por coleção na Coleção. Roupas do Hans ainda com desenho provisório (docs/PROMPTS-HISTORICOS.md).
- Lote 1/8: Cafés de Paris.
- Lote 2/8: Era Romântica.
- Lote 3/8: Escola Clássica.
- Lote 4/8: Hipermodernos.
- Lote 5/8: Escola Soviética.
- Lote 6/8: Guerra Fria 1972.
- Lote 7/8: Homem x Máquina 1997.
- Lote 8/8: Era Digital.


## ADM: baús, banimento e exclusão de conta; Coleção com bloqueados (2026-12-13)

- Site de ADM: dar Baú de Madeira/Real a um ou vários jogadores (fora do limite diário, com aviso no sino); banir 1, 7, 30 dias ou permanente com motivo obrigatório (o jogador vê motivo e prazo); excluir conta com apelido digitado + confirmação. Tudo na Auditoria.
- Exclusão (LGPD): apaga o Durable Object da conta, índices no KV e rankings, e anonimiza os chats. O D1 só tem métricas anônimas. Ficam: registro de auditoria (400 dias), nome no histórico de partidas dos adversários, mensagens em grupos de que a pessoa já tinha saído e cópias de backup até serem substituídas.
- Coleção: os itens não liberados aparecem como silhueta com cadeado; toque mostra raridade, tipo e em que baú sai; contadores por raridade e total.

## Tela de ligação no Android (2026-12-13)
- Corrigido: a ligação aparecia deslocada para a direita (a tela de foto cheia usava o mesmo nome de classe). Botões sempre numa fileira centralizada, fundo na cor do tema (ou foto do amigo desfocada) e margens seguras.
## Baús de skins e Coleção (2026-12-13)
- Dois baús (Madeira e Real) com 52 itens originais: tabuleiros, peças, fundos, acessórios, molduras e efeitos do Clever Hans, em 5 raridades.
- Sorteio no servidor (DO Conta) com registro; chances à mostra; Épico garantido após 10 baús sem um; repetido vira moedas.
- Ganha-se jogando (baú diário, vitórias, missões, Liga), no máximo 3 grátis por dia, ou com moedas ganhas no jogo. Moedas compradas não abrem baú.
- Aba nova "Coleção" (celular e PC); atalhos do PC passam a 1–9.

## Início compacto no computador (2026-12-13)
- Usa a largura toda da tela (a partir de 1500 px, uma coluna a mais), botões baixos, ritmo em pílulas com "Começar partida", cartões menores e resumo à direita. Celular não muda.

## Caixas transparentes (2026-12-13)
- Aparência → Desenho de fundo: chave "Caixas transparentes" (desligada por padrão). Os painéis ficam quase transparentes; janelas e a prévia continuam sólidas.

## Site no computador: Mesa de jogo (2026-12-13)
- Só com mouse e a partir de 1024 px: menu no topo, atalhos de teclado (1–8; O, B, A, P no Início; desligados em partida).
- Início em 3 colunas com o puzzle do dia grande no centro e amigos online à direita.
- Chat de amigos em 3 colunas (conversas, conversa, perfil com Desafiar). Celular e APK não mudam.

## MDB 34–48: organização e clareza (2026-12-13)
- PC: Início e Jogar em duas colunas, destaque ao passar o mouse, barra de rolagem fina.
- Botão principal com relevo que afunda, "Mais ritmos" discreto, abas de Treinar fixas, filtros que mostram haver mais.
- Perfil com números numa faixa, setas nos cartões, faixa fixa e adversário em destaque nos Bots.

## Temas no PC (2026-12-13)
- O desenho de fundo volta a aparecer nos estilos Sólido e Clube, e no PC se repete em vez de ampliar um pedaço liso.
- Aparência no PC: a prévia fica numa coluna ao lado e não cobre mais as opções.

## Tudo no sino (2026-12-13)
- O sino do Início passa a guardar também: mensagens sem ler, desafios, pedidos de amizade e amizades novas, atualização disponível (tocar reabre a janela), tabuleiros e peças liberados, conquistas, nível novo, recorde do dia, avisos da liga, baú da liga e parabéns. Push e presentes da administração já entravam.
- Um item por conversa ou assunto; o que foi limpo não reaparece. Sem pedidos novos ao servidor.

## Popup e vibração de mensagem (2026-12-13)
- Mensagem de amigo com o app na tela (fora daquele chat): popup no topo com foto ou iniciais, nome e prévia; some em 4 s, fecha arrastando para cima, toque abre o chat; mensagens seguidas viram "3 mensagens de …". Substitui o toast de mensagem.
- Vibração curta ao receber mensagem (permissão VIBRATE no Android).
- Configurações → Notificações: chaves "Popup de mensagens" e "Vibrar ao receber mensagem", ligadas por padrão e salvas com as preferências.
- A foto vem do que a tela Amigos já carregou (sem pedido novo de amigos); antes disso, iniciais. Notificação com o app fechado segue dependendo do Firebase.

## Expressões do Clever Hans (2026-12-13)
- 5 ilustrações novas de expressão (`public/brand/hans-*.webp`, ~85 KB cada): falando, pensando, feliz (comemorando), preocupado (e triste) e surpreso. A imagem do estado entra por cima da base com fade curto em `<img>` (leve no J6); só a do estado atual é carregada. Parado/apontando usam a base, que continua piscando.
- Acessórios reencaixados no novo enquadramento.

## Clever Hans com a ilustração oficial (2026-12-13)
- O mascote agora é a ilustração escolhida pelo Mateus (`public/brand/clever-hans.webp`, 48 KB), no lugar do desenho em SVG. Continua piscando e abrindo a boca ao falar (camadas leves por cima), e as poses por estado seguem iguais.
- Acessórios reposicionados na ilustração. Os itens de cabelo e roupa saíram da Loja (não dá para trocar cabelo/roupa numa ilustração pronta); também saíram do catálogo do servidor.

## 2026-12-13 — Progresso salvo e juntado na conta (sem perder nada)
- Causa da perda: "Já tenho conta" **substituía** o progresso do aparelho pelo da conta; a conta só recebia o progresso a cada 6 h (e nunca, se a conta foi criada sem "passar" ou estava vazia no login: envio pausado); rating, partidas, erros e dias de estudo (IndexedDB) nunca subiam.
- Agora: login, criar senha e "Sincronizar agora" **juntam** os dois lados (`src/platform/sincMerge.ts`): números → maior, listas → união, preferências → a mais recente (horário por chave em `xt.sync.ts`). O IndexedDB vai junto (`xt.idb`). Fila de compras, posse da loja e moedas continuam só do servidor/aparelho.
- Salvamento automático (`src/platform/autoSalvar.ts`): 30 s após mudar, 5 s após lição/partida, ao pausar o app; no máx. 1 envio a cada 3 min, nada se a foto é igual, e sem rede fica marcado até voltar.
- Servidor: `/prog/set` só regrava os pedaços que mudaram. API igual (APKs antigos seguem funcionando).

## Novo Clever Hans: professor de jaqueta (2026-12-13)
- O Clever Hans deixou de ser cavalo: agora é um professor de cabelo castanho, barba e cavanhaque, jaqueta de couro preta (SVG em `src/ui/HansSvg.tsx`, feito a partir da imagem de referência do Mateus). Pisca, mexe a boca ao falar e muda a expressão por estado; tudo para com "reduzir movimento".
- Acessórios refeitos para o novo corpo (os 17: chapéus, óculos, cachecol, capa...). "Laço na crina" virou "Bandana" (quem comprou continua com o item).
- Novos slots **cabelo** e **roupa**, com 12 itens na Loja (moedas): cabelo raspado, cacheado, coque, moicano vermelho, longo e grisalho; agasalho esportivo, moletom, jaqueta jeans, camisa de tabuleiro, colete social e terno. Itens novos também no catálogo do servidor.
- Removida a imagem antiga do cavalo (`public/brand/clever-hans.png`) e `mascotSrc`. O ícone do app continua o mesmo.

## 2026-12-13 — Temas, peças, tabuleiros, fundos e Configurações
- Fundo do app e cor da interface separados, com contraste automático; temas vermelhos e bordô.
- Peças próprias redesenhadas e 10 conjuntos novos; 10 tabuleiros novos; 13 planos de fundo.
- Tela de Configurações com busca, chaves de interface, cartões do Início, avisos, imagem de fundo e barra de navegação personalizável; painel "Mais".
- Itens pagos novos precisam do deploy do servidor.

## Layout fluido no celular (2026-12-13)
- Fonte do sistema Android: o WebView não aumenta mais o texto sozinho (textZoom 100, antes com teto de 115%). O app lê a escala pelo plugin `Sistema.escalaFonte` e aplica em rem (`--fs-k`), de 85% a 200%, junto com o ajuste de fonte do Perfil. A escala fica guardada para a próxima abertura.
- Início: cartão do Baú quebra para baixo em vez de espremer o texto; o saldo não aparece duplicado (fica só na pílula da Loja); títulos das tarefas da aula quebram com o tempo indo para a direita.
- Barra de baixo: o respiro do conteúdo usa a altura real da barra (cresce com a fonte) + área segura; rótulos até 14px.
- `npm run e2e:fluido`: varre as telas principais em 320/360/412 px com fonte 100/130/200% e falha se algo passar da largura da tela.

## Jogar online: consertos e bot de espera honesto (2026-12-12)
Teste com o servidor local (`wrangler dev`) e 2 jogadores simulados: fila, pareamento, lances, reconexão, desistência, abandono, tempo esgotado, partida abortada e rating. O que falhou e foi consertado:
- **Voltava para a partida velha**: quem tinha entrado primeiro na fila e procurava de novo até 5 min depois de uma partida (desistência rápida, bullet) era mandado à partida que já tinha acabado. O aviso de pareado ficava na fila; o `/entrar` agora o descarta (`server/src/online/fila.ts`).
- **Espera sem fim com rating diferente**: a faixa de rating que alarga com a espera só valia para quem chegava depois. Dois jogadores com mais de 100 pontos de diferença que entraram quase juntos esperavam para sempre, porque o app só pinga o `/me`. Agora o ping também pareia e o `/me` devolve o `jogoId` na hora.
- Animação do xeque-mate não rodava (o servidor manda `xeque-mate`, a tela esperava `xeque_mate`).
- Sem regressão das otimizações (`/online/me?fila=0`, carteira que não grava): o ping continua mantendo a vaga e não grava para quem está fora da fila.

Bot de espera (`src/bots/espera.ts`, `src/screens/online/BotEspera.tsx`):
- Sem pareamento em 15 s (ritmos ao vivo), o app oferece: "Ninguém online agora. Jogar com um bot do seu nível enquanto espera?". O jogador continua na fila; se aparecer uma pessoa, a faixa "Oponente humano encontrado" deixa trocar (a partida com a pessoa espera até 1 min; sem troca, volta à fila).
- Sempre mostrado como bot: "Robô Bispo", ícone de robô e selo "Bot". Nunca se passa por pessoa.
- Nível guardado por conta no aparelho (começa no rating online): o jogador vence = bot sobe; perde = desce; passo 100 que encolhe até 25, limites 200–2400.
- Lances com `lanceComForca` no motor do aparelho (com o fallback asm.js); o servidor não calcula nada. Tempo de pensar humano: rápido na abertura e em lance forçado, mais em posição complicada, variação e às vezes uma pensada longa; com pouco tempo joga mais rápido e um pouco mais fraco.
- Vale XP (6+ meios-lances) e missões/Rankings de partida contra bot (20+), como o Jogar; fora do rating online e das Ligas.
## Clever Hans noturno (2026-12-12)
- Novo e único visual do mascote: mordomo-detetive noturno, sombrio e calculista. Pelagem grafite com meia-sombra, sobretudo de gola alta, olho âmbar estreito, sobrancelha pesada, sorriso de canto e monóculo âmbar (some quando um acessório de rosto é equipado). Paleta grafite, preto azulado, cinza-aço e âmbar. Desenho original, sem traços de personagens existentes.
- Mesmas animações leves (piscar, orelha, boca ao falar) e mesmo respeito a "reduzir movimento".

## Novo visual do Clever Hans: mordomo de fraque (2026-12-12)
- O mascote deixou de ser PNG: agora é SVG original (`src/ui/HansSvg.tsx`), um cavalo castanho de fraque, com focinho claro, crina e sobrancelha.
- Animações: pisca a cada 3–6 s e mexe a orelha de vez em quando (por timer, com transição curta; nada roda por quadro entre um e outro), boca abre e fecha ao falar, e expressão por estado (sobrancelha, orelha baixa na preocupação, olhar de lado ao pensar, olho arregalado na surpresa, olho fechado dormindo). Tudo para com "reduzir movimento" ou animações desligadas.
- Acessórios redesenhados com luz e sombra (os 11) e 6 novos: boina de enxadrista (5 lições), chapéu de mago (100 puzzles), gravata de tabuleiro (1ª partida), medalha de ouro (30 dias seguidos), fone (Loja, 300 moedas) e laço na crina (Loja, 150 moedas). Itens novos da Loja também no catálogo do servidor.
- Acessórios animados: cachecol, laço, monóculo e capa balançam, coroa e mago brilham, só ao comemorar ou falar e por poucas repetições.
- Página /design mostra todos os estados e acessórios.

## Estratégia da Escola e da progressão (2026-12-12)
- Proposta em `docs/ESTRATEGIA-ESCOLA.md`: diagnóstico, faixas, nova navegação e etapas. Aprovada e implementada:
  1. Início: botão "Continuar" para a próxima lição, com a cor da faixa (`src/progress/caminho.ts`).
  2. Escola em 3 abas (Caminho, Temas, Meu progresso). Os cartões soltos foram agrupados em Meu progresso.
  3. Faixas Branca → Preta como nível único: Caminho, Faixas e Lições.
  4. Cada lição tem Aprender, Praticar e Usar. O passo Usar fica registrado ao fim da partida temática.
  5. Treinar com 6 abas: os três tipos de erro viraram "Meus erros"; Lições, Aberturas e Finais x motor foram para Temas.
  6. Sessão de 10 minutos (revisão, lição nova e desafio), com "x de 3" e fim claro.
  7. Domínio que esfria (novo, aprendido, firme) e mapa de temas.
  8. Exame de faixa (as provas, que dá para refazer) e diploma para compartilhar, sem dados pessoais.
  9. Caminho por objetivo: 3 objetivos com módulos recomendados, sem esconder nada.
  - Métricas novas: continuar, usar, sessao10, revisar_tema, exame, diploma, objetivo.

## Testes lentos mais rápidos (2026-12-11)
- `npm test` completo no Windows: de ~154 s para ~25 s, com as mesmas verificações.
- `escolaBateria.test.ts` (mate forçado em cada lição): de 103 s para 8–9 s. A busca continua completa e sem poda; só deixou de gerar os lances três vezes por posição (o mate em 1 é lido do '#' do SAN, xeques primeiro, respostas da defesa geradas uma vez). Comparada com a busca antiga em todos os 15 mates (e em posições de controle): mesmo resultado.
- `motorSintaxe.test.ts` (Stockfish sem sintaxe além de ES2020): de 40 s para ~7 s, com as duas transformações do esbuild em paralelo; o veredito aprovado fica em cache em `node_modules/.cache/metchess` (chave: conteúdo do arquivo + versão do esbuild + opções), então a segunda vez é instantânea. O CI começa sem cache e confere tudo.
- Continuam falhando só no Windows, como antes: `maia.test.ts` (o onnxruntime não abre o caminho `/C:/...` com acento) e `puzzles.test.ts` (passa sozinho em 4,8 s, mas estoura os 5 s quando roda junto com os outros).
## Coordenadas, último lance e lances possíveis (2026-12-11)
- 3 opções novas em `settings.ts` (`coordenadas`, `ultimoLance`, `lancesPossiveis`), ligadas por padrão; só `false` desliga (dados antigos ou lixo voltam a ligado).
- `Board.tsx` (o único tabuleiro chessground do app) usa as 3 ao montar e troca na hora quando mudam (`coordinates` + `redrawAll`, `highlight.lastMove`, `movable.showDests`).
- Aparência > "Opções do tabuleiro": 3 interruptores novos (`role="switch"` + `aria-checked`, alvo de toque de 44px em todos os da seção) e a prévia mostra letras/números, o último lance (Cb1–c3) e os pontos dos lances possíveis.
## Nova tela inicial: jogar em um toque (2026-12-11)
- Início na ordem do protótipo aprovado: topo com o Clever Hans, saudação, uma frase curta dele e a pílula 🔥 dos dias seguidos; cartão "Jogar" (vai para `#/play`) com 3 atalhos: Online 10 min (`#/online?ritmo=10+0`), Contra bot (`#/bots`) e Com amigo (`#/play?opp=amigo`, no mesmo aparelho).
- Puzzle do dia com tabuleiro pequeno da posição real (casas do tema e peças do conjunto escolhido, sem chessground) e botão "Resolver"; "Continuar aula" com nome da lição, nível da Escola e barra de progresso do nível; Liga e Missões lado a lado em cartões pequenos (dados do servidor; sem conta, só o convite); "Sua semana" com os 7 dias em bolinhas.
- Nada saiu: meta de minutos, aula de hoje, XP, baú, moedas, ritmos online, níveis do computador e "Mais formas de jogar" ficaram abaixo. "Seu treino" virou os cartões de puzzle e aula; o card grande da liga virou o cartão pequeno (com rival e escudos).
- Regras por estilo em `estilos.css` (Clube, Recreio, Estúdio, Sólido; Clássico usa o padrão), só com tokens do tema. Lógica pura em `src/screens/home/inicio.ts` com testes. Nada de chat livre nem compra nova na tela.

## Perguntas prontas ao Clever Hans na partida contra o bot (2026-12-11)
- Botões "Qual a ameaça?", "Qual o plano?" e "Por que ele jogou isso?" abaixo dos controles (só contra o bot; nunca contra pessoas nem entre amigos). Sem texto livre, então vale para menores.
- Respostas offline em `src/coach/perguntas.ts`, só com regras: mate em 1 ameaçado, peça solta, garfo possível; plano por fase (centro, desenvolvimento, roque, rei ativo no final); o porquê do último lance do bot (captura, xeque, garfo, ataque, desenvolvimento, centro). Setas no tabuleiro.
- Com o servidor ligado, ameaça e plano tentam o professor com IA (`jogo-contra-bot`) por até 7 s; se falhar, fica a resposta offline.
- Perguntar conta como dica: a partida deixa de valer rating (aviso abaixo dos botões).

## Voz robótica desligada no site para PC (2026-12-11)
- No site, o Clever Hans não usa mais a voz do navegador: só toca falas gravadas (quando houver). O botão de ouvir e o interruptor "Voz do professor" aparecem só no app Android, que continua igual.
## Estilo "Sólido" (2026-12-11)
- Novo estilo `solido` (`estilos.ts` + `estilos.css`), par Grafite: telas centralizadas (560px no celular/tablet, 1040px no PC), cantos de 8px, cartões e botões chapados sem sombra/gradiente/brilho, botão principal com borda inferior de 3px mais escura, títulos 800, mais respiro, sem animações decorativas, barra de baixo sólida e colada; no PC em paisagem vira trilho lateral escuro de 72px só com ícones. Aparece sozinho na aba Aparência. Ideia de padrão inspirada em apps grandes de xadrez, nada copiado.

## 6 temas de fundo sólidos (2026-12-11)
- Novos em `src/ui/themes.ts`, todos grátis e de cor chapada: Grafite (accent oliva #8a9a5b), Carvão, Ardósia, Musgo, Pergaminho (claro) e Névoa (claro), com tabuleiro combinando. Pergaminho usa accent #5c7a41 (um pouco mais escuro que o pedido) para passar o contraste AA do `themes.test.ts`.

## Tabuleiro e peças só em Aparência (2026-12-11)
- Perfil > Configurações > "Tabuleiro e peças" deixou de ter seletores: agora só mostra o link "Escolher tabuleiro e peças em Aparência" (`#/aparencia`), para existir um lugar só. `Collection.tsx` saiu (ninguém mais usava); o som dos lances continua em Aparência.

## 10 tabuleiros novos (2026-12-11)
- Originais, em SVG desenhado em código (`src/ui/boards.ts`): nogueira, bordo, mármore verde, granito, vidro fosco azul, metal escovado, couro, linho, pedra-sabão e noite profunda (a "noite" já existia, então a nova é a Noite profunda, mais escura).
- Liberação: grátis = bordo, linho e noite profunda; vitórias = granito (10), couro (20), pedra-sabão (40); Loja = nogueira 450, mármore verde 500, vidro azul 500, metal 450 (também em `server/src/economia/catalogo.ts`). Nada aleatório pago.

## Nova tela Aparência, `#/aparencia` (2026-12-11)
- Prévia grande e fixa no topo; abaixo: Fundo do app, Estilo, Tabuleiro, Peças e Opções do tabuleiro (som dos lances, animações, peças em 3D). Tocar aplica na hora; bloqueados mostram cadeado e como liberar (Loja ou vitórias).
- Atalho "Aparência" no topo do Perfil e em Configurações > Geral, no lugar dos seletores de cores e estilo (que saíram de lá).
- Faltam como configuração (não existem em `settings.ts`): coordenadas, destaque do último lance e pontos de lances possíveis.

## Temas Clube, Recreio e Estúdio mais suaves (2026-12-11)
- Cores menos fortes nos três temas de `src/ui/themes.ts` (pedido do Mateus). `estilos.css` não tinha mais as cores fixas fortes (#ffcf33, #d9b96a, #1f4dff, #2a62cc, #58b36a, #b08a12); nada a trocar. Contraste do `themes.test.ts` continua passando.

## Peças: 9 conjuntos livres do Lichess (2026-12-11)
- Novos em `public/pieces/`: merida, spatial, celtic, shapes, kiwen-suwi, firi, totoy, papercut e mpchess (todos com licença de uso comercial; créditos em `LICENSES.md`).
- Grátis: Mérida, Formas. Loja: Espacial e Celta (400), Firi e Totoy (500). Recompensa por vitórias contra bots: Kiwen (50), Recorte (75), MP (100).

## Correção: "Não consegui carregar o motor de xadrez" na aba Jogar (2026-12-11)
- Causa: os arquivos do Stockfish em `public/engine` (WASM e asm.js) usam sintaxe ES2021/ES2022 (`??=`, `||=`, `&&=`, campos de classe). O app é compilado para es2020, então abre num WebView antigo, mas o worker do motor dá erro de sintaxe e os dois motores falham.
- Correção: `scripts/motor-es2020.mjs` copia o motor do pacote `stockfish` e rebaixa a sintaxe para ES2020 (esbuild, sem renomear nada; licença GPL mantida no topo). O `.wasm` não muda.
- Teste `src/chess/motorSintaxe.test.ts`: falha se qualquer `.js` de `public/engine` usar sintaxe além de ES2020.

## Lições: caminho do iniciante ao avançado (2026-12-11)
- Pesquisa e fontes em `docs/PESQUISA-EVOLUCAO.md` (Método dos Passos, currículos de federação, Dvoretsky, Silman, Kotov, Flores Rios).
- Módulos novos: Finais de rei e peão II, Estruturas de peões, Cálculo, Planos de meio-jogo e Erros comuns na abertura. Philidor em Finais de torre; mate árabe e de Anastácia em Mates clássicos; Escocesa, Eslava, Índia do Rei e Inglesa em Mais aberturas.
- Trilha com títulos de nível (Iniciante, Intermediário, Avançado) e "Seu nível: … faltam N lições".
- Todas as posições conferidas pelo chess.js e pelo Stockfish. O motor pegou 3 armadilhas no rascunho: Th1 perde na defesa de Philidor, Da4+ perde a dama para a torre e Td7 levava mate do corredor.

## MDB 18: polimento leve do Clássico e contraste (2026-12-11)
- Clássico: sombra suave nos cartões e nos números do Perfil e transição curta no toque do botão. Sem mudar cores nem tamanhos.
- Contraste dos temas revisado: `themes.test.ts` (21 testes) passa nos 4 estilos, sem correções necessárias.

## MDB 17: microanimações por estilo (2026-12-11)
- Nos estilos novos: Clube com cartões que entram suave e brilho dourado no toque do botão, Recreio com botão que afunda na sombra e cartões com pulinho, Estúdio com botão que encolhe de leve.
- Tudo desligado com movimento reduzido do sistema e com a chave Animações desligada (html.sem-animacao). Só CSS; o Clássico não muda. Ideia: "Gamification Learning App" (Capi Product).

## MDB 16: estados vazios, carregando e ícones (2026-12-11)
- Nos estilos novos, as telas vazias ganham cartão tracejado do estilo, o esqueleto de carregamento tem cantos e contorno do estilo, e os ícones mudam de traço (fino no Clube, grosso no Recreio).
- Só CSS; o Clássico não muda. Ideia: "Sudoku Hatchling" (Jeric Eduarte, Comunidade Figma).

## MDB 15: lobby online (2026-12-11)
- Nos estilos novos, os cartões de partidas, o campo de código e o código da sala do lobby online seguem o estilo (Clube dourado com serifa, Recreio com contorno grosso, Estúdio com campo em pílula).
- Não mexe na tela de partida (.on--jogo, .on__tab, .on__lado). Só CSS; o Clássico não muda. Ideia: "Leaderboard App UI" (Raveen Panditha, Comunidade Figma).

## MDB 14: tela de bots (2026-12-11)
- Nos estilos novos, a Liga de Bots deixa o fundo escuro fixo e passa a usar as cores do estilo (fundo, cartões, texto e botão Jogar), com cartões e botão no formato de cada estilo.
- As cores por faixa de nível dos bots não mudaram. Só CSS; o Clássico não muda. Ideia: "Chess Mobile Game" (Nickelfox Design, Comunidade Figma).

## MDB 13: análise e revisão (2026-12-11)
- Nos estilos novos, a barra de avaliação, a lista de lances, o texto dos lances e a barra de progresso da revisão seguem o estilo (Clube dourado, Recreio com contorno grosso, Estúdio liso).
- As cores de classificação de lance (--mv-*) não mudaram. Só CSS; o Clássico não muda. Ideia: "Chess Mobile Game" (Nickelfox Design, Comunidade Figma).

## MDB 12: balão do Clever Hans e mascote (2026-12-11)
- Nos estilos novos, o balão de fala e os botões de resposta do Clever Hans seguem o estilo: Clube com borda dourada e nome em serifa, Recreio com contorno grosso e botões que afundam ao toque, Estúdio sem borda e botões escuros.
- O mascote ganha sombra própria de cada estilo. Só CSS; o Clássico não muda. Ideia: "UI Mobile Games" (Wordiano, TAF.MIX, Comunidade Figma).

## MDB 11: chips, campos e interruptores (2026-12-11)
- Nos estilos novos, chips, campos de texto, selects e interruptores seguem o estilo: Clube com borda dourada fina, Recreio com contorno grosso e chips em pílula, Estúdio sem borda e com campos em pílula.
- Campos com fonte de pelo menos 16 px, alvo de 44 px e foco visível de 3 px. Só CSS; o Clássico não muda. Ideia: "Forms / Desktop & Mobile" (Lena) e "Toggle Buttons" (The Visual Team).

## MDB 10: boas-vindas e onboarding (2026-12-11)
- Nos estilos novos, a barra de passos, as opções e o campo de nome do onboarding seguem o estilo: Clube fino e dourado, Recreio com contorno grosso e sombra chapada, Estúdio com campo em pílula.
- Só CSS; o Clássico não muda. Ideia: "Registration UI templates" (Lina, Comunidade Figma).

## MDB 9: Escola e Jornada (2026-12-11)
- Nos estilos novos, os cartões da Escola, a trilha e as missões, a barra de XP e o baú da Jornada seguem o estilo: Clube dourado, Recreio com contorno grosso e sombra chapada, Estúdio liso e arredondado.
- Só CSS; o Clássico não muda. Ideia: "Gamified Learning App" (Capi Product, Comunidade Figma).

## MDB 8: Amigos e conversas (2026-12-11)
- Nos estilos novos, a lista de amigos, as abas e os balões do chat seguem o estilo: Clube dourado, Recreio com contorno grosso, Estúdio claro com avatar na cor de destaque.
- Só CSS; o Clássico não muda. Ideia: "Gamification Learning App" (Capi Product, Comunidade Figma).

## MDB 7: Loja (2026-12-11)
- Nos estilos novos, os itens e pacotes da Loja viram cartões do estilo: Clube com borda dourada e preço em serifa, Recreio com contorno grosso e sombra chapada, Estúdio liso e arredondado.
- Só CSS; o Clássico não muda. Ideia: "E-commerce Website Template" (Hamza Naeem, Comunidade Figma).

## MDB 6: tela de Perfil (2026-12-11)
- Nos estilos novos, o topo do Perfil vira um cartão centralizado (avatar e nome), e os números ganham cartões no estilo: Clube com borda dourada, Recreio com contorno grosso, Estúdio liso e claro.
- Só CSS; o Clássico não muda. Ideia: "Profile page Mobile UI" (Itunu Oluwa, Comunidade Figma).

## MDB 5: modais e toasts (2026-12-11)
- Nos estilos novos, as janelas e os avisos ganham o visual do estilo: Clube com borda dourada e título em serifa, Recreio com contorno grosso e sombra chapada, Estúdio com fundo desfocado, janela sem borda e aviso em pílula.
- Entrada suave da janela, desligada com movimento reduzido. Só CSS; o Clássico não muda. Ideia: "20 Modals, Popups, Alerts" (Siddhartha Neupane, Comunidade Figma).

## MDB 4: fim de partida e cena VS (2026-12-11)
- Nos estilos novos, a cena VS e a faixa de resultado (vitória, empate, derrota) e o selo de resultado no tabuleiro seguem a cor e a forma do estilo: Clube dourado com serifa, Recreio com contorno grosso e sombra chapada, Estúdio claro com cartões arredondados.
- Só CSS; o Clássico não muda. Ideia: "Quiz App UI (Games with Friends)" (Khiana, Comunidade Figma).

## MDB 3: tabuleiro no estilo (2026-12-11)
- Nos estilos novos, o tabuleiro ganha moldura e destaque do último lance na cor do estilo: Clube com moldura de latão, Recreio com contorno grosso e sombra chapada, Estúdio com cantos arredondados e sombra suave.
- Telas Treinar e Escola conferidas nos estilos. Só CSS; o Clássico não muda. Ideia: "Chess game board - With styles, components and variables" (Ajay Pawriya, Comunidade Figma).

## Lições: 4 módulos novos, 14 lições (2026-12-11)
- Mates clássicos (corredor, sufocado, escada, beijo), Táticas avançadas (garfo com xeque, eliminar o defensor, promoção e subpromoção, ruptura de peões), Mais aberturas (Ruy Lopez, Francesa, Caro-Kann, Londres) e Finais de torre (Lucena, espeto).
- Lances conferidos pelo chess.js nos testes e as respostas checadas com o Stockfish.

## Partida online no PC: tabuleiro grande (2026-12-11)
- No PC e no tablet deitado, o tabuleiro da partida online ficava pequeno (cerca de 360 px), com os jogadores espremidos ao lado. A causa era a regra genérica de duas colunas do tablet, que também pegava o bloco do tabuleiro (`.on__tab`).
- Agora o tabuleiro ocupa a altura da tela (até 820 px), com o adversário em cima e você embaixo. O painel da direita (vez, lances, botões e chat) vira um cartão fixo ao lado.

## Ciclos de retenção 2–11: 15 novidades na Escola (2026-12-11)
- Lances aprendidos e marcos de lições; meta semanal de estrelas escolhida pelo aluno; caderno "o que aprendi"; lições favoritas; calendário de 12 semanas.
- Rapidinha (lição mais curta); seu estilo de jogador; flash de abertura (5 por dia); "Lembra a ideia?" (1 por dia); trilha foco da semana; meu motivo.
- Resumo da semana passada; linhas perfeitas seguidas; hora de revisar (lições feitas há mais de 14 dias).
- Pesquisa e fontes de cada ciclo em `docs/PROGRESSAO.md`.

## Ciclo de retenção 1: recorde pessoal e próxima lição (2026-12-11)
- Método do ciclo (pesquisa, adaptação, implementação, teste, medição) em `docs/PROGRESSAO.md`.
- Recorde pessoal de XP do dia: aviso quando você passa o seu melhor dia (1 vez por dia). `src/progress/recordeDia.ts`.
- Fim da prática na Biblioteca: botão "Próxima: …" para a próxima lição sem estrela da mesma trilha.

## Fase P10: métricas dos mecanismos no ADM (2026-12-11)
- Novos eventos anônimos (só contagem por dia): selo, desafio, baú, pausa aceita e pausa adiada. App (`contarEvento`), servidor (`server/src/metricas.ts`) e tela Retenção do ADM (linha "Progressão").
- O site de ADM precisa ser publicado de novo para mostrar a linha nova.

## Fase P9: Minha evolução (2026-12-11)
- Início da Escola ganha "Minha evolução": barras de estrelas dos últimos 6 meses, lições feitas, selos e uma frase do professor comparando com o mês passado (`src/progress/evolucao.ts`).

## Fase P8: modo desafio e selo Diamante (2026-12-11)
- Na prática da lição, "Modo desafio": sem seta de ajuda; um erro recomeça a linha. Vencer sem erro marca a lição como desafio vencido.
- Selo Diamante: trilha com Ouro e todas as lições vencidas no modo desafio. A meta aparece como "Ouro! Faltam N lições no modo desafio para o Diamante". Nada se perde ao errar.

## Fase P7: marcos com amigos (opt-in) (2026-12-11)
- Ao ganhar um selo de trilha, aparece o botão "Contar aos amigos" (compartilhamento do aparelho ou cópia do texto). Só envia se o aluno tocar; o texto não leva dados pessoais.
- Sem feed automático e sem ranking de culpa. Um feed de marcos dentro do app (servidor) fica para depois, se fizer sentido.

## Fase P6: álbum de cartas (2026-12-11)
- Nova aba **Álbum** na Escola (e atalho no Início da Escola): cartas de mestre do baú e cartas de abertura. Cada lição de abertura, gambito ou armadilha concluída vira uma carta (Comum/Rara/Épica pelo nível da lição).
- Lógica em `src/progress/album.ts`, cartas em `src/content/cartasMestre.ts`, tela em `src/screens/train/EscolaAlbum.tsx`.

## Fase P5: baú de estudo (2026-12-11)
- Ao fechar a aula de hoje, abre um baú de estudo (1 por dia) com uma carta de mestre: 15 curiosidades verdadeiras do xadrez (Morphy, Menchik, Deep Blue, Polgár…).
- Recompensa variável leve e honesta: as chances (Comum 70%, Rara 25%, Épica 5%) aparecem na tela, nunca repete carta, sem compra, sem moedas e sem dinheiro.
- A tela "Dia fechado" ganha o botão "Abrir o baú de estudo".

## Fase P4: erros curados (2026-12-11)
- Acertar nos puzzles uma posição que você tinha errado agora "cura" o erro: o aviso mostra o total de erros curados, e a Escola mostra o número ao lado da revisão de hoje.
- Cada erro conta uma vez só (`curarErro` em `src/progress/erroPuzzles.ts`). Os erros continuam voltando pela revisão espaçada (1, 3, 7 e 21 dias).

## Fase P3: aula de hoje com fim claro (já existia) (2026-12-11)
- Conferido: a aula de hoje do Início já tem itens curtos, "dia fechado" com comemoração e prévia de amanhã (`src/progress/aulaHoje.ts`). Nada novo de código; marcado no plano.

## Fase P2: pausa saudável (2026-12-11)
- Depois de ~40 min de uso contínuo, um aviso sugere uma pausa ("Vou dar uma pausa" ou "Continuar mais um pouco", que adia 20 min). 5 min sem mexer no app já conta como pausa.
- Não bloqueia a tela, não aparece em partida online e não tira nada de quem continua. Lógica em `src/progress/pausa.ts`, aviso em `src/app/PausaWatcher.tsx`.

## Fase P1: 10 lições novas e selos de maestria por trilha (2026-12-11)
- Biblioteca da Escola ganha 10 lições: Profilaxia, A cravada (Fundamentos); Troque a peça certa, Controle o centro à distância, Centro grande (Estratégia); Armadilhas de Lasker, Siberiana e Kieninger; Contragambitos Falkbeer e Albin.
- Selos por trilha: Bronze (metade das lições), Prata (todas) e Ouro (todas com 3 estrelas). Cada trilha mostra o selo, uma barra até o próximo e a meta curta ("Falta 1 lição para o selo Prata"). O selo nunca cai.
- Lições da Biblioteca agora dão XP na hora (30 na primeira vez, 6 ao repetir) e +5 de lição perfeita na 1ª vez com 3 estrelas; ao subir de selo aparece o aviso de conquista.
- Plano completo das próximas etapas em `docs/PROGRESSAO.md` (Fase P), com regras de motivação saudável para o público 13+.

## MDB 2: pódio no ranking e cabeçalho em faixa (2026-12-11)
- Nos estilos Clube, Recreio e Estúdio, os 3 primeiros de cada ranking/liga aparecem num pódio (2º, 1º, 3º, com alturas diferentes). Do 4º em diante, a lista continua igual.
- O cabeçalho do Início (Clever Hans) vira uma faixa colorida de ponta a ponta, com cantos de baixo arredondados.
- Só CSS (`src/ui/estilos.css`); o Clássico não muda. Ideia de layout: "Free Leaderboard UI Kit" (Dihardja Software, Comunidade Figma).

## MDB 1: barra flutuante e lições em cartão (2026-12-11)
- Nos estilos Clube, Recreio e Estúdio, a barra de baixo vira uma pílula flutuante com sombra e a aba atual fica com a cor de destaque. O Estúdio ganha barra escura.
- Os itens da aula de hoje viram cartões com sombra do estilo, e o número fica num selo de canto arredondado.
- Ideia de layout: "Gamification Learning App" (Capi Product, Comunidade Figma); nenhuma arte copiada. O estilo Clássico não muda.

## Chat de amigos: figurinha com áudio, foto em tela cheia e visual novo (2026-12-11)

- Figurinha com áudio: no painel de figurinhas, "Figurinha com áudio" → escolhe a imagem → grava até 5 s. O som vai anexado no fim do arquivo (marca `MCAU`), sem mudar o servidor; apps antigos mostram só a imagem. Tocar na figurinha toca o som.
- Fotos do chat abrem em tela cheia (toque; fecha com toque, X ou Esc; botão Baixar).
- Visual: fundo da conversa, sombra e animação nas bolhas, separador de data em pílula, caixa de texto com desfoque e foco destacado.

## Segurança: idade pelo ADM, restauração separada do backup (2026-12-10)
- Idade: quem respondeu "menor de 13" não muda mais para "13 anos ou mais" pelo app. A troca é feita pela administração, a pedido do responsável (botão na ficha do jogador no site de ADM, com auditoria). No app, o botão virou um aviso.
- Backup e restauração: a restauração usa um segredo próprio (`RESTORE_SECRET`), que só existe durante uma migração. Sem ele, a restauração fica desligada. O backup vai sempre para o servidor de produção e o arquivo fica 1 dia nos artifacts.
- Servidor: `ANDROID_PACKAGE` com o pacote real do app (`com.cunhac.xadreztutor`).

## Estilos visuais: Clube, Recreio e Estúdio (2026-12-10)
- Novo "Estilo do app" em Perfil > Configurações > Geral, além das cores: **Clássico** (o de sempre, padrão), **Clube** (escuro, dourado, títulos com serifa), **Recreio** (colorido, cantos redondos, contorno grosso, botões que afundam) e **Estúdio** (claro, limpo, botões em pílula).
- O estilo muda fonte, cantos, sombras, botões e cartões (`src/ui/estilos.ts` e `estilos.css`, via `html[data-estilo]`). Ao escolher um estilo, as cores do tema que combina com ele são aplicadas junto: três temas grátis novos (Clube, Recreio, Estúdio). As cores podem ser trocadas depois.
- Fontes empacotadas no app, sem rede (@fontsource, licença OFL): Fraunces, Baloo 2 e Inter Tight.
- Inspirado em modelos gratuitos da Comunidade Figma (só a ideia de layout, sem copiar arte). Protótipo em `Metchess/prototipos/temas-visuais.html`.

## Bots com força proporcional e motor para celular antigo (2026-12-10)

- Novo `src/bots/forca.ts`: a força de todo bot (Liga, personagens, Stockfish 1–8, Escola) vem só do rating. Até 1800 o bot olha todos os lances e erra como gente (às vezes um lance qualquer, sorteio com peso pela avaliação); acima disso o Stockfish sobe até a força total. Antes os bots fracos só escolhiam entre os 4 melhores lances e quase nunca erravam.
- Stockfish 1–8 com ratings proporcionais: 300, 600, 900, 1200, 1500, 1800, 2300, máximo.
- Celulares sem WebAssembly SIMD (ex.: Galaxy J6) usam o Stockfish em JavaScript (`stockfish-19-asm.js`); se o WASM não iniciar, cai para ele também. Maia que falha no jogo livre joga pelo Stockfish com a mesma força.

## Varredura, fotos de perfil, celular e site para PC (2026-12-10)
- Fotos de perfil: nunca chegavam ao servidor (o servidor recusava qualquer pedido acima de 4 KB e a conta acima de 8 KB, e a foto tem de 20 a 190 KB). Agora sobem e todos veem; quem já escolheu foto tem ela reenviada sozinha. O erro não volta mais como "ok".
- Site para PC: workflow do Cloudflare Pages (metchess.pages.dev) baixa os modelos do bot humano antes dos testes (era o que falhava) e usa o servidor publicado; servidor aceita a origem do site.
- Bugs corrigidos: aparelho antigo apagava o progresso novo da conta (agora há versão); sair da conta limpa push e dados da conta; mesma conta em dois aparelhos não fica reconectando sem fim; compra de moedas paga não some quando o servidor ainda não sabe a idade; trocar a senha derruba as outras sessões; limite de login por conta; código de desafio não queima se a partida falhar; chat com tempo-limite; "digitando" não pisca; opção inválida de mensagens temporárias recusada.
- Celular: chat com teclado aberto (barra de baixo some), sem rolagem dupla; modais, avisos e botões cabendo em telas de 320 px; alvos de toque de 44 px; textos que não estouram; animações sem rolagem lateral.
- Limpeza: tela de jogo antiga (src/legacy) e funções sem uso removidas.

## Foto de perfil sem trava de idade (2026-12-08)
- Pedido do Mateus: quem pôs foto quer mostrar. Sem trava de idade: qualquer conta pode pôr foto (decisão de Mateus, ciente do risco LGPD/ECA/Play com menores de 13). Todos os jogadores logados veem (amigos, partidas, ranking). Política de privacidade atualizada.
- Testado no Worker real local (`wrangler dev`): foto sem idade sobe, outro jogador baixa igual, sem login dá 401, menor de 13 recusado, ranking leva a foto e o id.

## Rating em partidas com amigos (2026-12-07)
- Desafiar um amigo (perfil do amigo ou código) agora tem **Valendo rating**, já marcado. Quem recebe vê "valendo rating" ou "amistosa" antes de aceitar.
- Fim da partida valendo: "+12 de rating contra Fulano" e o rating novo; na derrota, sugestão de analisar e pedir revanche.
- Anti-farm no servidor (`server/src/online/par.ts`): no máximo **3 partidas valendo por par por dia** (desafio e revanche; a 4ª vira amistosa e avisa os dois) e partida combinada que acaba antes do 10º lance de cada um **não vale rating** (`fim.semRating = 'curta'`), devolvendo a vaga do dia. A fila não muda.

## Fotos de perfil aparecem para os outros (2026-12-08)
- **Bug**: a foto só subia para o servidor no instante em que era escolhida, e só se a idade 13+ já estivesse salva no aparelho. Quem escolheu a foto antes de responder a idade (ou sem rede) ficava com ela só no celular: ninguém via, e por isso ninguém via a de ninguém.
- **Correção**: `AvatarWatcher` confere `/online/me` ao abrir o app, ao voltar para ele e quando a idade é confirmada; se o servidor não tem a foto do aparelho (marca por conta em `xt.perfil.avatar.sync`), reenvia. O servidor continua decidindo a idade (menor de 13 nunca sobe foto). Remoção feita sem rede também é refeita.
- Testes: `src/social/avatar-sync.test.ts` e `e2e/avatar-sync.cjs` (sobe, não reenvia, menor não sobe, ranking mostra a foto de outra conta).

## Fim do trabalho das animações + aba Treinar rápida (2026-12-07)
- **Aba Treinar** abria devagar: os 2.996 puzzles eram todos convertidos ao carregar (~560 ms de CPU). Agora a posição de cada um é calculada só quando é usada (`normalizePuzzleLazy`): ~40 ms. Teste compara as duas versões em todos os puzzles.
- **6 animações prioritárias** de `docs/ANIMACOES-IDEIAS.md`:
  - **Ameaça visível**: ao tocar numa peça, linhas finas de luz até as peças que ela pode capturar, com mira no alvo.
  - **Peça pendurada**: peça sua sem defesa e atacada ganha um brilho vermelho fraco que pulsa devagar (Jogar).
  - **Relógio no fim do tempo**: batimento e anel vermelho que respira no relógio online crítico.
  - **Puzzle resolvido**: fios convergem no centro do tabuleiro e viram um ✓.
  - **Chama com brasas**: brasas sobem da chama da sequência de dias (brilho estático, sem animar `filter`).
  - **Moedas com rastro**: o "+N" que voa até o contador deixa dois fantasmas de rastro.
- **Xeque-mate mais leve**: a cena monta no quadro seguinte ao lance, a poeira entra 250 ms depois e a câmera não força mais layout síncrono. Tarefas longas no Android antigo (6x) caíram de 4 para 2.
- **Mascote**: às vezes, ao trocar de tela, a animação de respirar saía da GPU e recalculava estilo ~20 vezes/s parado. Agora ela só começa com a imagem carregada.
- `npm run perf:anim` cobre as cenas novas e a tela Treinar, e cada cena roda 3 vezes (vale a mediana, para o resultado não oscilar). Tudo dentro do orçamento em 4x e 6x. `PERF_DET=1` mostra quando e quanto durou cada tarefa longa.

## Bateria de desempenho das animações (2026-12-07)
- **`npm run perf:anim`** (`e2e/perf-animacoes.cjs`): Pixel 5 simulado com CPU 4x (Android médio) e 6x (Android antigo). Mede cada cena do cinema do tabuleiro e cada celebração (quadros por segundo, quadro p95, % travados, tarefas longas, layouts e estilos extras), as telas principais paradas (layouts/estilos por segundo) e vazamentos (overlays que sobram, animações rodando à toa, classe de câmera esquecida). Orçamento por perfil; sai com erro se algo passar. Relatório em `docs/perf/animacoes.md`.
- **Mascote otimizado**: na tela Início parada o app recalculava estilo e layout 60 vezes por segundo (bateria gasta sem ninguém ver). Causa: efeitos animados como filhos de um SVG grande (não vão para a GPU) e duas animações de transform no mesmo elemento. Agora cada efeito é um `<svg>` próprio e o pulo de comemoração fica na pose. Resultado: 0 layouts/s e 0 estilos/s parado em todas as telas.
- `#/design` ganhou a seção **Celebrações** (nível, baú, VS, resultado, liga, conquista, confete), usada pela bateria.
- **35 ideias de animação** em `docs/ANIMACOES-IDEIAS.md`.
## Jogar contra o computador sem abas (2026-12-07)
- Saíram as abas (Bots/Amigo): a seção mostra direto todos os bots juntos, num menu só, do rating 100 ao mais forte. "Amigo no aparelho" continua pelo atalho do Início.

## Livro de aberturas na análise + tempo esgotado é derrota (2026-12-07)
- A análise e o Professor ao vivo agora conhecem a teoria: 1.d4, 1.c4, 1.Cf3, 1.g3, 1.b3, 1.f4, Siciliana, Francesa, Caro-Kann, Gambito da Dama, Índias, Inglesa etc. Lance de livro (até o 10º lance) nunca vira imprecisão/erro; na revisão aparece "Lance de livro". Código: `src/analysis/livro.ts` (+ teste).
- Online: tempo esgotado agora é **sempre derrota** de quem deixou o tempo acabar (antes era empate quando o adversário não tinha material para dar mate). Vale também para o prazo das diárias.

## Menu único de bots em "Jogar contra o computador" (2026-12-07)
- As abas Computador / Bot humano / Personagens viraram uma só: **Bots** (e Amigo). O menu junta personagens, os 100 da Liga, Stockfish 1–8 e Maia, em ordem de rating e agrupados em 10 faixas, com o visual escuro da Liga (palco do bot escolhido + grade com cadeados).
- A Liga agora começa no **rating 100** e vai até o Bobby Mega Blaster (3200, força máxima).
- Código: `src/screens/play/MenuBots.tsx` (+ teste). 

## Bots todos numa seção só (2026-12-07)
- Jogar → Personagens agora lista os personagens e os **100 bots da Liga** juntos, numerados (1. Tito … 100. Bobby Mega Blaster). Os ainda não liberados aparecem com cadeado; vencer um libera o próximo. O botão "Progresso da Liga de Bots" abre a tela da Liga.

## Painel ADM: Sequências (2026-12-07)
- Aba **Sequências** (anônima, 28 dias): dias mantidos, dias salvos pelo congelamento, quebras e taxa de quebra; barras por dia; quebras pelo tamanho da sequência perdida (1–2, 3–6, 7–29, 30+ dias), com alerta quando as quebras longas passam de 25%.
- App: a métrica de sequência quebrada agora manda também a faixa do tamanho (`quebra_1|3|7|30`). Servidor aceita os novos eventos e devolve `sequencias` em `GET /admin/v2/metricas`.

## Painel ADM: ações em massa e evento agendado (2026-12-07)
- Aba **Em massa**: dar moedas a várias contas (até 500 por vez, enviadas em lotes de 10). Cola a lista ou puxa um grupo da liga; "Conferir" mostra quem existe antes; cada envio tem id de lote gravado na própria conta (atômico), então repetir depois de uma falha pula quem já recebeu. Cada conta vai para a Auditoria.
- Economia: botão **Agendar o próximo fim de semana** (sábado 00:00 a segunda 00:00, Brasília) e aviso claro de evento agendado / valendo / terminado.
- Servidor: `POST /admin/v2/massa/moedas` (`simular`, `lote`, até 10 contas e 100.000 moedas por conta).

## Painel ADM: Ligas (2026-12-07)
- Aba **Ligas**: divisões da semana (grupos e jogadores) e, por divisão, cada grupo com posição, pontos, dias pontuados e zona de subida/queda (link para a ficha).
- Ficha: cartão **Liga semanal** com divisão, escudos, grupo da semana e resultado da semana passada; ADM muda divisão e escudos e pode **tirar do grupo desta semana** (trapaça). A conta só volta a um grupo na semana seguinte. Tudo auditado (`liga:ajustar`, `liga:tirar-do-grupo`).
- Servidor: rotas internas do Durable Object `Ranking` (`/adm/ligas`, `/adm/conta`, `/adm/ajustar`) e `GET /admin/v2/ligas`, `GET|POST /admin/v2/usuarios/:id/liga`.

## Painel ADM: Retenção (2026-12-07)
- **Métricas anônimas de retenção** (vindas do PR #1, sem a parte de sequência): o app conta por dia `ativo`, `abertura` (sessão = 30 min sem uso), `meta`, sequência de ontem (mantida, salva pelo congelamento, quebrada) e o tempo até a primeira vitória (puzzle, partida ou onboarding). Sem id: só a data de instalação. Fila offline; dá para desligar no Perfil.
- Servidor: `POST /v1/metricas` grava somas num D1 (`xadrez-tutor-metricas`, o CI acha pelo nome); `GET /admin/v2/metricas` monta coortes D1/D7/D30, últimos 7 dias, primeira vitória e a série dos últimos 28 dias.
- Painel: aba **Retenção** com tabela por semana de instalação, gráfico de ativos por dia (instalações em destaque), D1 por dia de instalação e primeira vitória.

## Painel ADM: correções da bateria de testes (2026-12-07)
- Trocar de um jogador para outro na URL não leva mais apelido, título e permissões do anterior (risco de salvar no jogador errado).
- Moedas/XP: limite de 10 milhões no próprio formulário; o que foi digitado só some quando o servidor confirma.
- Enter em "Nova flag" adiciona a flag em vez de salvar as permissões.
- Economia: campo numérico vazio não vira 0 (trava o Salvar); "Aplicar ao editor" recusa JSON sem a forma da economia; o JSON acompanha os campos.
- Busca de usuários: buscar de novo o mesmo termo recarrega; respostas velhas são ignoradas.
- Login: endereço só com espaços não habilita o botão; queda de rede não derruba a sessão; sessão vencida é checada na hora e a cada 5 s.
- Progresso da Escola vai compacto ao substituir (evita 413 por formatação).
- Servidor: leitura de dado pessoal (ficha, carteira, progresso, conteúdo de moderação) entra na auditoria como `ler:*`, uma vez por hora por ADM/alvo; xp e título equipado só auditam quando dão certo; a ficha abre mesmo se e-mail/idade/push falharem.
- Site: Content-Security-Policy no `_headers`.

## Ranking: todo mundo aparece e com foto (2026-12-07)
- Acabou a opção "Aparecer nos rankings": todas as contas entram no ranking e na liga (só a ADM/suspensão/fair play tiram).
- O ranking e a liga mostram a **foto de perfil** (antes só avatar de catálogo). Contas marcadas como menores de 13 aparecem com avatar/iniciais, sem foto.
- Servidor: `apareceNoRanking` sempre verdadeiro (exceto ADM/suspensão/marcas), `avatarPublico(a, comFoto)`, linha do ranking leva `id` só quando o avatar é foto. Testes: `server/test/ranking.test.ts`.

## Foto de perfil aparece para o adversário, no grupo e na ligação (2026-12-07)
- Partida online: o servidor agora manda o avatar das duas cores (`avatares` no estado do jogo); o cartão do adversário mostra a foto dele (buscada em `GET /online/avatar/:id`). Antes só aparecia a sua.
- Chat em grupo (bolinha ao lado da mensagem) e tela de ligação também mostram a foto do amigo.
- Ranking continua sem foto, como a tela promete. Teste: `server/test/online-core.test.ts`.

## Liga de Bots: 100 adversários + títulos "Venceu Fulano" (2026-12-07)
- Nova tela **Liga de Bots** (`#/bots`, atalho no Início e em Jogar → Personagens): 100 bots em 10 faixas, de "Acabei de aprender o movimento do cavalo" (250) até **Bobby Mega Blaster** (3200, força máxima). Visual escuro próprio, inspirado no chess.com: barra de progresso X/100, palco do bot escolhido com fala e botão "Jogar", grade por faixa com cadeado/check.
- Progressão: vencer um bot libera o próximo. Cada vitória dá o título **"Venceu <Nome>"** (aba "Bots" em Títulos; fora dos 99 de mérito).
- Código: `src/bots/liga.ts` (curva de força), `src/screens/bots/`, `TITULOS_BOTS` em `src/progress/titulos.ts`, `#/play?bot=liga-NNN`. Testes: `src/bots/liga.test.ts`, `titulos.test.ts`.

## Cadastro com verificação de e-mail + foto de perfil visível para todos (2026-12-07)
- Criar conta (ou pôr senha numa conta antiga) agora pede um **código de 6 dígitos** enviado ao e-mail: botão "Verificar e-mail" → digita o código → "Confirmar e criar conta" (com "Reenviar código"). O código vale 15 min, 5 tentativas, uso único; no máx. 5 envios por e-mail e 10 por aparelho/hora.
- Servidor: `POST /online/email/codigo`; `/online/conta` e `/online/senha` exigem `codigo` quando o e-mail é novo. Envio pelo **Brevo** (segredos `BREVO_API_KEY` e `EMAIL_REMETENTE`, gravados pelo build). Sem eles, o cadastro segue sem exigir (não quebra).
- Foto de perfil: antes só o dono e os amigos viam; agora qualquer jogador logado vê (adversários, chat, amigos). O ranking continua sem foto, como prometido na tela dele.
- Testes: `server/test/email-verificacao.test.ts`.

## Pré-lances em fila (2026-12-07)
- **Vários pré-lances na vez do adversário**, inclusive com a mesma peça (ex.: Cf3 e depois Cg5). O tabuleiro mostra a posição já com a fila aplicada e as casas de cada lance em vermelho.
- Saem em ordem, um por vez, quando chega a sua vez. Se o próximo não for legal, a fila inteira é descartada. Peão que chega ao fim vira dama; roque leva a torre e perde o direito se o rei ou a torre já se mexeram na fila.
- **Cancelar**: clique direito no tabuleiro, toque fora dele ou toque numa casa vazia/inimiga sem peça selecionada. Desfazer, voltar o lance, nova partida ou lance recusado pelo servidor também limpam a fila.
- Vale online e contra os bots. Lógica pura em `src/ui/premoveQueue.ts` (19 testes); integração no `Board.tsx` (o pré-lance único do chessground foi desligado).

## Cinema do tabuleiro (2026-12-07)
Referências: dois vídeos enviados pelo Mateus (vitrine de produto 3D em fundo escuro com luz azul, órbitas finas, ondas concêntricas e legendas técnicas; e objeto que se desfaz em fios com ponta em brasa e se remonta). Princípios aplicados ao xadrez: antecipação → impacto → continuação → assentamento, câmera que enquadra o momento, luz fria como protagonista, partículas que desfazem e remontam, peso proporcional à importância do lance.
- **Lance**: rastro fino de luz azul da casa de origem até o destino; roque ganha órbita e legenda.
- **Captura**: clarão, duas ondas de choque, micro-tremor de câmera e a peça capturada se desfaz em fios com ponta em brasa (na cor dela); legenda "CAPTURA" com linha fina.
- **Xeque**: raio vermelho do atacante ao rei, pulsos no rei, bordas avermelhadas e a câmera "respira"; legenda "XEQUE".
- **Promoção**: coluna de luz na casa, fios que chegam de fora e se juntam num núcleo aceso de onde nasce a peça nova.
- **Xeque-mate** (2,6 s): pausa de impacto, zoom que traz o rei para o centro sem mostrar fundo, tarjas de cinema, foco de luz no rei, rei tomba (antecipa e cai), ondas concêntricas e poeira de luz, título "Xeque-mate". O resultado em tela cheia espera a cena terminar (Jogar e Online).
- **Lições**: troca de etapa (Aprender → Praticar → Jogar) com cortina e faixa de luz.
- **Design system** (`#/design`): seção "Cinema do tabuleiro" com botões para ver cada cena.
- Desempenho: só transform/opacity, partículas limitadas por `limiteParticulas` (menos em aparelho fraco), `will-change` só durante a cena, nada recebe toque. Sem animação (setting ou "reduzir movimento"), nada disso roda. Navegar pelos lances da análise não dispara cenas (só lance único a partir da posição anterior).
- Correção: giro/escala de peças do chessground (pousar, rei tremendo, cavalo empinando) usavam a origem errada e "voavam" para longe da casa; agora a origem é calculada a partir do canto do tabuleiro (`origemNaCasa`).

## Rodada Design 1: o hábito do dia no topo (2026-12-07)
- **Início "Hoje"** (padrão Duolingo/Headspace): a Aula de hoje virou o primeiro cartão, com anel da meta de 120px, chama da sequência grande e um botão só. XP, baú, moedas e liga ficam num bloco compacto abaixo; níveis do computador viram carrossel.
- **Semana da sequência** (padrão Gentler Streak): 7 bolinhas S T Q Q S S D; dia salvo pelo congelamento aparece como gelo, com frase gentil. Função pura `semanaSequencia()` em `progress/habit.ts`, mesma regra de `streak()`.
- **Tela cheia "Dia fechado!"** (padrão Duolingo/Apple Fitness): anel fecha, sequência e XP sobem contando, mascote comemora, prévia de amanhã e Compartilhar. Se a meta de minutos ainda não foi cumprida, avisa quantos minutos faltam para a sequência contar.
- **Barra inferior com 5 abas**: Início · Treinar · Jogar · Liga · Perfil. Amigos e Chess.com ganharam atalhos no Perfil (com contagem de mensagens e pedidos) e em Jogar; a bolinha de pendências sociais vai na aba Perfil.

## Animações estilo console (2026-12-07)
- **Base nova em `src/ui/fx/`**: `Palco` (overlay em tela cheia, z-index 70, sempre pulável por botão, Esc ou toque; foco no botão e devolvido ao fechar; auto-fecha opcional), **fila de celebrações** (nível + conquista juntos aparecem em sequência), sons curtos sintetizados (`conquista`, `nivel`, `bau`, `combo`, `vs`, `vitoria`, `promocao`; respeitam "Som") e `fx.css`. Sem animação (setting ou "reduzir movimento"), mostra direto o estado final, sem esconder informação.
- **Conquista/Título desbloqueado**: pílula dourada no topo que nasce de um círculo, expande, brilha e some (~3,5 s), sem bloquear a tela (aria-live polite). Substitui o aviso antigo de medalha e de título.
- **Subiu de nível**: tela cheia com raios girando, número que cai com impacto e tremor, faíscas subindo e barra em segmentos (mantém confete e texto).
- **Baú abrindo** (baú diário e baú da liga): baú treme 3 vezes, flash e raios na cor da raridade (comum verde, boa azul, rara roxo, lendária/liga dourado) e a carta do prêmio vira mostrando moedas e XP.
- **Combo nos puzzles**: acertos seguidos na sessão com medidor "COMBO xN" (a partir de 2), onda de choque na casa do lance e "PERFEITO!" a cada 3 seguidos com brilho verde nas bordas. Erro zera com um "quase!" discreto.
- **Partida online**: cena "VS" ao entrar (você x adversário, ratings e ritmo, ~2,2 s) e faixa diagonal **VITÓRIA / EMPATE / DERROTA** no fim com motivo e variação de rating; a faixa também aparece contra o computador.
- **Promoção de liga**: antes do resultado da semana, escudo da nova liga subindo com raios roxos e brilho holográfico, "PROMOVIDO" + nome da liga. Queda ou escudo: sem celebração grande.

## Rodada 1: prazer ligado a aprender (2026-12-07)
- **Aula de hoje com progresso**: cada item ganha ✓ quando feito (revisão, 3 puzzles, lição, partida), o botão vira "Continuar a aula" e, ao fechar tudo, aparece **"Dia fechado!"** com confete (1 vez por dia) e a **prévia de amanhã** ("Amanhã voltam 3 posições que você errou"). Loop de hábito + curiosidade em aberto.
- **Vingança**: acertar um erro antigo (Meus erros ou Erros viram puzzles) vale **XP em dobro**, com aviso. Recompensa o aprendizado real.
- **Dica em 3 camadas** nos puzzles: tema → peça → seta do destino. Cada camada reduz o crédito (100/75/50/25%), nunca zera.
- **Quase-acerto real**: em puzzles de vários lances, errar a continuação mostra "Você acertou 1 de 3 lances, falta só a continuação" e vale 25% de crédito em vez de zero.
- **Fluxo**: 3 erros seguidos deixam os próximos puzzles mais fáceis; 5 acertos rápidos seguidos, mais difíceis (até ±300 de rating na sessão).
- **Mapa de domínio** (nova aba Treinar → Domínio): barra de acerto por tema; "Dominado" só com 80%+, 8+ puzzles e acertos em 3 dias diferentes. Mostra o que falta.

## Marcos, primeira liga e urgência gentil (2026-12-07)
- Ranking geral mostra o **próximo marco** ("Próximo marco: 1.000 pontos, faltam 120").
- Liga: mensagem de **primeira liga** para quem começa, **compartilhar resultado** da semana e escudos visíveis no card do Início.
- **Bolinha de urgência** na aba Ranking só no último dia da semana, se você está na zona de queda e sem escudo (nunca antes disso).
- Fecha os 50 ciclos de engajamento desta rodada: rankings, quase lá, ligas, escudos, baú, rival, parabéns, presença diária, lição perfeita, marcos e avisos.

## "Fulano te passou", selo top % e atalhos (2026-12-07)
- Liga: aviso **"Ana te passou! Faltam 5 pontos para recuperar o lugar"** (aversão à perda, com o caminho de volta), **recorde de liga** no resultado e o card do Início destaca a zona de queda.
- Ranking: **selo Top 1/5/10/25%** (com 20+ pessoas), atalhos para jogar/estudar quando você ainda não pontuou na categoria e convite para desafiar amigos.
- Acessibilidade: cada linha da liga diz a posição e a zona (subida/queda) para leitores de tela.

## Lição perfeita vale mais e ranking com memória (2026-12-07)
- **Lição sem nenhum erro**: +5 pontos na Escola e na liga (novo evento `perfeita`, até 10 por dia). Recompensa a maestria, não só a quantidade.
- Ranking mostra **"▲ Subiu X posições desde a sua última visita"**, coroa no pódio (top 3), brilho rápido na sua linha (desligado com "reduzir movimento"), lembra a última categoria/período/escopo e chama para **adicionar amigos** quando o ranking de amigos está vazio.

## Bônus de presença e liga mais clara (2026-12-07)
- **Bônus do dia**: o primeiro estudo ou partida de cada dia vale +5 na liga (loop de hábito diário), com o aviso "Bônus do dia: +5 pontos na liga!".
- Resultado da semana mostra os pontos feitos e a sua melhor liga; o card lembra a melhor liga ("dá para voltar lá"), explica como a liga funciona antes de você entrar, e o card do Início mostra o rival.

## Parabéns entre amigos e escudo de boas-vindas (2026-12-07)
- No ranking de **Amigos**, botão de parabéns em cada amigo (1 por amigo por semana, até 10 por dia; só entre amigos). Quem recebe vê "Ana e Beto te deram parabéns esta semana!" (reciprocidade, prova social).
- Quem volta depois de 2+ semanas sem pontuar ganha um **escudo de boas-vindas** na liga: volta sem medo de cair.

## Liga visível: barra, meta, card no Início e bolinha na aba (2026-12-07)
- **Barra de progresso** até a zona de subida e **meta da semana** concreta ("Meta: 2 lições ou 3 vitórias") com atalho para a Escola.
- **Card da liga no Início**: posição e frase da liga logo ao abrir o app.
- **Bolinha na aba Ranking** quando há resultado novo da liga ou baú por abrir.
- No resultado da semana (quando não subiu): sugestão didática de revisar os próprios erros.

## Puzzles valem pontos no ranking (2026-12-07)
- Puzzle certo vale 2 pontos na Escola e na liga (o servidor já limita a 100 por dia). Treinar tática agora também sobe na liga.

## Liga: rival, urgência, recorde e "como ganhar pontos" (2026-12-07)
- **Rival da semana**: o card da liga mostra quem está logo à sua frente e por quantos pontos (alvo próximo, fluxo).
- **Urgência no fim**: nas últimas 24 h aparece "Faltam X h para a liga fechar" (antes disso, nada de pressão).
- **Recorde pessoal**: quando sua semana passa a melhor semana de pontos, aparece "Novo recorde" (1 vez por semana).
- **Compartilhar posição** (só apelido e posição) e card **Como ganhar pontos** com atalhos para Escola, bot e online.

## Ligas semanais (2026-12-07)
- Divisões Peão → Cavalo → Bispo → Torre → Dama → Rei. Ao pontuar na semana você entra num grupo de até 30 da sua divisão. Pontos de liga: escola + 5 por vitória (bot ou online) + 1 por partida.
- Domingo fecha: 7 primeiros sobem, 5 últimos descem. Saídas gentis: Peão não cai, quem não pontuou não cai, grupo com menos de 10 não rebaixa, e o **escudo** (ganho pontuando em 3 dias da semana, 1 por mês, até 2) segura uma queda.
- Top 3 ganha o **baú da liga** (150/100/75 moedas, +25% por divisão). Modal de resultado na segunda (confete quando sobe), card da liga no topo da aba Ranking com zona de subida/queda e "faltam X pontos", e o aviso "Zona de subida!" depois de estudar.
## Títulos com ícones do app (2026-12-07)
- Os 104 títulos (mérito, loja e exclusivos do ADM) trocaram o emoji pelo ícone do conjunto do app (traço 2 px): ~60 ícones novos desenhados (livros, castelo, lâmpada, pata, adaga, ábaco, bola de cristal, trem, sol, café, medalhas, bandeira, ímã, cometa, vulcão, telescópio, ingresso, estádio, mapa, estrelas, luas, tempestade, pomba etc.).
- O ícone ganha a cor da raridade do título; trancado continua acinzentado. Vale no Perfil, no selo do jogador e na aba Presentes do site de ADM.
- Teste novo: todo título precisa ter ícone do conjunto (nenhum emoji solto).

## Ronda de design: ícones e cores no padrão do app (2026-12-07)
- Sino da tela inicial usa o ícone de sino do conjunto do app (traço fino, cor do tema; fica verde quando há novidade) no lugar do emoji.
- Emojis usados como ícone de interface viraram ícones do conjunto: 🎁 Presentes (novo ícone presente), 🔒 nos títulos trancados, 🎤 Falar lance, ⬇ Baixar foto, ✎ editar avatar (novos ícones editar e baixar). Também novo ícone de medalha. Toast de título novo e notificação de presente sem emoji.
- Chat: novo tema padrão **Metchess** (verde do app, texto branco legível); o roxo/rosa "Pôr do sol" continua como opção. Vermelhos e verdes soltos do chat passaram a usar as cores do tema (perigo/destaque).
- Marcadores de fim de partida no tabuleiro e o ponto "ao vivo" da tela inicial usam as cores do tema.
- Mantidos de propósito: peças de xadrez (♞♛…) decorativas, cenários da Escola, cores de raridade dos títulos e ouro/prata/bronze dos rankings. Os 104 ícones de títulos seguem como selos coloridos (emoji): trocar exige desenhar ~64 ícones novos.

## "Quase lá" depois de estudar (2026-12-07)
- Quando lições, provas, exercícios ou partidas contra o computador chegam ao servidor, o app confere sua posição na semana (Escola, Bots ou Partidas) e mostra um aviso curto: "Você subiu para 4º", "Você entrou no ranking em 12º" ou "Escola: faltam 6 pontos para passar Ana" (só quando falta pouco).
- Mecanismo: efeito de quase-acerto e progresso visível. No máximo um aviso a cada 10 min (subir de posição sempre avisa); quem não aparece no ranking não recebe nada.

## Sino no canto superior direito da tela inicial (2026-12-07)
- O 🔔 agora fica na linha do Clever Hans, no canto superior direito (antes ficava escondido); o mascote e o balão se ajustam para a esquerda. Visual com as cores do tema, contador na cor de destaque, balanço suave quando há novidade e painel com animação curta.

## Aba Rankings (2026-12-07)
- Nova aba **Ranking** na barra inferior: Melhor jogador, Escola, Bots, 1v1, Partidas e Moedas, com filtros Semana/Geral e Todos/Amigos. Abre mostrando a sua posição (5 acima e 5 abaixo), o top 10 e quanto falta para passar o próximo. A semana zera toda segunda (00h de Brasília).
- Só conta o que o servidor validou: partidas online, eventos com teto diário (lição 10, prova 15, exercício 1 ponto), vitórias contra o computador (novos eventos `bot`/`botv`, até 30/20 por dia, 1 por minuto) e moedas ganhas em missões e no baú (compradas e dadas pelo ADM não contam). "Melhor jogador" geral pede 5+ partidas valendo; na semana é quanto o rating subiu.
- Privacidade: só apelido, avatar de catálogo (nunca foto) e título. Menores de 13 ou sem idade começam fora; qualquer pessoa liga/desliga "Aparecer nos rankings". Suspensos, contas com 2+ marcas de fair play em 14 dias e contas ocultadas pelo ADM (ficha → Rankings) ficam de fora.
- Servidor: Durable Object `Ranking` novo (migração v4), rotas `GET /online/ranking` e `POST /online/ranking/aparecer`, ação `ranking` no ADM v2.

## Sino de notificações na tela inicial (2026-12-07)
- 🔔 no canto da tela inicial com contador de não lidas: guarda no aparelho todas as notificações (push recebidas com o app aberto, tocadas ou que estavam na barra) e os presentes da administração. Tocar leva à tela certa; "Limpar" apaga.

## Presentes do ADM chegam sem reabrir o app (2026-12-07)
- O app busca títulos/conquistas dados pela administração também ao voltar para o app (no máx. 1x por minuto) e ao abrir a tela de Títulos; a lista se redesenha na hora.

## Site de ADM: aba Presentes (2026-12-07)
- Nova aba **Presentes** só para os títulos exclusivos do ADM (Primeira Dama e Tirano): busca o jogador pelo apelido, mostra quais ele tem e dá ou tira com um clique.
- Na ficha do usuário, "Dar título" volta a listar só os títulos normais e aponta para a aba Presentes.

## Aba "Presentes" nos Títulos (2026-12-07)
- Perfil → Títulos ganhou a aba **🎁 Presentes**: só os títulos exclusivos dados pela administração (Primeira Dama, Tirano), com o botão Equipar. Eles não aparecem mais misturados em Ganhos/A ganhar/Todos nem contam no total.

## Títulos exclusivos do ADM: Primeira Dama e Tirano (2026-12-07)
- **Primeira Dama** saiu da lista de títulos que se ganham jogando (a prova do nível Dama não dá mais título). Agora são 99 de mérito; o Imperador pede os outros 98.
- Novo grupo `TITULOS_ADM` (raridade mítica): **Primeira Dama** e **Tirano**. Só a administração dá; aparecem nos Títulos de quem recebeu e podem ser equipados.
- Site de ADM: os dois aparecem primeiro em "Dar título" (grupo "Títulos exclusivos (só ADM)") e no título equipado.

## Site de ADM: cria o projeto do Pages na primeira publicação (2026-12-07)
- `admin-site.yml` roda `wrangler pages project create metchess-admin` antes do deploy (o deploy falhava porque o projeto não existia).

## Segredos do login GitHub do site de ADM pelo build (2026-12-07)
- O `build-apk.yml` agora grava no Worker os segredos `GITHUB_OAUTH_CLIENT_ID` e `GITHUB_OAUTH_CLIENT_SECRET` a partir dos GitHub Secrets `GH_OAUTH_ID` e `GH_OAUTH_SECRET` (antes era `wrangler secret put` manual) e mostra no log a URL de callback.
- Quem entra no ADM continua definido por `ADMIN_GITHUB_LOGINS` + `ADMIN_GITHUB_IDS` no `server/wrangler.toml`.

## Fase M4 — loja e moedas no app (2026-12-06)
- Contador de moedas no topo e tela Loja: temas, tabuleiros, peças, acessórios do Clever Hans e títulos de loja (os 100 de mérito continuam só por mérito). Preço fixo, confirmação, Equipar o que já é seu.
- Itens de loja ficam trancados até comprar; histórico de moedas no Perfil.
- Pacotes moedas_500, moedas_1200 e moedas_3000 pela Google Play (só Android, com conta, maiores de 13); o servidor confere e confirma a compra.

## Fase M3 — progressão da Escola (2026-12-06)
- Barra de XP e nível do jogador na Escola e no Início, com meta curta ("faltam N XP para o nível X"); combo de acertos seguidos até 2×; teto diário de XP.
- 3 missões diárias e 3 semanais com Resgatar (moedas e XP vêm do servidor); baú diário grátis com raridade; "Subiu de nível!" com confete (espera o exercício acabar); "+XP" e "+moedas" voando até o contador.
- Progresso enviado ao servidor em segundo plano, por conta, sem perder nada offline; tilt detectado troca as missões por uma frase tranquila.

## Fase M2 — site de ADM separado (2026-12-06)
- Novo site em `admin/` (Cloudflare Pages, projeto metchess-admin): entrar com GitHub (só a conta do dono), usuários (busca, online, suspensos), ficha com todas as edições (títulos, conquistas, moedas, XP, itens, ilimitado/premium, suspensão, senha, e-mail, apelido, progresso), economia e loja (preços, pacotes, missões, baú, evento em dobro), avisos globais, moderação, fair play e auditoria. Confirmação nas ações destrutivas.
- Saiu do jogo o painel de administrador e a tela de moderação (agora só no site).

## Fase M1 — servidor: moedas, loja, missões, permissões e ADM pelo GitHub (2026-12-06)
- Carteira no servidor: moedas, itens comprados, XP e nível, missões diárias e semanais (horário de Brasília), histórico de moedas. Loja com preço fixo; compra sem saldo é recusada; item repetido não cobra.
- Pacotes de moedas da Google Play: o servidor confere, credita uma vez só e confirma (consume) a compra; compra de teste recusada; menores de 13 não compram.
- Missões: partidas e vitórias contadas pelo próprio servidor; demais ações com intervalo mínimo e teto diário de moedas (600, editável).
- Permissões por conta: jogar ilimitado e premium manual com validade (valem na hora no professor IA).
- ADM v2: login com GitHub (só a conta do dono, por login e id), sessão de 30 min, rotas /admin/v2 que editam tudo de cada usuário e a economia, aviso global, moderação e registro de auditoria de toda ação. Saiu o "virar ADM" pelo código; ADMIN_SECRET fica só para backup.

## Fase M5 — Clever Hans mais vivo e mais didático (2026-12-06)
- Mascote com 6 estados animados (parado respirando, falando, pensando, comemorando, preocupado, apontando) e troca suave.
- Balão: a fala aparece palavra por palavra ("Mostrar tudo" ou toque mostra inteira); casas citadas viram marcas e são destacadas no tabuleiro.
- Falas no roteiro observar → perguntar → dica → porquê → regra → mini-checagem; frases curtas, tom calmo, sem palavras humilhantes (teste automático). falas.json regenerado (1088 falas).
- Corrigido: no Windows o app não abria por dois arquivos com nome igual exceto maiúscula (escolaMetodo/escolaFinais viraram escolaMetodoDados/escolaFinaisDados).

## Backup e restauração do servidor (2026-12-06)
- GitHub → Actions → "Backup do servidor": baixa todas as contas (senha, amigos, títulos, progresso, fotos), conversas e dados do KV e guarda como arquivo **criptografado** com o ADMIN_SECRET (90 dias).
- "Restaurar servidor": coloca o backup num servidor novo (outra conta Cloudflare), com o mesmo ADMIN_SECRET.

## Servidor gasta menos (limite do plano grátis da Cloudflare) (2026-12-06)
- O limite que estourou foi o de **Durable Objects: 100 mil chamadas por dia** (em 06/12 foram 114 mil; os pedidos ao Worker, 22 mil, estavam longe do limite).
- Os limites anti-abuso agora usam o Rate Limiting nativo da Cloudflare (não conta no limite) em vez de um contador em Durable Object, que custava 2 chamadas a cada pedido.
- Serviço reserva de avisos (app fechado sem Firebase) consulta a cada 5 min em vez de 30 s.

## Conta com senha + painel de administrador (2026-12-06)
- Perfil → Conta: criar conta com usuário, senha e e-mail; "Já tenho conta" entra em outro aparelho. Contas antigas podem pôr senha.
- "Passar o progresso deste aparelho para a conta": Escola, títulos, conquistas, partidas e ajustes vão para a conta (e de novo sozinho a cada 6 h). Ao entrar em outro aparelho, o progresso volta.
- Administrador: no Painel (Perfil → Conta), digite uma vez o código ADMIN_SECRET; a conta vira ADM. O ADM vê todos os usuários (online agora, em partida, lição da Escola, rating, denúncias), dá ou tira qualquer título ou conquista, suspende, vê e-mail, redefine senha e escolhe 1 ADM extra (o anterior perde o acesso). A moderação de denúncias aceita a conta ADM sem digitar senha.
- Segurança: senha com PBKDF2 (nunca sai do servidor), e-mail não aparece para outros jogadores, login limitado a 20 tentativas por hora por IP.

## Bateria de testes ECC e correções (2026-12-06)
- Testes: 854 do app, 201 do servidor e 16 cenários E2E passaram 2 vezes cada (sem instáveis). Revisões de segurança, código e acessibilidade com os agentes ECC.
- Avisos: se você desligar os avisos instantâneos, eles não religam sozinhos ao abrir o app. Testar notificação: 1 a cada 30 s.
- Chat da partida: se a conexão cair na hora da conferência 13+, ela é refeita (antes o chat podia ficar fechado).
- Servidor: mensagens continuam sem limite para uso normal, só barra enxurrada de robô (300 por minuto por IP).
- Acessibilidade: botões Baixar foto, Salvar figurinha e filtros dos títulos com área de toque de 44 px; avisos lidos pelo leitor de tela; barra de progresso e botões Equipar com rótulo; texto dos títulos bloqueados com contraste melhor.
- Android: ao baixar foto, só salva como PNG, WebP, GIF ou JPEG.

## Baixar fotos nas conversas + correção dos avisos com app fechado (2026-12-06)
- Conversas: toda foto (enviada ou recebida) ganha o botão **⬇ Baixar**; no Android salva na Galeria (Imagens/Metchess), na web baixa o arquivo.
- Notificações: ao ligar os avisos instantâneos, o app diz exatamente o que falhou (sem conta, permissão negada, servidor fora, Firebase sem resposta) em vez de só não ligar. Botão "Ligar avisos instantâneos" para tentar de novo; o serviço reserva continua cobrindo enquanto isso.

## Títulos (100) e Stockfish forte (2026-12-06)
- 100 títulos com raridade (Comum, Raro, Épico, Lendário, Mítico):
  - os primeiros são **Rei** (prova do nível Rei da Escola) e **Primeira Dama** (prova do nível Dama);
  - os outros vêm das tarefas da Escola (provas, lições, partidas do mestre, posições dominadas, nota 100), puzzles, dias seguidos, partidas e vitórias contra o computador, um por nível do Stockfish, um por bot (Pipo, Dora, Rex, Lia, Nico, Vera e bots humanos), partidas, vitórias e rating online, estilo (precisão, vitórias de pretas, vitórias rápidas, empates) e coleção (até o Imperador do Metchess).
- Perfil → Títulos: filtro Ganhos / A ganhar / Todos, barra de progresso e botão Equipar. Aviso "Novo título" no Início.
- O título equipado aparece embaixo do nome no cartão do jogador nas partidas online (o servidor guarda só o id) e no lobby do Jogar online.
- Stockfish: 3 níveis novos contra o computador: Avançado (~1800), Expert (~2200) e Máximo (força total).
- Contadores online que não se perdem depois de 50 partidas no histórico (para os títulos).

## Notificações: tudo notifica + tela de configuração (2026-12-06)
- Por que não notificava:
  - desde o Firebase o serviço reserva ficava desligado;
  - o push só ligava tocando "Permitir" num cartão que aparece uma vez só, e quem instalou antes do Firebase ficou marcado como "indisponível";
  - o servidor não mandava push de mensagem para quem não tinha informado a idade.
- Como ficou:
  - Com a permissão do Android dada, o push liga sozinho a cada abertura do app (e ao criar a conta).
  - Se o Firebase não registrar, o serviço reserva do app avisa.
- Canal novo "Mensagens e desafios" (avisos2): importância alta (pop-up), visível na tela de bloqueio, som e vibração. O push do servidor usa prioridade máxima e visibilidade pública. Com o app aberto o push também aparece.
- Perfil → Notificações:
  - mostra a permissão e como os avisos chegam;
  - liga e desliga "Tudo" ou cada tipo (Mensagens, Desafios, Amizades, Sua vez, Duelos), com efeito no servidor e no aparelho;
  - botões "Ajustes do Android" e "Testar notificação" (o servidor manda um push de teste);
  - interruptor do serviço reserva.

## Início animado, figurinhas de vídeo e áudio corrigido (2026-12-06)
- Tela inicial com movimento:
  - peças de xadrez subindo devagar no fundo;
  - cartão "Jogar online" com aurora colorida, um mini tabuleiro em perspectiva com um cavalo pulando em L e um ponto "ao vivo";
  - brilho passando no botão, entrada em cascata dos blocos, ícones que pulam no toque e chama da sequência piscando.
  - Tudo desliga com "Animações" off ou "menos movimento" no sistema.
- Figurinhas de vídeo: escolha um vídeo e o app cria uma figurinha animada (GIF quadrado, até 3 s, em loop). Figurinhas animadas do WhatsApp (.webp) continuam animadas.
- Salvar figurinha recebida: botão "Salvar figurinha" nas que os outros mandam, no chat da partida e nas conversas.
- Limite da figurinha passou de 60 KB para 200 KB (app e servidor); GIF aceito.
- Áudio: corrigido o envio. Ao soltar o botão, o app lia a gravação antes de o Android entregar os dados; o áudio saía vazio e era descartado. Agora o app espera o fim da gravação.

## Chat da partida: pergunta de idade ao entrar, sem frases prontas (2026-12-06)
- Ao entrar na partida aparece "Você tem 13 anos ou mais?". Quem responde Sim ganha o chat escrito normal, e a mensagem chega exatamente como foi escrita.
- Quem responde Não joga normalmente, sem chat nenhum. As frases prontas foram removidas do chat da partida.
- O chat só abre entre dois jogadores que confirmaram 13+. Com um menor de 13, a partida fica sem chat para os dois.

## Chat da partida: texto livre de verdade (2026-12-06)
- O chat só caía nas frases prontas porque o texto livre exige que os dois confirmem ter 13+, e quem nunca abriu Amigos não tinha respondido. Agora o próprio chat da partida pergunta "Você tem 13 anos ou mais?".
- Ao confirmar, o servidor libera o texto livre na hora, sem esperar a próxima partida. Os dois recebem o campo de escrever, e a mensagem chega exatamente como foi escrita (só palavrões são mascarados).
- Menores de 13 continuam só com frases prontas.

## Em partida: não pode ser desafiado (2026-12-06)
- Quem está numa partida ao vivo aparece como "em partida" para os amigos; o botão Desafiar some e fica só "Assistir partida" (se a pessoa compartilha a atividade).
- O servidor recusa desafios para quem está jogando e bloqueia aceitar link de desafio enquanto você ou quem desafiou está em outra partida.

## Mensagens sem limite e desafios a cada 5 s (2026-12-06)
- Chat sem limite de quantidade: mensagens, frases, figurinhas, áudios e fotos podem ser mandados seguidos, quantos quiser (na partida e nas conversas). Continuam valendo o tamanho máximo, o filtro de palavrões e o bloqueio.
- Desafios: em vez de no máximo 10 por hora, agora é 1 a cada 5 segundos. Desafios para amigos diferentes continuam todos valendo (o novo não cancela o anterior).

## Partida online: novo layout (2026-12-06)
- Tabuleiro grande em celular e tablet em pé (duas colunas só em tela larga deitada), barras de jogador compactas com avatar e relógio (o relógio de quem está na vez fica verde; laranja com pouco tempo; vermelho piscando no fim), lista de lances, Empate/Desistir numa linha e Denunciar/Bloquear no escudo. Relógios conferidos: só o lado da vez perde tempo.

## Amigos ao vivo, partida nova, chat e figurinhas (2026-12-06)
- Amigos: a lista mostra o que cada amigo está fazendo ("Jogando contra X (3+2)" ou "Treinando na Escola: Nível N — lição") e o botão "Assistir" para ver a partida ao vivo, com 1 lance de atraso (fair play) e sem falar com os jogadores. Dá para esconder sua atividade em "Mostrar para amigos o que estou fazendo".
- Partida online com visual novo: cartões com avatar, apelido e rating, relógios grandes com alerta de pouco tempo, peças capturadas e saldo de material, lista de lances e botões com ícones; duas colunas em telas largas.
- Chat da partida: sem as mensagens rápidas, só o chat abaixo do tabuleiro. Texto livre quando os dois têm 13+ (também em partidas públicas); menores de 13 usam o botão "Frases". Opção no Perfil para desligar o chat com desconhecidos.
- Figurinhas: crie a partir de imagens do aparelho ou compartilhe uma imagem do WhatsApp para o Metchess e toque em "Salvar como figurinha" (até 80, no aparelho). Envio só entre amigos com 13+, no chat da partida e nas conversas.

## Chat dentro da partida online (2026-12-06)
- Partidas públicas e desafios agora têm um chat com histórico, mostrando o apelido online de quem fala. Com desconhecidos: só frases prontas (agora 14). Entre amigos aceitos, os dois com 13+: dá para escrever (até 200 caracteres, palavrões mascarados, limite de ritmo). Bloquear continua escondendo as mensagens; nada fica guardado no servidor.

## Novo nome: Metchess (2026-12-06)
- O app passa a se chamar Metchess (ícone na tela inicial, telas, notificações, widget e compartilhamentos). Mesmo app e mesmo pacote: atualiza por cima e mantém todo o progresso. A pasta de backup continua Documentos/XadrezTutor para não perder os backups antigos.

## Fase L: 18 novidades inovadoras (2026-12-06)
- Tabuleiro: peças em 3D com sombra que acompanham a inclinação do celular (Perfil → "Peças em 3D" para desligar); rei treme em xeque e cavalo empina no garfo; mapa de calor das casas onde você mais erra (Perfil); cartão de imagem para compartilhar o puzzle; Modo aula (TV) na análise, para espelhar com "Transmitir tela".
- Clever Hans ganha 8 acessórios liberados por conquistas (Perfil → Acessórios). Mapa da Escola com cenário próprio em cada nível.
- Treinar: aba "Parecidos" (monte uma posição e veja puzzles e lições parecidos), aba "Erros viram puzzles" (posições das suas revisões) e aviso gentil de "tilt" depois de várias derrotas/erros seguidos.
- Bot Espelho: depois de 3 partidas, um bot que joga com as suas aberturas e o seu estilo.
- Jogar contra bot: "Falar lance" (reconhecimento de fala do aparelho, funciona sem internet com o pacote pt-BR baixado) e "Pensar alto" (explique seu plano e o coach comenta, sem entregar o lance).
- Widget Android com o puzzle do dia. Lembrete com "Horário inteligente" que aprende quando você costuma treinar. "Montar com foto" na análise: a foto fica por baixo do editor para você montar a posição (reconhecimento manual).
- Amigos: aba Duelos — duelo de puzzles assíncrono (5 puzzles, vence quem acerta mais; empate, quem for mais rápido; expira em 7 dias) e "Lance da turma" (amigos votam no seu lance contra o bot). Aviso no celular quando chega um duelo ou sai o resultado.

## Temas das conversas, ouvir áudio antes de mandar, foto de perfil e troca de nome (2026-12-06)
- Conversas: 14 temas (Pôr do sol, Oceano, Floresta, Aurora, Lava, Lavanda, Menta, Algodão-doce, Noite estrelada, Tabuleiro, Grafite, Limão, Cereja, Ouro) em ⋯ → "Tema da conversa" (cores dos balões e fundo; guardado neste aparelho).
- Áudio: ao soltar o botão do microfone, o áudio fica em prévia para ouvir, apagar ou enviar.
- Foto de perfil: toque no avatar do Perfil ou da aba Online. 36 avatares prontos (peças e cores) ou uma foto (recortada em quadrado). No online a foto só aparece para amigos e só para quem tem 13+; menores usam os avatares prontos.
- Nome: troca do nome do Perfil; na aba Online, troca do apelido (validado, uma vez a cada 7 dias). Id, rating, amigos e partidas continuam; o apelido novo fica reservado e o nome aparece atualizado nas conversas.

## Lembrete diário nativo (2026-12-06)
- O lembrete diário agora usa um alarme próprio do Android (antes: plugin de notificações locais, que sem permissão de "alarme exato" podia atrasar horas ou não aparecer). Sem alarme exato, o app vai conferindo cada vez mais perto do horário (precisão de ~10 min); com o serviço de avisos ligado ele também confere a cada 30 s. Volta sozinho depois de reiniciar o celular ou mudar o fuso/horário.
- Botão "Testar agora" no Lembrete diário para conferir se a notificação chega.

## Fonte e layout ajustáveis e melhorias sugeridas (2026-12-06)
- Configurações → Geral: "Tamanho da letra" (80–140%) e "Tamanho do layout" (85–130%, botões, espaços e área de toque) separados, com A−/A+, controle deslizante, prévia ao vivo e "Voltar ao padrão". Quem tinha escolhido Grande/Maior continua com o mesmo tamanho.
- Escola: prova reprovada mostra os temas errados com botão para treinar cada um; o mapa mostra quantas posições de cada nível estão dominadas; lições de cálculo erradas entram na revisão espaçada.
- Avisos com o app fechado: 1 consulta a cada 30 s em vez de 3 (menos bateria e dados).
- Online: se o resultado da partida não chegar a uma conta, o servidor tenta de novo a cada minuto (sem contar duas vezes); quem já está numa partida ao vivo e tenta entrar na fila volta para a própria partida.

## Escola nova, animações suaves e texto maior (2026-12-06)
- Escola: revisão espaçada (erros voltam em 1, 3, 7 e 21 dias; 3 acertos seguidos = "dominado"), prova do nível com tempo (80% para passar; quem já tinha passado mantém), lições de cálculo/visualização, trilha de finais essenciais (rei e peão, oposição, Lucena, Philidor, mates de dama, torre e bispo+cavalo), aberturas por ideias (3 planos, 2 armadilhas e partida contra o bot na linha), pergunta "Por que esse lance?".
- Design da Escola: mapa de trilha, barra Aprender → Exercícios → Partida com confete, casas atacadas e setas animadas, card "Hoje", professor reage e faz som de acerto/erro, modo foco para tablet.
- Animações suaves no app todo (troca de tela, listas, botões, modais, barra de baixo, tabuleiro) com opção "Animações" em Configurações → Geral para desligar.
- "Tamanho do texto e da tela": Normal, Grande ou Maior (letra, botões e espaços maiores).
- Bateria de testes: avisos com o app fechado não repetem mais depois de falha de rede; serviço não derruba o app no Android 12+; avisos param ao sair da conta; partida online reconecta ao voltar ao app; limite de partidas diárias respeitado; relógio da prova pausa em segundo plano; ajustes de layout no tablet e com texto grande.

## Configurações com barra lateral (2026-12-06)
- Engrenagem no Perfil abre o painel de Configurações: barra lateral com Geral, Tabuleiro e peças, Som e voz, Notificações, Premium, Backup e dados, Atualização e sobre.
- No celular: lista → seção deslizando por cima; no tablet: lista ao lado do conteúdo. Animações suaves (respeita "reduzir movimento").

## Avisos com o app fechado e lição no tablet (2026-12-06)
- Avisos com o app fechado no mesmo esquema do StomperBTC: um serviço do Android (notificação fixa discreta) consulta o servidor a cada 30 s e avisa de mensagem, foto, áudio, desafio, pedido de amizade, amizade aceita, ligação perdida e "sua vez" nas partidas diárias. Volta sozinho depois de reiniciar o celular. Liga/desliga em Perfil → "Avisos com o app fechado". Não precisa de Firebase.
- Tablet em pé: lição com tabuleiro e explicação lado a lado, professor em cima do texto; deitado: tabuleiro do tamanho da tela.
- Fonte do sistema muito grande não quebra mais o layout (limite de 115%).

## Avisos de tudo que chega (2026-12-06)
- Com o app aberto ou em segundo plano: notificação do Android para mensagem, foto, áudio, desafio, pedido de amizade e amizade aceita (sem depender do Firebase). Tocar no aviso abre a conversa certa.
- Servidor: aviso de ligação perdida e de "está te ligando" quando o amigo não está com o chat aberto.
- Com o app fechado, os avisos chegam pelo Firebase (precisa dos secrets GOOGLE_SERVICES_JSON e FCM_SERVICE_ACCOUNT).

## Notificações e lembrete diário consertados (2026-12-06)
- O app agora mostra o pedido de permissão do próprio Android para notificar (sem depender do Firebase); se a permissão já foi negada de vez, abre direto a tela de notificações do app.
- Perfil: linha "Notificações do app: ligadas/desligadas" com botão Ativar.
- Lembrete diário: tocava 24 h depois de ligar em vez de no horário escolhido; agora toca todo dia no horário certo. Se a permissão faltar, abre os ajustes e liga sozinho ao voltar.
- Sem o Firebase configurado o app não tenta mais registrar push (evita travar).

## Atualização automática (2026-12-06)
- O app procura versão nova sozinho, baixa em segundo plano (com barrinha de progresso) e abre o instalador do Android: é só confirmar.
- Na primeira vez o Android pede a permissão "Permitir desta fonte"; depois, só o Instalar.
- O APK baixado é apagado assim que a versão nova abre. Se o download falhar, oferece baixar pelo navegador.
- Só na versão do GitHub; o pacote da Play Store não leva essa permissão.

## Fase K: tabuleiro novo, mensagens estilo Instagram, tablet, ritmos e ping (2026-12-06)
- Tabuleiro: 4 novos tabuleiros (Madeira clássica, Verde torneio, Azul gelo, Noite) e 2 conjuntos de peças próprios (Lume e Cristal), com prévia no Perfil; números e letras no canto das casas, na cor contrastante.
- Animações mais suaves: pouso, captura, xeque com brilho pulsando, destaque do último lance e selo de fim de partida.
- Tablet: o mesmo app detecta tela grande e muda sozinho para tabuleiro à esquerda, painel à direita e menu lateral.
- Mensagens e ligações com visual inspirado no Instagram: balões em degradê, avatares redondos, "visto", áudio segurando o microfone (deslize para cancelar, para cima para travar), tela de ligação nova, sons de envio e recebimento.
- Letra "k" (e o "kkkk") liberada no chat.
- O app pede para ativar as notificações quando percebe que estão desligadas.
- Ritmos de 1 minuto a 3 dias por lance (Bullet, Blitz, Rápida, Clássica e Diária), rating separado por tipo, partidas diárias que continuam com o app fechado e aviso "Sua vez".
- Menos atraso nas partidas online: lance aparece na hora, servidor responde antes de salvar, indicador de sinal e reconexão rápida.
- Ícones do app num estilo só (sem emojis misturados).

## Professor explica, novo design e notificações (2026-12-06)
- Análise com o professor: por que o melhor lance é bom (fatos da posição + linha animada), 3 outras opções com variante e por que são piores, e a refutação do seu erro.
- Novo design: Início e Jogar com "Jogar online" no topo e "Contra o computador" em grade; Escola com tela inicial (nível, Continuar, plano de hoje, trilha dos 8 níveis, biblioteca).
- Voz do Clever Hans mais grave e calma (masculina quando o aparelho tiver).
- Notificações fora do app (Firebase): mensagens, desafios e pedidos de amizade; liga em Perfil → Notificações.

## Animações do tabuleiro (2026-12-05)
- Peça "pousa" com um leve quique e onda na casa; captura com brilho e a peça capturada encolhendo; xeque com o rei pulsando em vermelho.
- Último lance destacado com fade, pontos de destino surgindo, peça levantada com sombra ao arrastar, jogada antecipada em azul.
- Fim de partida: selo no rei (coroa no vencedor, # no mate, ½ no empate). Respeita "reduzir movimento" do aparelho.

## Jogada antecipada (2026-12-05)
- Preparar jogada: na vez do adversário (bot ou online), arraste ou toque a peça; o lance fica marcado e sai sozinho assim que o adversário jogar (se ainda for legal). Toque fora para cancelar. Não vale no modo amigo no mesmo aparelho.

## Voz do professor e som de madeira (2026-12-05)
- Voz do Clever Hans com o leitor de voz do Android (antes não funcionava no app): lê cada fala nova; liga/desliga em Perfil → "Voz do professor".
- Som dos lances: um único som de peça de madeira batendo (captura com duas batidas), ou desligado.

## Correção (2026-12-05) · Desafio entre amigos abre o tabuleiro para os dois
- Quem envia o desafio cai direto no tabuleiro quando o amigo aceita.
- Pop-up "Desafio recebido!" com Aceitar e Recusar em qualquer tela.
- Atualização: confere a cada 1 hora e ao voltar para o app, com pop-up "Baixar e instalar".

## Correção (2026-12-05) · Amigos pede a idade em vez de mostrar erro

## Fase J (2026-12-05) · Amigos, chat, grupos, ligação e moderação
- Nova aba Amigos: adicionar por código/convite, pedidos, bloquear, desafiar para partida.
- Chat 1:1 e grupos (até 30) só entre amigos: texto com filtro, foto, áudio (60 s), apagar para todos, limpar chat, mensagens temporárias (24 h/7 d/90 d), denunciar.
- Ligação de voz e vídeo entre amigos (WebRTC). Menores de 13 anos ficam só com frases prontas.
- Moderação escondida no Perfil (7 toques na versão): denúncias com a conversa copiada e suspensão de contas.

## Fases H e I (2026-12-05) · Escola até mestre e jogo online
- Escola: currículo em 8 níveis (Peão a Grande Mestre) com provas, plano diário, visualização, "jogue como o mestre", radar por área e bots de treino por nível.
- Jogar online (#/online): fila por ritmo e rating, desafio por código, relógio, empate, revanche, frases prontas, denunciar/bloquear; motor e professor desligados durante a partida (Fair Play). Ativa quando o servidor for publicado (docs/ONLINE.md).

## Assinatura fixa e backup automático (2026-12-05)
- APK assinado sempre com a mesma chave: as próximas atualizações instalam por cima, sem perder nada.
- Backup automático 1 vez por dia em Documentos/XadrezTutor (fica no aparelho mesmo se desinstalar).
- Boas-vindas: botão "Já usei o app: restaurar meu progresso".

## Fase G e F (2026-12-05) · Clever Hans, análise, treinos e bots
- Novo tutor: o cavalo de óculos **Clever Hans** (no lugar do Mestre Bispo), em falas, telas, lembrete e ícone do app (Android em todas as densidades, ícone adaptativo e PWA).
- Análise: "Momentos-chave" com "Tentar de novo" e "Mostrar o melhor plano"; novo **Tabuleiro de análise** livre (montar posição, FEN/PGN, motor, estudos salvos).
- Treinar: abas **Corrida** (3/5 min, sobrevivência), **Finais** (15 treinos com estrelas) e **Aberturas** (explorador do Lichess + meu repertório com revisão espaçada); lições narradas.
- Jogar: professor ao vivo contra bots (não vale rating), 6 bots com personalidade e partidas diárias.

## Fase E/F (2026-12-05) · Coleção, som, estatísticas e plano família
- Novo: **Tabuleiro e peças** no Perfil: 10 tabuleiros originais (madeira, mármore, ardósia, papel, neon, oceano, floresta, areia, alto contraste) e 4 conjuntos de peças de licença livre. Começa com 2 tabuleiros e 1 conjunto; a primeira vitória contra cada nível do computador e cada bot humano libera um tabuleiro, e 5/15/30 vitórias liberam peças (aviso "Novo tabuleiro desbloqueado!").
- Novo: **som dos lances** (clássico, madeira, suave ou desligado), gerado no aparelho, em lance, captura e xeque.
- Novo: **Estatísticas** no Perfil: precisão média, V/E/D por cor, nível do adversário e horário, rating desde o início, mês atual x anterior e temas mais fracos.
- Premium: compartilhável com a família (Biblioteca da família do Google Play, até 6 pessoas); servidor trata `linkedPurchaseToken`. Passo a passo em `docs/PREMIUM.md`.

## Correção (2026-12-05) · Tabuleiro desalinhado
- Em alguns aparelhos (ex.: tablet) as casas "escorregavam" em relação às peças e sobrava uma faixa à direita/embaixo.
- Casas agora são uma imagem única do tamanho exato do tabuleiro, e o tabuleiro ocupa a área toda; conferido em 5 tamanhos de tela.

## Fase D (2026-12-05) · Problemas corrigidos e inovação
- Novo: **Visão do tabuleiro** (Treinar → Visão): ache a casa pedida em 30 s, recorde por cor.
- Novo: **Jogar com um amigo** no mesmo aparelho, com análise do professor depois (não conta rating nem treino).
- Novo: **Conquistas** (12 medalhas) no Perfil e aviso de medalha nova.
- Novo: **Compartilhar o desafio do dia** estilo Wordle, sem revelar a solução.
- Novo: **Lembrete diário** com notificação no horário escolhido (Perfil → Configurações).
- Puzzles e lições também jogáveis por texto (teclado/leitor de tela); títulos para leitor de tela no Início e Boas-vindas.
- Precisão da partida salva após a análise. Política de privacidade, LICENSE (GPL-3) e README.
- Build: sem chave fixa o APK sai como pré-lançamento (não oferecido na atualização); com chave, também gera o AAB da Play Store.

## Bateria de testes ECC (2026-12-05) · 459 testes + E2E, correções
- Agentes ECC: e2e-runner (8 cenários no navegador, `npm run e2e`), tdd-guide (cobertura 97,7%), typescript-reviewer, security-reviewer, a11y-architect (axe em 10 telas × 5 temas).
- Corrigido: "Próxima lição" não reiniciava; Início não via lições concluídas; desafio do dia repetido dava rating de novo; atalho da URL reabria lição/puzzle; interruptores sem nome para leitor de tela; "Baixar" calava o aviso; fala do professor; banco local travado após erro em modo privado.
- Atualização mais segura: só aceita arquivos dos releases deste app, confere o hash dos puzzles, limita tamanho e recusa arquivo com qualquer item ruim.
- Backup agora leva também rating de puzzles, lições e preferências.
- Botões de tema/filtro com 44px e telas sem rolagem lateral com texto em 200%.

## C2 (2026-12-05) · Atualização automática
- O app procura versão nova sozinho (a cada 12 h) e avisa com as novidades; "Baixar e instalar" abre o APK no navegador.
- Puzzles novos chegam sem reinstalar: baixados, conferidos e guardados no aparelho.
- Perfil → "Atualização": versão instalada e botão "Procurar atualização".

## C1 (2026-12-05) · Temas de cores
- Perfil → "Cores do app": Escuro, Claro, Madeira, Azul e Alto contraste; trocam o app e as casas do tabuleiro na hora.
- Escolha salva no aparelho; barra do sistema acompanha o tema.
- Teste automático de contraste (WCAG AA) para textos, botões, foco e selos de lance de cada tema.

## Fase A + Fase B (2026-12-05) · App completo: professor Mestre Bispo, treino, Chess.com e assinatura
- Back-end (A2–A9): análise com win% e precisão; professor offline socrático; progresso em IndexedDB com repetição espaçada;
  puzzles do Lichess (CC0) e trilha de lições; bot humano Maia (ONNX); Chess.com (API pública, Fair Play);
  servidor do professor IA (Cloudflare Worker, cotas, Play Integrity) e assinatura Google Play verificada no servidor.
- Front-end (B1–B7): wireframes, design system, mascote Mestre Bispo; telas Boas-vindas (teste de nível), Início (aula do dia,
  desafio do dia), Jogar, Análise com o professor, Treinar (puzzles, meus erros, lições), Chess.com (navegador interno com guias), Perfil.
- Atalhos entre telas (`#/train?aba=…`, `#/play?nivel=N`), vez de jogar no tabuleiro, URL do servidor única (`VITE_COACH_URL`).
- Revisão de acessibilidade, teste de ponta a ponta no navegador e prints da Play Store em `docs/store/`.

## Etapa 1 (2026-12-05) · Jogar contra o computador + primeiro APK
- Tabuleiro (chessground) com regras do chess.js; promoção automática para dama.
- Stockfish 19 lite (WASM, single-thread) em Web Worker; 5 níveis, barra de avaliação, dica com seta, desfazer.
- App Android via Capacitor 7 (Android 6.0+), APK compilado no GitHub Actions e publicado em Releases.
- Núcleo `src/chess/` feito pelo agente chess-engine-dev, com 18 testes.

## Etapa 0 (2026-12-05) · Estrutura e equipe de agentes
- CLAUDE.md com o plano e o fluxo de delegação.
- 8 agentes do ECC (everything-claude-code, MIT) + 2 do projeto: chess-engine-dev e lesson-author.
