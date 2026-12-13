# Estratégia: progressão e reorganização da Escola (2026-12-12)

Pedido do Mateus: melhorar a progressão e organizar as sessões de aprendizado num layout mais intuitivo e fácil. **Só estratégia: nada é implementado antes da aprovação dele.**

## 1. Diagnóstico (telas reais da `main`)

1. **Escolha demais na entrada.** A aba Treinar tem 11 abas: Escola, Puzzles, Corrida, Meus erros, Domínio, Lições, Visão, Finais, Aberturas, Erros viram puzzles e Parecidos. A Escola tem mais 7 subtelas: Escola, Biblioteca, Currículo até mestre, Método, Finais, Cálculo e Álbum. Quem chega não sabe por onde começar.
2. **Quatro caminhos de estudo que se sobrepõem.** A aba Lições tem 15 módulos e níveis. A Biblioteca da Escola tem trilhas de linhas. O Currículo vai "até mestre". O Método segue o Método dos Passos. Os mesmos temas (finais, aberturas, mates) aparecem em 2 ou 3 lugares, com progresso separado.
3. **Finais, Cálculo e Aberturas aparecem duas vezes**, como aba do Treinar e como subtela da Escola.
4. **O Início da Escola cansa.** Os ciclos de retenção deixaram uns 15 cartões empilhados: conquistas, rapidinha, revisar, estilo, motivo, resumo, foco, meta, flash, lembra a ideia, evolução, caderno, calendário e outros. Cada um é bom sozinho; juntos, a tela vira uma rolagem sem foco.
5. **Progresso espalhado.** XP e combo na Jornada, selos por trilha, estrelas por lição, "Seu nível" só na aba Lições e níveis próprios no Currículo. Não existe uma resposta única para "em que nível estou?".
6. **A próxima lição exige procurar.** Ela não aparece em um toque a partir da tela inicial do app.

## 2. Ideias novas de progressão (que ainda não existem)

Todas saudáveis para 13+: sem culpa, sem pressão, sem prêmio pago e sem comparação pública.

1. **Um caminho só, com faixas.** Junta Lições, Currículo e Método num mapa único. As faixas, como nas artes marciais, são: Branca → Amarela → Laranja → Verde → Azul → Roxa → Marrom → Preta (≈ do iniciante ao nível de clube forte). A faixa é **o** "Seu nível" do app inteiro.
2. **Exame de faixa.** Para trocar de faixa, o aluno faz uma prova curta: 6 a 8 posições dos temas daquela faixa. Pode refazer quantas vezes quiser e não perde nada se errar; o app só mostra o que revisar.
3. **Unidade com 3 passos fixos:** Aprender (lição curta) → Praticar (exercícios) → Usar (uma partida ou posição contra o bot com aquele tema). Fecha o ciclo "estudo → jogo", que hoje não existe.
4. **Domínio que esfria.** Cada tema mostra 3 estados: novo, aprendido e firme. "Firme" exige revisar o tema depois de alguns dias. Quando passa muito tempo, o tema volta para "aprendido" e o app diz "vale revisar". Não tira nada; só mostra o que a memória precisa (repetição espaçada).
5. **Plano da sessão de 10 minutos.** Um botão monta a sessão: 1 revisão, 1 lição nova e 1 desafio. Mostra "3 de 3" e encerra com um resumo. Tem fim claro, sem rolagem infinita.
6. **Caminho por objetivo.** No começo e a qualquer momento, o aluno escolhe: "Quero ganhar dos amigos", "Quero jogar torneio" ou "Quero entender aberturas". O mapa destaca as unidades mais úteis para esse objetivo, sem esconder as outras.
7. **Mapa de temas.** Um quadro com todos os temas (táticas, finais, estruturas, aberturas) e a cor de cada um: novo, aprendido ou firme. O aluno vê o próprio conhecimento crescer.
8. **Diploma da faixa.** Um cartão bonito para compartilhar, com a faixa, a data e os temas dominados. Usa o compartilhamento que já existe e não mostra dados pessoais.

## 3. Nova arquitetura de navegação

**Princípio:** um lugar para estudar (Escola), um para treinar solto (Treinar) e um botão "Continuar" que sempre leva ao próximo passo.

