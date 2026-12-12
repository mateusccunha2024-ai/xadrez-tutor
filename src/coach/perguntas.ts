// Perguntas prontas ao Clever Hans durante a partida contra o bot: "Qual a ameaça?", "Qual o plano?",
// "Por que ele jogou isso?". Respostas offline, só com regras do xadrez (sem motor). Lógica pura (testável).
import { Chess, type Color, type Square } from 'chess.js';
import { forks, hangingPieces, mateThreat, PIECE_VALUE } from '../analysis';
import { explainFact } from './explain';
import { descPeca, oposta, PECAS, sanPt } from './persona';
import type { CoachMessage, Seta } from './types';

export type Pergunta = 'ameaca' | 'plano' | 'porque';

export const PERGUNTAS: { id: Pergunta; label: string }[] = [
  { id: 'ameaca', label: 'Qual a ameaça?' },
  { id: 'plano', label: 'Qual o plano?' },
  { id: 'porque', label: 'Por que ele jogou isso?' },
];

/** Mesma posição com a vez passada ao outro lado (para ver o que ele faria se pudesse jogar já). */
export function passarVez(fen: string): string | null {
  const p = fen.split(' ');
  if (p.length < 4) return null;
  p[1] = p[1] === 'w' ? 'b' : 'w';
  p[3] = '-';
  try {
    return new Chess(p.join(' ')).fen();
  } catch {
    return null;
  }
}

const valor = (f: ReturnType<typeof hangingPieces>[number]) => (f.tipo === 'pecaPendurada' ? PIECE_VALUE[f.peca] : 0);

/** O que o adversário ameaça na posição em que é a vez do aluno. */
export function respostaAmeaca(fen: string, aluno: Color, seed = 0): CoachMessage {
  const c = new Chess(fen);
  const adv = oposta(aluno);
  if (c.turn() === aluno && c.inCheck()) {
    return { fala: 'A ameaça é imediata: seu rei está em xeque. Tire o rei, bloqueie ou capture a peça que dá xeque.', tipo: 'dica' };
  }
  const virado = c.turn() === adv ? fen : passarVez(fen);
  if (!virado) return { fala: 'Não consegui ler esta posição agora.' };

  const mate = mateThreat(virado)[0];
  if (mate && mate.tipo === 'mateEm1') {
    return {
      fala: `Cuidado: ${descPeca(mate.peca, mate.casas[0], 'adv')} ameaça mate com ${sanPt(mate.lance)}. Defenda isso antes de tudo.`,
      tipo: 'dica',
      setas: [{ de: mate.casas[0], para: mate.casas[1], cor: 'vermelho' }],
      destaque: [mate.casas[1]],
    };
  }

  const soltas = hangingPieces(fen, aluno).sort((a, b) => valor(b) - valor(a));
  if (soltas[0]) {
    const m = explainFact(soltas[0], { aluno, seed });
    return { ...m, fala: `${m.fala} Proteja, mova ou troque essa peça.`, tipo: 'dica' };
  }

  const v = new Chess(virado);
  const lances = v.moves({ verbose: true });
  for (const mv of lances) {
    const g = forks(virado, { from: mv.from, to: mv.to, promotion: mv.promotion })[0];
    if (g && g.tipo === 'garfo') {
      return {
        fala: `Atenção ao garfo: ${sanPt(mv.san)} atacaria duas peças suas ao mesmo tempo.`,
        tipo: 'dica',
        setas: g.alvos.map((a) => ({ de: mv.to as Square, para: a.casa, cor: 'amarelo' as const })),
        destaque: [mv.to as Square],
      };
    }
  }

  const xeque = lances.find((m) => m.san.includes('+'));
  if (xeque) return { fala: `Nada grave. O adversário tem xeques, como ${sanPt(xeque.san)}, mas nenhum ganha peça de imediato.`, tipo: 'observar' };
  return { fala: 'Nenhuma ameaça imediata: suas peças estão protegidas e não há mate à vista. Bom momento para melhorar sua posição.', tipo: 'observar' };
}

const CASAS_MENORES: Record<Color, Square[]> = { w: ['b1', 'g1', 'c1', 'f1'], b: ['b8', 'g8', 'c8', 'f8'] };
const CENTRO: Square[] = ['d4', 'e4', 'd5', 'e5'];

