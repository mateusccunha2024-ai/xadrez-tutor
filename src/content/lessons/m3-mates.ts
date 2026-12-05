import type { LessonModule } from './types'

export const moduleMates: LessonModule = {
  id: 'mates',
  title: 'Mates básicos',
  lessons: [
    {
      id: 'mate-dama-rei',
      title: 'Mate com dama e rei',
      paragraphs: [
        'Com dama e rei contra rei sozinho, o mate sempre sai. A ideia é empurrar o rei adversário para a borda do tabuleiro.',
        'O seu rei precisa chegar perto: a dama dá o xeque e o rei cobre as casas de fuga.',
      ],
      exercises: [
        {
          id: 'dama-canto',
          prompt: 'Dê mate de dama.',
          fen: 'k7/8/1K6/8/8/8/8/7Q w - - 0 1',
          expected: ['h1h8', 'h1b7'],
          hint: 'Seu rei já cobre a7 e b7. Falta o xeque pela fileira 8.',
          success: 'Mate! Rei e dama fecharam todas as casas.',
          failure: 'Ainda dá para o rei preto fugir. Dê o xeque pela fileira 8.',
        },
        {
          id: 'dama-lateral',
          prompt: 'Dê mate de dama na borda.',
          fen: '6k1/8/6K1/8/8/8/8/Q7 w - - 0 1',
          expected: ['a1a8', 'a1g7'],
          hint: 'O rei preto está na fileira 8. A dama chega lá de longe.',
          success: 'Xeque-mate! O rei branco protege as casas da frente.',
          failure: 'Procure o xeque na fileira 8: o rei preto não tem para onde ir.',
        },
      ],
    },
    {
      id: 'mate-torre',
      title: 'Mate com torre',
      paragraphs: [
        'A torre também faz mate, sempre com ajuda: do próprio rei ou de peões que prendem o rei adversário.',
        'Na borda, a torre dá o xeque na fileira e o rei cobre a fuga. É a base do "mate em escada" com duas torres.',
      ],
      exercises: [
        {
          id: 'torre-rei',
          prompt: 'Dê mate de torre.',
          fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1',
          expected: ['h1h8'],
          hint: 'Seu rei fecha a7 e b7. A torre fecha a fileira 8.',
          success: 'Mate! A torre e o rei cobriram todas as fugas.',
          failure: 'O rei preto ainda escapa. A torre precisa dar xeque pela fileira 8.',
        },
        {
          id: 'torre-ultima',
          prompt: 'Dê mate de torre contra o rei preso pelos peões.',
          fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
          expected: ['d1d8'],
          hint: 'A coluna d está livre até a fileira 8.',
          success: 'Mate da última fileira! Clássico.',
          failure: 'Procure o xeque que o rei não consegue evitar.',
        },
      ],
    },
  ],
}
