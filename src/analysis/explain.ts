import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { MATE_CP, scoreToCp } from './classify';
import { forks, hangingPieces, mateThreat, pins, PIECE_VALUE } from './tactics';

/** Explicações em linguagem simples, geradas a partir de fatos da posição. Lógica pura (sem motor, sem UI). */

const MAT: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NOME: Record<PieceSymbol, string> = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
const FEM: Record<PieceSymbol, boolean> = { p: false, n: false, b: false, r: true, q: true, k: false };

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
const id = (s: string) => s;

/** "a dama", "o cavalo". */
export const peca = (t: PieceSymbol): string => `${FEM[t] ? 'a' : 'o'} ${NOME[t]}`;
/** "a dama preta", "o cavalo branco". */
export const pecaCor = (t: PieceSymbol, c: Color): string =>
  `${peca(t)} ${c === 'w' ? 'branc' : 'pret'}${FEM[t] ? 'a' : 'o'}`;

export interface MoveFacts {
  san: string;
  from: Square;
  to: Square;
  piece: PieceSymbol;
  color: Color;
  captured?: PieceSymbol;
  check: boolean;
  mate: boolean;
  castle: boolean;
  promotion?: PieceSymbol;
  /** Ganho de material (P=1,N=B=3,R=5,Q=9) de quem joga ao longo da variante, positivo = ganha. */
  gain: number;
  /** Mate dado em N lances de quem joga dentro da variante (1 = o próprio lance), ou null. */
  mateEm: number | null;
  garfo?: { alvos: PieceSymbol[] };
  cravada?: { cravada: PieceSymbol; alvo: PieceSymbol; absoluta: boolean };
  espeto?: { frente: PieceSymbol; atras: PieceSymbol };
  descoberto?: { alvo: PieceSymbol; xeque: boolean };
  /** Peças do próprio lado que estavam ameaçadas e deixam de estar. */
  salva?: PieceSymbol;
  saiuDoXeque: boolean;
  ameacaMate: boolean;
  /** Peças inimigas que ficam sob ameaça real (sem defesa ou atacadas por peça menor). */
  ameaca: PieceSymbol[];
  desenvolve: boolean;
  centro: boolean;
  pecaPassado: boolean;
}

type Pendurada = { casa: Square; peca: PieceSymbol };
function penduradas(fen: string, color: Color): Pendurada[] {
  const out: Pendurada[] = [];
  for (const f of hangingPieces(fen, color)) if (f.tipo === 'pecaPendurada') out.push({ casa: f.casas[0], peca: f.peca });
  return out;
}

function flipTurn(fen: string): Chess | null {
  try {
    const p = fen.split(' ');
    p[1] = p[1] === 'w' ? 'b' : 'w';
    p[3] = '-';
    return new Chess(p.join(' '));
  } catch {
    return null;
  }
}

function material(chess: Chess, color: Color): number {
  let t = 0;
  for (const row of chess.board()) for (const p of row) if (p && p.color === color) t += MAT[p.type];
  return t;
}

/** Peões passados de `color`. */
function passedPawns(chess: Chess, color: Color): number {
  const board = chess.board();
  const enemy = other(color);
  let n = 0;
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (!p || p.type !== 'p' || p.color !== color) continue;
      let passed = true;
      for (let r2 = 0; r2 < 8 && passed; r2++) {
        const ahead = color === 'w' ? r2 < r : r2 > r; // board[0] = rank 8
        if (!ahead) continue;
        for (let f2 = Math.max(0, f - 1); f2 <= Math.min(7, f + 1); f2++) {
          const q = board[r2][f2];
          if (q && q.type === 'p' && q.color === enemy) { passed = false; break; }
        }
      }
      if (passed) n++;
    }
  }
  return n;
}

function parseUci(u: string): { from: string; to: string; promotion?: string } {
  return { from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] };
}

/** Ganho de material de quem joga o 1º lance da variante (corta para terminar numa resposta do adversário). */
function pvGain(fen: string, pv: string[]): { gain: number; mateEm: number | null } {
  try {
    const c = new Chess(fen);
    const mover = c.turn();
    const base = material(c, mover) - material(c, other(mover));
    let n = 0;
    let gain = 0;
    let mateEm: number | null = null;
    for (let i = 0; i < pv.length; i++) {
      c.move(parseUci(pv[i]));
      n++;
      if (c.isCheckmate()) { if (i % 2 === 0) mateEm = i / 2 + 1; break; }
      if (i % 2 === 1 || i === pv.length - 1) {
        // posição "assentada": depois da resposta do adversário (ou fim da variante)
        gain = material(c, mover) - material(c, other(mover)) - base;
      }
    }
    if (n === 1 && !c.isCheckmate()) gain = material(c, mover) - material(c, other(mover)) - base;
    return { gain, mateEm };
  } catch {
    return { gain: 0, mateEm: null };
  }
}

