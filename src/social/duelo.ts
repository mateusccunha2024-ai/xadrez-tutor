// Duelo de puzzles (L10) e Lance da turma (L16): tipos, chamadas ao servidor e lógica pura. Rotas em /online/social/duelos e /turma.
import { Chess } from 'chess.js';
import { req, tk } from './api';

const S = '/online/social';

export const DUELO_PUZZLES = 5;

export interface DueloVisao {
  id: string;
  estado: 'aguardando' | 'concluido' | 'expirado';
  puzzles: string[];
  expiraEm: number;
  criadoEm: number;
  desafiante: boolean;
  outro: { id: string; apelido: string };
  suaVez: boolean;
  eleTerminou: boolean;
  meu?: { acertos: number; ms: number };
  dele?: { acertos: number; ms: number };
  vencedor?: 'eu' | 'ele' | 'empate';
}

export interface TurmaVisao {
  id: string;
  dono: { id: string; apelido: string };
  souDono: boolean;
  convidados: { id: string; apelido: string }[];
  encerrada: boolean;
  expiraEm: number;
  rodada?: {
    n: number; fen: string; ate: number; fechada: boolean; vencedor?: string | null; encerravel: boolean;
    contagem: Record<string, number>; votaram: number; de: number; meuVoto?: string;
  };
}
export interface ApuracaoResp { uci: string | null; contagem: Record<string, number>; total: number; donoEscolhe: boolean }

export const duelos = {
  listar: () => req<{ duelos: DueloVisao[] }>('GET', `${S}/duelos`, tk),
  criar: (id: string, puzzles: string[]) => req<DueloVisao>('POST', `${S}/duelos`, tk, { id, puzzles }),
  resultado: (id: string, acertos: number, ms: number) => req<DueloVisao>('POST', `${S}/duelos/${encodeURIComponent(id)}/resultado`, tk, { acertos, ms }),
  apagar: (id: string) => req<unknown>('POST', `${S}/duelos/${encodeURIComponent(id)}/apagar`, tk, {}),
};
export const turma = {
  listar: () => req<{ turmas: TurmaVisao[] }>('GET', `${S}/turma`, tk),
  criar: (convidados: string[]) => req<TurmaVisao>('POST', `${S}/turma`, tk, { convidados }),
  ver: (id: string) => req<TurmaVisao>('GET', `${S}/turma/${encodeURIComponent(id)}`, tk),
  abrirVotacao: (id: string, fen: string) => req<TurmaVisao>('POST', `${S}/turma/${encodeURIComponent(id)}/lance`, tk, { fen }),
  votar: (id: string, n: number, uci: string) => req<TurmaVisao>('POST', `${S}/turma/${encodeURIComponent(id)}/voto`, tk, { n, uci }),
  apurar: (id: string) => req<ApuracaoResp>('POST', `${S}/turma/${encodeURIComponent(id)}/apurar`, tk, {}),
  encerrar: (id: string) => req<TurmaVisao>('POST', `${S}/turma/${encodeURIComponent(id)}/encerrar`, tk, {}),
};

// ---------- lógica pura ----------

/** Escolhe 5 puzzles diferentes com dificuldade crescente (faixas ~800..1600), curtos. `rng` injetável. */
export function escolherPuzzlesDuelo<T extends { id: string; rating: number; moves: string[] }>(pool: T[], rng: () => number = Math.random): T[] {
  const usados = new Set<string>();
  const out: T[] = [];
  for (const centro of [800, 1000, 1200, 1400, 1600]) {
    let cand: T[] = [];
    for (const janela of [100, 250, 600]) {
      cand = pool.filter((p) => !usados.has(p.id) && p.moves.length <= 6 && Math.abs(p.rating - centro) <= janela);
      if (cand.length) break;
    }
    if (!cand.length) cand = pool.filter((p) => !usados.has(p.id));
    if (!cand.length) break;
    const p = cand[Math.floor(rng() * cand.length)];
    usados.add(p.id);
    out.push(p);
  }
  return out;
}
/** Mantém a ordem dos ids do duelo; null se algum puzzle não existe neste aparelho. */
export function puzzlesDoDuelo<T extends { id: string }>(pool: T[], ids: string[]): T[] | null {
  const m = new Map(pool.map((p) => [p.id, p]));
  const r = ids.map((i) => m.get(i));
  return r.every(Boolean) ? (r as T[]) : null;
}
export function formatarTempo(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function diasRestantes(expiraEm: number, agora: number): number {
  return Math.max(0, Math.ceil((expiraEm - agora) / 86_400_000));
}
/** Texto curto do estado do duelo, do ponto de vista de quem olha. */
export function textoDuelo(d: DueloVisao, agora = Date.now()): string {
  if (d.estado === 'expirado') return 'Expirou';
  if (d.estado === 'concluido') {
    const placar = d.meu && d.dele ? ` (${d.meu.acertos} a ${d.dele.acertos})` : '';
    return d.vencedor === 'eu' ? `Você venceu${placar}` : d.vencedor === 'ele' ? `${d.outro.apelido} venceu${placar}` : `Empate${placar}`;
  }
  const dias = diasRestantes(d.expiraEm, agora);
  const prazo = dias <= 1 ? 'termina hoje' : `${dias} dias`;
  return d.suaVez ? `Sua vez · ${prazo}` : `Esperando ${d.outro.apelido} · ${prazo}`;
}
/** Quantos duelos esperam a vez da pessoa (para o selo da aba). */
export const duelosSuaVez = (l: DueloVisao[]): number => l.filter((d) => d.suaVez).length;

/** Contagem de votos ordenada (mais votado primeiro; empate por UCI para ficar estável). */
export function contagemOrdenada(c: Record<string, number>): { uci: string; n: number }[] {
  return Object.entries(c).map(([uci, n]) => ({ uci, n })).sort((a, b) => b.n - a.n || a.uci.localeCompare(b.uci));
}
export function segundosRestantes(ate: number, agora: number): number {
  return Math.max(0, Math.ceil((ate - agora) / 1000));
}
/** Lance UCI em notação legível (SAN); devolve o próprio UCI se a posição não aceitar. */
export function uciParaSan(fen: string, uci: string): string {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined }).san;
  } catch { return uci; }
}
/** Lances legais em UCI (para o aluno-amigo escolher). */
export function lancesLegaisUci(fen: string): string[] {
  try { return new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? '')); } catch { return []; }
}
