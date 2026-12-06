/** Lições de cálculo e visualização: lances jogados na tela e depois escondidos; o aluno responde sem ver as peças. */
export interface LicaoCalculo {
  id: string;
  /** Nível do currículo (1 a 8) em que aparece. */
  nivel: number;
  titulo: string;
  /** Posição inicial (padrão: a inicial do xadrez). */
  fen?: string;
  /** Lances SAN mostrados na tela, um a um. */
  lances: string[];
  pergunta: string;
  /** 'casa': o aluno digita uma casa (ex.: b3). 'lance': digita o lance (ex.: Qxf7#). */
  tipo: 'casa' | 'lance';
  resposta: string;
  explicacao: string;
}

export const CALCULO: LicaoCalculo[] = [
  { id: 'calc-1', nivel: 1, titulo: 'Onde parou a dama?', lances: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5'], tipo: 'casa', resposta: 'a5',
    pergunta: 'Em que casa está a dama preta?', explicacao: 'A dama pegou o peão em d5, foi atacada pelo cavalo e recuou até a5.' },
  { id: 'calc-2', nivel: 2, titulo: 'O bispo que cravou', lances: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'd5'], tipo: 'casa', resposta: 'b4',
    pergunta: 'Em que casa está o bispo preto de casas escuras?', explicacao: 'O bispo foi para b4 e cravou o cavalo de c3 contra o rei em e1; não saiu de lá.' },
  { id: 'calc-3', nivel: 3, titulo: 'Linha espanhola em silêncio', lances: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6'], tipo: 'casa', resposta: 'b3',
    pergunta: 'Em que casa está o bispo branco?', explicacao: 'O bispo foi b5, a4 e, depois de ...b5, recuou para b3, mantendo a diagonal contra f7.' },
  { id: 'calc-4', nivel: 4, titulo: 'Ataque ao ponto f7', lances: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5', 'Nxd5'], tipo: 'lance', resposta: 'Nxf7',
    pergunta: 'Qual lance das brancas captura o peão de f7?', explicacao: 'O cavalo de g5 e o bispo de c4 atacam f7 duas vezes; o peão só era defendido pelo rei.' },
  { id: 'calc-5', nivel: 5, titulo: 'O bispo que fugiu de a5', lances: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O', 'd6', 'cxd4', 'Bb6'], tipo: 'casa', resposta: 'b6',
    pergunta: 'Em que casa está o bispo preto?', explicacao: 'Depois de ganhar o peão em b4, o bispo foi para a5 e, com a pressão no centro, voltou para b6.' },
  { id: 'calc-6', nivel: 6, titulo: 'Mate do pastor', lances: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6'], tipo: 'lance', resposta: 'Qxf7#',
    pergunta: 'Qual é o lance que dá mate em uma jogada?', explicacao: 'A dama em h5 e o bispo em c4 atacam f7; capturar com a dama é mate, porque o bispo a protege.' },
  { id: 'calc-7', nivel: 7, titulo: 'Trocas no Gambito da Dama', lances: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'h6', 'Bh4', 'b6', 'cxd5', 'Nxd5', 'Bxe7', 'Qxe7', 'Nxd5', 'exd5'], tipo: 'casa', resposta: 'e7',
    pergunta: 'Em que casa está a dama preta?', explicacao: 'Depois de trocar os bispos, a dama recapturou em e7 e ficou lá; depois das trocas de cavalos, o peão e6 foi para d5.' },
  { id: 'calc-8', nivel: 8, titulo: 'Siciliana com roque grande', lances: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e5', 'Nb3', 'Be6', 'f3', 'Be7', 'Qd2', 'O-O', 'O-O-O', 'Nbd7'], tipo: 'casa', resposta: 'c1',
    pergunta: 'Em que casa está o rei branco?', explicacao: 'O roque grande leva o rei para c1 e a torre para d1.' },
];

export const calculoDoNivel = (n: number): LicaoCalculo[] => CALCULO.filter((l) => l.nivel === n);
