/**
 * Problema do dia: 1 puzzle por dia (fuso de Brasília), o mesmo para todo mundo. O servidor marca a hora em que a
 * pessoa abriu e confere a solução com o chess.js; o tempo entre abrir e acertar vai para o ranking do dia.
 * Errar um lance não tira do ranking: só custa tempo (a pessoa tenta de novo).
 * Módulo puro: usado pelo Worker e pelo app.
 */
import { Chess } from 'chess.js';
import { hash32 } from '../economia/catalogo';
import { PROBLEMAS } from './lista';

export interface ProblemaDoDia {
  dia: string;
  id: string;
  /** Posição antes do lance do adversário. */
  fen: string;
  /** Lances UCI; o 1º é do adversário, depois alterna jogador / adversário. */
  lances: string[];
  nivel: number;
  tema: string;
}

/** Gold na primeira vez que acerta o problema do dia. */
export const GOLD_PROBLEMA = 15;
/** Tempo mínimo por lance do jogador (abaixo disso não é gente resolvendo). */
export const MIN_MS_POR_LANCE = 700;
/** Tempo máximo guardado (depois de 24 h abre e fecha não muda nada). */
export const MAX_MS = 24 * 3_600_000;
/** Quantos aparecem no topo do ranking do dia. */
export const TOP_PROBLEMA = 10;

const DIA_RE = /^\d{4}-\d{2}-\d{2}$/;
export const diaValido = (d: unknown): d is string => typeof d === 'string' && DIA_RE.test(d);

export function problemaDoDia(dia: string): ProblemaDoDia {
  const [id, fen, lances, nivel, tema] = PROBLEMAS[hash32(`problema:${dia}`) % PROBLEMAS.length];
  return { dia, id, fen, lances: lances.split(' '), nivel, tema };
}

/** Quantos lances o jogador faz para resolver. */
export const lancesDoJogador = (p: ProblemaDoDia): number => Math.floor(p.lances.length / 2);

function aplicar(g: Chess, uci: string): boolean {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return false;
  try {
    g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] ? { promotion: uci[4] } : {}) });
    return true;
  } catch {
    return false;
  }
}

/**
 * Confere os lances do jogador. Cada um tem de ser o da solução; o último também vale se der mate
 * (puzzles de mate às vezes têm mais de um jeito de matar).
 */
export function conferirSolucao(p: ProblemaDoDia, jogadas: readonly unknown[]): boolean {
  const n = lancesDoJogador(p);
  if (jogadas.length !== n || !jogadas.every((x) => typeof x === 'string')) return false;
  const g = new Chess(p.fen);
  if (!aplicar(g, p.lances[0])) return false;
  for (let i = 0; i < n; i++) {
    const uci = jogadas[i] as string;
    const certo = p.lances[1 + 2 * i];
    const ultimo = i === n - 1;
    if (uci !== certo) {
      if (!ultimo || !aplicar(g, uci) || !g.isCheckmate()) return false;
      return true;
    }
    if (!aplicar(g, uci)) return false;
    if (!ultimo && !aplicar(g, p.lances[2 + 2 * i])) return false;
  }
  return true;
}

/** Registro de uma conta no dia: `i` hora que abriu, `ms` tempo até acertar, `q` hora que acertou; `ap`/`av`/`ti` apelido, avatar de catálogo e título (para quem ainda não está nos rankings). */
export interface TempoRec { id: string; i: number; ms?: number; q?: number; ap?: string; av?: string; ti?: string }

/** Mais rápido primeiro; empate: quem acertou antes. */
export function ordenarTempos(recs: readonly TempoRec[]): (TempoRec & { ms: number; q: number })[] {
  return recs
    .filter((r): r is TempoRec & { ms: number; q: number } => typeof r.ms === 'number' && typeof r.q === 'number')
    .sort((a, b) => a.ms - b.ms || a.q - b.q || (a.id < b.id ? -1 : 1));
}

export interface LinhaProblema { pos: number; apelido: string; avatar?: string; id?: string; titulo?: string; ms: number; eu?: true }
export interface VisaoProblema {
  dia: string;
  total: number;
  top: LinhaProblema[];
  eu: { comecou: boolean; ms: number | null; pos: number | null };
}

interface Perfil { apelido: string; avatar?: string; titulo?: string; fotoId?: string }

/**
 * Top do dia: quem não tem perfil (o ADM tirou dos rankings) conta na posição, mas não mostra nome.
 * `eu` sempre traz a sua posição.
 */
export function visaoProblema(dia: string, recs: readonly TempoRec[], perfis: ReadonlyMap<string, Perfil>, euId: string | null): VisaoProblema {
  const ord = ordenarTempos(recs);
  const top: LinhaProblema[] = [];
  for (let k = 0; k < ord.length && top.length < TOP_PROBLEMA; k++) {
    const r = ord[k];
    const p = perfis.get(r.id);
    if (!p) continue;
    top.push({
      pos: k + 1, apelido: p.apelido, ms: r.ms,
      ...(p.avatar ? { avatar: p.avatar } : {}), ...(p.fotoId ? { id: p.fotoId } : {}), ...(p.titulo ? { titulo: p.titulo } : {}),
      ...(r.id === euId ? { eu: true as const } : {}),
    });
  }
  const meu = euId ? recs.find((r) => r.id === euId) : undefined;
  const pos = meu && typeof meu.ms === 'number' ? ord.findIndex((r) => r.id === euId) + 1 : null;
  return { dia, total: ord.length, top, eu: { comecou: !!meu, ms: typeof meu?.ms === 'number' ? meu.ms : null, pos } };
}

/** "8,4 s", "42 s", "3 min 05 s", "1 h 12 min". */
export function textoTempo(ms: number): string {
  const s = ms / 1000;
  if (s < 10) return `${s.toFixed(1).replace('.', ',')} s`;
  if (s < 60) return `${Math.floor(s)} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return `${min} min ${String(Math.floor(s % 60)).padStart(2, '0')} s`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}
