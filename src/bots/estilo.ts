// L11: perfil de estilo do aluno (aberturas, agressividade/trocas, ritmo) e bot "Espelho" que joga com esse perfil.
// Lógica pura; o bot usa o motor via src/bots/personalities.ts e um livro pessoal de aberturas.
import { Chess } from 'chess.js';
import type { Personalidade } from './personalities';

export interface PartidaParaEstilo {
  /** Lances em UCI, desde a posição inicial. */
  uci: string[];
  /** Cor do aluno. */
  color: 'w' | 'b';
  /** Duração em minutos (opcional). */
  minutos?: number;
}

export interface PerfilEstilo {
  partidas: number;
  lances: number;
  /** Taxas por lance do aluno, 0..1. */
  capturas: number;
  xeques: number;
  trocas: number;
  peoes: number;
  /** Lances por partida (média) e segundos por lance (0 se desconhecido). */
  lancesPorPartida: number;
  segPorLance: number;
  ritmo: 'rapido' | 'normal' | 'lento';
  agressividade: number; // 0..1
  /** Primeiros lances preferidos como brancas/pretas (SAN). */
  aberturas: { w: { san: string; n: number }[]; b: { san: string; n: number }[] };
  /** Livro pessoal: posição (4 primeiros campos da FEN) → lance UCI → quantas vezes. */
  livro: Record<string, Record<string, number>>;
}

const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const PLIES_LIVRO = 16;
export const MIN_PARTIDAS = 3;

export const chavePosicao = (fen: string): string => fen.split(' ').slice(0, 4).join(' ');

