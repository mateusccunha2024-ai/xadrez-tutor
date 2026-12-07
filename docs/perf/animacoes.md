# Desempenho das animações

Gerado por `npm run perf:anim` em 2026-12-07. Pixel 5 simulado, Chromium sem GPU.

## CPU 4x

- Início parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)
- Jogar parado: 0 layouts/s, 1 estilos/s (ficou quieta em ~1.0 s)
- Treinar parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~2.0 s)
- Ranking parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)
- Perfil parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)

| Cena | fps | p95 (ms) | travados % | tarefas longas | layouts extras | estilos extras |
|---|---|---|---|---|---|---|
| Lance | 60 | 17 | 0 | 0 | 0 | 12 |
| Captura | 58 | 17 | 1 | 1 | 0 | 7 |
| Xeque | 59 | 17 | 0 | 0 | 0 | 9 |
| Promoção | 59 | 17 | 0 | 0 | 0 | 12 |
| Xeque-mate | 58 | 17 | 1 | 0 | 0 | 5 |
| Puzzle resolvido | 60 | 17 | 0 | 0 | 0 | 8 |
| Moedas voando | 60 | 17 | 0 | 0 | 0 | 10 |
| Avisos (toque numa peça) | 59 | 17 | 1 | 1 | 0 | 8 |
| Subiu de nível | 60 | 17 | 0 | 0 | 0 | 7 |
| Baú | 60 | 17 | 0 | 0 | 0 | 7 |
| VS | 60 | 17 | 0 | 0 | 0 | 11 |
| Resultado | 60 | 17 | 0 | 0 | 0 | 7 |
| Promoção de liga | 60 | 17 | 0 | 0 | 0 | 10 |
| Conquista | 60 | 17 | 0 | 0 | 0 | 6 |
| Confete | 59 | 17 | 0 | 0 | 0 | 9 |

Vazamentos depois de tudo: 0 overlays, 0 animações finitas rodando, 22 infinitas (m2-respira, m2-pensa, m2-ponto, m2-treme, m2-escorre, dot, cine-pendurada, xt-skel).

## CPU 6x

- Início parado: 0 layouts/s, 1 estilos/s (ficou quieta em ~1.0 s)
- Jogar parado: 0 layouts/s, 2 estilos/s (ficou quieta em ~1.0 s)
- Treinar parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~2.0 s)
- Ranking parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)
- Perfil parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)

| Cena | fps | p95 (ms) | travados % | tarefas longas | layouts extras | estilos extras |
|---|---|---|---|---|---|---|
| Lance | 59 | 17 | 0 | 0 | 0 | 10 |
| Captura | 55 | 33 | 1 | 1 | 0 | 5 |
| Xeque | 58 | 17 | 0 | 0 | 0 | 10 |
| Promoção | 58 | 17 | 1 | 1 | 0 | 9 |
| Xeque-mate | 55 | 33 | 1 | 2 | 0 | 0 |
| Puzzle resolvido | 60 | 17 | 0 | 0 | 0 | 8 |
| Moedas voando | 56 | 17 | 1 | 1 | 0 | 15 |
| Avisos (toque numa peça) | 56 | 17 | 1 | 1 | 0 | 5 |
| Subiu de nível | 59 | 17 | 0 | 0 | 0 | 6 |
| Baú | 60 | 17 | 0 | 0 | 0 | 8 |
| VS | 59 | 17 | 0 | 0 | 0 | 13 |
| Resultado | 60 | 17 | 0 | 0 | 0 | 11 |
| Promoção de liga | 60 | 17 | 0 | 0 | 0 | 12 |
| Conquista | 59 | 17 | 0 | 0 | 0 | 5 |
| Confete | 59 | 17 | 0 | 0 | 0 | 11 |

Vazamentos depois de tudo: 0 overlays, 0 animações finitas rodando, 22 infinitas (m2-respira, m2-pensa, m2-ponto, m2-treme, m2-escorre, dot, cine-pendurada, xt-skel).