/** Plano geral para o aluno, pela fase da partida. Conselho, não lance exato. */
export function respostaPlano(fen: string, aluno: Color): CoachMessage {
  const c = new Chess(fen);
  const pecas = c.board().flat().filter((p): p is NonNullable<typeof p> => !!p);
  const rei = pecas.find((p) => p.color === aluno && p.type === 'k')!;
  const pesadasMenores = pecas.filter((p) => p.type !== 'k' && p.type !== 'p').length;
  const final = !pecas.some((p) => p.type === 'q') && pesadasMenores <= 4;

  if (final) {
    const central = 'cdef'.includes(rei.square[0]) && '3456'.includes(rei.square[1]);
    if (!central) return { fala: 'Estamos no final. Aqui o rei vira peça de ataque: traga seu rei para o centro.', tipo: 'regra', destaque: [rei.square] };
    return { fala: 'Final de partida: empurre seus peões, principalmente o que não tem peão adversário na frente. Ele pode virar dama.', tipo: 'regra' };
  }

  const temCentro = CENTRO.some((sq) => { const p = c.get(sq); return !!p && p.color === aluno && p.type === 'p'; });
  if (!temCentro && c.moveNumber() <= 6) {
    return { fala: 'Abertura: ocupe o centro com um peão, em e4, d4, e5 ou d5. O centro dá espaço para suas peças.', tipo: 'regra', destaque: CENTRO };
  }
  const paradas = CASAS_MENORES[aluno].filter((sq) => {
    const p = c.get(sq);
    return !!p && p.color === aluno && (p.type === 'n' || p.type === 'b');
  });
  if (paradas.length >= 2) {
    const nomes = paradas.slice(0, 2).map((sq) => descPeca(c.get(sq)!.type, sq, 'meu'));
    return { fala: `Desenvolva as peças: ${nomes.join(' e ')} ainda não saíram. Cavalos e bispos primeiro.`, tipo: 'regra', destaque: paradas };
  }
  const direitos = c.getCastlingRights(aluno);
  if ('de'.includes(rei.square[0]) && (direitos.k || direitos.q)) {
    return { fala: 'Seu rei ainda está no meio. Pense em fazer o roque: ele protege o rei e ativa a torre.', tipo: 'regra', destaque: [rei.square] };
  }
  if (hangingPieces(fen, oposta(aluno)).length) {
    return { fala: 'Procure alvos: há peça adversária mal protegida. Veja se dá para atacá-la mais vezes do que ela é defendida.', tipo: 'regra' };
  }
  return { fala: 'Meio-jogo: ligue as torres, leve-as para colunas abertas e procure a peça adversária mais fraca para atacar.', tipo: 'regra' };
}

/** Explica o último lance do adversário (fenAntes = posição ANTES do lance; uci = o lance). */
export function respostaPorque(fenAntes: string, uci: string, aluno: Color): CoachMessage {
  const c = new Chess(fenAntes);
  let m;
  try {
    m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined });
  } catch {
    return { fala: 'Não consegui ler esse lance.' };
  }
  const san = sanPt(m.san);
  const quem = descPeca(m.piece, m.to, 'adv');
  const setas: Seta[] = [{ de: m.from, para: m.to, cor: 'azul' }];
  if (c.isCheckmate()) return { fala: `${san} deu xeque-mate.`, setas };
  if (m.isKingsideCastle() || m.isQueensideCastle()) return { fala: `${san} é o roque: o adversário protegeu o rei e trouxe a torre para o jogo.`, setas, tipo: 'porque' };
  if (m.promotion) return { fala: `${san}: o peão chegou ao fim do tabuleiro e virou ${PECAS[m.promotion as 'q'].nome}.`, setas, tipo: 'porque' };

  const partes: string[] = [];
  if (m.captured) partes.push(`capturou ${PECAS[m.captured].fem ? 'sua' : 'seu'} ${PECAS[m.captured].nome}`);
  if (c.inCheck()) partes.push('deu xeque no seu rei');
  const g = forks(fenAntes, { from: m.from, to: m.to, promotion: m.promotion })[0];
  if (g && g.tipo === 'garfo') partes.push('fez um garfo, atacando duas peças ao mesmo tempo');
  else {
    const alvo = hangingPieces(c.fen(), aluno).find((f) => f.tipo === 'pecaPendurada' && f.atacantes.includes(m.to));
    if (alvo && alvo.tipo === 'pecaPendurada') partes.push(`agora ataca ${descPeca(alvo.peca, alvo.casas[0], 'meu')}`);
  }
  if (partes.length) {
    const txt = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes[partes.length - 1]}` : partes[0];
    return { fala: `Com ${san}, ${quem} ${txt}.`, setas, tipo: 'porque', destaque: [m.to] };
  }
  const fileiraInicial = m.color === 'w' ? '1' : '8';
  if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === fileiraInicial) {
    return { fala: `${san} desenvolve uma peça: ${quem} sai da casa inicial e ganha mais casas.`, setas, tipo: 'porque' };
  }
  if (m.piece === 'p' && CENTRO.includes(m.to)) {
    return { fala: `${san} disputa o centro, as casas mais importantes do tabuleiro.`, setas, tipo: 'porque' };
  }
  return { fala: `${san} é um lance de preparação: ${quem} fica mais ativo. Pergunte-se o que ele quer fazer em seguida.`, setas, tipo: 'porque' };
}
