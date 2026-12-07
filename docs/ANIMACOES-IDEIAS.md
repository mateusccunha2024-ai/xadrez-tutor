# 35 ideias de animação para o Metchess

Mesma linguagem do Cinema do tabuleiro, que segue as duas referências: luz fria sobre fundo escuro, órbitas e linhas finas, ondas concêntricas, legendas técnicas, objetos que se desfazem em fios com ponta em brasa e se remontam, e câmera que enquadra o momento.
Regras para todas: só `transform`/`opacity`, sempre puláveis, desligadas com "Animações" ou "reduzir movimento", e medidas em `npm run perf:anim` antes de entrar.
Esforço: **P** = pequeno (CSS + poucas linhas), **M** = médio (componente novo), **G** = grande (fluxo ou dados novos).

## No tabuleiro (jogo e análise)
1. **Ameaça visível** (M) ✅ feita: ao tocar numa peça, linhas finas de luz mostram as casas que ela ataca, como as órbitas da referência. Some quando você solta a peça.
2. **Garfo em câmera lenta** (M): quando um garfo aparece, dois raios saem da peça para os alvos e a câmera recua um pouco para mostrar os dois.
3. **Cravada com corrente** (M): uma linha tensa liga o atacante, a peça cravada e o rei, e vibra quando você tenta mexer a peça cravada.
4. **Roque com troca de lugares** (P): rei e torre fazem um arco curto, cruzam-se e pousam juntos, com uma onda dupla.
5. **En passant explicado** (P): um fantasma do peão aparece na casa "pulada" e é desfeito em fios, mostrando por que a captura vale.
6. **Peça pendurada** (P) ✅ feita: peça sem defesa ganha um brilho vermelho bem fraco que pulsa devagar (só no modo aprendizado).
7. **Lance brilhante** (M): ao achar um lance "!!", o tabuleiro escurece meio segundo e a peça sobe com uma órbita dourada antes de pousar.
8. **Erro grave com rebobinar** (M): no "Tentar de novo" da análise, o lance volta com efeito de fita rebobinando (rastro invertido).
9. **Barra de avaliação viva** (P): a barra se enche como líquido com uma onda na superfície quando a vantagem muda muito.
10. **Relógio no fim do tempo** (P) ✅ feita: com menos de 10 s, o relógio ganha batimento (escala 1 → 1,04) e borda vermelha que respira.
11. **Mate em N** (M): nos puzzles "mate em 2/3", contador de lances em cápsula que se esvazia a cada lance certo.
12. **Afogamento e empate** (P): no afogamento, o rei fica cercado por um anel cinza que se fecha devagar, em vez do mate dramático.
13. **Abertura reconhecida** (P): quando a partida entra numa abertura conhecida, o nome aparece como legenda técnica com linha fina saindo do último lance.

## Puzzles e treino
14. **Puzzle resolvido** (P) ✅ feita: a peça do lance final se desfaz em fios e eles se remontam formando um ✓ no centro do tabuleiro.
15. **Corrida de puzzles** (M): o cronômetro é uma órbita que se fecha em volta do tabuleiro; cada acerto devolve um pedaço do anel com brilho.
16. **Sobrevivência** (P): as 3 vidas são peões; perder uma faz o peão rachar e se desfazer em fios.
17. **Visão do tabuleiro** (P): a casa certa acende com uma onda; a errada treme e mostra por meio segundo onde era a certa.
18. **Erro que virou acerto** (M): na revisão espaçada, o card antigo vira (flip 3D) e mostra "agora você acerta", com o mesmo lance em verde.
19. **Mapa de domínio** (P): ao subir um tema para "Dominado", a barra completa explode em faíscas finas e o selo cai com impacto.

## Lições e professor
20. **Professor que aponta** (M): o mascote estica uma linha fina até a casa de que está falando, como uma legenda técnica.
21. **Lição que se monta** (M): no começo de cada lição, as peças da posição entram voando de fora e pousam em sequência (da maior para a menor).
22. **Ideia-chave** (P): frases importantes da lição se revelam com uma faixa de luz passando por elas.
23. **Mapa da trilha** (M): ao concluir uma lição, um caminho de luz corre até a próxima e ela "acorda" com uma onda.
24. **Pergunta do professor** (P): as opções de resposta entram uma a uma; a certa vira verde com uma órbita, as outras se apagam.

## Início, hábito e recompensas
25. **Sequência de dias** (P) ✅ feita: a chama cresce com fios em brasa subindo; no dia salvo pelo congelamento, a chama congela com cristais.
26. **Meta do dia** (P): o anel de minutos fecha com um flash circular e uma onda que atravessa o cartão.
27. **Baú pela fechadura** (M): antes de abrir, a câmera aproxima da fechadura e ela gira; depois vem a abertura atual.
28. **Moedas que voam com rastro** (P) ✅ feita: o "+N" atual ganha rastro de luz fino até o contador, e o contador "engole" com um pulso.
29. **Tabuleiro desbloqueado** (M): o tabuleiro novo se monta casa por casa a partir do centro (onda de virada), como a remontagem da referência.
30. **Conquista rara** (P): conquistas raras ganham o brilho holográfico (faixa de luz diagonal) que a promoção de liga já usa.

## Navegação e telas
31. **Troca de aba com continuidade** (M): o ícone da aba tocada cresce e vira o título da tela nova (transição de elemento compartilhado).
32. **Puxar para atualizar** (P): no Ranking e em Amigos, puxar a tela faz um peão girar e "pular" para a casa seguinte enquanto carrega.
33. **Esqueleto com luz fria** (P): os carregamentos usam a mesma faixa de luz azul do cinema, para tudo parecer da mesma família.
34. **Abertura do app** (M): o logo se forma a partir de fios que convergem (como a promoção) e se desfaz no tabuleiro do Início.
35. **Fim de partida online** (M): antes da faixa VITÓRIA/DERROTA, a câmera recua e mostra a posição final inteira por meio segundo, com a variação de rating subindo como legenda técnica.

## Por onde começar
As 6 de maior efeito por esforço: **1** (ameaça visível), **6** (peça pendurada), **10** (relógio), **14** (puzzle resolvido), **25** (sequência) e **28** (moedas com rastro). Todas são P ou M e reaproveitam peças que já existem em `src/ui/cinema.css` e `src/ui/fx/`.
