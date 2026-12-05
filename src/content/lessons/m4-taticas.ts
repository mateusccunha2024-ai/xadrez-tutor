import type { LessonModule } from './types'

export const moduleTaticas: LessonModule = {
  id: 'taticas',
  title: 'Táticas',
  lessons: [
    {
      id: 'garfo',
      title: 'Garfo',
      paragraphs: [
        'Garfo é quando uma peça ataca duas ou mais peças ao mesmo tempo. O adversário só salva uma.',
        'O cavalo é o rei dos garfos, porque ninguém bloqueia o salto dele. Peões também fazem garfo.',
      ],
      exercises: [
        {
          id: 'garfo-cavalo',
          prompt: 'Faça um garfo com o cavalo: xeque no rei e ataque à torre.',
          fen: '4k3/1r6/8/8/4N3/8/8/4K3 w - - 0 1',
          expected: ['e4d6'],
          hint: 'Existe uma casa de onde o cavalo ataca e8 e b7 ao mesmo tempo.',
          success: 'Garfo! O rei se move e o cavalo captura a torre.',
          failure: 'Procure a casa de onde o cavalo ataca o rei e a torre juntos.',
        },
        {
          id: 'garfo-peao',
          prompt: 'Ataque os dois cavalos pretos com um único lance de peão.',
          fen: '6k1/8/3n1n2/8/4P3/8/8/4K3 w - - 0 1',
          expected: ['e4e5'],
          hint: 'Peão ataca as duas diagonais da frente.',
          success: 'Garfo de peão! Um cavalo vai cair.',
          failure: 'Avance o peão para a casa que ataca as duas peças.',
        },
      ],
    },
    {
      id: 'cravada',
      title: 'Cravada',
      paragraphs: [
        'Cravada é quando uma peça não pode se mover porque deixaria o rei (ou outra peça valiosa) em xeque.',
        'Atacar uma peça cravada é ótimo: ela não consegue fugir.',
      ],
      exercises: [
        {
          id: 'cravada-fazer',
          prompt: 'Crave o cavalo preto contra o rei com o bispo.',
          fen: '4k3/3n4/8/8/8/8/8/4KB2 w - - 0 1',
          expected: ['f1b5'],
          hint: 'O bispo precisa ficar na mesma diagonal do cavalo e do rei.',
          success: 'Cravado! O cavalo não pode sair sem expor o rei.',
          failure: 'Procure a casa da diagonal que liga o bispo, o cavalo e o rei.',
        },
        {
          id: 'cravada-atacar',
          prompt: 'O cavalo está cravado. Ataque-o com um peão.',
          fen: '4k3/3n4/8/1B2P3/8/8/8/4K3 w - - 0 1',
          expected: ['e5e6'],
          hint: 'Um peão em e6 ataca d7.',
          success: 'Muito bem! O cavalo cravado vai ser perdido.',
          failure: 'Use o peão para atacar o cavalo cravado; ele não consegue fugir.',
        },
      ],
    },
    {
      id: 'espeto',
      title: 'Espeto',
      paragraphs: [
        'O espeto é o contrário da cravada: você ataca uma peça valiosa, ela sai do caminho e você captura a que estava atrás.',
        'Funciona com torre, bispo e dama, sempre em linha.',
      ],
      exercises: [
        {
          id: 'espeto-dama',
          prompt: 'Dê xeque no rei de modo a capturar a dama atrás dele.',
          fen: '4k2q/8/8/8/8/8/8/R3K3 w - - 0 1',
          expected: ['a1a8'],
          hint: 'O rei e a dama estão na mesma fileira.',
          success: 'Espeto! O rei sai e a torre captura a dama.',
          failure: 'Dê xeque na fileira 8 para o rei sair e a dama ficar à mostra.',
        },
        {
          id: 'espeto-torre',
          prompt: 'Faça o mesmo: xeque na fileira 8 com a torre.',
          fen: '4k2r/8/8/8/8/8/8/1R2K3 w - - 0 1',
          expected: ['b1b8'],
          hint: 'A torre preta está atrás do rei, na mesma fileira.',
          success: 'Espeto! O rei sai e você captura a torre.',
          failure: 'Leve a torre até a fileira 8 para dar xeque.',
        },
      ],
    },
    {
      id: 'ataque-descoberto',
      title: 'Ataque descoberto',
      paragraphs: [
        'No ataque descoberto você move uma peça e libera o ataque de outra que estava atrás dela.',
        'É muito forte quando a peça que se move também ameaça algo, pois o adversário tem dois problemas de uma vez.',
      ],
      exercises: [
        {
          id: 'descoberto-torre',
          prompt: 'Capture a dama com o cavalo e descubra o xeque da torre.',
          fen: '4k3/8/3q4/8/4N3/8/8/4R1K1 w - - 0 1',
          expected: ['e4d6'],
          hint: 'O cavalo sai da coluna e, de quebra, captura a dama.',
          success: 'Xeque descoberto e dama capturada!',
          failure: 'Procure o lance do cavalo que captura a dama e abre a coluna da torre.',
        },
        {
          id: 'descoberto-bispo',
          prompt: 'Capture a dama com o cavalo e descubra o xeque do bispo.',
          fen: '7k/8/8/5q2/3N4/8/1B6/6K1 w - - 0 1',
          expected: ['d4f5'],
          hint: 'O cavalo está na diagonal do bispo.',
          success: 'Xeque descoberto e dama no bolso!',
          failure: 'O cavalo precisa sair da diagonal capturando a dama.',
        },
      ],
    },
  ],
}
