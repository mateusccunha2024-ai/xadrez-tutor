import type { ColecaoHist } from './tipos';

export const er: ColecaoHist = {
  id: 'er',
  nome: 'Era Romântica',
  tabuleiros: [
    ['mogno', 'c', 'Mogno vitoriano', '#f1d6b4', '#7a2f1d', 'riscas', '#35100a', 'O mogno era a madeira preferida dos móveis vitorianos. Clubes ingleses jogavam em mesas assim.'],
    ['jornal', 'c', 'Coluna de jornal', '#f1ebd8', '#8c8674', 'grade', '#2b261e', 'No século XIX os jornais passaram a publicar partidas e problemas. O xadrez chegou a milhares de leitores.'],
    ['cristal', 'r', 'Palácio de Cristal', '#eaf6fb', '#4f7f9c', 'arcos', '#ffffff', 'Londres recebeu em 1851 a Grande Exposição, num palácio de ferro e vidro. No mesmo ano a cidade sediou o primeiro grande torneio internacional, vencido por Adolf Anderssen.'],
    ['sacrificio', 'e', 'Sacrifício rubro', '#fbe0d0', '#9e2b2b', 'raios', '#ffd27a', 'Os românticos preferiam atacar e sacrificar peças a defender. A vitória bonita valia quase mais que o ponto.'],
    ['opera', 'm', 'Camarote da ópera', '#f8e3b0', '#5b1630', 'losangos', '#ffd45e', 'Em 1858, em Paris, Paul Morphy jogou uma partida famosa num camarote de ópera contra um duque e um conde. Ela ainda é usada para ensinar desenvolvimento.'],
  ],
  pecas: [
    ['torneado', 'c', 'Torno inglês', '#fff5dc', '#ddb981', '#6a4a1e', '#5a2a1c', '#2e1008', '#120502', 'Em 1849 foi registrado em Londres o desenho Staunton. Ele virou o padrão do xadrez de competição até hoje.'],
    ['marfim', 'c', 'Marfim e rubro', '#fffdf4', '#eadfc2', '#7a6436', '#b8323a', '#6b0f18', '#300408', 'No século XIX muitos conjuntos usavam branco contra vermelho em vez de preto.'],
    ['cristal', 'r', 'Vidro da Exposição', '#ffffff', '#cfeefa', '#2f7f9e', '#5fa9c4', '#1d5a78', '#082b3d', 'A Grande Exposição de 1851 celebrou o vidro e o ferro como maravilhas da indústria.'],
    ['ouro', 'e', 'Sempre-viva dourada', '#fff8d0', '#ffd257', '#7a5200', '#2f6b4a', '#0f3a26', '#ffd257', 'A Partida Sempre-Viva, de Anderssen contra Dufresne, em 1852, ganhou o nome pela combinação final que os livros repetem até hoje.'],
    ['imortal', 'm', 'Rubi imortal', '#fff0f0', '#ffb3b3', '#8a1020', '#8a1020', '#3a0209', '#ffcf6a', 'Na Partida Imortal, Anderssen entregou bispo, as duas torres e a dama antes de dar mate em Kieseritzky.'],
  ],
  fundos: [
    ['fog', 'c', 'Névoa de Londres', 'escuro', '#56606b', '#22272e', 'ondas', '#dfe6ee', 'Londres era a maior cidade do mundo em meados do século XIX, e a névoa fazia parte da paisagem.'],
    ['gas', 'c', 'Lampiões a gás', 'escuro', '#2a2140', '#0d0a18', 'estrelas', '#ffcf6a', 'Lampiões a gás iluminavam as ruas e os salões onde se jogava à noite.'],
    ['exposicao', 'r', 'Galeria de ferro', 'claro', '#e6f3f8', '#bcd9e6', 'colunas', '#3a6a82', 'O Palácio de Cristal era feito de módulos de ferro e vidro montados em poucos meses.'],
    ['divan', 'r', 'Divã de xadrez', 'escuro', '#3b1a14', '#160806', 'losangos', '#d9a85c', 'O Simpson’s Divan, em Londres, era um salão onde os melhores se enfrentavam. Lá foi jogada a Partida Imortal, em 1851.'],
    ['salao', 'e', 'Salão vitoriano', 'escuro', '#14322a', '#06140f', 'folhas', '#c9a85a', 'Papéis de parede escuros com folhagens cobriam os salões vitorianos.'],
  ],
  molduras: [
    ['ferro', 'c', 'Moldura de ferro fundido', 'tracos', '#8b929c', '#3a4048', 'O ferro fundido era o material símbolo da indústria do século XIX.'],
    ['vidraca', 'r', 'Moldura de vidraça', 'blocos', '#bfe6f5', '#4f7f9c', 'Milhares de placas de vidro formavam o Palácio de Cristal.'],
    ['camafeu', 'r', 'Moldura de camafeu', 'duplo', '#e8d8b8', '#7a2f1d', 'Camafeus e retratos ovais eram lembranças comuns da era vitoriana.'],
    ['sempreviva', 'e', 'Moldura sempre-viva', 'laurel', '#5fbf6a', '#1f6e3b', 'A sempre-viva é a flor que não murcha, apelido dado à partida de 1852.'],
  ],
  hans: [
    ['cartola', 'c', 'Cartola de 1851', 'cabeca', 'cartola', '#1c1a20', '#5b1630', 'A cartola era o chapéu do cavalheiro vitoriano.'],
    ['gravata', 'c', 'Gravata plastrom', 'pescoco', 'lenco', '#6b1f2c', '#d9a85c', 'O plastrom, um lenço largo no pescoço, completava o traje formal da época.'],
    ['colete', 'r', 'Colete de brocado', 'pescoco', 'colete', '#2f4a3a', '#d9b45c', 'Coletes bordados davam cor ao traje escuro dos cavalheiros.'],
    ['bigode', 'e', 'Bigode vitoriano', 'rosto', 'bigode', '#4a2e18', '#000000', 'Bigodes e costeletas fartos eram moda entre os homens do século XIX.'],
    ['fraque', 'm', 'Fraque do torneio', 'pescoco', 'casaco', '#1f2433', '#c9ccd4', 'Os participantes do torneio de 1851 jogavam em traje formal. Partidas podiam durar muitas horas, pois não havia relógio.'],
    ['imortal', 'l', 'Faixa da Partida Imortal', 'pescoco', 'medalha', '#ffd257', '#8a1020', 'Londres, 21 de junho de 1851: Anderssen venceu Kieseritzky sacrificando quase tudo. A partida ficou conhecida como Imortal.'],
  ],
};
