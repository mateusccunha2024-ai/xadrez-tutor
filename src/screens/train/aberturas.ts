// Explorador de aberturas (API pública do Lichess, sem token) e "meu repertório". Lógica pura.
import { Chess } from 'chess.js';
import { dueItems, newItem, review, type TrainingItem } from '../../progress/srs';
import type { KV } from './logic';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const EXPLORER_BASE = 'https://explorer.lichess.ovh/lichess';

export function explorerUrl(fen: string): string {
  return `${EXPLORER_BASE}?variant=standard&fen=${encodeURIComponent(fen)}&speeds=blitz,rapid&ratings=1600,1800&moves=12`;
}

export interface ExplorerMove { uci: string; san: string; games: number; white: number; draws: number; black: number }
export interface ExplorerData {
  games: number; white: number; draws: number; black: number;
  opening: string | null; eco: string | null;
  moves: ExplorerMove[];
}

const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);

/** Lê a resposta do Lichess de forma defensiva; null se não parecer uma resposta válida. */
export function parseExplorer(raw: unknown): ExplorerData | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.moves)) return null;
  const moves: ExplorerMove[] = [];
  for (const m of o.moves) {
    if (!m || typeof m !== 'object') continue;
    const r = m as Record<string, unknown>;
    if (typeof r.uci !== 'string' || typeof r.san !== 'string') continue;
    const white = num(r.white), draws = num(r.draws), black = num(r.black);
    moves.push({ uci: r.uci, san: r.san, white, draws, black, games: white + draws + black });
  }
  const op = o.opening && typeof o.opening === 'object' ? (o.opening as Record<string, unknown>) : null;
  const white = num(o.white), draws = num(o.draws), black = num(o.black);
  return {
    games: white + draws + black, white, draws, black, moves,
    opening: op && typeof op.name === 'string' ? op.name : null,
    eco: op && typeof op.eco === 'string' ? op.eco : null,
  };
}

/** Porcentagens inteiras (somam 100 quando há jogos). */
export function percents(white: number, draws: number, black: number): [number, number, number] {
  const t = white + draws + black;
  if (!t) return [0, 0, 0];
  const w = Math.round((white / t) * 100);
  const d = Math.round((draws / t) * 100);
  return [w, d, Math.max(0, 100 - w - d)];
}

export function formatGames(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')} mi`;
  if (n >= 1000) return `${Math.round(n / 1000)} mil`;
  return String(n);
}

export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg === 'RATE_LIMIT' || /429/.test(msg)) return 'O Lichess limitou as consultas por um momento. Espere cerca de um minuto e tente de novo.';
  if (/401|403/.test(msg)) return 'O Lichess não liberou o explorador agora (acesso sem login limitado). Tente mais tarde.';
  if (/HTTP 5\d\d/.test(msg)) return 'O Lichess está instável agora. Tente de novo em instantes.';
  return 'Sem conexão com o Lichess. Confira a internet e tente de novo.';
}

/** Chave de cache: só as 4 primeiras partes da FEN (contadores não mudam o resultado). */
export const cacheKey = (fen: string): string => fen.split(' ').slice(0, 4).join(' ');

export interface ExplorerClient {
  get(fen: string): Promise<ExplorerData>;
}

/** Cliente com cache em memória e pausa depois de 429 (sem token, só endpoint público). */
export function makeExplorer(getJson: (url: string) => Promise<unknown>, now: () => number = Date.now, pauseMs = 60_000): ExplorerClient {
  const cache = new Map<string, ExplorerData>();
  let blockedUntil = 0;
  return {
    async get(fen: string) {
      const key = cacheKey(fen);
      const hit = cache.get(key);
      if (hit) return hit;
      if (now() < blockedUntil) throw new Error('RATE_LIMIT');
      try {
        const data = parseExplorer(await getJson(explorerUrl(fen)));
        if (!data) throw new Error('Resposta inválida');
        cache.set(key, data);
        return data;
      } catch (e) {
        if (/429/.test(e instanceof Error ? e.message : '')) { blockedUntil = now() + pauseMs; throw new Error('RATE_LIMIT'); }
        throw e;
      }
    },
  };
}

