# Pré-lance (premove)

Comportamento reproduzido a partir de fontes públicas (consulta em dez/2026), sem copiar código nem arte:
- [Central de ajuda](https://support.chess.com/en/articles/8562432-what-are-pre-moves-and-how-do-they-work)
- [Glossário](https://www.chess.com/terms/premove-chess)

## O que as fontes dizem
| Tema | Chess.com | Metchess |
|---|---|---|
| Fila | ajuda: até 5; glossário: sem limite | até 40 (`MAX_FILA`): dá para montar uma partida inteira |
| Ilegal na hora | cancelado sozinho | cancela ele e o resto da fila; exceção: lance que esbarra em peça minha (casa de destino ocupada, ou roque com peças no caminho) espera ela sair e deixa passar o lance seguinte |
| Cancelar | clique direito (tudo) ou toque na peça pré-movida | clique direito, casa vazia ou toque fora do tabuleiro (tocar na peça seleciona para encadear) |
| Destaque | casa vermelha | origem e destino em vermelho + peça na posição prevista |
| Relógio | cada pré-lance custa 0,1 s | custo real menos a compensação de rede; no máximo 0,1 s |
| Ajustes | "Enable Premoves" | Configurações → Estilo de jogo: "Pré-lance" e "Promover sempre para dama" |

As duas páginas não falam de promoção, roque nem en passant. No Metchess: roque e en passant podem ser
preparados; a promoção do pré-lance é dama (ou a peça escolhida, com a opção desligada).
Não há "confirmar pré-lance" nas fontes, então não existe aqui.

## Onde vale
Partidas online, contra bots e no bot de espera. Nunca na análise, na revisão nem nos puzzles.

## Relógio no online
O pré-lance sai assim que o lance do adversário chega. A mensagem leva `pre: true`; se o servidor a recebe
dentro de uma ida e volta (2 × compensação + 100 ms), desconta no máximo 100 ms (`PRELANCE_MS`).
Como a marca vem do app, essa janela limita o ganho de quem mentir a no máximo 300 ms por lance.

## Código
`src/ui/premoveQueue.ts` (lógica e testes), `src/ui/Board.tsx`, `server/src/online/game-core.ts`.
