import type { LessonModule } from './types'

export const modulePlanos: LessonModule = {
  "id": "planos",
  "title": "Planos de meio-jogo",
  "lessons": [
    {
      "id": "coluna-aberta",
      "title": "Torre na coluna aberta",
      "paragraphs": [
        "Coluna aberta é a que não tem peões. A torre ali enxerga o tabuleiro inteiro.",
        "Quem ocupa a coluna aberta primeiro costuma mandar no jogo."
      ],
      "exercises": [
        {
          "id": "coluna-brancas",
          "prompt": "Ative a torre: ocupe uma coluna aberta.",
          "fen": "r5k1/pp3ppp/4p3/8/8/4P3/PP3PPP/R5K1 w - - 0 1",
          "expected": [
            "a1c1",
            "a1d1"
          ],
          "hint": "As colunas c e d não têm peões.",
          "success": "Isso! A torre agora atua.",
          "failure": "Leve a torre para a coluna c ou d, que estão abertas."
        },
        {
          "id": "coluna-pretas",
          "prompt": "De pretas: ocupe uma coluna aberta.",
          "fen": "r5k1/pp3ppp/4p3/8/8/4P3/PP3PPP/R5K1 b - - 0 1",
          "expected": [
            "a8c8",
            "a8d8"
          ],
          "hint": "As colunas c e d não têm peões.",
          "success": "Isso! Sua torre chegou primeiro.",
          "failure": "Leve a torre para a coluna c ou d."
        }
      ]
    },
    {
      "id": "setima",
      "title": "Torre na sétima",
      "paragraphs": [
        "A sétima fileira é onde ficam os peões do adversário. A torre ali ataca vários peões de uma vez.",
        "Antes de invadir, confira se o seu rei tem uma casa de fuga (uma \"janela\"), para não levar mate do corredor."
      ],
      "exercises": [
        {
          "id": "setima-brancas",
          "prompt": "Invada a sétima fileira.",
          "fen": "2r3k1/pp3ppp/8/8/8/7P/PP3PP1/3R2K1 w - - 0 1",
          "expected": [
            "d1d7"
          ],
          "hint": "A coluna d leva a torre até a sétima.",
          "success": "Isso! A torre ataca b7 e f7. E o seu rei tem a janela h2.",
          "failure": "Leve a torre pela coluna d até a sétima fileira."
        },
        {
          "id": "setima-pretas",
          "prompt": "De pretas: invada a segunda fileira.",
          "fen": "3r2k1/pp3pp1/7p/8/8/8/PP3PPP/2R3K1 b - - 0 1",
          "expected": [
            "d8d2"
          ],
          "hint": "A coluna d leva a torre até a segunda fileira.",
          "success": "Isso! A torre ataca b2 e f2. E o seu rei tem a janela h7.",
          "failure": "Leve a torre pela coluna d até a segunda fileira."
        }
      ]
    }
  ]
}
