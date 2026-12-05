import type { LessonModule } from './types'

export const moduleAberturas: LessonModule = {
  id: 'aberturas',
  title: 'Aberturas',
  lessons: [
    {
      id: 'italiana',
      title: 'Abertura Italiana',
      paragraphs: [
        'Na Italiana (1.e4 e5 2.Cf3 Cc6 3.Bc4) o bispo mira o ponto fraco f7 e as peças saem rápido.',
        'A ideia é controlar o centro, desenvolver cavalos e bispos e fazer o roque cedo.',
      ],
      exercises: [
        {
          id: 'italiana-bispo',
          prompt: 'Jogue a Italiana: desenvolva o bispo para c4.',
          fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
          expected: ['f1c4'],
          hint: 'O bispo de casas claras sai da f1 para a diagonal que mira f7.',
          success: 'Italiana! O bispo já pressiona f7.',
          failure: 'Aqui buscamos a Italiana: leve o bispo para c4.',
        },
        {
          id: 'italiana-c3',
          prompt: 'Prepare o centro com um lance de peão.',
          fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
          expected: ['c2c3', 'd2d3'],
          hint: 'Um peão na coluna c ou d prepara o avanço d4.',
          success: 'Bom! Você prepara o centro com calma.',
          failure: 'Prefira um lance de peão que prepare d4, em vez de arriscar a dama.',
        },
        {
          id: 'italiana-roque',
          prompt: 'Coloque o rei em segurança.',
          fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 2 5',
          expected: ['e1g1'],
          hint: 'Mova o rei duas casas para o lado da torre.',
          success: 'Roque feito! Rei seguro e torre ativa.',
          failure: 'O rei no centro é arriscado. Faça o roque curto.',
        },
      ],
    },
    {
      id: 'siciliana',
      title: 'Defesa Siciliana',
      paragraphs: [
        'A Siciliana (1.e4 c5) é a defesa mais combativa contra 1.e4. As pretas trocam um peão lateral por um do centro.',
        'O jogo fica desequilibrado: as brancas costumam atacar o rei e as pretas, a ala da dama.',
      ],
      exercises: [
        {
          id: 'siciliana-cf3',
          prompt: 'Brancas: desenvolva o cavalo contra a Siciliana.',
          fen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
          expected: ['g1f3'],
          hint: 'O cavalo do rei vai para f3 e controla d4.',
          success: 'Cf3 é o lance mais comum.',
          failure: 'Desenvolva o cavalo do rei: ele controla o centro.',
        },
        {
          id: 'siciliana-captura',
          prompt: 'Pretas: capture o peão central.',
          fen: 'rnbqkbnr/pp2pppp/3p4/2p5/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 3',
          expected: ['c5d4'],
          hint: 'O peão c5 ataca d4. Essa é a troca típica da Siciliana.',
          success: 'Exato! Peão lateral por peão central.',
          failure: 'Na Siciliana as pretas trocam em d4.',
        },
        {
          id: 'siciliana-cf6',
          prompt: 'Pretas: ataque o peão de e4.',
          fen: 'rnbqkbnr/pp2pppp/3p4/8/3NP3/8/PPP2PPP/RNBQKB1R b KQkq - 0 4',
          expected: ['g8f6', 'b8c6'],
          hint: 'Desenvolva um cavalo que pressione e4 ou o centro.',
          success: 'Bom! Peça desenvolvida e com pressão.',
          failure: 'Prefira desenvolver um cavalo a gastar tempo com peões.',
        },
      ],
    },
    {
      id: 'gambito-dama',
      title: 'Gambito da Dama',
      paragraphs: [
        'No Gambito da Dama (1.d4 d5 2.c4) as brancas oferecem o peão c, mas é mais ideia do que sacrifício: quem captura perde o centro.',
        'Se as pretas aceitarem, as brancas desenvolvem rápido e recuperam o peão sem pressa.',
      ],
      exercises: [
        {
          id: 'gambito-c4',
          prompt: 'Jogue o gambito: ataque o peão d5.',
          fen: 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2',
          expected: ['c2c4'],
          hint: 'O peão da coluna c vai duas casas.',
          success: 'Gambito da Dama! Você disputa o centro.',
          failure: 'O gambito começa com c4.',
        },
        {
          id: 'gambito-desenvolver',
          prompt: 'As pretas defenderam com e6. Desenvolva um cavalo.',
          fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3',
          expected: ['b1c3', 'g1f3'],
          hint: 'Cavalos saem antes dos bispos.',
          success: 'Bom desenvolvimento!',
          failure: 'Tire um cavalo para jogo antes de mexer em outras peças.',
        },
        {
          id: 'gambito-aceito',
          prompt: 'As pretas capturaram em c4. Prepare a recaptura sem pressa.',
          fen: 'rnbqkbnr/ppp1pppp/8/8/2pP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3',
          expected: ['e2e3', 'g1f3'],
          hint: 'Abra caminho ao bispo ou desenvolva o cavalo.',
          success: 'Certo! O peão c4 será recuperado.',
          failure: 'Sem pressa: desenvolva uma peça ou abra o bispo com e3.',
        },
      ],
    },
  ],
}
