// Apoio dos testes dos bots (não vai para o app): um "motor" de brinquedo e posições de teste determinísticas.
// O motor avalia cada lance pelo material que sobra depois da melhor resposta do adversário (2 lances),
// o que basta para a peça solta custar caro, como no jogo de verdade.
import { Chess } from 'chess.js';
import type { LinhaForca, MotorBot } from './forca';

export const rngSemente = (s: number) => () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };

const VAL: Record<string, number> = { p: 100, n: 300, b: 300, r: 500, q: 900, k: 0 };
function material(c: Chess, cor: 'w' | 'b'): number {
  let t = 0;
  for (const row of c.board()) for (const p of row) if (p) t += (p.color === cor ? 1 : -1) * VAL[p.type];
  return t;
}

/** Todas as linhas (lance, cp) de uma posição, da melhor para a pior. */
export function linhasDeBrinquedo(fen: string): LinhaForca[] {
  const c = new Chess(fen);
  const eu = c.turn();
  const out: LinhaForca[] = [];
  for (const m of c.moves({ verbose: true })) {
    const uci = m.from + m.to + (m.promotion ?? '');
    c.move(m);
    if (c.isCheckmate()) { out.push({ uci, scoreCp: null, mate: 1 }); c.undo(); continue; }
    let pior = Infinity;
    const resp = c.moves({ verbose: true });
    if (resp.length === 0) pior = 0;
    for (const r of resp) { c.move(r); pior = Math.min(pior, material(c, eu)); c.undo(); }
    out.push({ uci, scoreCp: pior, mate: null });
    c.undo();
  }
  return out.sort((a, b) => (b.mate ? 10000 : b.scoreCp ?? 0) - (a.mate ? 10000 : a.scoreCp ?? 0));
}

export function cpDe(l: LinhaForca): number { return l.mate !== null ? (l.mate > 0 ? 10000 : -10000) : l.scoreCp ?? 0; }

const cache = new Map<string, LinhaForca[]>();
export function linhasCache(fen: string): LinhaForca[] {
  let l = cache.get(fen);
  if (!l) { l = linhasDeBrinquedo(fen); cache.set(fen, l); }
  return l;
}

export interface PedidoMotor { fen: string; depth?: number; movetimeMs?: number; skill?: number; multiPv?: number }

/** Motor de brinquedo que também guarda o que foi pedido a ele. */
export function motorDeBrinquedo(pedidos: PedidoMotor[] = []): MotorBot {
  return {
    async analyze(fen, o) {
      pedidos.push({ fen, ...o });
      const todas = linhasCache(fen);
      const n = Math.max(1, o.multiPv ?? 1);
      const lines = todas.slice(0, n);
      const top = lines[0];
      return { bestMove: top?.uci ?? null, scoreCp: top?.scoreCp ?? null, mate: top?.mate ?? null, lines: n > 1 ? lines : undefined };
    },
  };
}

/** Posições de meio-jogo: partidas aleatórias com semente fixa, paradas em lances diferentes. */
export function posicoesDeTeste(n = 12, semente = 11): string[] {
  const rng = rngSemente(semente);
  const out: string[] = [];
  while (out.length < n) {
    const c = new Chess();
    const alvo = 8 + Math.floor(rng() * 14);
    for (let i = 0; i < alvo && !c.isGameOver(); i++) {
      const ms = c.moves();
      c.move(ms[Math.floor(rng() * ms.length)]);
    }
    if (!c.isGameOver() && c.moves().length >= 8) out.push(c.fen());
  }
  return out;
}
