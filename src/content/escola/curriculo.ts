// Fase H1: currículo em 8 níveis (do iniciante ao grande mestre). Textos originais; posições e soluções em
// ./exerciciosData.ts (gerado e conferido por motor + chess.js; o teste valida cada linha).
import { EX_DATA, type RawEx } from './exerciciosData';
import type { Area, Exercicio, LicaoNivel, NivelCurriculo, PartidaMestre } from './types';

const INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const ex = (id: string, area: Area, r: RawEx, k: string): Exercicio => ({ id: `${id}-${k}`, fen: r[0], solucao: r[1].split(' '), tema: r[2], area });

interface Texto {
  id: string; titulo: string; area: Area; objetivo: string; explicacao: string[]; demoNota: string; foco: string;
  /** 'inicio' joga a partida da posição inicial; senão parte da posição de demonstração. */
  partida?: 'inicio';
}

function licao(nivel: number, t: Texto): LicaoNivel {
  const d = EX_DATA[t.id];
  const demo = ex(t.id, t.area, d.demo, 'demo');
  const lado = demo.fen.split(' ')[1] === 'b' ? 'b' : 'w';
  return {
    id: t.id, nivel, titulo: t.titulo, area: t.area, objetivo: t.objetivo, explicacao: t.explicacao, demoNota: t.demoNota,
    demo,
    exercicios: d.ex.map((r, i) => ex(t.id, t.area, r, String(i + 1))),
    partida: t.partida === 'inicio' ? { fen: INICIAL, lado: 'w', foco: t.foco } : { fen: demo.fen, lado, foco: t.foco },
  };
}

