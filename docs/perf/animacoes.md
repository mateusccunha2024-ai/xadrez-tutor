# Desempenho das animações

Gerado por `npm run perf:anim` em 2026-12-07. Pixel 5 simulado, Chromium sem GPU.

## CPU 4x

- Início parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)
- Jogar parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)
- Treinar parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~4.0 s)
- Ranking parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)
- Perfil parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)

| Cena | fps | p95 (ms) | travados % | tarefas longas | layouts extras | estilos extras |
|---|---|---|---|---|---|---|
| Lance | 60 | 17 | 0 | 0 | 0 | 14 |
| Captura | 59 | 17 | 0 | 0 | 0 | 14 |
| Xeque | 60 | 17 | 0 | 0 | 0 | 14 |
| Promoção | 60 | 17 | 0 | 0 | 0 | 14 |
| Xeque-mate | 58 | 17 | 1 | 0 | 0 | 10 |
| Subiu de nível | 60 | 17 | 0 | 0 | 0 | 16 |
| Baú | 60 | 17 | 0 | 0 | 0 | 14 |
| VS | 60 | 17 | 0 | 0 | 0 | 18 |
| Resultado | 60 | 17 | 0 | 0 | 0 | 12 |
| Promoção de liga | 60 | 17 | 0 | 0 | 0 | 14 |
| Conquista | 60 | 17 | 0 | 0 | 0 | 11 |
| Confete | 59 | 17 | 0 | 0 | 0 | 11 |

Vazamentos depois de tudo: 0 overlays, 0 animações finitas rodando, 22 infinitas (m2-respira, m2-pensa, m2-ponto, m2-treme, m2-escorre, dot, xt-xeque, xt-skel).

## CPU 6x

- Início parado: 0 layouts/s, 1 estilos/s (ficou quieta em ~1.0 s)
- Jogar parado: 0 layouts/s, 1 estilos/s (ficou quieta em ~1.0 s)
- Treinar parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~5.0 s)
- Ranking parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)
- Perfil parado: 0 layouts/s, 0 estilos/s (ficou quieta em ~1.0 s)

| Cena | fps | p95 (ms) | travados % | tarefas longas | layouts extras | estilos extras |
|---|---|---|---|---|---|---|
| Lance | 59 | 17 | 0 | 0 | 0 | 13 |
| Captura | 54 | 17 | 1 | 1 | 0 | 7 |
| Xeque | 57 | 17 | 0 | 0 | 0 | 10 |
| Promoção | 58 | 17 | 0 | 0 | 0 | 11 |
| Xeque-mate | 57 | 17 | 1 | 0 | 0 | 6 |
| Subiu de nível | 59 | 17 | 0 | 0 | 0 | 15 |
| Baú | 60 | 17 | 0 | 0 | 0 | 12 |
| VS | 60 | 17 | 0 | 0 | 0 | 12 |
| Resultado | 59 | 17 | 0 | 0 | 0 | 12 |
| Promoção de liga | 60 | 17 | 0 | 0 | 0 | 10 |
| Conquista | 60 | 17 | 0 | 0 | 0 | 13 |
| Confete | 59 | 17 | 0 | 0 | 0 | 10 |

Vazamentos depois de tudo: 0 overlays, 0 animações finitas rodando, 22 infinitas (m2-respira, m2-pensa, m2-ponto, m2-treme, m2-escorre, dot, xt-xeque, xt-skel).
