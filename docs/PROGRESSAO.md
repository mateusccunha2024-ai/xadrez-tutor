# Fase P — Progressão constante, plano em etapas (2026-12-11)

Objetivo: fazer o aluno voltar todo dia porque **sente que está melhorando**, usando o que a ciência de motivação e hábito sabe que funciona (metas curtas, feedback imediato, progresso visível, maestria, autonomia, conexão com amigos), **sem padrões manipuladores**. Parte do que a Fase M (`docs/FASE_M.md`) já entregou.

## Regras que nunca mudam (público 13+)
- Nada de sorteio ou loot box ligado a dinheiro real. Surpresas só com moedas do jogo e itens cosméticos, sem compra, com as chances à mostra.
- Nada de notificação de culpa ou pressão ("você vai perder tudo"), contagem regressiva ou urgência falsa.
- Nada de punição por pausa: selo, nível e estrelas nunca caem. A sequência já tem congelamento.
- Nada de rolagem infinita: toda sessão tem um fim claro ("aula de hoje concluída").
- Limites saudáveis: teto diário de XP (`TETO_XP_DIA`), aviso de tilt (`src/progress/tilt.ts`) e aviso de pausa por tempo de uso (Etapa P2).

## O que já existe
XP e nível do jogador com combo (`src/progress/jornada.ts`), missões e baú diário (servidor), sequência com congelamento, títulos, Liga de Bots, moedas e loja, revisão espaçada no Método (`srs.ts`), currículo de 8 níveis com provas, aviso de tilt.

## Etapas
Cada etapa é pequena, entregável e testável: lógica pura em `src/progress/` com teste, depois a tela. Um commit por etapa.

| # | Etapa | Mecanismo (por que funciona) | Pronto quando |
|---|---|---|---|
| P1 | **Mais lições + selos de maestria por trilha** ✅ | Progresso visível e meta curta ("falta 1 lição para Prata"); efeito de quase-lá; XP imediato ao concluir | 10 lições novas, selos Bronze/Prata/Ouro na Biblioteca e no Início, XP na Biblioteca |
| P2 | **Pausa saudável** ✅ | Autocontrole: depois de ~40 min seguidos, o Clever Hans sugere uma pausa (dispensável, sem bloquear) | `pausa.ts` puro + aviso; nunca durante partida online |
| P3 | **Aula de hoje com fim claro** ✅ | Meta diária curta (3 itens, ~10 min) e tela "aula concluída" com resumo do que aprendeu | Tela de encerramento; sem "mais um" infinito |
| P4 | **Revisão espaçada dos seus erros** ✅ | Os erros das lições e partidas voltam em 1, 3 e 7 dias; acertar "cura" o erro | Fila de erros com teste; contador "erros curados" |
| P5 | **Surpresa leve (baú de estudo)** ✅ | Recompensa variável leve: ao fechar a aula de hoje, um baú com moedas do jogo ou item cosmético. Sem compra, sem chance paga | Tabela de prêmios fixa e testada; chances à mostra |
| P6 | **Coleção de aberturas** ✅ | Completar um álbum: cada lição de abertura concluída vira uma carta; trilha completa revela a carta rara | Álbum no Perfil com 3 raridades |
| P7 | **Marcos com amigos** ✅ | Conexão social positiva: "Ana ganhou o selo Ouro em Gambitos" e reação com figurinha; sem ranking de culpa | Feed de marcos opt-in, só amigos |
| P8 | **Desafios de domínio** ✅ | Maestria: refazer uma trilha em modo "sem ajuda" para o selo Diamante | Selo Diamante e modo sem seta |
| P9 | **Painel de evolução** ✅ | Competência percebida: gráfico mensal de estrelas, selos e rating, com frase do professor | Tela "Minha evolução" |
| P10 | **Medir e ajustar** ✅ | Retenção D1/D7/D30 por mecanismo no ADM (D1 de métricas já ligado); manter só o que ajuda a aprender | Tela no ADM com antes/depois |

## P1 — entregue
- 10 lições novas na Biblioteca: Profilaxia, A cravada, Troque a peça certa, Controle o centro à distância, Centro grande, Armadilha de Lasker, Armadilha Siberiana, Armadilha de Kieninger, Contragambito Falkbeer, Contragambito Albin. Linhas conferidas por chess.js no teste.
- `src/progress/maestria.ts`: selo por trilha (Bronze = metade concluída, Prata = todas, Ouro = todas com 3 estrelas), progresso até o próximo selo e frase da meta.
- Biblioteca: selo e barra "rumo ao próximo selo" em cada trilha. Início: selo e meta em cada tile.
- Fim da prática: XP na hora (lição nova 30, repetição 6), +5 de lição perfeita na 1ª vez com 3 estrelas (limitado pelo servidor), frase da próxima meta e aviso de selo conquistado.