const L1: Texto[] = [
  { id: 'n1-mate1', titulo: 'Mate em um lance', area: 'tatica', objetivo: 'Achar o lance que dá xeque-mate quando ele existe.',
    explicacao: ['Xeque-mate é xeque sem saída: o rei não pode fugir, nem capturar, nem bloquear. Antes de qualquer lance, pergunte: "existe um xeque que prende o rei?".',
      'Olhe as casas ao redor do rei inimigo. Se peças dele ou casas atacadas por você fecham todas, um xeque basta. Dê todos os xeques possíveis e confira.'],
    demoNota: 'Repare nas casas vizinhas ao rei: todas estão ocupadas ou atacadas.', foco: 'procure sempre o xeque-mate antes de qualquer outro plano.' },
  { id: 'n1-solta', titulo: 'Peça solta: capture de graça', area: 'tatica', objetivo: 'Ver uma peça sem defesa e capturá-la sem perder nada.',
    explicacao: ['Peça solta é a que ninguém defende. Se você captura e o adversário não pode recapturar, ganhou material de graça.',
      'Antes de capturar, olhe a casa de chegada: alguém recaptura? Se não, capture. E ao jogar, deixe suas próprias peças defendidas.'],
    demoNota: 'A peça capturada não tem nenhuma defesa.', foco: 'capture o que estiver solto e não deixe suas peças soltas.' },
  { id: 'n1-troca', titulo: 'Troque a favor', area: 'tatica', objetivo: 'Capturar uma peça de maior valor com uma de menor valor.',
    explicacao: ['Peão vale 1, cavalo e bispo valem 3, torre 5, dama 9. Se você captura uma peça maior com uma menor, ganha material mesmo que o adversário recapture.',
      'Faça a conta da troca inteira: o que eu pego, o que eu perco. Troca boa é a que termina com saldo positivo.'],
    demoNota: 'Uma peça menor captura uma maior; o saldo final é a seu favor.', foco: 'faça trocas só quando o saldo de material for bom para você.' },
];
const L2: Texto[] = [
  { id: 'n2-garfo', titulo: 'Garfos', area: 'tatica', objetivo: 'Atacar duas peças ao mesmo tempo com um só lance.',
    explicacao: ['Garfo é um lance que ataca duas ou mais peças juntas. O adversário só consegue salvar uma, e você ganha a outra. O cavalo é o rei dos garfos, mas dama, torre e peões também fazem.',
      'Procure uma casa onde sua peça ataque dois alvos valiosos ou um alvo e o rei. Se a casa for segura, é garfo.'],
    demoNota: 'A peça que se move ataca dois alvos de uma vez.', foco: 'procure casas onde uma peça sua ataque dois alvos.' },
  { id: 'n2-mate2', titulo: 'Mate em dois lances', area: 'calculo', objetivo: 'Calcular um lance forçante e o mate seguinte.',
    explicacao: ['No mate em dois você joga um lance, o adversário responde e você dá o mate. Quase sempre o primeiro lance é um xeque ou uma ameaça de mate que não tem defesa.',
      'Calcule em ordem: meu lance, todas as respostas dele, meu mate. Se existir uma resposta que escapa, o lance não serve.'],
    demoNota: 'O primeiro lance tira as casas de fuga; o segundo dá o mate.', foco: 'calcule os xeques e as ameaças de mate dos dois lados.' },
  { id: 'n2-xeque', titulo: 'Xeque que ganha material', area: 'tatica', objetivo: 'Usar um xeque para ganhar uma peça logo em seguida.',
    explicacao: ['O xeque obriga o adversário a responder. Se um xeque ataca outra peça ao mesmo tempo, ele cuida do rei e você pega a peça.',
      'Dê os xeques disponíveis e olhe o que cada um ataca. O melhor é o que ganha material sem arriscar nada.'],
    demoNota: 'O xeque obriga uma resposta e deixa uma peça sem defesa.', foco: 'use xeques para ganhar tempo e material.' },
];
const L3: Texto[] = [
  { id: 'n3-dupla', titulo: 'Ameaça dupla', area: 'tatica', objetivo: 'Criar duas ameaças que o adversário não consegue parar de uma vez.',
    explicacao: ['Uma ameaça só se defende. Duas ameaças ao mesmo tempo, não. Pode ser um garfo, um ataque descoberto ou um lance que ameaça capturar e dar mate.',
      'Pergunte: "o que eu ameaço depois deste lance?". Se a resposta for "duas coisas", provavelmente você ganha material.'],
    demoNota: 'Depois do lance existem duas ameaças e só dá para parar uma.', foco: 'crie duas ameaças ao mesmo tempo.' },
  { id: 'n3-peoes', titulo: 'Finais de rei e peões', area: 'finais', objetivo: 'Usar o rei e a oposição para promover um peão.',
    explicacao: ['Nos finais o rei vira peça de ataque. Leve-o para a frente do peão e guie o peão para a promoção. A oposição (reis frente a frente com uma casa no meio) decide quem avança.',
      'Conte as casas: se o rei adversário chega antes ao quadrado do peão, ele para o peão. Se não, o peão corre e vira dama.'],
    demoNota: 'O rei e o peão trabalham juntos; o lance certo conquista a casa-chave.', foco: 'jogue o final com o rei bem à frente do peão.' },
  { id: 'n3-abertura', titulo: 'Armadilhas de abertura', area: 'abertura', objetivo: 'Aplicar e evitar armadilhas famosas dos primeiros lances.',
    explicacao: ['Muitas partidas curtas acabam em armadilhas: o adversário "ganha" uma peça e perde algo maior. Conhecer o padrão faz você punir o erro e não cair.',
      'Antes de capturar uma peça "de graça" nos primeiros lances, pergunte o que o lance deixa aberto: um xeque, uma coluna, um mate.'],
    demoNota: 'Um lance natural esconde um problema tático para quem o joga.', foco: 'desenvolva as peças e fique atento aos truques da abertura.', partida: 'inicio' },
];
const L4: Texto[] = [
  { id: 'n4-torre', titulo: 'Finais de torre', area: 'finais', objetivo: 'Jogar finais com torres: atividade, corte do rei e técnica do peão.',
    explicacao: ['Nos finais de torre a atividade vale mais que o material. Coloque a torre atrás do peão passado, corte o rei adversário numa fileira ou coluna e use a sétima fileira.',
      'Torre passiva perde. Mesmo com um peão a menos, uma torre ativa costuma salvar o empate.'],
    demoNota: 'A torre ativa e o rei bem colocados fazem a diferença.', foco: 'mantenha a torre ativa e o rei perto do peão.' },
  { id: 'n4-sacrificio', titulo: 'O sacrifício que vence', area: 'tatica', objetivo: 'Entregar material de propósito para ganhar mais depois.',
    explicacao: ['Sacrifício é dar material em troca de mate, de uma vantagem maior ou de uma posição ganha. Ele só vale se você calcula até o fim.',
      'Conte tudo: o que eu entrego, o que o adversário pode recusar, e o que sobra no fim. Se todas as respostas dele perdem, sacrifique.'],
    demoNota: 'O lance parece entregar material, mas as respostas forçadas pagam com juros.', foco: 'procure sacrifícios quando o rei adversário estiver exposto.' },
  { id: 'n4-posicional', titulo: 'O lance posicional', area: 'estrategia', objetivo: 'Escolher o lance que melhora a posição quando não há tática.',
    explicacao: ['Sem tática, melhore sua pior peça: leve o cavalo à casa forte, ocupe a coluna aberta, troque as peças ativas do adversário, proteja os pontos fracos.',
      'Pergunte: "qual é minha peça mais passiva e para onde ela quer ir?". O melhor lance quase sempre responde isso.'],
    demoNota: 'Nenhuma captura ou xeque: o melhor lance simplesmente melhora uma peça.', foco: 'melhore suas peças sem criar fraquezas.' },
];
const L5: Texto[] = [
  { id: 'n5-mate3', titulo: 'Mate em três lances', area: 'calculo', objetivo: 'Calcular linhas forçadas de três lances até o mate.',
    explicacao: ['Em mates de três lances os lances de quem ataca são forçantes: xeques, ameaças de mate e sacrifícios. Liste os lances forçantes e siga cada um até o fim.',
      'Se uma defesa do adversário escapa, volte e tente outro lance forçante. Organize o cálculo: um ramo de cada vez.'],
    demoNota: 'Cada lance limita as respostas até o mate inevitável.', foco: 'calcule só linhas forçadas e siga cada ramo até o fim.' },
  { id: 'n5-ataque', titulo: 'Sacrifícios e ataque ao rei', area: 'tatica', objetivo: 'Reconhecer quando um sacrifício abre o rei e decide a partida.',
    explicacao: ['Um sacrifício funciona quando você tem mais atacantes do que o rei tem defensores. Conte as peças que chegam ao ataque e as casas por onde o rei pode fugir.',
      'Os sacrifícios clássicos abrem colunas, desviam defensores e criam mates. Se você chega com tempo e peças, ataque.'],
    demoNota: 'Mais atacantes do que defensores: o sacrifício quebra a proteção do rei.', foco: 'ataque o rei quando tiver mais peças perto dele.' },
  { id: 'n5-defesa', titulo: 'Defesa precisa', area: 'estrategia', objetivo: 'Achar o único lance que salva a posição.',
    explicacao: ['Defender é calcular o que o adversário ameaça. Faça a pergunta dele: "se eu passasse a vez, o que ele jogaria?". Depois ache o lance que corta a ideia.',
      'Muitas vezes só existe um lance de defesa. Elimine os lances que perdem material ou deixam o mate e sobra o certo.'],
    demoNota: 'Só um lance segura a posição; os outros perdem.', foco: 'pense na ameaça do adversário antes de cada lance.' },
];
const L6: Texto[] = [
  { id: 'n6-morphy', titulo: 'Morphy e Anderssen: o ataque romântico', area: 'abertura', objetivo: 'Aprender com as partidas clássicas: desenvolvimento rápido, centro aberto e ataque.',
    explicacao: ['Paul Morphy mostrou no século 19 que quem desenvolve mais rápido e abre o centro ataca primeiro. Nas partidas dele e de Anderssen cada lance traz uma peça nova ao jogo.',
      'Os exercícios saem dessas partidas: em cada posição, procure o lance que o mestre jogou. Quase sempre é o mais forçante.'],
    demoNota: 'Posição de uma partida clássica: o mestre jogou o lance mais direto.', foco: 'desenvolva rápido e abra o centro quando seu rei estiver seguro.', partida: 'inicio' },
  { id: 'n6-capablanca', titulo: 'Capablanca: simplicidade e técnica', area: 'estrategia', objetivo: 'Ganhar posições com lances simples, trocas certas e boa técnica.',
    explicacao: ['José Raúl Capablanca jogava com naturalidade: peças ativas, trocas que simplificam em vantagem e finais impecáveis. Quase nunca complicava sem necessidade.',
      'Aprenda a perguntar: "qual é o lance mais simples e útil?". Estes exercícios pedem lances de posição e de técnica, não fogos de artifício.'],
    demoNota: 'O lance mais simples melhora a posição sem arriscar.', foco: 'jogue simples: peças ativas, trocas favoráveis e rei seguro.' },
  { id: 'n6-alekhine-tal', titulo: 'Alekhine e Tal: iniciativa e sacrifício', area: 'calculo', objetivo: 'Calcular sacrifícios de iniciativa como os de Alekhine e Tal.',
    explicacao: ['Alexander Alekhine e Mikhail Tal faziam o adversário viver sob ameaças. Tal sacrificava material para criar confusão e dar tempo ao ataque.',
      'A regra deles: o tempo vale mais que o material quando o rei adversário está exposto. Calcule os lances forçantes e decida.'],
    demoNota: 'Um sacrifício de iniciativa: o material volta, com juros, no ataque.', foco: 'procure a iniciativa e mantenha as ameaças.' },
];
const L7: Texto[] = [
  { id: 'n7-finais', titulo: 'Finais teóricos', area: 'finais', objetivo: 'Dominar finais que todo mestre sabe de cor.',
    explicacao: ['Finais teóricos são posições que a teoria já resolveu: oposição, regra do quadrado, rei no caminho do peão, finais de torre e bispo. Quem sabe não gasta tempo calculando.',
      'Estas posições têm um lance certo e vários que empatam ou perdem. Aprenda o padrão: a casa-chave, a oposição, o corte.'],
    demoNota: 'O lance certo vence; os outros deixam escapar o ponto.', foco: 'conheça o padrão do final e jogue o lance exato.' },
  { id: 'n7-calculo', titulo: 'Cálculo profundo', area: 'calculo', objetivo: 'Calcular linhas longas e achar o único lance forte.',
    explicacao: ['Mestres calculam em árvore: lances candidatos, respostas forçadas, posição final. Pare cada linha numa posição avaliável e não repita cálculo.',
      'Disciplina: liste candidatos (xeques, capturas, ameaças), calcule os forçantes primeiro e só depois os calmos.'],
    demoNota: 'A linha é longa, mas cada resposta é forçada.', foco: 'calcule linhas forçadas até uma posição clara.' },
  { id: 'n7-posicional', titulo: 'Estrutura e plano', area: 'estrategia', objetivo: 'Escolher lances de plano: estrutura de peões, casas fracas e peças certas.',
    explicacao: ['A estrutura de peões diz onde jogar: casas fracas, colunas semiabertas, peões isolados e atrasados. Seu plano nasce da estrutura.',
      'Ache a peça pior do adversário e ataque-a, ou leve a sua melhor peça à casa ideal. Pense em dois ou três lances à frente.'],
    demoNota: 'Um lance de plano: parece calmo, mas melhora tudo ao mesmo tempo.', foco: 'construa o plano a partir da estrutura de peões.' },
];
const L8: Texto[] = [
  { id: 'n8-estudos', titulo: 'Finais de precisão', area: 'finais', objetivo: 'Resolver finais onde cada lance precisa ser exato.',
    explicacao: ['Nos finais profundos um lance impreciso joga a vitória fora. Triangulação, tempo, oposição à distância e casas-chave decidem.',
      'Procure sempre o lance que ganha tempo (o "lance de espera") ou que tira uma casa ao rei adversário.'],
    demoNota: 'Só um lance vence; os outros, por pouco, empatam.', foco: 'jogue o final com precisão e conte os tempos.' },
  { id: 'n8-combinacoes', titulo: 'Combinações profundas', area: 'calculo', objetivo: 'Encontrar combinações longas com sacrifícios silenciosos.',
    explicacao: ['Combinações de nível mestre misturam lances silenciosos e sacrifícios. O lance-chave muitas vezes nem é xeque nem captura.',
      'Imagine a posição final e trabalhe de trás para frente: o que precisa acontecer para o ataque funcionar?'],
    demoNota: 'O lance-chave é silencioso, e só o cálculo mostra a força dele.', foco: 'calcule até a posição final e confirme o ataque.' },
  { id: 'n8-defesa', titulo: 'Defesa de mestre', area: 'estrategia', objetivo: 'Achar o único lance que segura uma posição difícil.',
    explicacao: ['Grandes mestres se defendem com precisão: eliminam a ameaça principal e a contra-ameaça do adversário, sem enfraquecer a própria posição.',
      'O truque é a profilaxia: antecipe a melhor jogada dele e tire a casa dela antes que ela aconteça.'],
    demoNota: 'O lance de defesa é único e frequentemente contraintuitivo.', foco: 'defenda com profilaxia e procure contra-ataque.' },
];

