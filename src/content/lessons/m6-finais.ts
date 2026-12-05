import type { LessonModule } from './types'

export const moduleFinais: LessonModule = {
  id: 'finais',
  title: 'Finais de rei e peão',
  lessons: [
    {
      id: 'oposicao',
      title: 'Oposição',
      paragraphs: [
        'Os reis ficam em oposição quando estão na mesma coluna (ou fileira) com uma casa entre eles. Quem tem a vez precisa ceder terreno.',
        'No final de rei e peão, quem tem a oposição costuma conseguir entrar à frente do peão e promovê-lo.',
      ],
      exercises: [
        {
          id: 'oposicao-tomar',
          prompt: 'Tome a oposição: coloque o rei de frente para o rei preto.',
          fen: '8/8/4k3/8/8/4K3/7P/8 w - - 0 1',
          expected: ['e3e4'],
          hint: 'Fique na mesma coluna, com uma casa entre os reis.',
          success: 'Oposição! O rei preto precisa recuar ou desviar.',
          failure: 'Fique na mesma coluna do rei preto, com uma casa entre vocês.',
        },
        {
          id: 'oposicao-avancar',
          prompt: 'Avance o rei à frente do peão para ganhar.',
          fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
          expected: ['e6d6', 'e6f6'],
          hint: 'Dê um passo de lado para entrar na frente do peão.',
          success: 'Isso! O rei na frente do peão abre caminho para a promoção.',
          failure: 'O rei precisa ir para o lado e depois avançar, à frente do peão.',
        },
      ],
    },
    {
      id: 'quadrado',
      title: 'A regra do quadrado',
      paragraphs: [
        'Para saber se o rei alcança um peão livre, desenhe um quadrado do peão até a última fileira. Se o rei estiver dentro, ele alcança.',
        'Se o rei estiver fora do quadrado, o peão promove sozinho. Se estiver dentro, ele precisa correr.',
      ],
      exercises: [
        {
          id: 'quadrado-fora',
          prompt: 'O rei preto está fora do quadrado. Corra com o peão.',
          fen: 'k7/8/8/7P/8/8/8/K7 w - - 0 1',
          expected: ['h5h6'],
          hint: 'Quando o rei adversário está longe, basta avançar.',
          success: 'O peão vai promover sem que o rei preto o alcance.',
          failure: 'O rei preto está longe: avance o peão.',
        },
        {
          id: 'quadrado-dentro',
          prompt: 'O peão preto está avançado. Entre no quadrado com o rei.',
          fen: '7k/8/8/8/p7/4K3/8/8 w - - 0 1',
          expected: ['e3d3', 'e3d4', 'e3d2'],
          hint: 'Leve o rei para a coluna d, dentro do quadrado do peão.',
          success: 'Você entrou no quadrado e alcança o peão!',
          failure: 'Esse lance deixa o rei fora do quadrado. Vá para a coluna d.',
        },
      ],
    },
  ],
}
