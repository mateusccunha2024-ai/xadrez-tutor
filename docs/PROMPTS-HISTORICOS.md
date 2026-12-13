# Prompts das roupas e acessórios históricos do Clever Hans

Cole o **estilo base** e depois a linha do item, um por vez, no ChatGPT, anexando a imagem atual do Hans como referência.
Salve cada resultado como `public/hans-hist/<arquivo>` e inclua o nome (sem `.webp`) em `COM_ARTE`, em `src/ui/MascotHistoria.tsx`.

## Estilo base

> Ilustração vetorial no mesmo estilo da imagem anexada (o Clever Hans: homem com jaqueta de couro, traço limpo, cores chapadas com sombra suave).
> Gere SOMENTE a peça descrita, sem o personagem, sem rosto, sem fundo (PNG com transparência), tela quadrada 1024x1024,
> na posição e proporção exatas em que ela vestiria o personagem da referência. Sem texto, sem marcas, sem logotipos,
> sem semelhança com nenhuma pessoa real.

## Cafés de Paris (séc. XVIII)

| Arquivo | Peça |
|---|---|
| `cp-tricornio.webp` | Chapéu tricórnio preto-arroxeado com borda dourada, só o chapéu. |
| `cp-jabot.webp` | Jabot de renda creme em camadas, preso no colarinho. |
| `cp-peruca.webp` | Peruca empoada branca do século XVIII com cachos laterais, sem rosto. |
| `cp-monoculo.webp` | Lente de um olho só com aro de latão e cordão fino. |
| `cp-casaca.webp` | Casaca longa de veludo grená com botões e galões dourados, ombros e peito. |
| `cp-olhos-vendados.webp` | Venda de seda roxa escura com fios dourados, sobre os olhos. |

## Era Romântica

| Arquivo | Peça |
|---|---|
| `er-cartola.webp` | Cartola vitoriana preta com fita cor de vinho. |
| `er-gravata.webp` | Gravata plastrom de seda cor de vinho com alfinete dourado. |
| `er-colete.webp` | Colete de brocado verde escuro com botões dourados, só o tronco. |
| `er-bigode.webp` | Bigode vitoriano farto, castanho, só o bigode. |
| `er-fraque.webp` | Fraque azul-marinho quase preto com lapela de cetim, ombros e peito. |
| `er-imortal.webp` | Faixa com medalha dourada e fita vermelha gravada com um rei de xadrez, sem texto. |
