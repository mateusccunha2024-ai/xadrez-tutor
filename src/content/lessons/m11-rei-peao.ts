import type { LessonModule } from './types'

export const moduleReiPeao: LessonModule = {
  "id": "rei-peao-2",
  "title": "Finais de rei e peão II",
  "lessons": [
    {
      "id": "rei-frente",
      "title": "Rei na frente do peão",
      "paragraphs": [
        "No final de rei e peão, quem vai na frente é o rei, não o peão. O rei abre caminho e o peão vem atrás.",
        "Se você empurrar o peão cedo demais, o rei inimigo para na frente dele e o final empata."
      ],
      "exercises": [
        {
          "id": "rei-frente-1",
          "prompt": "Ganhe o final: escolha o lance certo.",
          "fen": "8/8/3k4/8/8/3K4/3P4/8 w - - 0 1",
          "expected": [
            "d3c4",
            "d3d4",
            "d3e4"
          ],
          "hint": "O rei sobe primeiro.",
          "success": "Isso! O rei na frente garante as casas-chave.",
          "failure": "Suba o rei para a quarta fileira antes de mexer no peão."
        },
        {
          "id": "rei-frente-2",
          "prompt": "Ganhe o final: o rei vai à frente.",
          "fen": "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1",
          "expected": [
            "e1d2",
            "e1f2"
          ],
          "hint": "O rei precisa sair de trás do peão.",
          "success": "Isso! O rei sobe pela diagonal, ao lado do peão.",
          "failure": "Mexer o peão agora empata. Suba o rei na diagonal."
        }
      ]
    },
    {
      "id": "contornar",
      "title": "Contornar o rei inimigo",
      "paragraphs": [
        "Quando o rei inimigo está perto, suba o seu pelo lado oposto ao dele.",
        "Assim ele não consegue bloquear a frente do peão."
      ],
      "exercises": [
        {
          "id": "contornar-1",
          "prompt": "Só um lance ganha. Qual?",
          "fen": "8/8/8/8/2k5/8/4P3/4K3 w - - 0 1",
          "expected": [
            "e1f2"
          ],
          "hint": "O rei preto está do lado da dama.",
          "success": "Isso! Pelo outro lado, o rei preto chega tarde.",
          "failure": "Suba o rei pelo lado contrário ao do rei preto."
        },
        {
          "id": "contornar-2",
          "prompt": "Só um lance ganha. Qual?",
          "fen": "8/8/8/8/5k2/8/3P4/3K4 w - - 0 1",
          "expected": [
            "d1c2"
          ],
          "hint": "O rei preto está do lado do rei.",
          "success": "Isso! O rei branco sobe longe do preto.",
          "failure": "Suba o rei pelo lado contrário ao do rei preto."
        }
      ]
    },
    {
      "id": "tempo-reserva",
      "title": "Tempo de reserva",
      "paragraphs": [
        "Às vezes o melhor lance é um lance de peão que não muda nada, só passa a vez.",
        "Assim o rei inimigo precisa sair da frente: isso é zugzwang."
      ],
      "exercises": [
        {
          "id": "tempo-1",
          "prompt": "Ganhe o final: não deixe o rei preto ficar na frente.",
          "fen": "8/8/4k3/8/4K3/8/4P3/8 w - - 0 1",
          "expected": [
            "e2e3",
            "e4d4",
            "e4f4"
          ],
          "hint": "Um passinho do peão passa a vez ao preto.",
          "success": "Isso! Agora o rei preto precisa ceder.",
          "failure": "Recuar o rei perde a oposição. Use o peão para passar a vez, ou vá de lado."
        },
        {
          "id": "tempo-2",
          "prompt": "Ganhe o final.",
          "fen": "8/4k3/8/4K3/8/4P3/8/8 w - - 0 1",
          "expected": [
            "e3e4",
            "e5d5",
            "e5f5"
          ],
          "hint": "O peão ou o rei de lado: o rei preto não pode ficar na frente.",
          "success": "Isso! Você manteve as casas-chave.",
          "failure": "Recuar o rei entrega as casas-chave. Avance o peão ou vá de lado."
        }
      ]
    }
  ]
}
