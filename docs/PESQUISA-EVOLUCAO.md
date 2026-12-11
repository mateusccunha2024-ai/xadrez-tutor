# Pesquisa: o que falta para o Metchess formar bons jogadores (2026-12-11)

Pedido do Mateus: reter mais a atenção, ficar mais bonito e levar qualquer pessoa a jogar bem. Quem tiver talento deve poder ir longe só com o app.

## 1. Pedagogia: o caminho do iniciante ao avançado

### Fontes
- **Método dos Passos** (Rob Brunia e Cor van Wijgerden, Países Baixos). São 6 passos, cada um com temas fixos. Primeiro se aprende o tema (lição curta), depois vêm muitos exercícios. Só se avança quando o passo está dominado.
- **Currículos de federação.** Os níveis de 1 a 6 da FIDE "Chess in Schools" e o currículo da US Chess (níveis Pawn, Knight, Rook e assim por diante). Ordem típica: movimento → mates básicos → táticas → finais de peão → princípios de abertura → planos.
- **Finais.** Dvoretsky, *Endgame Manual*. Jeremy Silman, *Complete Endgame Course*, organizado por rating: o que cada nível precisa saber.
- **Estruturas de peões.** Mauricio Flores Rios, *Chess Structures*. Hans Kmoch, *Pawn Power in Chess*.
- **Cálculo.** Kotov, *Pense como um Grande Mestre* (árvore de variantes). Lances candidatos e "xeques, capturas, ameaças" (CCT, de "checks, captures, threats"), usados por treinadores como Dan Heisman.
- **Prática deliberada.** Ericsson, 1993. Gobet e Charness: a habilidade no xadrez vem de reconhecer padrões (*chunks*) e de muito estudo com feedback.
- **Análise das próprias partidas.** Recomendação constante de treinadores. Botvinnik publicava as análises das próprias partidas.

### O que o app já tem
Escola com trilhas e Método dos Passos, cálculo, visão do tabuleiro, finais contra o motor (Lucena, Philidor, oposição, quadrado), aberturas, puzzles por tema, corrida, revisão dos seus erros e análise pós-partida.

### O que falta na trilha de Lições (feito nesta rodada)
| Tema | Por quê | Fonte |
|---|---|---|
| Finais de rei e peão avançados: oposição distante, triangulação, peão passado afastado, rei ativo | Base de todo final; aparece do Passo 3 em diante | Dvoretsky; Silman |
| Philidor e torre atrás do peão passado (regra de Tarrasch) | São os finais de torre mais comuns | Dvoretsky |
| Estruturas de peões: isolado, dobrados, passado, cadeia, maioria | Dão o plano do meio-jogo | Flores Rios; Kmoch |
| Cálculo: xeques, capturas e ameaças; lance intermediário; mate em 2 | Ensina a pensar antes de jogar | Kotov; Heisman |
| Planos de meio-jogo: coluna aberta, posto avançado, torre na 7ª, bispo ruim | Ligam a abertura ao final | Nimzowitsch, *Meu Sistema* |
| Repertório: mais aberturas com plano | Quem estuda precisa de um repertório pequeno e coerente | Currículos de federação |

## 2. Retenção: o que outros fazem

| App | Mecanismo | No Metchess |
|---|---|---|
| Duolingo | Trilha com unidades, revisão espaçada, meta diária, ligas | Há trilha, meta, revisão e sequência. Não há ligas, de propósito (público menor de idade, sem comparação pública) |
| Lichess | Puzzle Storm e Streak, treinador de coordenadas, estudos, "Aprenda xadrez" | Há Corrida, Visão e Escola |
| Chess.com | Lições com vídeo, revisão da partida com "lance-chave", conquistas | Há análise e revisão. Lições curtas no lugar de vídeo |
| Chessable | Repetição espaçada de linhas de abertura (MoveTrainer) | A Escola repete as linhas |

Conclusão: a retenção já está bem coberta (ciclos 1 a 11 em `PROGRESSAO.md`). O que mais segura o aluno agora é **sentir que está ficando melhor**, ou seja, conteúdo de qualidade e progressão clara do iniciante ao avançado. Esta rodada foca nisso, sem pressão, sem culpa e sem sorteio ligado a dinheiro.

## 3. Visual
O Designer acabou de fazer os ciclos MDB 4 a 18: microanimações por estilo, estados vazios, lobby e bots. Para não desfazer esse trabalho, aqui só entram:
- Um selo de nível por módulo na trilha (Iniciante, Intermediário, Avançado), para o aluno ver onde está no caminho.
- Animações só onde já existe o padrão do app, respeitando `prefers-reduced-motion`.

## 4. Validação das lições
Toda posição é conferida em duas etapas:
1. `chess.js`: a posição é legal e os lances esperados também (teste automático em `lessons.test.ts`).
2. Stockfish 19 (lite, 1,5 s com MultiPV 4): o lance esperado é o melhor, ou está entre os melhores com o mesmo plano. Quando dois lances valem a mesma coisa, os dois são aceitos.

## 5. Feito nesta rodada (branch `evolucao`)
A trilha de Lições foi de 10 módulos e 26 lições para 15 módulos e 47 lições. Os novos: Erros comuns na abertura (Iniciante), Finais de rei e peão II, Estruturas de peões, Cálculo e Planos de meio-jogo (Avançado). Também entraram Philidor, mate árabe, mate de Anastácia e 4 aberturas.

**Próximos passos sugeridos:** lance intermediário e desvio no Cálculo; posto avançado e bispo bom ou ruim nos Planos; triangulação e oposição distante (precisam de posições de livro conferidas com tablebase); maioria de peões.