/** Fatos concretos de um lance (e da variante que o segue). `pv` começa pelo próprio lance. */
export function moveFacts(fen: string, uci: string, pv: string[] = [uci]): MoveFacts | null {
  let chess: Chess;
  let m: Move;
  try {
    chess = new Chess(fen);
    m = chess.move(parseUci(uci));
  } catch {
    return null;
  }
  const before = new Chess(fen);
  const mover = m.color;
  const enemy = other(mover);
  const after = chess.fen();
  const { gain, mateEm } = pvGain(fen, pv[0] === uci || pv[0]?.slice(0, 4) === uci.slice(0, 4) ? pv : [uci]);
  const facts: MoveFacts = {
    san: m.san, from: m.from, to: m.to, piece: m.piece, color: mover,
    captured: m.captured, check: m.san.includes('+') || m.san.includes('#'), mate: chess.isCheckmate(),
    castle: m.flags.includes('k') || m.flags.includes('q'),
    promotion: m.promotion,
    gain, mateEm,
    saiuDoXeque: before.inCheck(),
    ameacaMate: false, ameaca: [], desenvolve: false, centro: false, pecaPassado: false,
  };
  if (facts.mate) facts.mateEm = 1;

  // táticas do próprio lance
  const fk = forks(fen, uci).find((f) => f.tipo === 'garfo');
  if (fk && fk.tipo === 'garfo') facts.garfo = { alvos: fk.alvos.map((a) => a.peca) };
  const pin = pins(after, enemy).find((f) => f.tipo === 'cravada' && f.casas[0] === m.to);
  if (pin && pin.tipo === 'cravada') facts.cravada = { cravada: pin.peca, alvo: pin.alvo, absoluta: pin.absoluta };
  if (!facts.cravada && !facts.garfo && ['b', 'r', 'q'].includes(m.piece)) facts.espeto = skewer(chess, m.to, m.piece, enemy);
  if (!facts.espeto) delete facts.espeto;

  // descoberto: um aliado (que não o movido) passa a atacar peça valiosa
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color !== enemy) continue;
      if (p.type !== 'k' && MAT[p.type] < 3) continue;
      const nowBy = chess.attackers(p.square, mover);
      const wasBy = before.attackers(p.square, mover);
      if (nowBy.some((s) => s !== m.to && !wasBy.includes(s))) {
        facts.descoberto = { alvo: p.type, xeque: p.type === 'k' };
        break;
      }
    }
    if (facts.descoberto) break;
  }

  // segurança: peças próprias ameaçadas antes e a salvo depois
  const hangBefore = penduradas(fen, mover);
  if (hangBefore.length) {
    const hangAfter = penduradas(after, mover);
    const stillAt = new Set(hangAfter.map((f) => f.casa));
    for (const f of hangBefore) {
      const sq = f.casa === m.from ? m.to : f.casa;
      if (f.casa !== m.to && !stillAt.has(sq) && MAT[f.peca] >= 1) {
        if (!facts.salva || MAT[f.peca] > MAT[facts.salva]) facts.salva = f.peca;
      }
    }
  }

  // ameaças criadas
  if (!chess.inCheck()) {
    const flipped = flipTurn(after);
    if (flipped && mateThreat(flipped.fen()).length > 0) facts.ameacaMate = true;
  }
  try {
    facts.ameaca = penduradas(after, enemy).map((f) => f.peca);
  } catch { /* posição estranha */ }

  // desenvolvimento / centro
  const backRank = mover === 'w' ? '1' : '8';
  const fullmove = Number(fen.split(' ')[5] ?? 1);
  facts.desenvolve = (m.piece === 'n' || m.piece === 'b') && m.from[1] === backRank && fullmove <= 12 && !m.captured;
  facts.centro = ['d4', 'e4', 'd5', 'e5'].includes(m.to) && (m.piece === 'p' || m.piece === 'n' || m.piece === 'b');
  facts.pecaPassado = passedPawns(chess, mover) > passedPawns(before, mover);
  return facts;
}

const RAYS: Record<string, [number, number][]> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]],
};

