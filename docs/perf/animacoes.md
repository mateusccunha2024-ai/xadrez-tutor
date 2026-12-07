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
| Lance | 60 | 17 | 0 | 0 | 0 | 7 |
| Captura | 60 | 17 | 0 | 0 | 1 | 9 |
| Xeque | 60 | 17 | 0 | 0 | 0 | 8 |
| Promoção | 60 | 17 | 0 | 0 | 0 | 8 |
| Xeque-mate | 60 | 17 | 0 | 0 | 0 | 10 |
| Puzzle resolvido | 60 | 17 | 0 | 0 | 0 | 5 |
| Moedas voando | 60 | 17 | 0 | 0 | 0 | 9 |
| Avisos (toque numa peça) | 60 | 17 | 0 | 0 | 0 | 7 |
| Subiu de nível | 60 | 17 | 0 | 0 | 0 | 6 |
| Baú | 60 | 17 | 0 | 0 | 0 | 7 |
| VS | 60 | 17 | 0 | 0 | 0 | 9 |
| Resultado | 60 | 17 | 0 | 0 | 0 | 7 |
| Promoção de liga | 60 | 17 | 0 | 0 | 0 | 6 |
| Conquista | 60 | 17 | 0 | 0 | 0 | 5 |
| Confete | 60 | 17 | 0 | 0 | 0 | 7 |

Vazamentos depois de tudo: 0 overlays, 0 animações finitas rodando, 22 infinitas (m2-respira, m2-pensa, m2-ponto, m2-treme, m2-escorre, dot, cine-pendurada, xt-skel).

## CPU 6x

- Início parado: 0 layouts/s, 1 estilos/s (ficou quieta em ~1.0 s)
- Jogar parado: 0 layouts/s, 1 estilos/s (ficou quieta em ~1.0 s)
- Treinar parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~2.0 s)
- Ranking parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)
- Perfil parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)

| Cena | fps | p95 (ms) | travados % | tarefas longas | layouts extras | estilos extras |
|---|---|---|---|---|---|---|
| Lance | 60 | 17 | 0 | 0 | 0 | 11 |
| Captura | 58 | 17 | 0 | 0 | 0 | 8 |
| Xeque | 59 | 17 | 0 | 0 | 0 | 11 |
| Promoção | 59 | 17 | 0 | 0 | 0 | 10 |
| Xeque-mate | 59 | 17 | 1 | 0 | 0 | 10 |
| Puzzle resolvido | 60 | 17 | 0 | 0 | 0 | 8 |
| Moedas voando | 60 | 17 | 0 | 0 | 0 | 11 |
| Avisos (toque numa peça) | 59 | 17 | 1 | 0 | 0 | 7 |
| Subiu de nível | 60 | 17 | 0 | 0 | 0 | 8 |
| Baú | 60 | 17 | 0 | 0 | 0 | 9 |
| VS | 60 | 17 | 0 | 0 | 0 | 12 |
| Resultado | 60 | 17 | 0 | 0 | 0 | 8 |
| Promoção de liga | 60 | 17 | 0 | 0 | 0 | 7 |
| Conquista | 60 | 17 | 0 | 0 | 0 | 6 |
| Confete | 59 | 17 | 0 | 0 | 0 | 9 |

Vazamentos depois de tudo: 0 overlays, 0 animações finitas rodando, 22 infinitas (m2-respira, m2-pensa, m2-ponto, m2-treme, m2-escorre, dot, cine-pendurada, xt-skel).
