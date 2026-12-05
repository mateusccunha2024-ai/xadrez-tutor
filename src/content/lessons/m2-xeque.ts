import type { LessonModule } from './types'

export const moduleXeque: LessonModule = {
  id: 'xeque',
  title: 'Xeque, xeque-mate e afogamento',
  lessons: [
    {
      id: 'xeque',
      title: 'O que é xeque',
      paragraphs: [
        'Xeque é quando o rei está sendo atacado. Quem leva xeque precisa sair dele no mesmo lance.',
        'Há três jeitos: mover o rei, bloquear o ataque ou capturar a peça que ataca.',
        'Você nunca pode deixar o seu próprio rei em xeque.',
      ],
      exercises: [
        {
          id: 'xeque-capturar',
          prompt: 'Seu rei está em xeque. Saia dele capturando a peça que ataca.',
          fen: '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1',
          expected: ['e1e2'],
          hint: 'A torre preta está colada no seu rei e ninguém a protege.',
          success: 'Isso! Capturou a torre e acabou o xeque.',
          failure: 'O rei continua em xeque. Capture a torre que está ao lado dele.',
        },
        {
          id: 'xeque-dar',
          prompt: 'Dê xeque no rei preto com a torre.',
          fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1',
          expected: ['a1a8'],
          hint: 'Leve a torre para a fileira do rei preto.',
          success: 'Xeque! A torre ataca o rei pela fileira 8.',
          failure: 'Esse lance não ataca o rei. Leve a torre até a fileira dele.',
        },
      ],
    },
    {
      id: 'mate',
      title: 'Xeque-mate',
      paragraphs: [
        'Xeque-mate é um xeque sem defesa: o rei não pode fugir, nem bloquear, nem capturar o atacante. A partida termina e quem deu o mate vence.',
        'Um mate comum é o da última fileira: o rei fica preso atrás dos próprios peões.',
      ],
      exercises: [
        {
          id: 'mate-ultima-fileira',
          prompt: 'Dê mate em um lance.',
          fen: '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1',
          expected: ['a1a8'],
          hint: 'O rei preto não tem casa livre para fugir da fileira 8.',
          success: 'Xeque-mate! Os peões pretos prenderam o próprio rei.',
          failure: 'Ainda não é mate. Procure o xeque em que o rei não tem fuga.',
        },
        {
          id: 'mate-dama',
          prompt: 'Dê mate com a dama.',
          fen: '7k/8/6K1/8/8/8/8/Q7 w - - 0 1',
          expected: ['a1a8', 'a1g7'],
          hint: 'Seu rei já cobre as casas g7 e h7. Falta cobrir a fileira 8.',
          success: 'Xeque-mate! Rei e dama trabalharam juntos.',
          failure: 'O rei preto ainda escapa. Use a dama na fileira 8.',
        },
      ],
    },
    {
      id: 'afogamento',
      title: 'Afogamento',
      paragraphs: [
        'Afogamento é quando quem tem a vez não está em xeque, mas não tem nenhum lance legal. O resultado é empate.',
        'Cuidado: é um erro comum de quem está ganhando. Antes de jogar, pergunte se o adversário ainda terá algum lance.',
      ],
      exercises: [
        {
          id: 'afogamento-mate',
          prompt: 'Dê mate sem afogar o rei preto.',
          fen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1',
          expected: ['c1c8'],
          hint: 'Procure um xeque. Se o rei preto não tem lance e não está em xeque, é empate.',
          success: 'Mate! Você deu xeque em vez de deixar o rei sem lances.',
          failure: 'Cuidado: isso não é mate. Quando for dar o golpe final, confirme que há xeque.',
        },
        {
          id: 'afogamento-evitar',
          prompt: 'Evite o afogamento e dê mate.',
          fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1',
          expected: ['g1g7'],
          hint: 'Dama em g6 deixaria o rei preto sem lances e sem xeque. Procure um lance com xeque.',
          success: 'Mate na casa g7, protegida pelo seu rei!',
          failure: 'Esse lance afoga ou deixa o rei fugir. Procure o xeque que o rei não escapa.',
        },
      ],
    },
  ],
}
