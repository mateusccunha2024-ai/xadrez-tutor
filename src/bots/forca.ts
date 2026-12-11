// Força dos bots a partir do rating (100–3200): um modelo só para Liga, personagens, níveis do Stockfish e Escola.
// Até 1800 o bot avalia TODOS os lances e escolhe como gente: às vezes um lance qualquer (entrega peça),
// senão sorteia entre os lances com peso pela avaliação (quanto mais fraco, mais "quente" o sorteio).
// Acima de 1800 usa o Skill Level do Stockfish, subindo até a força total.
// Antes os bots fracos só escolhiam entre os 4 melhores lances do motor e por isso nunca erravam feio.
import { Chess } from 'chess.js';
import type { Pesos } from './personalities';

export interface ForcaBot {
  /** Linhas pedidas ao motor (no modo humano: todos os lances). */
  multiPv: number;
  depth: number;
  movetimeMs: number;
  /** Skill Level do Stockfish (0–20). */
  skill: number;
  /** Chance de jogar um lance legal qualquer (0–1). */
  acaso: number;
  /** Temperatura do sorteio em centipeões; 0 = sempre o melhor. */
  temperatura: number;
}

export const RATING_MIN = 100;
export const RATING_MAX = 3200;
/** Até este rating o bot escolhe o lance; acima, o Stockfish limitado escolhe. */
export const RATING_HUMANO = 1800;
const TODAS_AS_LINHAS = 40;

const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function forcaDoRating(rating: number): ForcaBot {
  const r = lim(rating, RATING_MIN, RATING_MAX);
  if (r <= RATING_HUMANO) {
    const t = (r - RATING_MIN) / (RATING_HUMANO - RATING_MIN); // 0 → 1
    return {
      multiPv: TODAS_AS_LINHAS,
      // profundidade curta basta para ver peça solta; leve para celular antigo
      depth: r < 700 ? 2 : r < 1300 ? 4 : 6,
      movetimeMs: Math.round(250 + 450 * t),
      skill: 20,
      acaso: Math.round(0.5 * (1 - t) ** 2 * 1000) / 1000,
      temperatura: Math.round(600 * (15 / 600) ** t),
    };
  }
  const t = (r - RATING_HUMANO) / (RATING_MAX - RATING_HUMANO); // 0 → 1
  return {
    multiPv: 1,
    depth: Math.round(8 + 14 * t),
    movetimeMs: Math.round(500 + 2500 * t),
    skill: Math.round(10 + 10 * t),
    acaso: 0,
    temperatura: 0,
  };
}

export interface LinhaForca { uci: string; scoreCp: number | null; mate: number | null }

const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Avaliação da linha para quem joga (mate vira ±10000) + bônus de estilo da personalidade. */
function nota(fen: string, l: LinhaForca, pesos?: Pesos): number {
  const cp = l.mate !== null ? (l.mate > 0 ? 10000 - l.mate : -10000 - l.mate) : l.scoreCp ?? 0;
  if (!pesos) return cp;
  const c = new Chess(fen);
  try {
    const m = c.move({ from: l.uci.slice(0, 2), to: l.uci.slice(2, 4), promotion: l.uci[4] });
    let b = 0;
    if (m.captured) b += pesos.captura;
    if (m.captured && Math.abs((VALOR[m.captured] ?? 0) - (VALOR[m.piece] ?? 0)) <= 1) b += pesos.troca;
    if (c.inCheck()) b += pesos.xeque;
    if (!c.isAttacked(m.to, c.turn())) b += pesos.seguranca;
    if (m.piece === 'p') b += pesos.peao;
    return cp + b;
  } catch { return cp; }
}

/**
 * Escolhe o lance: com chance `acaso`, um lance legal qualquer; senão um sorteio entre as linhas
 * com peso exp((nota - melhor) / temperatura). Temperatura 0 = a melhor nota.
 */
export function escolherPorForca(fen: string, linhas: readonly LinhaForca[], legais: readonly string[], f: ForcaBot, pesos?: Pesos, rng: () => number = Math.random): string | null {
  if (legais.length > 0 && f.acaso > 0 && rng() < f.acaso) return legais[Math.min(legais.length - 1, Math.floor(rng() * legais.length))];
  const validas = linhas.filter((l) => legais.length === 0 || legais.includes(l.uci));
  if (validas.length === 0) return legais[0] ?? null;
  const notas = validas.map((l) => nota(fen, l, pesos));
  const melhor = Math.max(...notas);
  if (f.temperatura <= 0) return validas[notas.indexOf(melhor)].uci;
  const pesosSorteio = notas.map((n) => Math.exp((n - melhor) / f.temperatura));
  let x = rng() * pesosSorteio.reduce((a, b) => a + b, 0);
  for (let i = 0; i < validas.length; i++) { x -= pesosSorteio[i]; if (x <= 0) return validas[i].uci; }
  return validas[validas.length - 1].uci;
}

/** Lances legais em UCI. */
export function lancesLegais(fen: string): string[] {
  return new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));
}

export interface MotorBot {
  analyze(fen: string, o: { depth?: number; movetimeMs?: number; skill?: number; multiPv?: number }): Promise<{ bestMove: string | null; scoreCp: number | null; mate: number | null; lines?: LinhaForca[] }>;
}

/** Lance de um bot com o rating dado (e o estilo, se houver), usando o motor. */
export async function lanceComForca(motor: MotorBot, fen: string, rating: number, pesos?: Pesos, rng: () => number = Math.random): Promise<string | null> {
  const f = forcaDoRating(rating);
  const legais = lancesLegais(fen);
  if (legais.length === 0) return null;
  if (legais.length === 1) return legais[0];
  // o lance "qualquer" não precisa do motor
  if (f.acaso > 0 && rng() < f.acaso) return legais[Math.floor(rng() * legais.length)];
  const r = await motor.analyze(fen, { depth: f.depth, movetimeMs: f.movetimeMs, skill: f.skill, multiPv: Math.min(f.multiPv, legais.length) });
  const linhas = r.lines ?? (r.bestMove ? [{ uci: r.bestMove, scoreCp: r.scoreCp, mate: r.mate }] : []);
  if (f.multiPv === 1) return r.bestMove && legais.includes(r.bestMove) ? r.bestMove : legais[0];
  return escolherPorForca(fen, linhas, legais, { ...f, acaso: 0 }, pesos, rng) ?? r.bestMove;
}
