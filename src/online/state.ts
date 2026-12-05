// Lógica pura da tela online: relógio, histórico, bloqueios, conversão para análise.
import { Chess } from 'chess.js';
import type { Estado, Ritmo } from './protocol';

export type Cor = 'b' | 'p';

export function formatarRelogio(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(t / 60), s = t % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Tempo mostrado agora: só o lado da vez desconta desde o recebimento do estado. */
export function relogioAgora(e: Estado, recebidoEm: number, agora: number): { b: number; p: number } {
  if (e.fim) return { ...e.relogio };
  const gasto = Math.max(0, agora - recebidoEm);
  return { b: e.relogio.b - (e.vez === 'b' ? gasto : 0), p: e.relogio.p - (e.vez === 'p' ? gasto : 0) };
}

export function minhaCor(e: Estado, apelido: string): Cor | null {
  if (e.brancas === apelido) return 'b';
  if (e.pretas === apelido) return 'p';
  return null;
}

/** 1 vitória, 0.5 empate, 0 derrota, do ponto de vista de `cor`. */
export function resultadoPara(r: '1-0' | '0-1' | '1/2-1/2', cor: Cor): 0 | 0.5 | 1 {
  if (r === '1/2-1/2') return 0.5;
  return (r === '1-0') === (cor === 'b') ? 1 : 0;
}

/** Lances legais por casa (para o Board). */
export function destinos(fen: string): Map<string, string[]> {
  const m = new Map<string, string[]>();
  let c: Chess;
  try { c = new Chess(fen); } catch { return m; }
  for (const mv of c.moves({ verbose: true })) {
    const l = m.get(mv.from) ?? [];
    if (!l.includes(mv.to)) l.push(mv.to);
    m.set(mv.from, l);
  }
  return m;
}

/** Lances em UCI a partir do PGN do servidor. */
export function pgnParaUci(pgn: string): string[] {
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    return c.history({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ''));
  } catch { return []; }
}

export function ultimoLance(pgn: string): [string, string] | undefined {
  const u = pgnParaUci(pgn).pop();
  return u ? [u.slice(0, 2), u.slice(2, 4)] : undefined;
}

// ---------- histórico e bloqueios (só no aparelho) ----------
export interface Registro {
  id: string; em: number; ritmo: Ritmo; adversario: string; cor: Cor;
  resultado: 0 | 0.5 | 1; motivo: string; valendo: boolean; pgn: string;
}
type KV = Pick<Storage, 'getItem' | 'setItem'>;
const HIST_KEY = 'xt.online.hist';
const BLOQ_KEY = 'xt.online.bloq';
export const MAX_HIST = 50;

export function lerHistorico(s: KV = localStorage): Registro[] {
  try { const a = JSON.parse(s.getItem(HIST_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}
export function salvarRegistro(r: Registro, s: KV = localStorage): Registro[] {
  const l = lerHistorico(s).filter((x) => x.id !== r.id);
  l.unshift(r);
  const out = l.slice(0, MAX_HIST);
  try { s.setItem(HIST_KEY, JSON.stringify(out)); } catch { /* sem storage */ }
  return out;
}
export function lerBloqueados(s: KV = localStorage): string[] {
  try { const a = JSON.parse(s.getItem(BLOQ_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}
export function bloquear(apelido: string, s: KV = localStorage): string[] {
  const l = lerBloqueados(s);
  if (!l.includes(apelido)) l.push(apelido);
  try { s.setItem(BLOQ_KEY, JSON.stringify(l)); } catch { /* sem storage */ }
  return l;
}

const MOTIVOS: Record<string, string> = {
  xeque_mate: 'xeque-mate', tempo: 'tempo esgotado', desistencia: 'desistência', abandono: 'abandono', empate: 'empate combinado',
  'empate-acordado': 'empate combinado', '50-lances': 'regra dos 50 lances', abortada: 'partida abortada',
  afogamento: 'afogamento', material: 'material insuficiente', repeticao: 'repetição', '50': 'regra dos 50 lances',
};
export const motivoTexto = (m: string) => MOTIVOS[m] ?? m;

export function apelidoValido(a: string): boolean { return /^[\p{L}\p{N}_-]{3,16}$/u.test(a.trim()); }