const NIVEL_META: Omit<NivelCurriculo, 'licoes'>[] = [
  { n: 1, id: 'peao', nome: 'Peão', peca: '♟', de: 0, ate: 800, resumo: 'Os primeiros passos: dar mate em um lance, capturar peças soltas e fazer trocas vantajosas.' },
  { n: 2, id: 'cavalo', nome: 'Cavalo', peca: '♞', de: 800, ate: 1100, resumo: 'Garfos, xeques que ganham material e mates em dois lances.' },
  { n: 3, id: 'bispo', nome: 'Bispo', peca: '♝', de: 1100, ate: 1400, resumo: 'Ameaças duplas, finais de peões e as armadilhas das aberturas.' },
  { n: 4, id: 'torre', nome: 'Torre', peca: '♜', de: 1400, ate: 1700, resumo: 'Finais de torre, sacrifícios que vencem e lances de posição.' },
  { n: 5, id: 'dama', nome: 'Dama', peca: '♛', de: 1700, ate: 1900, resumo: 'Mates em três lances, ataque ao rei e defesa precisa.' },
  { n: 6, id: 'rei', nome: 'Rei', peca: '♚', de: 1900, ate: 2100, resumo: 'Aprenda com os clássicos em domínio público: Morphy, Anderssen, Capablanca, Alekhine e Tal.' },
  { n: 7, id: 'mestre', nome: 'Mestre', peca: '★', de: 2100, ate: 2300, resumo: 'Finais teóricos, cálculo profundo e lances de plano.' },
  { n: 8, id: 'grande-mestre', nome: 'Grande Mestre', peca: '♔', de: 2300, ate: null, resumo: 'Finais de precisão, combinações profundas e defesa de mestre.' },
];

