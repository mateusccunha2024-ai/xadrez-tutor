import type { LessonModule } from './types'

export const moduleMaisAberturas: LessonModule = {
  "id": "mais-aberturas",
  "title": "Mais aberturas",
  "lessons": [
    {
      "id": "ruy-lopez",
      "title": "Ruy Lopez (Espanhola)",
      "paragraphs": [
        "Na Ruy Lopez (1.e4 e5 2.Cf3 Cc6 3.Bb5) o bispo pressiona o cavalo que defende e5.",
        "Depois de 3...a6, o bispo costuma recuar para a4 e manter a pressão."
      ],
      "exercises": [
        {
          "id": "ruy-bispo",
          "prompt": "Jogue a Ruy Lopez.",
          "fen": "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
          "expected": [
            "f1b5"
          ],
          "hint": "O bispo ataca o cavalo de c6.",
          "success": "Ruy Lopez! O bispo pressiona o defensor de e5.",
          "failure": "Leve o bispo para b5."
        },
        {
          "id": "ruy-recuo",
          "prompt": "O peão atacou seu bispo. Mantenha a pressão.",
          "fen": "r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
          "expected": [
            "b5a4",
            "b5c6"
          ],
          "hint": "O bispo pode recuar para a4 ou trocar em c6.",
          "success": "Bom! As duas linhas são jogadas por mestres.",
          "failure": "Não perca o bispo: recue para a4 ou troque em c6."
        }
      ]
    },
    {
      "id": "francesa",
      "title": "Defesa Francesa",
      "paragraphs": [
        "Na Francesa (1.e4 e6) as pretas preparam d5 para atacar o centro.",
        "É uma defesa sólida, com estrutura fechada e planos claros."
      ],
      "exercises": [
        {
          "id": "francesa-e6",
          "prompt": "De pretas: jogue a Francesa.",
          "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
          "expected": [
            "e7e6"
          ],
          "hint": "Um passo curto do peão do rei.",
          "success": "Francesa! Agora vem d5.",
          "failure": "Avance o peão de e só uma casa."
        },
        {
          "id": "francesa-d5",
          "prompt": "De pretas: ataque o centro.",
          "fen": "rnbqkbnr/pppp1ppp/4p3/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2",
          "expected": [
            "d7d5"
          ],
          "hint": "O peão de e6 apoia o avanço.",
          "success": "Isso! Você desafia o peão de e4.",
          "failure": "Avance o peão de d duas casas."
        }
      ]
    },
    {
      "id": "caro-kann",
      "title": "Defesa Caro-Kann",
      "paragraphs": [
        "Na Caro-Kann (1.e4 c6) as pretas também preparam d5, mas deixam o bispo de c8 livre.",
        "É uma defesa firme e muito usada em todos os níveis."
      ],
      "exercises": [
        {
          "id": "caro-c6",
          "prompt": "De pretas: jogue a Caro-Kann.",
          "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
          "expected": [
            "c7c6"
          ],
          "hint": "Um passo curto do peão de c.",
          "success": "Caro-Kann! Agora vem d5.",
          "failure": "Avance o peão de c só uma casa."
        },
        {
          "id": "caro-d5",
          "prompt": "De pretas: ataque o centro.",
          "fen": "rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2",
          "expected": [
            "d7d5"
          ],
          "hint": "O peão de c6 apoia o avanço.",
          "success": "Isso! O centro está desafiado.",
          "failure": "Avance o peão de d duas casas."
        }
      ]
    },
    {
      "id": "london",
      "title": "Sistema Londres",
      "paragraphs": [
        "No Londres (1.d4, Cf3 e Bf4) as brancas montam a mesma estrutura quase contra tudo.",
        "O bispo sai antes de e3, para não ficar preso atrás dos peões."
      ],
      "exercises": [
        {
          "id": "london-bispo",
          "prompt": "Jogue o Londres: desenvolva o bispo.",
          "fen": "rnbqkb1r/ppp1pppp/5n2/3p4/3P4/5N2/PPP1PPPP/RNBQKB1R w KQkq - 2 3",
          "expected": [
            "c1f4"
          ],
          "hint": "O bispo de c1 vai para f4.",
          "success": "Londres! O bispo saiu antes de e3.",
          "failure": "Leve o bispo de c1 para f4."
        },
        {
          "id": "london-e3",
          "prompt": "Continue a estrutura do Londres.",
          "fen": "rnbqkb1r/ppp1pppp/5n2/3p4/3P1B2/8/PPP1PPPP/RN1QKBNR w KQkq - 2 3",
          "expected": [
            "e2e3",
            "g1f3"
          ],
          "hint": "Firme o centro ou desenvolva o cavalo.",
          "success": "Bom! A estrutura do Londres está se formando.",
          "failure": "Jogue e3 ou Cf3, os lances típicos do Londres."
        }
      ]
    }
  ]
}
