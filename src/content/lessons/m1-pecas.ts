import type { LessonModule } from './types'

export const modulePecas: LessonModule = {
  id: 'pecas',
  title: 'Movimento das peças e captura',
  lessons: [
    {
      id: 'torre-bispo',
      title: 'Torre e bispo',
      paragraphs: [
        'A torre anda em linha reta: para frente, para trás e para os lados, quantas casas quiser, sem pular peças.',
        'O bispo anda só nas diagonais. Cada bispo fica sempre na mesma cor de casa, clara ou escura.',
        'Para capturar, você move sua peça para a casa da peça adversária e ela sai do tabuleiro.',
      ],
      exercises: [
        {
          id: 'torre-captura',
          prompt: 'Capture o peão preto com a torre.',
          fen: '4k3/8/8/8/p7/8/8/R3K3 w - - 0 1',
          expected: ['a1a4'],
          hint: 'O peão está na mesma coluna da torre, em linha reta.',
          success: 'Isso! A torre foi em linha reta e capturou o peão.',
          failure: 'A torre só anda em linha reta. O peão está na coluna "a".',
        },
        {
          id: 'bispo-captura',
          prompt: 'Capture o cavalo preto com o bispo.',
          fen: '4k3/8/8/6n1/8/8/8/2B1K3 w - - 0 1',
          expected: ['c1g5'],
          hint: 'Siga a diagonal que sai do bispo para cima e para a direita.',
          success: 'Perfeito! O bispo capturou pela diagonal.',
          failure: 'O bispo anda só em diagonal. Procure o cavalo na diagonal dele.',
        },
      ],
    },
    {
      id: 'cavalo-dama-rei-peao',
      title: 'Cavalo, dama, rei e peão',
      paragraphs: [
        'O cavalo salta em "L" (duas casas numa direção e uma de lado) e é a única peça que pula as outras. A dama junta os movimentos da torre e do bispo.',
        'O rei anda uma casa em qualquer direção. O peão anda para frente, mas captura na diagonal.',
        'Quando um peão chega à última fileira, ele vira outra peça, quase sempre uma dama.',
      ],
      exercises: [
        {
          id: 'cavalo-captura',
          prompt: 'Capture a dama preta com o cavalo.',
          fen: '4k3/8/8/8/3q4/8/4N3/4K3 w - - 0 1',
          expected: ['e2d4'],
          hint: 'Conte o "L": uma casa para o lado e duas para cima.',
          success: 'Muito bem! O cavalo capturou a dama, a peça mais forte.',
          failure: 'O cavalo anda em "L". A dama preta está a um salto do seu cavalo.',
        },
        {
          id: 'peao-captura',
          prompt: 'Capture o peão preto com o seu peão.',
          fen: '4k3/8/8/4p3/3P4/8/8/4K3 w - - 0 1',
          expected: ['d4e5'],
          hint: 'Peão captura na diagonal, uma casa para frente.',
          success: 'Certo! Peão anda reto, mas captura na diagonal.',
          failure: 'O peão não captura para frente. Olhe a diagonal à frente dele.',
        },
        {
          id: 'peao-promocao',
          prompt: 'Promova o peão em dama.',
          fen: '8/P3k3/8/8/8/8/8/4K3 w - - 0 1',
          expected: ['a7a8q'],
          hint: 'Avance o peão até a última fileira e escolha a dama.',
          success: 'Excelente! Agora você tem uma dama nova.',
          failure: 'Falta pouco: o peão precisa chegar à fileira 8 e virar dama.',
        },
      ],
    },
  ],
}
