# Aba Aberturas

## O que já existe
- Escola → Temas → Aberturas: explorador online do Lichess e "Meu repertório" (linhas salvas, repetição espaçada).
- Lições de abertura (m5, m10, m15) e "Finais x motor". Tudo continua como está.

## Falta
Um catálogo completo, offline, com treino de cada linha.

## Dados
`lichess-org/chess-openings` (CC0): 3.865 linhas nomeadas, 149 famílias. `node scripts/aberturas.mjs` gera
`src/content/aberturas/dados.json`: árvore de lances (nó = `[san, filhos, eco?, nome?]`), filhos ordenados pelo nº de
linhas abaixo (o 1º é a linha principal). O arquivo é baixado só ao abrir a aba.

## Interface
Aba "Aberturas" (barra do celular e menu do PC; link na Escola): busca, cor, ECO, família; cartão com
"aprendidas x/y"; dentro da família, tabuleiro, árvore navegável e lista paginada de variantes.

## Treino
- **Aprender:** lance a lance, com seta e nome da variante.
- **Bot perfeito:** joga exatamente a linha; errou, mostra o lance certo e pede de novo. Revisão em 1, 3, 7 e 21 dias.
- **Bot variado:** sorteia as respostas da teoria (mais peso às populares e às ainda não vistas); acabou a árvore,
  o Stockfish segue na força escolhida.
- Progresso em `xt.aberturas` (vai para a conta), domínio por família, XP e missões.

## Etapas
1. Dados e árvore. 2. Aba e navegação. 3. Modos de treino e progresso.
