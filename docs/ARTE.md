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

## Peças 3D

```bash
python3 scripts/arte/pecas3d.py --saida public/pieces                    # os dois conjuntos (~45 s)
python3 scripts/arte/pecas3d.py --saida public/pieces --so cine-metal --lado 256
```

- Render 3D próprio por ray marching de SDF (numpy): peão, torre, bispo, dama e rei torneados a partir de perfis
  (`PERFIS`), com ameias, corte da mitra, coroa de pontas com pérolas e cruz; cavalo por extrusão de uma silhueta
  própria (`CAVALO`) com borda arredondada, olho e narina.
- Luz: principal quente, contra-luz fria, preenchimento, oclusão de ambiente, reflexo do estúdio (Fresnel; no metal,
  tingido pela cor), sombra de contato e contorno escuro fino para ler em qualquer casa.
- Conjuntos: `cine-marfim` (Marfim e Ébano 3D) e `cine-metal` (Prata e Ouro 3D), grátis. Novo material = nova entrada em `MATERIAIS`.
- Cada arquivo é `.svg` com a imagem WebP dentro, porque o app inteiro (tabuleiro, Coleção, Loja) já espera `.svg`.
- Peças menores são aumentadas (`ESCALA`) para leitura no celular; a escala é uniforme, nada fica deformado.

## Itens e animações

- Loja (`loja.css`, `lj-palco`): cada item num palco com spot e sombra no chão; tabuleiro em perspectiva com a mesma
  luz do jogo; peças maiores sobrepostas; brilho que passa uma vez ao aparecer; elevação ao tocar. Respeita "sem animação".
- Acessórios do Hans com sombra de contato (`drop-shadow` parado no `<svg>`; desligado nas miniaturas).
- Para cartões e banners novos (stories, loja), monte as cenas no OpenDesign (Fabric.js) com as poses de
  `public/brand/cine/` e as texturas de `public/boards/`, e exporte PNG 2x.

