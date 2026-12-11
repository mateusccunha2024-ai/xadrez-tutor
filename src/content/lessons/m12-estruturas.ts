import type { LessonModule } from './types'

export const moduleEstruturas: LessonModule = {
  "id": "estruturas",
  "title": "Estruturas de peões",
  "lessons": [
    {
      "id": "cadeia",
      "title": "Cadeia de peões",
      "paragraphs": [
        "Peões em diagonal formam uma cadeia. O peão de trás, a base, protege todos os outros.",
        "Para quebrar a cadeia, ataque a base com um peão."
      ],
      "exercises": [
        {
          "id": "cadeia-francesa",
          "prompt": "De pretas, na Francesa: ataque a base da cadeia branca.",
          "fen": "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
          "expected": [
            "c7c5"
          ],
          "hint": "A base da cadeia branca é o peão de d4.",
          "success": "Isso! c5 ataca d4, a base da cadeia.",
          "failure": "Ataque o peão de d4 com um peão."
        },
        {
          "id": "cadeia-indiana",
          "prompt": "De pretas, na Índia do Rei: abra o jogo no lado do rei.",
          "fen": "r1bq1rk1/pppnnpbp/3p2p1/3Pp3/2P1P3/2NN4/PP2BPPP/R1BQ1RK1 b - - 4 10",
          "expected": [
            "f7f5"
          ],
          "hint": "A cadeia branca aponta para o lado da dama; ataque do outro lado.",
          "success": "Isso! f5 é o plano clássico das pretas.",
          "failure": "Avance o peão de f duas casas e ataque e4."
        }
      ]
    },
    {
      "id": "peao-isolado",
      "title": "Peão isolado",
      "paragraphs": [
        "Um peão sem vizinhos nas colunas ao lado não pode ser defendido por outro peão.",
        "Por isso ele é alvo: ataque-o com peças e ganhe-o quando ficar sem defesa."
      ],
      "exercises": [
        {
          "id": "isolado-pretas",
          "prompt": "De pretas: o peão de d4 está isolado e sem defesa.",
          "fen": "3r2k1/5ppp/8/8/3P4/2N5/5PPP/6K1 b - - 0 1",
          "expected": [
            "d8d4"
          ],
          "hint": "Nenhum peão protege d4.",
          "success": "Isso! O peão isolado caiu.",
          "failure": "Capture o peão de d4 com a torre."
        },
        {
          "id": "isolado-brancas",
          "prompt": "O peão de d5 está isolado. Ganhe-o.",
          "fen": "6k1/5ppp/2n5/3p4/8/8/5PPP/3R2K1 w - - 0 1",
          "expected": [
            "d1d5"
          ],
          "hint": "O cavalo de c6 não protege d5.",
          "success": "Isso! Peão isolado é peão fraco.",
          "failure": "Capture o peão de d5 com a torre."
        }
      ]
    },
    {
      "id": "peao-passado",
      "title": "Peão passado",
      "paragraphs": [
        "Peão passado é o que não tem peão inimigo na frente nem nas colunas ao lado. Ele pode chegar à promoção.",
        "Regra dos treinadores: peão passado deve ser empurrado, ainda mais quando o rei inimigo está longe."
      ],
      "exercises": [
        {
          "id": "passado-brancas",
          "prompt": "Ganhe o final.",
          "fen": "8/8/4k3/P7/8/8/8/7K w - - 0 1",
          "expected": [
            "a5a6"
          ],
          "hint": "O rei preto está quase entrando no quadrado.",
          "success": "Isso! O rei preto chega tarde.",
          "failure": "Empurre o peão agora: depois o rei preto alcança."
        },
        {
          "id": "passado-pretas",
          "prompt": "De pretas: ganhe o final.",
          "fen": "7k/8/8/8/p7/8/4K3/8 b - - 0 1",
          "expected": [
            "a4a3"
          ],
          "hint": "O rei branco está quase entrando no quadrado.",
          "success": "Isso! O peão corre e promove.",
          "failure": "Empurre o peão antes que o rei branco chegue."
        }
      ]
    }
  ]
}