export function perfilDeEstilo(partidas: readonly PartidaParaEstilo[]): PerfilEstilo {
  let lances = 0, cap = 0, xeq = 0, troca = 0, peao = 0, usadas = 0, seg = 0, segN = 0;
  const livro: PerfilEstilo['livro'] = {};
  const ab = { w: new Map<string, number>(), b: new Map<string, number>() };
  for (const g of partidas) {
    const chess = new Chess();
    let ply = 0, meus = 0, ok = true;
    for (const u of g.uci) {
      const vezDele = chess.turn() === g.color;
      const key = chavePosicao(chess.fen());
      let m;
      try { m = chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { ok = false; break; }
      if (vezDele) {
        meus += 1; lances += 1;
        if (m.captured) { cap += 1; if (Math.abs((VALOR[m.captured] ?? 0) - (VALOR[m.piece] ?? 0)) <= 1) troca += 1; }
        if (chess.inCheck()) xeq += 1;
        if (m.piece === 'p') peao += 1;
        if (ply < PLIES_LIVRO) {
          const l = (livro[key] ??= {});
          l[u] = (l[u] ?? 0) + 1;
          if (ply < 2) ab[g.color].set(m.san, (ab[g.color].get(m.san) ?? 0) + 1);
        }
      }
      ply += 1;
    }
    if (ok && meus > 0) {
      usadas += 1;
      if (g.minutos && g.minutos > 0) { seg += (g.minutos * 60) / meus; segN += 1; }
    }
  }
  const taxa = (n: number) => (lances ? n / lances : 0);
  const lancesPorPartida = usadas ? lances / usadas : 0;
  const segPorLance = segN ? seg / segN : 0;
  const agressividade = Math.max(0, Math.min(1, taxa(cap) * 2.2 + taxa(xeq) * 4));
  const topo = (m: Map<string, number>) => [...m].map(([san, n]) => ({ san, n })).sort((a, b) => b.n - a.n).slice(0, 3);
  return {
    partidas: usadas, lances, capturas: taxa(cap), xeques: taxa(xeq), trocas: taxa(troca), peoes: taxa(peao),
    lancesPorPartida, segPorLance,
    ritmo: segPorLance === 0 ? 'normal' : segPorLance < 8 ? 'rapido' : segPorLance > 25 ? 'lento' : 'normal',
    agressividade, aberturas: { w: topo(ab.w), b: topo(ab.b) }, livro,
  };
}

/** Frase curta para o aluno ver como o app o enxerga. */
export function descreverPerfil(p: PerfilEstilo): string {
  if (p.partidas < MIN_PARTIDAS) return `Jogue mais ${MIN_PARTIDAS - p.partidas} partida(s) para o Espelho aprender seu estilo.`;
  const est = p.agressividade > 0.45 ? 'agressivo, gosta de capturar e dar xeque' : p.agressividade < 0.25 ? 'calmo e posicional' : 'equilibrado';
  const ritmo = p.ritmo === 'rapido' ? 'joga rápido' : p.ritmo === 'lento' ? 'pensa bastante' : 'ritmo normal';
  const a = p.aberturas.w[0]?.san;
  return `Estilo ${est}; ${ritmo}${a ? `; com brancas costuma abrir com ${a}` : ''}.`;
}

export const ID_ESPELHO = 'espelho';

/** Personalidade do bot Espelho: pesos vindos das taxas do aluno, força vinda do rating dele. */
export function personalidadeEspelho(p: PerfilEstilo, rating: number): Personalidade {
  const r = Math.max(400, Math.min(2400, Math.round(rating)));
  const lento = p.ritmo === 'lento' ? 1.3 : p.ritmo === 'rapido' ? 0.6 : 1;
  return {
    id: ID_ESPELHO, nome: 'Espelho', avatar: '🪞', rating: r, estilo: p.agressividade > 0.45 ? 'agressivo' : p.agressividade < 0.25 ? 'posicional' : 'classico',
    descricao: `Joga como você: ${descreverPerfil(p)}`,
    pesos: {
      captura: Math.round(p.capturas * 200), xeque: Math.round(p.xeques * 500), troca: Math.round(p.trocas * 250),
      seguranca: Math.round(40 - p.agressividade * 50), peao: Math.round(p.peoes * 90),
    },
    multiPv: 3, tolerancia: r < 1000 ? 120 : r < 1500 ? 70 : 40, distracao: r < 800 ? 0.12 : r < 1200 ? 0.05 : 0.01,
    skill: Math.max(0, Math.min(20, Math.round((r - 600) / 90))), depth: Math.max(2, Math.min(14, Math.round(r / 150))),
    movetimeMs: Math.round((100 + r / 2) * lento),
  };
}

/** Lance do livro pessoal (sorteio ponderado), só nos primeiros lances. null = sem livro, usa o motor. */
export function lanceDoLivro(p: PerfilEstilo, fen: string, plies: number, legais: readonly string[], rng: () => number = Math.random): string | null {
  if (plies >= PLIES_LIVRO || p.partidas < MIN_PARTIDAS) return null;
  const opcoes = p.livro[chavePosicao(fen)];
  if (!opcoes) return null;
  const lista = Object.entries(opcoes).filter(([u]) => legais.includes(u));
  const total = lista.reduce((s, [, n]) => s + n, 0);
  if (!total) return null;
  let x = rng() * total;
  for (const [u, n] of lista) { x -= n; if (x < 0) return u; }
  return lista[lista.length - 1][0];
}

// ---- armazenamento ----
interface Armazem { getItem(k: string): string | null; setItem(k: string, v: string): void }
export const ESPELHO_KEY = 'xt.espelho';
export function salvarPerfil(s: Armazem, p: PerfilEstilo, rating: number): void {
  try { s.setItem(ESPELHO_KEY, JSON.stringify({ p, rating })); } catch { /* sem armazenamento */ }
}
export function lerPerfil(s: Armazem): { perfil: PerfilEstilo; rating: number } | null {
  try {
    const v = JSON.parse(s.getItem(ESPELHO_KEY) ?? 'null');
    if (v && typeof v.rating === 'number' && v.p && typeof v.p.partidas === 'number' && v.p.livro) return { perfil: v.p, rating: v.rating };
  } catch { /* dado ruim */ }
  return null;
}
