// Treinos de posição (finais): dados e regras puras. Sem DOM e sem motor.
import { Chess } from 'chess.js';
import type { KV } from './logic';

export type Goal = 'win' | 'draw' | 'promote';
export interface Drill {
  id: string;
  title: string;
  /** Dica curta do professor, em português. */
  tip: string;
  fen: string;
  /** Lado do aluno ('w' ou 'b'). Se não for a vez dele, o motor joga primeiro. */
  side: 'w' | 'b';
  goal: Goal;
  /** Nº ideal de lances do aluno (3 estrelas). Em empate, é também o nº de lances a resistir. */
  ideal: number;
}

export const GOAL_TEXT: Record<Goal, string> = {
  win: 'Objetivo: dar mate',
  draw: 'Objetivo: empatar (resista ou afogue/capture)',
  promote: 'Objetivo: promover o peão e manter a peça',
};

export const DRILLS: Drill[] = [
  { id: 'mate-dama-1', title: 'Mate em 1 com a dama', tip: 'O rei ajuda: a dama dá o mate perto dele, protegida.', fen: '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', side: 'w', goal: 'win', ideal: 1 },
  { id: 'mate-torre-1', title: 'Mate em 1 com a torre', tip: 'Rei na borda e a torre fecha a última fileira.', fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1', side: 'w', goal: 'win', ideal: 1 },
  { id: 'mate-dama', title: 'Mate de dama', tip: 'Prenda o rei numa caixa cada vez menor, sem afogar. Dama a um salto de cavalo do rei.', fen: '8/8/8/4k3/8/8/8/K6Q w - - 0 1', side: 'w', goal: 'win', ideal: 11 },
  { id: 'mate-dama-borda', title: 'Dama e rei contra o rei na borda', tip: 'Ache a dama longe e traga o seu rei. Cuidado com o afogamento!', fen: '7k/8/8/8/8/8/5Q2/K7 w - - 0 1', side: 'w', goal: 'win', ideal: 10 },
  { id: 'mate-torre', title: 'Mate de torre', tip: 'Corte o rei por fileiras, aproxime o seu rei e use a oposição para o mate.', fen: '8/8/8/4k3/8/8/8/K6R w - - 0 1', side: 'w', goal: 'win', ideal: 16 },
  { id: 'mate-escada', title: 'Mate da escada (2 torres)', tip: 'Uma torre dá xeque, a outra corta a fileira de trás: suba a escada.', fen: '8/8/8/4k3/8/8/R7/1R5K w - - 0 1', side: 'w', goal: 'win', ideal: 7 },
  { id: 'mate-bispos', title: 'Dois bispos', tip: 'Bispos lado a lado cortam duas diagonais. Empurre o rei para um canto da cor de um bispo.', fen: '8/8/8/4k3/8/8/8/K1BB4 w - - 0 1', side: 'w', goal: 'win', ideal: 20 },
  { id: 'rei-frente-peao', title: 'Rei na frente do peão (6ª fileira)', tip: 'Com o rei na 6ª fileira à frente do peão, vence com qualquer lado a jogar. Promova e dê o mate.', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', side: 'w', goal: 'win', ideal: 14 },
  { id: 'oposicao-vencer', title: 'Oposição: vencer', tip: 'Fique à frente do peão e ocupe casas-chave com o rei, de preferência com a oposição.', fen: '8/4k3/8/4K3/4P3/8/8/8 b - - 0 1', side: 'w', goal: 'win', ideal: 18 },
  { id: 'oposicao-empatar', title: 'Oposição: defender', tip: 'Seu rei na frente do peão, tomando a oposição sempre que puder. Aguente os lances.', fen: '8/8/4k3/8/4P3/4K3/8/8 w - - 0 1', side: 'b', goal: 'draw', ideal: 14 },
  { id: 'quadrado-promover', title: 'Quadrado do peão: promover', tip: 'O rei inimigo está fora do quadrado do peão: empurre sem parar.', fen: '8/8/8/8/8/k7/7P/K7 w - - 0 1', side: 'w', goal: 'promote', ideal: 6 },
  { id: 'quadrado-capturar', title: 'Quadrado do peão: alcançar', tip: 'Seu rei está dentro do quadrado: corra atrás do peão e capture.', fen: '8/8/8/4k3/7P/8/8/K7 b - - 0 1', side: 'b', goal: 'draw', ideal: 6 },
  { id: 'peao-torre', title: 'Peão de torre: empate', tip: 'Rei no canto: você só precisa ficar perto da casa de promoção. Afogamento salva!', fen: 'k7/8/1K6/P7/8/8/8/8 b - - 0 1', side: 'b', goal: 'draw', ideal: 14 },
  { id: 'lucena', title: 'Lucena (construir a ponte)', tip: 'Tire o rei do caminho com xeques e use a torre como ponte na 4ª fileira.', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', side: 'w', goal: 'promote', ideal: 9 },
  { id: 'philidor', title: 'Philidor (defesa)', tip: 'Torre na 6ª fileira até o peão avançar; depois vá para a fileira de trás e dê xeques de longe.', fen: '8/4k3/r7/4P3/3K4/8/8/7R b - - 0 1', side: 'b', goal: 'draw', ideal: 20 },
];

export const drillById = (id: string): Drill | undefined => DRILLS.find((d) => d.id === id);

export const stars = (moves: number, ideal: number): 1 | 2 | 3 =>
  moves <= ideal ? 3 : moves <= Math.ceil(ideal * 1.5) ? 2 : 1;

export const maxMoves = (d: Drill): number => d.ideal * 3 + 10;

export type Verdict = 'playing' | 'success' | 'fail';

export interface PromoMark { square: string; type: string }

/**
 * Julga a posição depois de um lance. `moves` = lances do aluno até agora.
 * `promo` = peça promovida pelo aluno (casa e tipo), se houver.
 */
export function judge(game: Chess, d: Drill, moves: number, promo?: PromoMark | null): Verdict {
  const me = d.side;
  if (game.isCheckmate()) return game.turn() === me ? 'fail' : 'success';
  if (game.isDraw()) return d.goal === 'draw' ? 'success' : 'fail';
  if (d.goal === 'draw') return moves >= d.ideal ? 'success' : 'playing';
  if (d.goal === 'promote' && promo) {
    const p = game.get(promo.square as never);
    if (!p || p.color !== me || p.type !== promo.type) return 'fail';
    // só confirma depois da resposta do adversário (vez do aluno de novo)
    return game.turn() === me ? 'success' : 'playing';
  }
  return moves > maxMoves(d) ? 'fail' : 'playing';
}

/** Estrelas no fim: derrota = 0. */
export function starsFor(v: Verdict, moves: number, d: Drill): 0 | 1 | 2 | 3 {
  return v === 'success' ? stars(Math.max(1, moves), d.ideal) : 0;
}

// ---- progresso (localStorage 'xt.finais': { id: melhor nº de estrelas }) ----
export const FINAIS_KEY = 'xt.finais';
export type FinaisProgress = Record<string, number>;

export function parseFinais(raw: string | null): FinaisProgress {
  try {
    const o = JSON.parse(raw ?? '{}');
    if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
    const out: FinaisProgress = {};
    for (const d of DRILLS) {
      const n = Number((o as Record<string, unknown>)[d.id]);
      if (n >= 1 && n <= 3) out[d.id] = Math.floor(n);
    }
    return out;
  } catch { return {}; }
}
export const loadFinais = (s: KV): FinaisProgress => { try { return parseFinais(s.getItem(FINAIS_KEY)); } catch { return {}; } };

/** Guarda só se melhorar. */
export function saveStars(s: KV, id: string, n: number): FinaisProgress {
  const cur = loadFinais(s);
  if (n >= 1 && n <= 3 && (cur[id] ?? 0) < n) {
    cur[id] = n;
    try { s.setItem(FINAIS_KEY, JSON.stringify(cur)); } catch { /* sem armazenamento */ }
  }
  return cur;
}
