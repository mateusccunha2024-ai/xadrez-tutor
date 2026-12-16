// Uma partida automática entre dois competidores, com medição de qualidade dos lances. Lógica pura:
// o motor de referência e os bots entram por interfaces (no teste, motores de brinquedo).
import { Chess } from 'chess.js';
import { hangingPieces } from '../../analysis';
import { rngSemente } from './semente';

export type Fase = 'abertura' | 'meio' | 'final';
export const FASES: readonly Fase[] = ['abertura', 'meio', 'final'];

export interface Contexto { fen: string; /** FENs desde o início (a última é a atual) */ historico: string[]; ply: number }

export interface Competidor {
  id: string;
  nome: string;
  /** Rating anunciado no app (estimativa). */
  anunciado: number;
  escolher(ctx: Contexto, rng: () => number): Promise<string | null>;
}

/** Avaliação de referência (cp, do ponto de vista de quem joga; mate vira ±3000). */
export interface Avaliador { avaliar(fen: string): Promise<number> }

export interface MetricasLado {
  lances: number;
  perdaTotal: number;
  /** perdas ≥ 100 cp (erro) e ≥ 300 cp (erro grave) */
  erros: number;
  graves: number;
  /** vezes em que o lance deixou uma peça nova pendurada */
  penduradas: number;
  ilegais: number;
  porFase: Record<Fase, { lances: number; perdaTotal: number; graves: number }>;
  /** perda em cada lance (para consistência: desvio padrão) */
  perdas: number[];
}

export type Motivo = 'mate' | 'afogamento' | 'material' | 'repeticao' | 'cinquenta' | 'regra' | 'adjudicado' | 'limite';

export interface ResultadoPartida {
  brancas: string;
  pretas: string;
  /** pontos das brancas */
  pontosBrancas: 1 | 0.5 | 0;
  motivo: Motivo;
  plies: number;
  abertura: string;
  lances: string[];
  /** Tempo (ms) que cada lado passou escolhendo lances (sem contar a referência de qualidade). */
  ms: { w: number; b: number };
  w: MetricasLado;
  b: MetricasLado;
}

export interface OpcoesPartida {
  /** Lances (SAN) da abertura jogados sem consultar ninguém. */
  abertura?: { nome: string; san: string[] };
  maxPlies?: number;
  /** Corte das perdas por lance (cp). */
  tetoPerda?: number;
  semente?: number;
}

const MATE_CP = 3000;
const VAL: Record<string, number> = { n: 3, b: 3, r: 5, q: 9 };

export function faseDaPosicao(c: Chess, ply: number): Fase {
  if (ply < 20) return 'abertura';
  let m = 0;
  for (const row of c.board()) for (const p of row) if (p) m += VAL[p.type] ?? 0;
  return m <= 20 ? 'final' : 'meio';
}

function metricasVazias(): MetricasLado {
  return { lances: 0, perdaTotal: 0, erros: 0, graves: 0, penduradas: 0, ilegais: 0, porFase: { abertura: { lances: 0, perdaTotal: 0, graves: 0 }, meio: { lances: 0, perdaTotal: 0, graves: 0 }, final: { lances: 0, perdaTotal: 0, graves: 0 } }, perdas: [] };
}

const uciDe = (m: { from: string; to: string; promotion?: string }): string => m.from + m.to + (m.promotion ?? '');

