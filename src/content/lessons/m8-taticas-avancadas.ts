import type { LessonModule } from './types'

export const moduleTaticasAvancadas: LessonModule = {
  "id": "taticas-avancadas",
  "title": "Táticas avançadas",
  "lessons": [
    {
      "id": "garfo-xeque",
      "title": "Garfo com xeque",
      "paragraphs": [
        "Um garfo com xeque é ainda mais forte: o adversário precisa salvar o rei e perde a outra peça.",
        "O cavalo é o rei dos garfos, porque ataca casas que as outras peças não veem."
      ],
      "exercises": [
        {
          "id": "garfo-xeque-dama",
          "prompt": "Ganhe a dama com um garfo de cavalo.",
          "fen": "4k3/1q6/8/8/4N3/8/8/4R1K1 w - - 0 1",
          "expected": [
            "e4d6"
          ],
          "hint": "Uma casa do cavalo ataca o rei e a dama ao mesmo tempo.",
          "success": "Garfo! Depois do rei sair, a dama cai.",
          "failure": "Procure a casa do cavalo que dá xeque e também ataca a dama."
        },
        {
          "id": "garfo-xeque-torre",
          "prompt": "Ganhe a dama com um garfo.",
          "fen": "q3k3/8/8/1N6/8/8/7P/4K3 w - - 0 1",
          "expected": [
            "b5c7"
          ],
          "hint": "O cavalo pode atacar e8 e a8 de uma casa só.",
          "success": "Isso! Rei e dama atacados juntos.",
          "failure": "Ache a casa que ataca o rei e a dama ao mesmo tempo."
        }
      ]
    },
    {
      "id": "eliminar-defensor",
      "title": "Eliminar o defensor",
      "paragraphs": [
        "Se uma peça inimiga está defendida só uma vez, capture o defensor. Depois a peça fica solta.",
        "Conte atacantes e defensores antes de trocar."
      ],
      "exercises": [
        {
          "id": "defensor-bispo",
          "prompt": "O bispo d5 está defendido só pelo cavalo. Elimine o defensor.",
          "fen": "6k1/5ppp/5n2/3b2B1/8/8/5PPP/3R2K1 w - - 0 1",
          "expected": [
            "g5f6"
          ],
          "hint": "Capture a peça que defende d5.",
          "success": "Isso! Sem o cavalo, o bispo de d5 cai.",
          "failure": "Quem defende o bispo de d5? Capture essa peça."
        },
        {
          "id": "defensor-pretas",
          "prompt": "De pretas: o bispo d4 está defendido pelo cavalo. Elimine o defensor.",
          "fen": "3r2k1/1b3ppp/8/8/3B4/5N2/5PPP/6K1 b - - 0 1",
          "expected": [
            "b7f3"
          ],
          "hint": "Seu bispo pode capturar o cavalo.",
          "success": "Isso! Depois a torre ganha o bispo de d4.",
          "failure": "Capture o cavalo que defende d4."
        }
      ]
    },
    {
      "id": "promocao",
      "title": "Promoção e subpromoção",
      "paragraphs": [
        "O peão que chega à última fileira vira dama, torre, bispo ou cavalo. Quase sempre a dama é a melhor.",
        "Às vezes o cavalo é melhor: ele pode dar xeque e garfo na hora."
      ],
      "exercises": [
        {
          "id": "promover-dama",
          "prompt": "Promova o peão.",
          "fen": "8/4P3/8/8/8/k7/8/K7 w - - 0 1",
          "expected": [
            "e7e8q"
          ],
          "hint": "O peão anda uma casa e vira dama.",
          "success": "Dama nova! Agora é só dar mate.",
          "failure": "Avance o peão até a oitava e escolha a dama."
        },
        {
          "id": "promover-captura",
          "prompt": "Promova capturando a torre.",
          "fen": "3r4/4P3/8/8/8/k7/8/K7 w - - 0 1",
          "expected": [
            "e7d8q"
          ],
          "hint": "O peão também promove capturando na diagonal.",
          "success": "Isso! Ganhou a torre e uma dama.",
          "failure": "O peão captura na diagonal e promove ao mesmo tempo."
        },
        {
          "id": "subpromover-cavalo",
          "prompt": "Promova para a peça certa: ganhe a dama preta.",
          "fen": "8/3q1P1k/8/8/P7/8/8/K7 w - - 0 1",
          "expected": [
            "f7f8n"
          ],
          "hint": "Que peça daria xeque e atacaria a dama?",
          "success": "Subpromoção! O cavalo dá xeque e ganha a dama.",
          "failure": "A dama perde para Dxf... Pense no cavalo: xeque e garfo."
        }
      ]
    },
    {
      "id": "ruptura",
      "title": "Ruptura de peões",
      "paragraphs": [
        "Com três peões contra três, um sacrifício pode abrir caminho para um deles promover.",
        "Avance o peão do meio: se ele for capturado, outro peão passa."
      ],
      "exercises": [
        {
          "id": "ruptura-brancas",
          "prompt": "Abra caminho para promover.",
          "fen": "7k/ppp5/8/PPP5/8/8/8/7K w - - 0 1",
          "expected": [
            "b5b6"
          ],
          "hint": "Sacrifique o peão do meio.",
          "success": "Ruptura! Um dos peões vai promover.",
          "failure": "Empurre o peão do meio: qualquer captura deixa um peão livre."
        },
        {
          "id": "ruptura-pretas",
          "prompt": "De pretas: faça a ruptura.",
          "fen": "7k/8/8/8/ppp5/8/PPP5/7K b - - 0 1",
          "expected": [
            "b4b3"
          ],
          "hint": "O peão do meio avança e se oferece.",
          "success": "Isso! Os reis estão longe demais para parar o peão.",
          "failure": "Avance o peão do meio para abrir caminho."
        }
      ]
    }
  ]
}