## Acessórios, peças em SVG e fundos (estilo limpo, 2026-12-17)
- **Acessórios do Hans** (`src/ui/MascotAcessorios.tsx`): todos no mesmo estilo de ícone plano. Paleta fechada `C` (base, sombra, luz, borda), contorno fino de 1,6, uma camada de sombra e uma de luz, sem degradê e sem `id` de `<defs>` (tem vários Hans na mesma página). Medidas tiradas do recorte do Hans: topo do cabelo y≈36, cabelo x 81..171, olhos em (109,106) e (145,106) nas coordenadas dos acessórios.
- **Molduras** ficam na borda do palco (centro 128,146, raio 110) e são desenhadas antes dos chapéus, que passam por cima. Molduras antigas da História são reencaixadas no palco por escala. O SVG dos acessórios tem `overflow: visible` para a moldura não ser cortada embaixo.
- **Peças em SVG** (`scripts/gen-pieces.mjs`): silhuetas no estilo Staunton com base de dois degraus, colar fino e corpo afunilado; cavalo novo, desenho próprio. Os materiais dos conjuntos não mudaram. Rode `node scripts/gen-pieces.mjs` depois de mexer nas formas (o conjunto pixel não muda).
- **Fundos premium** (`src/ui/fundos.ts` + `public/backgrounds/`): a coleção contém 34 artes vetoriais próprias em SVG 2048×2048: as 22 anteriores (13 substituições compatíveis e nove temas novos) mantêm seus IDs, e mais 12 temas autorais foram adicionados nesta expansão. Os 50 fundos colecionáveis/históricos continuam registrados e preservados. As miniaturas usam os próprios assets com `loading="lazy"`; o app aplica a URL local com fallback para SVG procedural dos temas históricos. Os 12 novos SVGs somam 159.299 bytes (aprox. 156 KiB).
- Produção reproduzível: `node scripts/arte/fundos-premium.mjs`. O gerador usa somente Node.js nativo, sementes determinísticas e SVG; não adiciona dependências ao app. Peso inicial do lote: ~253 KB no total (varia com a edição).
- Categorias da vitrine: Materiais, Cinematográficos, Atmosferas, Fantasia, Futuristas, Minimalistas, Clássicos e Colecionáveis. As categorias longas ganham rótulos curtos nos cartões mobile. O filtro atua apenas na apresentação; IDs, inventário e persistência `papel` permanecem no sistema existente.
- OpenDesign (MIT; Preact/Fabric.js/Hono/SQLite) e Canvix (MIT; Next.js/React/Konva/PostgreSQL) foram avaliados como editores de composição; são aplicações completas, não bibliotecas de geração procedural, portanto não entram no bundle do Metchess. Doory/Doory Offline permanece apenas como referência de editor/recorte e não teve código ou assets incorporados; a documentação anterior registra licença com atribuição.
- Referência de produto: Chess.com documenta temas combináveis (fundo, tabuleiro, peças e sons), seleção prévia e personalização web/mobile. O Metchess adota a clareza da escolha e a variedade como referência, sem copiar imagens ou identidade proprietária.
- Fontes externas: [OpenDesign](https://github.com/clawnify/OpenDesign), [Canvix](https://github.com/mir-ashiq/canvix), [GitHub Canva Alternatives](https://github.com/topics/canva-alternative), [Chess.com — personalizar fundo, tabuleiro e peças](https://support.chess.com/en/articles/8594320-how-do-i-change-my-background-board-and-pieces).
- Capturas reais da mesma tela antes/depois: [desktop antes](fundos-before-desktop.png), [desktop depois](fundos-premium-desktop.png), [mobile antes](fundos-before-mobile.png), [mobile depois](fundos-premium-mobile.png).


## Correção de aplicação dos fundos (12/2026)
- A URL do fundo CSS é resolvida com `new URL(f.imagem, document.baseURI)` antes de entrar em `--fundo-img`. Isso mantém o mesmo caminho da miniatura tanto em Cloudflare Pages, GitHub Pages sob subcaminho, quanto no APK (`file://`).
- Não usar a string relativa diretamente em `background-image`: o CSS resolve URLs relativas a partir de `/assets/*.css`, enquanto `<img src>` resolve a partir da URL do documento. Essa diferença fazia as miniaturas carregarem e o fundo aplicado falhar.
- Testes de regressão cobrem URL absoluta web, caminho de APK e a variável efetivamente aplicada. Smoke test em build de produção local confirma HTTP 200, `image/svg+xml`, seleção e camada visual `html::before` (z-index 0) abaixo do conteúdo (`body` z-index 1).


## Expansão premium dos fundos (12 temas)
- A coleção passa a ter 34 artes vetoriais próprias em SVG 2048×2048: as 22 artes anteriores mantêm seus IDs e mais 12 temas foram adicionados: Mogno brasileiro, Ébano acetinado, Verde serpentino, Ônix negro, Grande salão, Clube reservado, Estúdio noir, Azul petróleo, Seda carmesim, Ouro noturno, Catedral gótica e Couro artesanal.
- Os novos IDs são aditivos; nenhum ID anterior foi renomeado ou removido. A persistência existente em `papel` continua válida e os fundos históricos/colecionáveis permanecem registrados.
- Geração determinística e offline: `node scripts/arte/fundos-expansao.mjs`. O script usa apenas módulos nativos do Node e grava SVGs em `public/backgrounds/`; sem dependências novas no app.
- Ferramentas avaliadas: OpenDesign (MIT; Fabric.js/Preact), Canvix (MIT; Konva/React) e Artboard (MIT, ainda em estágio inicial com CLI/renderer SVG). São editores completos, úteis para composição manual, mas desnecessários para o pipeline procedural e não foram incorporados ao bundle. Doory Offline não foi usado porque a licença do repositório citado não pôde ser verificada com segurança.
- A referência do Chess.com orientou a experiência de escolha combinável entre fundo, tabuleiro e peças; nenhuma arte proprietária foi reutilizada.