### Tela inicial do app (já nova, 9b4df15)
```
[ Continuar: Faixa Amarela · Unidade 3 · Garfo ▶ ]   ← 1 toque
[ Sessão de 10 min ]   [ Jogar ]
```

### Escola: 3 abas (no lugar de 7 subtelas)
```
ESCOLA   [Caminho] [Temas] [Meu progresso]
```

**Caminho** (abre aqui):
```
Faixa Amarela  ●●●○○  3 de 5 unidades  · Exame liberado na unidade 5
┌ Unidade 3: Garfo ─────────────┐
│ ✓ Aprender  ● Praticar  ○ Usar │   [Continuar ▶]
└───────────────────────────────┘
  Unidade 4: Cravada        (próxima)
  Unidade 5: Espeto         (bloqueio leve: "faça a 4 antes")
  ── Faixa Laranja ── (prévia das unidades, sem cadeado frio)
```

**Temas** (o que hoje está em Biblioteca, Finais, Cálculo e Aberturas):
```
Buscar tema…
[Táticas] [Mates] [Finais] [Aberturas] [Estruturas] [Cálculo]
  Garfo        firme     ▶
  Cravada      aprendido ▶ (vale revisar)
  Philidor     novo      ▶
```
Estudo livre, fora da ordem do caminho. O progresso é o mesmo do Caminho.

**Meu progresso** (junta os cartões que hoje enchem o Início):
```
Faixa Amarela · Mapa de temas (quadro colorido)
Meta da semana · Calendário · Caderno · Álbum · Estilo e motivo
```
São os cartões que já existem, agrupados em seções que abrem e fecham. O Início deixa de ter 15 cartões.

### Treinar (de 11 para 5 abas)
`Puzzles` · `Corrida` · `Meus erros` (junta Meus erros, Erros viram puzzles e Parecidos) · `Visão` · `Domínio`.
Finais, Aberturas e Lições passam para a Escola, em Temas e Caminho.

## 4. Etapas de implementação (maior ganho primeiro)

| # | Etapa | Ganho | O que medir (Retenção no ADM) |
|---|---|---|---|
| 1 | Botão **Continuar** na tela inicial, que leva à próxima lição | Tira a busca; maior efeito na volta diária | % de sessões que começam por ele; D1 e D7 |
| 2 | Escola com 3 abas (Caminho, Temas, Meu progresso), com os cartões do Início levados para Meu progresso | Fim da rolagem confusa | Tempo até a 1ª lição; lições por ativo |
| 3 | **Faixas** como nível único (mapear os 15 módulos e o Currículo nas faixas) | Uma resposta para "em que nível estou?" | Lições por semana; % que passa de faixa |
| 4 | Unidade com Aprender → Praticar → Usar | Liga estudo e jogo | % de unidades com o passo "Usar" feito; partidas por ativo |
| 5 | Treinar com 5 abas (juntar os erros; Finais e Aberturas na Escola) | Menos escolhas | Uso de cada aba antes e depois |
| 6 | Sessão de 10 minutos | Hábito com fim claro | Sessões completas por semana |
| 7 | Domínio que esfria e mapa de temas | Revisão no momento certo | Revisões por ativo; acerto na revisão |
| 8 | Exame de faixa e diploma | Marco forte de progresso | Tentativas e aprovação no exame; compartilhamentos |
| 9 | Caminho por objetivo | Personalização | % que escolhe objetivo; D30 por objetivo |

**Status (2026-12-12):** as 9 etapas foram implementadas na branch `estrategia-escola`, um commit por etapa. Diferenças em relação ao plano:
- O Treinar ficou com 6 abas: a Escola continua como 1ª aba, mais as 5 do plano.
- Lições, Aberturas e "Finais x motor" passaram para Escola › Temas. Os links antigos (`aba=licoes`, `finais`, `aberturas`, `seuserros`, `parecidas`) continuam funcionando.
- Nada foi migrado nem apagado. As faixas vêm dos níveis que já existem e o domínio vem das lições já feitas: quem não tem data entra como "aprendido".

**Regras para todas as etapas:**
- Uma etapa por branch, com `npm test` e `npm run build` passando.
- O progresso atual é migrado, nunca apagado: as estrelas, lições e selos de hoje viram unidades e faixas já cumpridas.
- Nenhum mecanismo novo de pressão. Bloqueios são leves: sempre dá para abrir uma unidade fora da ordem pela aba Temas.