export async function jogarPartida(brancas: Competidor, pretas: Competidor, ref: Avaliador, o: OpcoesPartida = {}): Promise<ResultadoPartida> {
  const maxPlies = o.maxPlies ?? 200;
  const teto = o.tetoPerda ?? 1000;
  const rng = rngSemente(o.semente ?? 1);
  const c = new Chess();
  const lances: string[] = [];
  const historico = [c.fen()];
  const res: ResultadoPartida = { brancas: brancas.id, pretas: pretas.id, pontosBrancas: 0.5, motivo: 'limite', plies: 0, abertura: o.abertura?.nome ?? '', lances, ms: { w: 0, b: 0 }, w: metricasVazias(), b: metricasVazias() };
  for (const san of o.abertura?.san ?? []) { const m = c.move(san); lances.push(uciDe(m)); historico.push(c.fen()); }
  const cache = new Map<string, number>();
  const avaliar = async (fen: string): Promise<number> => { let v = cache.get(fen); if (v === undefined) { v = await ref.avaliar(fen); cache.set(fen, v); } return v; };
  const aposTerminal = (cc: Chess): number => (cc.isCheckmate() ? -MATE_CP : 0); // do ponto de vista de quem JOGARIA
  let seguidosDecisivos = 0;

  while (true) {
    if (c.isCheckmate()) { res.pontosBrancas = c.turn() === 'w' ? 0 : 1; res.motivo = 'mate'; break; }
    if (c.isStalemate()) { res.motivo = 'afogamento'; break; }
    if (c.isInsufficientMaterial()) { res.motivo = 'material'; break; }
    if (c.isThreefoldRepetition()) { res.motivo = 'repeticao'; break; }
    if (c.isDraw()) { res.motivo = 'cinquenta'; break; }
    const ply = lances.length;
    const vez = c.turn();
    const jogador = vez === 'w' ? brancas : pretas;
    const m = vez === 'w' ? res.w : res.b;
    const antes = await avaliar(c.fen());
    // adjudicação: vantagem esmagadora e estável (a partir do lance 40)
    const brancasCp = vez === 'w' ? antes : -antes;
    if (ply >= 40 && Math.abs(brancasCp) >= 800) seguidosDecisivos++; else seguidosDecisivos = 0;
    if (seguidosDecisivos >= 4) { res.pontosBrancas = brancasCp > 0 ? 1 : 0; res.motivo = 'adjudicado'; break; }
    if (ply >= maxPlies) { res.pontosBrancas = brancasCp >= 250 ? 1 : brancasCp <= -250 ? 0 : 0.5; res.motivo = Math.abs(brancasCp) >= 250 ? 'adjudicado' : 'limite'; break; }

    const t0 = Date.now();
    let uci = await jogador.escolher({ fen: c.fen(), historico: [...historico], ply }, rng);
    res.ms[vez] += Date.now() - t0;
    const legais = c.moves({ verbose: true });
    let escolhido = legais.find((x) => uciDe(x) === uci);
    if (!escolhido) { m.ilegais++; escolhido = legais[0]; uci = uciDe(escolhido); }
    const faseAntes = faseDaPosicao(c, ply);
    const penduradasAntes = hangingPieces(c.fen(), vez).length;
    c.move({ from: escolhido.from, to: escolhido.to, promotion: escolhido.promotion });
    const fenDepois = c.fen();
    const depois = c.isGameOver() ? aposTerminal(c) : await avaliar(fenDepois);
    const perda = Math.min(teto, Math.max(0, antes - -depois));
    m.lances++; m.perdaTotal += perda; m.perdas.push(perda);
    const f = m.porFase[faseAntes]; f.lances++; f.perdaTotal += perda;
    if (perda >= 100) m.erros++;
    if (perda >= 300) { m.graves++; f.graves++; }
    if (!c.isGameOver() && hangingPieces(fenDepois, vez).length > penduradasAntes) m.penduradas++;
    lances.push(uci!); historico.push(fenDepois);
  }
  res.plies = lances.length;
  return res;
}

export const perdaMedia = (m: MetricasLado): number => (m.lances ? m.perdaTotal / m.lances : 0);
/** Desvio padrão da perda por lance (consistência: menor = mais regular). */
export function desvioPerda(m: MetricasLado): number {
  if (m.perdas.length < 2) return 0;
  const mu = perdaMedia(m);
  return Math.sqrt(m.perdas.reduce((s, x) => s + (x - mu) ** 2, 0) / (m.perdas.length - 1));
}
