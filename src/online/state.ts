// Lógica pura da tela online: relógio, histórico, bloqueios, conversão para análise.
import { Chess } from 'chess.js';
import type { Estado, LanceMsg, MsgServidor, Ritmo } from './protocol';

export type Cor = 'b' | 'p';

export function formatarRelogio(ms: number): string {
  const t = Math.max(0, Math.ceil(ms / 1000));
  if (t >= 86_400) return `${Math.floor(t / 86_400)}d ${Math.floor((t % 86_400) / 3600)}h`; // partida diária
  if (t >= 3600) return `${Math.floor(t / 3600)}h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}m`;
  const m = Math.floor(t / 60), s = t % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Tempo mostrado agora: só o lado da vez desconta desde o recebimento do estado. `atraso` = metade do RTT (o estado já nasceu velho no servidor). */
export function relogioAgora(e: Estado, recebidoEm: number, agora: number, atraso = 0): { b: number; p: number } {
  if (e.fim) return { ...e.relogio };
  const gasto = Math.max(0, agora - recebidoEm) + Math.max(0, atraso);
  return { b: e.relogio.b - (e.vez === 'b' ? gasto : 0), p: e.relogio.p - (e.vez === 'p' ? gasto : 0) };
}

/** Igual ao do servidor: quem é da vez e passa este tempo sem jogar encerra a partida ao vivo. */
export const INATIVIDADE_MS = 60_000;
/** A contagem regressiva aparece neste final. */
export const AVISO_INATIVIDADE_MS = 15_000;
/** Segundos para mostrar na contagem (null = ainda não avisar). `relogio` = tempo de quem é da vez. */
export function contagemInatividade(e: Estado, recebidoEm: number, agora: number, relogio: number): number | null {
  if (e.fim || e.inativoMs === undefined) return null;
  const resta = e.inativoMs - Math.max(0, agora - recebidoEm);
  if (resta > AVISO_INATIVIDADE_MS || resta >= relogio) return null; // o relógio acaba antes: ele já avisa
  return Math.max(0, Math.ceil(resta / 1000));
}

// ---------- lance otimista + lance compacto (K3) ----------
const outraCor = (c: Cor): Cor => (c === 'b' ? 'p' : 'b');

/** Aplica um lance UCI ao estado (fen, pgn, vez, ply). null se o lance não for legal. Relógios ficam como estão (ou `relogio`). */
export function aplicarUci(e: Estado, uci: string, relogio?: { b: number; p: number }): Estado | null {
  try {
    const c = new Chess();
    if (e.pgn) c.loadPgn(e.pgn);
    if (c.fen() !== e.fen && e.pgn) return null;
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const { empate: _e, inativoMs: _i, ...resto } = e;
    void _e;
    void _i;
    return { ...resto, fen: c.fen(), pgn: c.pgn(), vez: outraCor(e.vez), ply: (e.ply ?? pgnParaUci(e.pgn).length) + 1, relogio: relogio ?? e.relogio };
  } catch { return null; }
}

/** Aplica o lance compacto do servidor. null se não for o próximo lance (perdeu algum: pedir `sync`). */
export function aplicarLanceMsg(e: Estado, m: LanceMsg): Estado | null {
  const ply = e.ply ?? pgnParaUci(e.pgn).length;
  if (m.ply !== ply + 1) return null;
  const n = aplicarUci(e, m.uci, m.relogio);
  if (!n) return null;
  n.vez = m.vez; n.ts = m.ts;
  if (e.inativoMs !== undefined) n.inativoMs = INATIVIDADE_MS; // lance novo: o minuto recomeça
  if (m.prazo !== undefined) n.prazo = m.prazo; else delete n.prazo;
  return n;
}

/** Estado confirmado pelo servidor + o que a tela mostra (com o lance otimista por cima). */
export interface Otimista { confirmado: Estado | null; exibido: Estado | null; pendente: string | null }
export const otimistaVazio = (): Otimista => ({ confirmado: null, exibido: null, pendente: null });

/** O jogador moveu: mostra na hora. Se o lance for ilegal para o estado, devolve o mesmo objeto. */
export function jogarOtimista(o: Otimista, uci: string, relogioAtual?: { b: number; p: number }): Otimista {
  if (!o.confirmado || o.pendente) return o;
  const n = aplicarUci(o.confirmado, uci, relogioAtual);
  return n ? { ...o, exibido: n, pendente: uci } : o;
}

/** Chegou algo do servidor. `sync` = faltou lance (pedir o estado completo); `rollback` = o lance otimista foi desfeito. */
export function receberServidor(o: Otimista, m: MsgServidor): { o: Otimista; sync: boolean; rollback: boolean } {
  if (m.t === 'estado') return { o: { confirmado: m, exibido: m, pendente: null }, sync: false, rollback: !!o.pendente && o.pendente !== ultimoUci(m) };
  if (m.t === 'lance') {
    if (!o.confirmado) return { o, sync: true, rollback: false };
    const n = aplicarLanceMsg(o.confirmado, m);
    if (!n) return { o, sync: true, rollback: false };
    return { o: { confirmado: n, exibido: n, pendente: null }, sync: false, rollback: !!o.pendente && o.pendente !== m.uci };
  }
  if (m.t === 'erro' && o.pendente) return { o: { ...o, exibido: o.confirmado, pendente: null }, sync: false, rollback: true };
  return { o, sync: false, rollback: false };
}
function ultimoUci(e: Estado): string | undefined { return pgnParaUci(e.pgn).pop(); }

/** Qualidade do sinal pelo RTT: 3 barras (<120 ms), 2 (<300 ms), 1 (mais). */
export function qualidadeRtt(ms: number | null): 0 | 1 | 2 | 3 {
  if (ms === null) return 0;
  return ms < 120 ? 3 : ms < 300 ? 2 : 1;
}

export function minhaCor(e: Estado, apelido: string, id?: string): Cor | null {
  if (id && e.ids) return e.ids.b === id ? 'b' : e.ids.p === id ? 'p' : null;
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
/** Contadores que não se perdem quando o histórico passa de 50 (usados pelos títulos). */
export interface ContOnline { partidas: number; vitorias: number; maiorRating: number }
const CONT_KEY = 'xt.online.cont';
export function lerContOnline(s: Pick<Storage, 'getItem'> = localStorage): ContOnline {
  try {
    const j = JSON.parse(s.getItem(CONT_KEY) || '{}');
    return { partidas: Number(j.partidas) || 0, vitorias: Number(j.vitorias) || 0, maiorRating: Number(j.maiorRating) || 0 };
  } catch { return { partidas: 0, vitorias: 0, maiorRating: 0 }; }
}
export function anotarRatingOnline(r: number, s: KV = localStorage): void {
  const c = lerContOnline(s);
  if (r > c.maiorRating) { try { s.setItem(CONT_KEY, JSON.stringify({ ...c, maiorRating: Math.round(r) })); } catch { /* sem storage */ } }
}
export function salvarRegistro(r: Registro, s: KV = localStorage): Registro[] {
  const antes = lerHistorico(s);
  if (!antes.some((x) => x.id === r.id)) {
    const c = lerContOnline(s);
    try { s.setItem(CONT_KEY, JSON.stringify({ ...c, partidas: c.partidas + 1, vitorias: c.vitorias + (r.resultado === 1 ? 1 : 0) })); } catch { /* sem storage */ }
  }
  const l = antes.filter((x) => x.id !== r.id);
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
  afogamento: 'afogamento', inatividade: 'inatividade', material: 'material insuficiente', repeticao: 'repetição', '50': 'regra dos 50 lances',
};
export const motivoTexto = (m: string) => MOTIVOS[m] ?? m;
/** O servidor manda 'xeque-mate' (com hífen); 'xeque_mate' fica por compatibilidade. */
export const ehMate = (m: string | undefined) => m === 'xeque-mate' || m === 'xeque_mate';

export function apelidoValido(a: string): boolean { return /^[\p{L}\p{N}_-]{3,16}$/u.test(a.trim()); }
