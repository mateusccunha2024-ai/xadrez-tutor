import type { LessonModule } from './types'

export const moduleErrosAbertura: LessonModule = {
  "id": "erros-abertura",
  "title": "Erros comuns na abertura",
  "lessons": [
    {
      "id": "mate-pastor",
      "title": "Defender o mate pastor",
      "paragraphs": [
        "O mate pastor usa a dama e o bispo contra o ponto f7, que só o rei defende.",
        "Defenda f7 com calma: g6 afasta a dama, ou a dama protege f7. Nunca deixe a dama capturar em f7 com xeque."
      ],
      "exercises": [
        {
          "id": "pastor-g6",
          "prompt": "De pretas: a dama e o bispo miram f7. Defenda.",
          "fen": "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
          "expected": [
            "g7g6",
            "d8e7",
            "d8f6"
          ],
          "hint": "Proteja f7 ou afaste a dama.",
          "success": "Isso! O mate foi evitado.",
          "failure": "A dama ameaça Dxf7#. Jogue g6, De7 ou Df6."
        },
        {
          "id": "pastor-f6",
          "prompt": "De pretas: a dama de f3 e o bispo miram f7. Defenda.",
          "fen": "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
          "expected": [
            "g8f6",
            "d8f6"
          ],
          "hint": "O cavalo ou a dama em f6 tapam a linha.",
          "success": "Isso! f7 está protegido.",
          "failure": "Bloqueie a dama com Cf6 ou Df6."
        }
      ]
    },
    {
      "id": "mate-louco",
      "title": "Mate do louco",
      "paragraphs": [
        "Abrir os peões f e g cedo deixa a diagonal do rei aberta.",
        "Com a diagonal e1-h4 aberta, a dama dá mate em um lance."
      ],
      "exercises": [
        {
          "id": "louco-pretas",
          "prompt": "De pretas: mate em 1.",
          "fen": "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
          "expected": [
            "d8h4"
          ],
          "hint": "A diagonal até o rei branco está aberta.",
          "success": "Mate do louco! Dois lances de peão ruins custaram o jogo.",
          "failure": "A dama vai pela diagonal até h4."
        },
        {
          "id": "louco-brancas",
          "prompt": "Mate em 1: as pretas abriram o rei.",
          "fen": "rnbqkbnr/ppppp2p/5p2/6p1/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3",
          "expected": [
            "d1h5"
          ],
          "hint": "A diagonal até e8 está aberta.",
          "success": "Mate! O mesmo erro, agora das pretas.",
          "failure": "A dama vai pela diagonal até h5."
        }
      ]
    },
    {
      "id": "mate-legal",
      "title": "Armadilha de Légal",
      "paragraphs": [
        "Quando o bispo crava o cavalo na dama, às vezes dá para ignorar a cravada e entregar a dama.",
        "Se o adversário capturar a dama, o bispo e os cavalos dão mate. Antes de capturar, confira o que o outro lado ameaça."
      ],
      "exercises": [
        {
          "id": "legal-sacrificio",
          "prompt": "Ignore a cravada: capture em e5.",
          "fen": "rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5",
          "expected": [
            "f3e5"
          ],
          "hint": "O cavalo sai mesmo cravado.",
          "success": "Isso! Se o bispo pegar a dama, vem mate.",
          "failure": "Capture o peão de e5 com o cavalo, mesmo deixando a dama."
        },
        {
          "id": "legal-mate",
          "prompt": "Mate em 1.",
          "fen": "rn1q1bnr/ppp1kB1p/3p2p1/4N3/4P3/2N5/PPPP1PPP/R1BbK2R w KQ - 1 7",
          "expected": [
            "c3d5"
          ],
          "hint": "O outro cavalo completa a rede.",
          "success": "Mate de Légal! Bispo e cavalos venceram a dama.",
          "failure": "O cavalo de c3 dá o último xeque."
        }
      ]
    }
  ]
}
