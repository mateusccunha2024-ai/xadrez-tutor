import type { ColecaoHist } from './tipos';

export const cp: ColecaoHist = {
  id: 'cp',
  nome: 'Cafés de Paris',
  tabuleiros: [
    ['marmore', 'c', 'Mesa de café', '#efeae2', '#8d8780', 'veios', '#ffffff', 'Nos cafés parisienses do século XVIII, o tabuleiro ia direto sobre a mesinha de pedra. Jogava-se entre uma xícara e outra, com plateia em volta.'],
    ['nogueira', 'c', 'Nogueira do salão', '#ecd3ab', '#7b4d2b', 'riscas', '#3c200c', 'Móveis de nogueira eram comuns nos salões franceses. Cafés alugavam tabuleiros por hora aos frequentadores.'],
    ['ladrilho', 'r', 'Piso do Palais-Royal', '#f4ead6', '#3f5a68', 'ladrilho', '#d9b45c', 'O Café de la Régence ficava na praça do Palais-Royal e era o ponto de encontro do xadrez em Paris. Filósofos como Diderot frequentavam suas mesas.'],
    ['veludo', 'e', 'Veludo grená', '#f6e2cf', '#7c1f33', 'losangos', '#f0c46a', 'Salões elegantes do século XVIII usavam veludo grená em cadeiras e cortinas. A nobreza também aprendia xadrez como parte da boa educação.'],
    ['velas', 'm', 'Mesa à luz de velas', '#f7dfa6', '#4a2c14', 'raios', '#ffb33a', 'No Café de la Régence, quem jogava à noite pagava um extra pelas velas ao lado do tabuleiro. A luz era parte do preço da partida.'],
  ],
  pecas: [
    ['marfim', 'c', 'Marfim antigo', '#fffaf0', '#e8d9b8', '#6d5528', '#5b4a42', '#2b201c', '#120c0a', 'Antes do padrão moderno, a França usava conjuntos torneados e esguios, chamados de estilo Régence. O nome vem do famoso café.'],
    ['buxo', 'c', 'Buxo e ébano', '#fff1d2', '#d6ad6b', '#70491c', '#3c302c', '#181210', '#000000', 'Buxo para as claras e madeira escura para as pretas: uma dupla clássica de artesãos europeus. As peças eram torneadas uma a uma.'],
    ['porcelana', 'r', 'Porcelana azul', '#ffffff', '#dbe7fb', '#2b4f9a', '#4a70c4', '#1c2f66', '#0a1232', 'A porcelana azul e branca era moda na Europa do século XVIII. Manufaturas francesas também produziram jogos de luxo.'],
    ['cafe', 'e', 'Café e creme', '#fff7ea', '#f0cf9f', '#8a5424', '#8a5230', '#3b1d0c', '#190b03', 'O café era a bebida da moda e deu nome aos lugares onde se jogava. Em Paris, falar de xadrez era falar de café.'],
    ['realeza', 'm', 'Flor real', '#fff9df', '#f3d77a', '#8a6500', '#3552a8', '#13245c', '#f3d77a', 'A flor-de-lis era o símbolo da monarquia francesa até a Revolução. O xadrez atravessou o período e seguiu nos cafés.'],
  ],
  fundos: [
    ['toldo', 'c', 'Toldo do café', 'escuro', '#5d1f2b', '#2b0d14', 'riscas', '#e8cfa0', 'Os cafés de Paris viraram salas de estar da cidade no século XVIII. Ali se lia jornal, se discutia política e se jogava.'],
    ['azulejo', 'c', 'Piso xadrez', 'claro', '#f7efe0', '#e9d9bb', 'quadros', '#6b4a33', 'Pisos em quadrados alternados eram comuns em salões europeus. Eles lembram um tabuleiro gigante.'],
    ['papel', 'r', 'Papel de parede rococó', 'claro', '#f6e6ea', '#e7c9d2', 'folhas', '#9a4560', 'O rococó, cheio de curvas e folhagens, marcou a decoração francesa do século XVIII.'],
    ['noite', 'r', 'Galerias à noite', 'escuro', '#17213f', '#070a16', 'arcos', '#f3c766', 'As galerias em arcos do Palais-Royal reuniam lojas, cafés e jogadores até tarde.'],
    ['lustres', 'e', 'Salão dos lustres', 'escuro', '#3a2414', '#120a05', 'estrelas', '#ffd98a', 'Cafés elegantes usavam espelhos e lustres de velas para iluminar as mesas. O brilho ajudava quem jogava até a noite.'],
  ],
  molduras: [
    ['latao', 'c', 'Moldura de latão', 'liso', '#c89b4a', '#7d5a1e', 'Espelhos com molduras de latão decoravam os cafés e deixavam a sala mais clara.'],
    ['porcelana', 'r', 'Moldura de porcelana', 'contas', '#f4f7ff', '#2b4f9a', 'Azul sobre branco era a assinatura da louça fina da época.'],
    ['rococo', 'r', 'Moldura rococó', 'laurel', '#d9b45c', '#8a6a24', 'Folhas e volutas douradas são a marca do estilo rococó.'],
    ['candelabro', 'e', 'Moldura de candelabro', 'raios', '#ffc24a', '#8a4b12', 'As velas dos candelabros permitiam que as partidas continuassem depois do pôr do sol.'],
  ],
  hans: [
    ['tricornio', 'c', 'Tricórnio', 'cabeca', 'tricornio', '#2e2430', '#d9b45c', 'O chapéu de três pontas era o mais usado pelos homens na Europa do século XVIII.'],
    ['jabot', 'c', 'Lenço de renda', 'pescoco', 'lenco', '#f8f3e8', '#cdbf9f', 'O jabot, um babado de renda no peito, completava o traje elegante dos salões.'],
    ['peruca', 'r', 'Peruca empoada', 'cabeca', 'peruca', '#e9e6e0', '#b9b4ab', 'Perucas brancas de pó eram moda entre nobres e burgueses antes da Revolução Francesa.'],
    ['monoculo', 'e', 'Lente de salão', 'rosto', 'monoculo', '#c89b4a', '#cfe8f5', 'Lentes de mão e de um olho só eram usadas para ler jornais nos cafés.'],
    ['casaca', 'm', 'Casaca de veludo', 'pescoco', 'casaco', '#6d1f3a', '#d9b45c', 'A casaca longa com botões dourados era o traje de gala masculino do século XVIII.'],
    ['olhos-vendados', 'l', 'Venda da partida às cegas', 'rosto', 'visor', '#3a2b52', '#d9b45c', 'No século XVIII, o francês Philidor assombrou Paris e Londres jogando várias partidas sem ver o tabuleiro. Jornais da época trataram o feito como um prodígio.'],
  ],
};
