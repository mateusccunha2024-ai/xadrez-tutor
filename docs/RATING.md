# Rating do Metchess (Glicko, como o Chess.com)

As mecânicas foram reproduzidas a partir da **ideia** descrita em fontes públicas. Não há código nem texto copiado do Chess.com.

## Fontes
- Central de ajuda do Chess.com, "How do ratings work on Chess.com?": https://support.chess.com/en/articles/8566476-how-do-ratings-work-on-chess-com
- Mark Glickman, "The Glicko System" (artigo original): http://www.glicko.net/glicko/glicko.pdf
- Resumo do Glicko na Wikipédia (fórmulas e o exemplo do c): https://en.wikipedia.org/wiki/Glicko_rating_system
- Artigo do Chess.com "Chess Ratings - How They Work" (RD como faixa de confiança): https://www.chess.com/article/view/chess-ratings---how-they-work

## O que o Chess.com diz e o que fizemos

| Mecânica | Chess.com (fonte pública) | Metchess |
|---|---|---|
| Sistema | Diz usar "Glicko", com rating + RD (desvio). Não cita Glicko-2. | **Glicko-1** (`server/src/online/glicko.ts`). Antes era Glicko-2. |
| Ganho/perda | Depende da diferença de rating e da confiança (RD). | Fórmulas do artigo, com cada partida como um período de avaliação (o rating muda logo após cada jogo). |
| RD com o tempo | O RD sobe depois de um tempo sem jogar, e a próxima partida mexe mais no rating. | `RD' = min(350, √(RD² + c²·t))`. O c vem do exemplo do artigo: RD 50 volta a 350 em 100 períodos, c ≈ 34,6. O Chess.com não publica o c dele; o período aqui é **1 semana**. Em ~2 meses parado, o rating volta a ser provisório. |
| RD inicial / mínimo | Não publicados. | Inicial **350** (máximo do artigo), mínimo **30**. |
| Por ritmo | Ratings separados por ritmo. O Live e o Diário não se misturam. | Bullet, Blitz, Rápida e Diária, cada um com rating, RD, recorde e histórico próprios. |
| Provisório | Não há período formal: as primeiras partidas mexem muito porque a confiança é baixa. | O RD alto já faz as primeiras partidas mexerem muito. O app mostra **"?"** ao lado do rating enquanto RD > 110 (o mesmo corte que o Lichess usa). |
| Rating inicial | Vem do nível escolhido ao criar a conta, ou do ritmo mais parecido que a pessoa já joga. | **100** em todos os ritmos, com RD 350 (decisão do Mateus), então sobe rápido. |
| Piso | Não citado. | Nunca abaixo de **100**. |
| Puzzles | Rating de puzzles separado (não está no artigo de ajuda). | Rating de puzzles no aparelho, agora também com **Glicko** (`src/progress/glicko.ts`). Os puzzles valem como RD 75. |
| Não vale rating | Partidas abortadas, partidas casuais e Diária encerrada por tempo/desistência antes do 4º lance das brancas. | Abortada (abandono antes do 2º lance), amistosa, desafio curto, bot de espera (é local, fora do servidor) e inatividade antes da resposta (empate sem rating). |
| Exibição | Previsão de ganho/perda antes da partida, gráfico e melhor rating. | "Vitória +X · Empate Y · Derrota −Z" na tela de "VS" de partida valendo; gráfico das últimas 60 partidas por ritmo e recorde no menu de ratings. |

## Testes
- `server/test/online-core.test.ts`: o exemplo numérico do artigo (1500/200 contra 1400/30 V, 1550/100 D, 1700/300 D → **1464 / 151,4**), o c ≈ 34,6, o piso e o RD mínimo.
- `src/progress/glicko.test.ts`: a conta do app é igual à do servidor; os puzzles antigos mantêm o rating.

## Migração (sem perder nada)
- O rating e o RD de cada ritmo continuam como estão. O RD do Glicko-2 está na mesma escala, então não há conversão nem gravação extra.
- A cópia do rating único de antes do rating por ritmo continua em `ratingAntigo`.
- Campos novos em cada ritmo, gravados só junto com a próxima partida: `em` (data da última partida), `melhor` e `serie`.
- Puzzles: quem não tinha RD ganha 350 (menos de 10 puzzles), 150 (10 a 29) ou 80 (30 ou mais). O rating fica igual.
- APKs antigos: `/online/me` segue mandando `rating` (= Blitz) e `rd`. Os campos novos (`rds`, `melhores`, `series`, `previsao`, `provisorio`) são opcionais.

## Reiniciar ratings (ADM, não executado)
Fica em ADM → Ações em massa → "Reiniciar ratings de todos". Para rodar:
1. Gerar um código.
2. Digitar REINICIAR RATINGS.
3. Confirmar no diálogo.

Cada conta guarda uma cópia antes (`ratingResets`, as 3 últimas). "Desfazer", com o mesmo código, devolve tudo. A ação fica registrada na Auditoria.
