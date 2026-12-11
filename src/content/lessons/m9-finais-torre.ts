import type { LessonModule } from './types'

export const moduleFinaisTorre: LessonModule = {
  "id": "finais-torre",
  "title": "Finais de torre",
  "lessons": [
    {
      "id": "lucena",
      "title": "Posição de Lucena",
      "paragraphs": [
        "Com o peão na sétima e o rei na frente dele, primeiro afaste o rei inimigo com a torre.",
        "Depois construa a \"ponte\": a torre na quarta fileira bloqueia os xeques."
      ],
      "exercises": [
        {
          "id": "lucena-cortar",
          "prompt": "Afaste o rei preto do peão com um xeque.",
          "fen": "1K1k4/1P6/8/8/8/8/r7/7R w - - 0 1",
          "expected": [
            "h1d1"
          ],
          "hint": "Dê xeque na coluna d.",
          "success": "Isso! O rei preto fica cortado do peão.",
          "failure": "Dê xeque pela coluna d para empurrar o rei para longe."
        },
        {
          "id": "lucena-ponte",
          "prompt": "Construa a ponte.",
          "fen": "1K1k4/1P6/8/8/8/8/r7/5R2 w - - 0 1",
          "expected": [
            "f1f4"
          ],
          "hint": "A torre na quarta fileira vai bloquear os xeques.",
          "success": "A ponte! Quando os xeques chegarem, a torre se coloca no meio.",
          "failure": "Leve a torre para a quarta fileira."
        }
      ]
    },
    {
      "id": "espeto-final",
      "title": "Espeto de torre",
      "paragraphs": [
        "No espeto, você dá xeque e, quando o rei sai, captura a peça que estava atrás dele.",
        "Procure rei e torre inimigos na mesma coluna ou fileira."
      ],
      "exercises": [
        {
          "id": "espeto-coluna-e",
          "prompt": "Ganhe a torre com um espeto.",
          "fen": "7R/8/8/4k3/8/8/4r3/K7 w - - 0 1",
          "expected": [
            "h8e8"
          ],
          "hint": "Rei e torre pretos estão na mesma coluna.",
          "success": "Espeto! O rei sai e a torre cai.",
          "failure": "Dê xeque pela coluna e: a torre está atrás do rei."
        },
        {
          "id": "espeto-coluna-d",
          "prompt": "Ganhe a torre com um espeto.",
          "fen": "7R/8/8/8/3k4/8/K7/3r4 w - - 0 1",
          "expected": [
            "h8d8"
          ],
          "hint": "Olhe a coluna d.",
          "success": "Isso! Depois do xeque, a torre de d1 cai.",
          "failure": "Dê xeque pela coluna d, onde está a torre preta."
        }
      ]
    },
    {
      "id": "philidor",
      "title": "Posição de Philidor",
      "paragraphs": [
        "Quem defende com a torre deve colocá-la na sexta fileira (a terceira do seu lado). Assim o rei inimigo não avança.",
        "Quando o peão chega à sexta, a torre vai para trás e dá xeques de longe: o rei não tem onde se esconder."
      ],
      "exercises": [
        {
          "id": "philidor-sexta",
          "prompt": "De pretas: defenda o final.",
          "fen": "8/4k2r/8/3KP3/8/8/8/R7 b - - 0 1",
          "expected": [
            "h7h6"
          ],
          "hint": "A torre vai para a sexta fileira.",
          "success": "Philidor! O rei branco não consegue subir.",
          "failure": "Coloque a torre na sexta fileira para barrar o rei."
        },
        {
          "id": "philidor-tras",
          "prompt": "De pretas: o peão chegou a e6. Prepare os xeques.",
          "fen": "4k3/8/4P2r/5K2/8/8/8/R7 b - - 0 1",
          "expected": [
                        "h6h2",
            "h6h3",
            "h6h4"
          ],
          "hint": "A torre desce pela coluna h.",
          "success": "Isso! Agora vêm os xeques por trás.",
          "failure": "Desça a torre pela coluna h (h2, h3 ou h4) e dê xeques por trás."
        }
      ]
    }
  ]
}
