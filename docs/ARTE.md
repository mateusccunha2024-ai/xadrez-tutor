# Pipeline de arte (nível cinema)

Ferramentas do tópico [canva-alternative](https://github.com/topics/canva-alternative) usadas **só para produzir arte**;
nada delas entra no app, apenas os arquivos exportados (SVG/PNG/WebP).

| Ferramenta | Licença | Uso aqui |
|---|---|---|
| [Doory Offline](https://github.com/abzgif/doory-offline) | Attribution Assurance | Receita do recorte por IA local (U²-Net via ONNX). Só a ideia e o registro do modelo; nenhum código copiado. |
| [OpenDesign](https://github.com/clawnify/OpenDesign) | MIT | Editor Fabric.js para montar cartões, banners da loja e cenas a partir das poses recortadas. |
| [Canvix](https://github.com/mir-ashiq/canvix) | MIT | Editor Konva com remoção de fundo no navegador, para ajustes manuais rápidos. |

Modelo de recorte: U²-Net (Apache-2.0, Xuebin Qin et al.), export ONNX do rembg (MIT).
SHA-256 `8d10d2f3…b491`. Não vai para o repositório.

## Clever Hans

```bash
pip install onnxruntime numpy pillow
scripts/arte/baixar-modelo.sh .cache/arte
python3 scripts/arte/recorte.py .cache/arte/u2net.onnx public/brand/*.webp --saida .cache/arte/recorte
python3 scripts/arte/hans-cine.py .cache/arte/recorte --saida public/brand/cine
```

- `recorte.py`: máscara do U²-Net (320 px) + filtro guiado pela imagem (borda fina do cabelo) + 2 px de recuo
  (tira o brilho escuro que a arte tem em volta do contorno).
- `hans-cine.py`: põe as seis poses no mesmo quadro (a base `clever-hans.webp` entra alinhada como "neutro") e
  grava a luz de contorno (fria à direita, quente à esquerda). Saída: `public/brand/cine/hans-<pose>-{320,640}.webp`.
- No app (`HansSvg.tsx` + `mascot.css`): palco com luz de estúdio, vinheta e aro; o recorte só é cortado na metade
  de baixo do círculo (cabeça e chapéus saem pela borda); as poses ficam empilhadas e trocam com fade sem fantasma;
  feixe de luz na comemoração. Só gradientes parados e `opacity`/`transform` animados (Android antigo).
- Cores do palco por tema: `--hans-fundo-1`, `--hans-fundo-2`, `--hans-luz-fria`, `--hans-luz-quente`, `--hans-aro`.

Os originais em `public/brand/*.webp` ficam como fonte. Para trocar uma pose, edite o original e rode de novo.

## Tabuleiros

```bash
python3 scripts/arte/tabuleiros.py --saida public/boards          # todos
python3 scripts/arte/tabuleiros.py --saida public/boards --so mogno
```

- Texturas procedurais próprias (ruído fractal em numpy, sementes fixas), 1024 px, ~10–60 KB (granito ~215 KB):
  madeira marchetada (`classica`, `madeira`, `nogueira`, `bordo`, `mogno`: cada casa é uma peça com veio, fase e tom
  próprios, casas escuras com o veio girado e junta fina entre as peças) e pedras (`marmore`, `marmore-verde` com veios
  ramificados por ruído de crista, `granito`, `ardosia`, `couro`, `pedra-sabao`).
- Lista em `COM_FOTO` (`src/ui/boards.ts`); o SVG antigo continua como reserva e para as cores de contraste.
- Luz de cena em **todos** os tabuleiros (`--board-luz` em `ui.css`): luz principal no alto à esquerda, vinheta e
  chanfro em cada casa, como camada extra do fundo do `cg-board` (nenhum elemento novo). `html[data-board-luz='off']` desliga.
- Moldura: aro escuro, fio de luz e sombra de contato (`box-shadow` do `.board`).
- Veios das pedras são fracos de propósito: a peça precisa continuar fácil de ler.
