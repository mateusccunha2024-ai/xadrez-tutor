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
    },
    {
      "id": "escocesa",
      "title": "Abertura Escocesa",
      "paragraphs": [
        "Na Escocesa (1.e4 e5 2.Cf3 Cc6 3.d4) as brancas abrem o centro logo cedo.",
        "Depois de 3...exd4, o cavalo recaptura em d4 e fica forte no centro."
      ],
      "exercises": [
        {
          "id": "escocesa-d4",
          "prompt": "Jogue a Escocesa: abra o centro.",
          "fen": "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
          "expected": [
            "d2d4"
          ],
          "hint": "O peão de d avança duas casas.",
          "success": "Escocesa! O centro se abre.",
          "failure": "Avance o peão de d duas casas."
        },
        {
          "id": "escocesa-cxd4",
          "prompt": "Recupere o peão.",
          "fen": "r1bqkbnr/pppp1ppp/2n5/8/3pP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 4",
          "expected": [
            "f3d4"
          ],
          "hint": "O cavalo de f3 captura em d4.",
          "success": "Isso! O cavalo fica forte no centro.",
          "failure": "Capture em d4 com o cavalo."
        }
      ]
    },
    {
      "id": "eslava",
      "title": "Defesa Eslava",
      "paragraphs": [
        "Na Eslava (1.d4 d5 2.c4 c6) as pretas defendem d5 com um peão e mantêm o bispo de c8 livre.",
        "É uma das defesas mais sólidas contra o Gambito da Dama."
      ],
      "exercises": [
        {
          "id": "eslava-c6",
          "prompt": "De pretas: jogue a Eslava.",
          "fen": "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2",
          "expected": [
            "c7c6"
          ],
          "hint": "Um peão protege d5.",
          "success": "Eslava! d5 está firme.",
          "failure": "Proteja d5 com o peão de c."
        },
        {
          "id": "eslava-plano",
          "prompt": "De pretas: escolha um plano da Eslava.",
          "fen": "rnbqkb1r/pp2pppp/2p2n2/3p4/2PP4/2N2N2/PP2PPPP/R1BQKB1R b KQkq - 3 4",
          "expected": [
            "d5c4",
            "a7a6",
            "e7e6"
          ],
          "hint": "As linhas principais são dxc4, a6 e e6.",
          "success": "Bom! É uma linha principal da Eslava.",
          "failure": "Jogue dxc4, a6 ou e6, os planos principais."
        }
      ]
    },
    {
      "id": "india-rei",
      "title": "Índia do Rei",
      "paragraphs": [
        "Na Índia do Rei as pretas deixam as brancas ocupar o centro e atacam depois com e5 ou c5.",
        "O bispo em g7 e o roque cedo são a base da defesa."
      ],
      "exercises": [
        {
          "id": "india-g6",
          "prompt": "De pretas: prepare o bispo em g7.",
          "fen": "rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2",
          "expected": [
            "g7g6"
          ],
          "hint": "O peão de g abre a diagonal do bispo.",
          "success": "Isso! O bispo vai para g7.",
          "failure": "Avance o peão de g uma casa."
        },
        {
          "id": "india-d6",
          "prompt": "De pretas: continue o desenvolvimento.",
          "fen": "rnbqk2r/ppppppbp/5np1/8/2PPP3/2N5/PP3PPP/R1BQKBNR b KQkq - 0 4",
          "expected": [
            "d7d6",
            "e8g8"
          ],
          "hint": "d6 controla e5; o roque põe o rei em segurança.",
          "success": "Bom! A estrutura da Índia do Rei está pronta.",
          "failure": "Jogue d6 ou faça o roque."
        }
      ]
    },
    {
      "id": "inglesa",
      "title": "Abertura Inglesa",
      "paragraphs": [
        "Na Inglesa (1.c4) as brancas controlam d5 pelo lado e costumam colocar o bispo em g2.",
        "Contra 1...e5 ela parece uma Siciliana com as cores trocadas."
      ],
      "exercises": [
        {
          "id": "inglesa-1",
          "prompt": "Continue a Inglesa.",
          "fen": "rnbqkbnr/pppp1ppp/8/4p3/2P5/8/PP1PPPPP/RNBQKBNR w KQkq - 0 2",
          "expected": [
            "g2g3",
            "b1c3"
          ],
          "hint": "g3 prepara o bispo em g2; Cc3 controla d5.",
          "success": "Bom! Plano típico da Inglesa.",
          "failure": "Jogue g3 ou Cc3."
        },
        {
          "id": "inglesa-2",
          "prompt": "Prepare o bispo na grande diagonal.",
          "fen": "rnbqkb1r/pppp1ppp/5n2/4p3/2P5/2N5/PP1PPPPP/R1BQKBNR w KQkq - 2 3",
          "expected": [
            "g2g3"
          ],
          "hint": "O bispo de f1 vai para g2.",
          "success": "Isso! O bispo em g2 mira o centro.",
          "failure": "Avance o peão de g uma casa."
        }
      ]
    }
  ]
}