/** Espeto: peça deslizante ataca uma peça valiosa que, ao sair, deixa outra peça inimiga atrás. */
function skewer(chess: Chess, at: Square, type: PieceSymbol, enemy: Color): { frente: PieceSymbol; atras: PieceSymbol } | undefined {
  const f0 = at.charCodeAt(0) - 97;
  const r0 = Number(at[1]) - 1;
  for (const [df, dr] of RAYS[type] ?? []) {
    let first: PieceSymbol | null = null;
    for (let f = f0 + df, r = r0 + dr; f >= 0 && f < 8 && r >= 0 && r < 8; f += df, r += dr) {
      const p = chess.get((String.fromCharCode(97 + f) + (r + 1)) as Square);
      if (!p) continue;
      if (p.color !== enemy) break;
      if (!first) { first = p.type; continue; }
      if (PIECE_VALUE[first] > PIECE_VALUE[p.type] && p.type !== 'p' && first !== 'p') return { frente: first, atras: p.type };
      break;
    }
  }
  return undefined;
}

function listar(xs: string[]): string {
  if (xs.length <= 1) return xs[0] ?? '';
  return `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`;
}

/** "uma peça", "a torre", "a dama"... a partir do saldo em pontos. */
export function nomeGanho(pts: number): string {
  if (pts >= 9) return 'a dama';
  if (pts >= 7) return 'a torre e mais';
  if (pts >= 5) return 'a torre';
  if (pts >= 3) return 'uma peça';
  if (pts === 2) return 'dois peões';
  return 'um peão';
}

/** Motivos (frases curtas, 3ª pessoa) por que o lance é bom, do mais forte ao mais fraco. */
export function motivosDoLance(f: MoveFacts, fmt: (san: string) => string = id): string[] {
  const out: string[] = [];
  if (f.mate) out.push('dá xeque-mate');
  else if (f.mateEm && f.mateEm > 1) out.push(`leva a mate em ${f.mateEm} lances`);
  if (f.gain >= 1 && !f.mate) {
    if (f.captured && f.gain >= MAT[f.captured]) out.push(`captura ${peca(f.captured)} e fica com ${f.gain >= 3 ? 'material a mais' : 'a vantagem'}`);
    else out.push(`ganha ${nomeGanho(f.gain)} nas próximas jogadas`);
  } else if (f.captured && !f.mate) {
    out.push(`captura ${peca(f.captured)} sem perder material em troca`);
  }
  if (f.garfo) out.push(`cria um garfo: ${peca(f.piece)} ataca ${listar(f.garfo.alvos.map(peca))} ao mesmo tempo`);
  if (f.cravada) out.push(`crava ${peca(f.cravada.cravada)}${f.cravada.absoluta ? ' contra o rei, e ela não pode se mexer' : ` diante d${peca(f.cravada.alvo)}`}`);
  if (f.espeto) out.push(`faz um espeto: ${peca(f.espeto.frente)} tem de sair e ${peca(f.espeto.atras)} fica exposto atrás`);
  if (f.descoberto) out.push(f.descoberto.xeque ? 'dá xeque descoberto' : `abre o caminho de outra peça, que passa a atacar ${peca(f.descoberto.alvo)}`);
  if (f.promotion) out.push(`promove o peão a ${NOME[f.promotion]}`);
  if (f.salva) out.push(`salva ${peca(f.salva)}, que estava ameaçad${FEM[f.salva] ? 'a' : 'o'}`);
  if (f.saiuDoXeque && !f.salva) out.push('tira o rei do xeque');
  if (f.ameacaMate && !f.mate) out.push('ameaça dar mate na jogada seguinte');
  if (f.check && !f.mate && !f.garfo && !f.descoberto) out.push('dá xeque e tira a iniciativa do adversário');
  if (f.ameaca.length && !f.garfo && !f.mate) {
    const top = [...f.ameaca].sort((a, b) => MAT[b] - MAT[a])[0];
    out.push(`ameaça ganhar ${peca(top)} adversári${FEM[top] ? 'a' : 'o'}`);
  }
  if (f.castle) out.push('faz o roque: deixa o rei protegido e põe a torre em jogo');
  if (f.pecaPassado) out.push('cria um peão passado, que ninguém pode parar com peões');
  if (f.desenvolve) out.push(f.centro ? `desenvolve ${peca(f.piece)} para o centro` : `desenvolve ${peca(f.piece)}, tirando-${FEM[f.piece] ? 'a' : 'o'} da fila de trás`);
  else if (f.centro) out.push('ocupa o centro do tabuleiro');
  void fmt;
  return out;
}