/** Aplica lances UCI desde o início; devolve FEN, SANs e último lance (null se algum for ilegal). */
export function playLine(ucis: string[]): { fen: string; sans: string[]; last?: [string, string] } | null {
  const g = new Chess();
  const sans: string[] = [];
  let last: [string, string] | undefined;
  for (const u of ucis) {
    try {
      const m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u.slice(4) || undefined });
      sans.push(m.san); last = [m.from, m.to];
    } catch { return null; }
  }
  return { fen: g.fen(), sans, last };
}

/** "1. e4 e5 2. Nf3" */
export function formatSans(sans: string[]): string {
  return sans.map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${s}` : s)).join(' ');
}

// ---- meu repertório (localStorage 'xt.repertorio') ----
export const REPERTORIO_KEY = 'xt.repertorio';
export interface RepLine extends TrainingItem {
  color: 'w' | 'b';
  name: string;
  ucis: string[];
}

export function parseRepertorio(raw: string | null): RepLine[] {
  try {
    const a = JSON.parse(raw ?? '[]');
    if (!Array.isArray(a)) return [];
    const out: RepLine[] = [];
    for (const x of a) {
      if (!x || typeof x !== 'object') continue;
      const r = x as Partial<RepLine>;
      if (typeof r.id !== 'string' || (r.color !== 'w' && r.color !== 'b') || !Array.isArray(r.ucis) || !r.ucis.every((u) => typeof u === 'string')) continue;
      if (!playLine(r.ucis) || !r.ucis.length) continue;
      out.push({
        id: r.id, fen: START_FEN, bestMove: '', theme: 'repertorio', color: r.color, ucis: r.ucis,
        name: typeof r.name === 'string' && r.name ? r.name : 'Linha sem nome',
        stage: num(r.stage), due: num(r.due), criadoEm: num(r.criadoEm), lapses: num(r.lapses),
        ...(typeof r.lastReviewed === 'number' ? { lastReviewed: r.lastReviewed } : {}),
      });
    }
    return out;
  } catch { return []; }
}
export const loadRepertorio = (s: KV): RepLine[] => { try { return parseRepertorio(s.getItem(REPERTORIO_KEY)); } catch { return []; } };
export function saveRepertorio(s: KV, lines: RepLine[]): void {
  try { s.setItem(REPERTORIO_KEY, JSON.stringify(lines)); } catch { /* sem armazenamento */ }
}

/** A linha precisa ter pelo menos um lance do aluno (brancas: 1 lance; pretas: 2). */
export const canSave = (color: 'w' | 'b', plies: number): boolean => plies >= (color === 'w' ? 1 : 2);

export function addLine(lines: RepLine[], color: 'w' | 'b', ucis: string[], name: string, now: number): { lines: RepLine[]; added: boolean } {
  if (!canSave(color, ucis.length) || !playLine(ucis)) return { lines, added: false };
  if (lines.some((l) => l.color === color && l.ucis.join(' ') === ucis.join(' '))) return { lines, added: false };
  const base = newItem({ fen: START_FEN, bestMove: '', theme: 'repertorio' }, now);
  return { lines: [...lines, { ...base, color, ucis: [...ucis], name }], added: true };
}

export const removeLine = (lines: RepLine[], id: string): RepLine[] => lines.filter((l) => l.id !== id);

export const dueLines = (lines: RepLine[], now: number): RepLine[] => dueItems(lines, now) as RepLine[];

export function reviewLine(line: RepLine, correct: boolean, now: number): RepLine {
  return { ...line, ...review(line, correct, now) };
}

/** É a vez do aluno no lance de índice `i` da linha? */
export const isOwnPly = (color: 'w' | 'b', i: number): boolean => (i % 2 === 0) === (color === 'w');

/** Confere a resposta do aluno no lance `i`. */
export function checkAnswer(line: RepLine, i: number, uci: string): boolean {
  return isOwnPly(line.color, i) && line.ucis[i] === uci;
}
