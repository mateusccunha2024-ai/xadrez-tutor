import type { LessonModule } from './types'

export const moduleCalculo: LessonModule = {
  "id": "calculo",
  "title": "Cálculo",
  "lessons": [
    {
      "id": "mate-em-2",
      "title": "Mate em 2: lance forçado",
      "paragraphs": [
        "Para calcular, comece pelos lances forçados: xeques, capturas e ameaças. Eles limitam as respostas do adversário.",
        "Um sacrifício com xeque que só tem uma resposta é o caminho mais curto para o mate."
      ],
      "exercises": [
        {
          "id": "mate2-brancas",
          "prompt": "Mate em 2. Pense no xeque que só tem uma resposta.",
          "fen": "r6k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1",
          "expected": [
            "b3g8"
          ],
          "hint": "A dama vai para g8: o rei não pode capturá-la, só a torre.",
          "success": "Isso! Depois de Txg8, Cf7 é mate sufocado.",
          "failure": "Procure um xeque de dama que a torre seja obrigada a capturar."
        },
        {
          "id": "mate2-pretas",
          "prompt": "De pretas: mate em 2, a mesma ideia.",
          "fen": "6k1/8/1q6/8/8/7n/6PP/R6K b - - 0 1",
          "expected": [
            "b6g1"
          ],
          "hint": "A dama vai para g1 e a torre é obrigada a capturar.",
          "success": "Isso! Depois de Txg1, Cf2 é mate sufocado.",
          "failure": "Procure um xeque de dama que a torre seja obrigada a capturar."
        }
      ]
    },
    {
      "id": "garfo-dama",
      "title": "Garfo de dama com xeque",
      "paragraphs": [
        "A dama ataca em oito direções. Um xeque que também ataca outra peça costuma ganhar material.",
        "Antes de jogar, confira se a peça atacada não pode capturar a sua dama."
      ],
      "exercises": [
        {
          "id": "garfo-dama-brancas",
          "prompt": "Ganhe a torre preta.",
          "fen": "r3k3/8/8/8/8/8/7P/1Q2K3 w - - 0 1",
          "expected": [
            "b1e4",
            "b1b5"
          ],
          "hint": "Um xeque na coluna e também mira a diagonal até a8.",
          "success": "Isso! O rei sai do xeque e a torre fica sem defesa.",
          "failure": "Cuidado: na coluna a, a torre captura a dama. Dê xeque por e4."
        },
        {
          "id": "garfo-dama-pretas",
          "prompt": "De pretas: ganhe a torre branca.",
          "fen": "1q2k3/7p/8/8/8/8/8/R3K3 b - - 0 1",
          "expected": [
            "b8e5",
            "b8b4"
          ],
          "hint": "Um xeque na coluna e também mira a diagonal até a1.",
          "success": "Isso! O rei sai do xeque e a torre fica sem defesa.",
          "failure": "Dê xeque por e5: a dama ataca o rei e a torre de a1."
        }
      ]
    }
  ]
}