const TEXTOS = [L1, L2, L3, L4, L5, L6, L7, L8];
export const NIVEIS: NivelCurriculo[] = NIVEL_META.map((m, i) => ({ ...m, licoes: TEXTOS[i].map((t) => licao(m.n, t)) }));

export const nivelPorN = (n: number): NivelCurriculo | undefined => NIVEIS.find((x) => x.n === n);

/** Partidas de clássicos (domínio público) para "jogue como o mestre". Linhas principais conferidas por chess.js. */
const P = (s: string): string[] => s.replace(/\d+\./g, '').trim().split(/\s+/);
export const PARTIDAS_MESTRE: PartidaMestre[] = [
  { id: 'morphy-opera', titulo: 'A Ópera (Morphy)', brancas: 'Paul Morphy', pretas: 'Duque de Brunswick e Conde Isouard', ano: 1858, lado: 'w',
    resumo: 'Paris, 1858, no camarote da Ópera. Um modelo de desenvolvimento rápido, sacrifício e mate.',
    lances: P('1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.dxe5 Bxf3 5.Qxf3 dxe5 6.Bc4 Nf6 7.Qb3 Qe7 8.Nc3 c6 9.Bg5 b5 10.Nxb5 cxb5 11.Bxb5+ Nbd7 12.O-O-O Rd8 13.Rxd7 Rxd7 14.Rd1 Qe6 15.Bxd7+ Nxd7 16.Qb8+ Nxb8 17.Rd8#') },
  { id: 'anderssen-imortal', titulo: 'A Imortal (Anderssen)', brancas: 'Adolf Anderssen', pretas: 'Lionel Kieseritzky', ano: 1851, lado: 'w',
    resumo: 'Londres, 1851. Anderssen sacrifica as duas torres e a dama e dá mate com três peças leves.',
    lances: P('1.e4 e5 2.f4 exf4 3.Bc4 Qh4+ 4.Kf1 b5 5.Bxb5 Nf6 6.Nf3 Qh6 7.d3 Nh5 8.Nh4 Qg5 9.Nf5 c6 10.g4 Nf6 11.Rg1 cxb5 12.h4 Qg6 13.h5 Qg5 14.Qf3 Ng8 15.Bxf4 Qf6 16.Nc3 Bc5 17.Nd5 Qxb2 18.Bd6 Bxg1 19.e5 Qxa1+ 20.Ke2 Na6 21.Nxg7+ Kd8 22.Qf6+ Nxf6 23.Be7#') },
  { id: 'anderssen-sempreviva', titulo: 'A Sempre-Viva (Anderssen)', brancas: 'Adolf Anderssen', pretas: 'Jean Dufresne', ano: 1852, lado: 'w',
    resumo: 'Berlim, 1852. Um gambito Evans que termina em sacrifício de dama e mate com peças leves.',
    lances: P('1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O d3 8.Qb3 Qf6 9.e5 Qg6 10.Re1 Nge7 11.Ba3 b5 12.Qxb5 Rb8 13.Qa4 Bb6 14.Nbd2 Bb7 15.Ne4 Qf5 16.Bxd3 Qh5 17.Nf6+ gxf6 18.exf6 Rg8 19.Rad1 Qxf3 20.Rxe7+ Nxe7 21.Qxd7+ Kxd7 22.Bf5+ Ke8 23.Bd7+ Kf8 24.Bxe7#') },
  { id: 'legal', titulo: 'O Mate de Légal', brancas: 'Légal de Kermeur', pretas: 'Saint Brie', ano: 1750, lado: 'w',
    resumo: 'Paris, cerca de 1750. Légal entrega a dama e dá mate com cavalo e bispos.',
    lances: P('1.e4 e5 2.Nf3 d6 3.Bc4 Bg4 4.Nc3 g6 5.Nxe5 Bxd1 6.Bxf7+ Ke7 7.Nd5#') },
  { id: 'capablanca-marshall', titulo: 'Capablanca contra Marshall', brancas: 'Capablanca', pretas: 'Frank Marshall', ano: 1918, lado: 'w',
    resumo: 'Nova York, 1918. Capablanca recebe o ataque Marshall com calma e defende com precisão.',
    lances: P('1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Ba4 Nf6 5.O-O Be7 6.Re1 b5 7.Bb3 O-O 8.c3 d5 9.exd5 Nxd5 10.Nxe5 Nxe5 11.Rxe5 c6 12.d3 Bd6 13.Re1 Qh4 14.g3 Qh3') },
  { id: 'alekhine-freeman', titulo: 'Alekhine na Francesa', brancas: 'Alexander Alekhine', pretas: 'Freeman', ano: 1924, lado: 'w',
    resumo: 'Nova York, 1924. Linha aguda da Defesa Francesa (variante Winawer), com ataque cedo ao flanco do rei.',
    lances: P('1.e4 e6 2.d4 d5 3.Nc3 Bb4 4.e5 c5 5.a3 Bxc3+ 6.bxc3 Ne7 7.Qg4 Qc7 8.Qxg7 Rg8 9.Qxh7 cxd4 10.Ne2 Nbc6 11.f4 Bd7 12.Qd3 dxc3 13.Nxc3 Nxe5') },
  { id: 'tal-botvinnik', titulo: 'Tal contra Botvinnik', brancas: 'Mikhail Tal', pretas: 'Mikhail Botvinnik', ano: 1960, lado: 'w',
    resumo: 'Moscou, 1960. Match pelo título mundial; aqui o início da partida, no Gambito da Dama recusado.',
    lances: P('1.c4 Nf6 2.Nc3 e6 3.Nf3 d5 4.d4 Be7 5.Bg5 O-O 6.e3 Nbd7 7.Rc1 c6 8.Bd3 dxc4 9.Bxc4 Nd5 10.Bxe7 Qxe7 11.Ne4 N5f6 12.Bd3 c5 13.Qe2 b6 14.Nxf6+ Nxf6 15.O-O Bb7 16.Rfd1 Rad8') },
];
