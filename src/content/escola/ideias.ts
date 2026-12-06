/** Ideias por abertura: 3 planos típicos e 2 armadilhas comuns (texto original). A chave é o id da lição em aberturas.ts. */
export interface IdeiasAbertura { planos: [string, string, string]; armadilhas: [string, string] }

export const IDEIAS_ABERTURA: Record<string, IdeiasAbertura> = {
  'ab-italiana': {
    planos: ['Monte o centro com c3 e d3 e só abra com d4 quando estiver tudo pronto.', 'Leve o cavalo de b1 a d2 e depois a f1 e g3, para apoiar um ataque ao lado do rei.', 'Guarde o bispo de c4 com Bb3 e mantenha a diagonal contra f7.'],
    armadilhas: ['Se jogar d4 cedo demais, as pretas trocam no centro e ganham tempo com ...Bb4+ ou ...Nxe4.', 'Pretas: não se distraia com ...Nxe4 sem checar Re1 e a cravada na coluna e.'],
  },
  'ab-giuoco-piano': {
    planos: ['Ocupe o centro com c3 e d4 e abra a diagonal do bispo de c4.', 'Responda ...Bb4+ com Bd2 ou Nc3 e mantenha seu par de peões centrais.', 'Mire o peão de f7 com o bispo e a dama, e termine o roque antes de abrir mais.'],
    armadilhas: ['Depois de d4, se tomar com o peão em vez de recapturar, a dama preta pode pegar o peão de e4 com xeque.', 'Pretas: ...Nxe4 sem cuidado pode perder uma peça para Qd5 ou Bxf7+ com garfo.'],
  },
  'ab-ruy-lopez': {
    planos: ['Faça pressão sobre o cavalo de c6, que defende o peão de e5.', 'Prepare c3 e d4 para abrir o centro com todas as peças desenvolvidas.', 'Guarde o bispo recuando para b3 quando as pretas atacarem com ...b5.'],
    armadilhas: ['Se as pretas tomarem o peão e4 cedo, a coluna e se abre e Re1 aponta ao rei.', 'Brancas: não tome o cavalo de c6 e depois o peão de e5 sem calcular: a dama preta pode responder com ...Qd4.'],
  },
  'ab-escocesa': {
    planos: ['Abra o centro cedo com d4 e deixe suas peças ficarem ativas.', 'Troque os cavalos centrais para ficar com espaço e a dama bem colocada.', 'Evite que as pretas fiquem com os dois bispos sem uma compensação concreta.'],
    armadilhas: ['Brancas: depois de Nxc6 bxc6 e5, a dama preta ataca o peão de e5; guarde-o com Qe2 e não deixe cair.', 'Pretas: depois de d4, não ataque a dama em d4 com ...Qh4 sem checar Nc3: as brancas desenvolvem ganhando tempo.'],
  },
  'ab-gd-aceito': {
    planos: ['Recupere o peão com e3 e Bxc4, sem pressa; o peão não vai fugir.', 'Jogue com o centro d4 e depois mude para um lance de peões, como e4, quando as pretas relaxarem.', 'Procure a coluna c e a diagonal a6-f1 para controlar o jogo.'],
    armadilhas: ['Pretas: tentar guardar o peão com ...b5 e deixar o lado da dama fraco pode perder material para a4.', 'Brancas: se jogar e4 cedo sem apoio, ...e5 pode tomar o centro.'],
  },
  'ab-gd-recusado': {
    planos: ['Desenvolva com Nc3, Bg5 e e3 e mantenha a estrutura sólida no centro.', 'Prepare Bd3 e depois c5 ou e4 para abrir o jogo no momento certo.', 'Fique atento à cravada do cavalo de f6 com Bg5: o rei adversário se complica.'],
    armadilhas: ['Cuidado com a "armadilha de Elefante": ...Nxd5! quando o cavalo de c3 toma em d5, as pretas ganham uma peça.', 'Pretas: não troque dxc4 sem plano: as brancas ganham o centro com e4.'],
  },
  'ab-london': {
    planos: ['Monte a estrutura d4, e3, Bf4, Nf3 e c3 sem pensar muito: é um sistema.', 'Quando estiver pronto, ataque o centro com e4 ou ataque o rei com Bg3.', 'Ponha o bispo de f4 numa casa segura contra ...Nh5 e ...Bd6.'],
    armadilhas: ['Se o bispo ficar em f4 sem defesa, ...Qb6 ataca b2 e pode custar um peão.', 'Pretas: ...c5 sem terminar o desenvolvimento deixa o peão de d4 atacado por Bb5+ e outros lances.'],
  },
  'ab-inglesa': {
    planos: ['Jogue g3 e Bg2 e controle o centro de longe, com as peças.', 'Esteja pronto para d4 ou e4 quando as pretas ficarem sem espaço.', 'Use a coluna c e o lado da dama para criar pressão com b4 ou Qa4.'],
    armadilhas: ['Brancas: se trocar cavalos cedo no centro, ...d5 abre as pretas e eles ficam com espaço.', 'Pretas: não deixe as brancas jogar d4 sem resposta; ...e4 pode pegar o centro, mas cuide das peças soltas.'],
  },
  'ab-vienense': {
    planos: ['Prepare f4 para atacar o centro, com o cavalo de c3 apoiando.', 'Procure um ataque rápido na ala do rei com Bc4 e Qh5 se as pretas ficarem passivas.', 'Evite abrir o jogo sem estar desenvolvido: o rei branco também fica exposto.'],
    armadilhas: ['Se jogar f4 sem preparo, ...d5 e ...Nxe4 deixam o rei branco no meio.', 'Pretas: ...Bc5 e ...Qh4+ podem ser perigosos se o rei branco ainda não rocou.'],
  },
  'ab-dois-cavalos': {
    planos: ['Responda com ...Nf6 e ...d5 para disputar o centro.', 'Depois de Ng5, ataque o centro e use ...Na5 para trocar o bispo.', 'Fique atento: o peão de f7 é o alvo; proteja-o ou conte com o contra-ataque.'],
    armadilhas: ['Brancas: se as pretas jogarem ...Nxd5 em vez de ...Na5, o Fígado Frito (Nxf7) fica perigoso para o rei preto.', 'Pretas: ...Nxd5? deixa f7 sem defesa; prefira ...Na5 e troque o bispo.'],
  },
  'ab-eslava': {
    planos: ['Apoie d5 com ...c6 e leve o bispo de c8 para fora antes de ...e6.', 'Recupere o peão de c4 com ...b5 ou ...Bxc4 sem enfraquecer demais.', 'Mantenha uma estrutura sólida e jogue ...e5 mais tarde.'],
    armadilhas: ['Pretas: se o bispo de c8 for preso por ...e6 antes de sair, ele pode ficar fora de jogo por muito tempo.', 'Brancas: não vá atrás do peão com a dama; as pretas ganham tempo com ...Nbd7.'],
  },
  'ab-najdorf': {
    planos: ['Use ...a6 para preparar ...b5 e ganhar espaço no lado da dama.', 'Controle o centro com ...e5 e ...Be7, e o cavalo de d4 sai da casa.', 'Procure contrajogo com ...Qc7 e ...Rc8 contra o rei adversário.'],
    armadilhas: ['Pretas: ...Qxb2 pegando o peão perde tempo e pode virar um ataque ao rei se as brancas tiverem as peças prontas.', 'Brancas: Bg5 e Nf5 podem atacar, mas confira se ...Nxe4 não vira uma tática para as pretas.'],
  },
  'ab-dragao': {
    planos: ['Fiancheteie o bispo para g7: a longa diagonal mira o lado da dama adversária.', 'Faça o roque e ataque com ...Rc8 e ...Nxd4 trocando peças.', 'Contra Be3, f3 e Qd2, prepare ...h5 para um ataque rápido.'],
    armadilhas: ['Pretas: ...Nxe4 cedo pode perder uma peça para Nxe4 e a coluna d.', 'Brancas: no ataque do Dragão, o roque grande e h4 podem ser perigosos se as pretas já tiverem a coluna h.'],
  },
  'ab-francesa': {
    planos: ['Ataque o centro com ...c5, o lance típico da Francesa.', 'Ponha o bispo de c8 em jogo (..b6 e ..Ba6 ou ..Bd7), ele costuma ficar preso por trás dos peões.', 'Se o branco avançar e5, minere a base com ...f6.'],
    armadilhas: ['Pretas: o bispo de c8 preso é o problema clássico; resolva antes que as brancas ataquem.', 'Brancas: Bxh7+ (sacrifício grego) funciona só se o cavalo e a dama estiverem prontos.'],
  },
  'ab-caro-kann': {
    planos: ['Ocupe o centro com ...c6 e ...d5 e coloque o bispo de c8 fora da corrente de peões.', 'Troque as peças leves e jogue um final sólido, com boa estrutura.', 'Se as brancas avançarem e5, prepare ...c5 para romper.'],
    armadilhas: ['Pretas: o bispo sai para f5 antes de ...e6; se vier ...e6 primeiro, o bispo fica preso atrás dos peões.', 'Brancas: depois de Nxe4 Bf5, evite h4 sem calcular: ...h6 e ...h5 ganham tempo para as pretas.'],
  },
  'ab-escandinava': {
    planos: ['Retome em d5 com a dama e recue para a5 ou d6, onde ela fica ativa.', 'Desenvolva rápido, com ...Nf6, ...c6 e ...Bf5, e faça o roque.', 'Ataque o centro com ...e5 quando as brancas ficarem sem apoio.'],
    armadilhas: ['Pretas: se a dama ficar sozinha no centro sem apoio, as brancas ganham tempo com Nc3 e Bb5+.', 'Brancas: depois de Nc3 Qa5, d4 pode permitir ...c6 com um bom jogo das pretas.'],
  },
  'ab-pirc': {
    planos: ['Deixe as brancas tomarem o centro e depois ataque com ...c5 ou ...e5.', 'Fiancheteie o bispo em g7 e faça o roque curto.', 'Jogue ...Nbd7 e ...c6 para apoiar ...e5.'],
    armadilhas: ['Pretas: as brancas têm muito espaço; se não atacar o centro, vira um ataque forte com e5.', 'Brancas: um ataque de peões (f4, e5) sem apoio pode ser contra-atacado por ...c5 e ...Nc6.'],
  },
  'ab-india-rei': {
    planos: ['Faça o roque curto cedo e use o bispo de g7 como peça forte na diagonal.', 'Ataque o centro com ...e5 ou ...c5 no momento certo.', 'Quando as brancas fecharem o centro, lance os peões f5 e g5 contra o rei adversário.'],
    armadilhas: ['Pretas: se esperar demais, o ataque das brancas no lado da dama (c5) chega antes.', 'Brancas: se deixar as pretas jogarem ...Nxe4 depois de e5, cuide do cavalo e da dama.'],
  },
  'ab-nimzo-india': {
    planos: ['Crave o cavalo de c3 com ...Bb4 e depois troque se for útil.', 'Jogue ...d5, ...c5 e ...O-O para disputar o centro.', 'Mire os peões dobrados em c das brancas se elas trocarem em c3.'],
    armadilhas: ['Brancas: se não rocar logo, ...Bxc3+ e ...Ne4 podem ser incômodos.', 'Pretas: se o bispo trocar em c3 e as brancas tiverem o par de bispos, o ataque pode ficar forte.'],
  },
  'ab-holandesa': {
    planos: ['Controle e4 com ...f5 e leve o cavalo a f6, com o bispo em e7.', 'Faça o roque curto e prepare ...Ne4 se as brancas deixarem.', 'Procure o ataque no lado do rei com ...Qe8, ...Qh5 e ...Ng4.'],
    armadilhas: ['Pretas: o rei fica exposto na diagonal a2-g8; um xeque de Qb3 ou o cavalo em h3 e f4 pode ser perigoso.', 'Brancas: depois de ...f5, o lance h3 e g4 pode abrir o rei preto, mas também o seu.'],
  },
  'ab-petrov': {
    planos: ['Ataque o cavalo de e5 antes de tomá-lo: simétrico, mas com iniciativa depois de ...d6.', 'Troque as peças e jogue uma posição equilibrada com um final seguro.', 'Evite pegar o peão de e4 cedo sem calcular as respostas.'],
    armadilhas: ['Pretas: 3...Nxe4? perde para 4.Qe2 e depois Nc6+, ganhando a dama; jogue ...d6 antes.', 'Brancas: depois de 3.Nxe5 d6, o lance 4.Nxf7? Kxf7 perde uma peça por um peão.'],
  },
};

export const ideiasDaAbertura = (id: string): IdeiasAbertura | undefined => IDEIAS_ABERTURA[id];
