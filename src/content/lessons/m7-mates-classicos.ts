import type { LessonModule } from './types'

export const moduleMatesClassicos: LessonModule = {
  "id": "mates-classicos",
  "title": "Mates clássicos",
  "lessons": [
    {
      "id": "mate-corredor",
      "title": "Mate do corredor",
      "paragraphs": [
        "Quando o rei fica atrás dos próprios peões sem casa de fuga, uma torre ou dama na última fileira dá mate.",
        "Por isso muitos jogadores abrem uma \"janela\" (h3 ou h6) para o rei respirar."
      ],
      "exercises": [
        {
          "id": "corredor-brancas",
          "prompt": "Mate em 1: aproveite o rei preso atrás dos peões.",
          "fen": "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
          "expected": [
            "a1a8"
          ],
          "hint": "A torre vai até a última fileira.",
          "success": "Mate do corredor! O rei não tem para onde fugir.",
          "failure": "O rei preto está preso na oitava fileira. Leve a torre até lá."
        },
        {
          "id": "corredor-pretas",
          "prompt": "Agora você joga de pretas: mate em 1.",
          "fen": "3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1",
          "expected": [
            "d8d1"
          ],
          "hint": "A primeira fileira das brancas está vazia.",
          "success": "Isso! O mesmo mate, do outro lado.",
          "failure": "Desça a torre até a primeira fileira."
        }
      ]
    },
    {
      "id": "mate-sufocado",
      "title": "Mate sufocado",
      "paragraphs": [
        "No mate sufocado, o rei está cercado pelas próprias peças e só um cavalo consegue dar xeque.",
        "Fique de olho quando o rei inimigo está no canto, com torre e peões ao lado."
      ],
      "exercises": [
        {
          "id": "sufocado-brancas",
          "prompt": "Mate em 1 com o cavalo.",
          "fen": "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1",
          "expected": [
            "g5f7"
          ],
          "hint": "O cavalo pula para uma casa que ataca h8.",
          "success": "Mate sufocado! As peças pretas prendem o próprio rei.",
          "failure": "Procure a casa do cavalo que dá xeque no rei do canto."
        },
        {
          "id": "sufocado-pretas",
          "prompt": "De pretas: mate sufocado em 1.",
          "fen": "6k1/8/8/8/6n1/8/6PP/6RK b - - 0 1",
          "expected": [
            "g4f2"
          ],
          "hint": "Que casa do cavalo ataca h1?",
          "success": "Isso! O rei branco ficou sufocado.",
          "failure": "O cavalo precisa atacar h1 de uma casa que ninguém defende."
        }
      ]
    },
    {
      "id": "mate-escada",
      "title": "Mate da escada",
      "paragraphs": [
        "Com duas torres, uma corta uma fileira e a outra dá xeque na seguinte. É como subir uma escada até a borda.",
        "As torres trabalham juntas e o rei não consegue se aproximar delas."
      ],
      "exercises": [
        {
          "id": "escada-brancas",
          "prompt": "Mate em 1 com as duas torres.",
          "fen": "7k/R7/8/8/8/8/8/1R4K1 w - - 0 1",
          "expected": [
            "b1b8"
          ],
          "hint": "Uma torre já corta a sétima fileira.",
          "success": "Mate da escada! As torres fecharam o rei.",
          "failure": "A torre da sétima já prende o rei. A outra deve dar xeque na oitava."
        },
        {
          "id": "escada-pretas",
          "prompt": "De pretas: mate em 1 com as torres.",
          "fen": "1r4k1/8/8/8/8/8/r7/7K b - - 0 1",
          "expected": [
            "b8b1"
          ],
          "hint": "Uma torre corta a segunda fileira.",
          "success": "Isso! A escada funciona para os dois lados.",
          "failure": "A torre da segunda prende o rei. Dê xeque na primeira fileira."
        }
      ]
    },
    {
      "id": "mate-beijo",
      "title": "Mate do beijo",
      "paragraphs": [
        "A dama encosta no rei inimigo protegida pelo próprio rei. O rei inimigo não pode capturá-la.",
        "É o jeito mais comum de terminar o mate com dama e rei."
      ],
      "exercises": [
        {
          "id": "beijo-1",
          "prompt": "Mate em 1: encoste a dama no rei preto.",
          "fen": "4k3/8/4K3/8/7Q/8/8/8 w - - 0 1",
          "expected": [
            "h4e7",
            "h4h8"
          ],
          "hint": "A dama precisa estar protegida pelo seu rei.",
          "success": "Mate! A dama está protegida e o rei não escapa.",
          "failure": "Coloque a dama numa casa que dê xeque e que seu rei proteja."
        },
        {
          "id": "beijo-2",
          "prompt": "Mate em 1 com dama e rei.",
          "fen": "6k1/8/6K1/8/8/8/8/Q7 w - - 0 1",
          "expected": [
            "a1g7",
            "a1a8"
          ],
          "hint": "A grande diagonal leva a dama até perto do rei.",
          "success": "Mate! Dama e rei juntos.",
          "failure": "Procure uma casa de xeque que seu rei proteja, ou a última fileira."
        }
      ]
    },
    {
      "id": "mate-arabe",
      "title": "Mate árabe",
      "paragraphs": [
        "Torre e cavalo juntos: o cavalo protege a torre e tira as casas de fuga do rei no canto.",
        "É um dos mates mais antigos de que se tem registro."
      ],
      "exercises": [
        {
          "id": "arabe-brancas",
          "prompt": "Mate em 1 com torre e cavalo.",
          "fen": "7k/7p/5N2/8/8/8/8/6RK w - - 0 1",
          "expected": [
            "g1g8"
          ],
          "hint": "O cavalo protege g8.",
          "success": "Mate árabe! O cavalo segura a torre.",
          "failure": "Leve a torre até g8: o cavalo a protege."
        },
        {
          "id": "arabe-pretas",
          "prompt": "De pretas: mate em 1 com torre e cavalo.",
          "fen": "6rk/8/8/8/8/5n2/7P/7K b - - 0 1",
          "expected": [
            "g8g1"
          ],
          "hint": "O cavalo protege g1.",
          "success": "Mate árabe! Funciona dos dois lados.",
          "failure": "Leve a torre até g1: o cavalo a protege."
        }
      ]
    },
    {
      "id": "mate-anastacia",
      "title": "Mate de Anastácia",
      "paragraphs": [
        "O cavalo fecha as casas na frente do rei e a torre dá mate na coluna da borda.",
        "O próprio peão do rei tira a última casa de fuga."
      ],
      "exercises": [
        {
          "id": "anastacia-brancas",
          "prompt": "Mate em 1 com torre e cavalo.",
          "fen": "8/4N1pk/8/8/8/4R3/8/K7 w - - 0 1",
          "expected": [
            "e3h3"
          ],
          "hint": "A coluna h está livre.",
          "success": "Mate de Anastácia!",
          "failure": "A torre vai para a coluna h; o cavalo fecha g8 e g6."
        },
        {
          "id": "anastacia-pretas",
          "prompt": "De pretas: mate em 1.",
          "fen": "k7/8/4r3/8/8/8/4n1PK/8 b - - 0 1",
          "expected": [
            "e6h6"
          ],
          "hint": "A coluna h está livre.",
          "success": "Mate de Anastácia, agora de pretas!",
          "failure": "A torre vai para a coluna h; o cavalo fecha g1 e g3."
        }
      ]
    }
  ]
}