/** Frase final para "Por que este é o melhor". `pv` começa pelo próprio lance. */
export function explainBest(fen: string, uci: string, pv: string[] = [uci], fmt: (san: string) => string = id): string {
  const f = moveFacts(fen, uci, pv);
  if (!f) return 'Não consegui explicar este lance.';
  const motivos = motivosDoLance(f, fmt).slice(0, 3);
  const nome = fmt(f.san);
  if (!motivos.length) {
    return `${nome} é o lance mais sólido aqui: mantém suas peças seguras e não dá nada ao adversário.`;
  }
  return `${nome} é o melhor porque ${listar(motivos)}.`;
}

// ---------- comparação de alternativas ----------

export interface Aval { cp: number | null; mate: number | null }

/** Placar unificado (de quem joga). */
export const aval = (a: Aval): number => scoreToCp(a.cp, a.mate);

/** Texto curto de avaliação para a lista: "+0,3", "−1,2", "mate em 3". */
export function avalTexto(a: Aval): string {
  if (a.mate !== null && a.mate !== 0) return a.mate > 0 ? `mate em ${a.mate}` : `leva mate em ${-a.mate}`;
  const v = (a.cp ?? 0) / 100;
  const s = Math.abs(v).toFixed(1).replace('.', ',');
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${s}`;
}

/** Diferença (best − alt, em cp de quem joga) vira frase. */
export function compararComMelhor(best: Aval, alt: Aval): string {
  const altMate = alt.mate !== null && alt.mate < 0;
  const bestMate = best.mate !== null && best.mate > 0;
  if (altMate) return 'deixa mate: o adversário ganha a partida';
  if (bestMate && !(alt.mate !== null && alt.mate > 0)) return 'deixa escapar o mate';
  if (bestMate && alt.mate !== null && alt.mate > 0) return alt.mate > best.mate! ? 'também ganha, mas demora mais' : 'também leva a mate';
  const diff = Math.max(0, aval(best) - aval(alt));
  if (diff < 25) return 'quase igual ao melhor';
  if (diff < 70) return 'um pouco pior que o melhor';
  if (diff < 200) return 'perde um peão';
  if (diff < 420) return 'perde uma peça';
  if (diff < 750) return 'perde a torre ou uma peça e mais';
  if (diff < MATE_CP / 2) return 'perde muito material';
  return 'perde a partida';
}

// ---------- refutação ----------

/** Descreve a ação de um lance: "a dama preta toma o cavalo em e5 com xeque". */
export function descreverAcao(fen: string, uci: string, fmt: (san: string) => string = id): string {
  const f = moveFacts(fen, uci, [uci]);
  if (!f) return '';
  const quem = pecaCor(f.piece, f.color);
  if (f.castle) return `${pecaCor('k', f.color)} faz o roque`;
  let s = f.captured ? `${quem} toma ${peca(f.captured)} em ${f.to}` : `${quem} vai para ${f.to}`;
  if (f.mate) s += ' dando xeque-mate';
  else if (f.check) s += ' com xeque';
  if (f.garfo) s += `, atacando ${listar(f.garfo.alvos.map(peca))}`;
  else if (f.cravada) s += `, cravando ${peca(f.cravada.cravada)}`;
  void fmt;
  return s;
}

/**
 * Por que o lance do aluno foi ruim: mostra a melhor resposta do adversário e o que se perde.
 * `replyPv` é a variante do adversário a partir da posição DEPOIS do lance do aluno (UCI).
 */
export function explainRefutation(fenBefore: string, playedUci: string, replyPv: string[], fmt: (san: string) => string = id): string {
  let after: string;
  let san: string;
  try {
    const c = new Chess(fenBefore);
    const m = c.move(parseUci(playedUci));
    san = m.san;
    after = c.fen();
  } catch {
    return 'Não consegui explicar este lance.';
  }
  if (!replyPv.length) return `Depois de ${fmt(san)}, a posição fica pior para você.`;
  const acao = descreverAcao(after, replyPv[0], fmt);
  if (!acao) return `Depois de ${fmt(san)}, a posição fica pior para você.`;
  const rf = moveFacts(after, replyPv[0], replyPv);
  let fim = '';
  if (rf?.mateEm) fim = rf.mateEm === 1 ? ' e a partida acaba' : ` e leva a mate em ${rf.mateEm} lances`;
  else if (rf && rf.gain >= 1) fim = ` e ganha ${nomeGanho(rf.gain)}`;
  else if (rf?.ameacaMate) fim = ' e ameaça mate';
  else fim = ' e fica com a iniciativa';
  return `Depois de ${fmt(san)}, ${acao}${fim}.`;
}
