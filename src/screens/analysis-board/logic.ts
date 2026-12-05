import { Chess, DEFAULT_POSITION, validateFen } from 'chess.js';

export const STUDIES_KEY = 'xt.estudos';

export type Imported = { ok: true; start: string; sans: string[] } | { ok: false; error: string };

/** Lê FEN ou PGN colado. Erro amigável quando não for nenhum dos dois. */
export function parseImport(raw: string): Imported {
  const text = raw.trim();
  if (!text) return { ok: false, error: 'Cole uma FEN ou um PGN para carregar.' };
  if (!/[\[\d]\./.test(text) && text.includes('/')) {
    const v = validateFen(text.replace(/\s+/g, ' '));
    if (!v.ok) return { ok: false, error: 'Essa FEN não é válida. Confira se tem os dois reis e as 8 linhas do tabuleiro.' };
    try {
      return { ok: true, start: new Chess(text.replace(/\s+/g, ' ')).fen(), sans: [] };
    } catch {
      return { ok: false, error: 'Essa FEN não é válida.' };
    }
  }
  try {
    const c = new Chess();
    c.loadPgn(text);
    const start = c.getHeaders().FEN ?? DEFAULT_POSITION;
    return { ok: true, start, sans: c.history() };
  } catch {
    return { ok: false, error: 'Não entendi esse texto. Cole uma FEN ou um PGN com lances válidos.' };
  }
}

/** FEN depois de `idx` lances (0 = posição inicial); lances ilegais param a reprodução. */
export function fenAt(start: string, sans: string[], idx: number): string {
  const c = new Chess(start);
  for (const s of sans.slice(0, idx)) {
    try { c.move(s); } catch { break; }
  }
  return c.fen();
}

/** PGN da linha atual (com cabeçalho FEN quando não parte da posição padrão). */
export function pgnOf(start: string, sans: string[]): string {
  const c = new Chess(start);
  for (const s of sans) c.move(s);
  return c.pgn();
}

/** Lance feito no ponto `idx`: descarta o que vinha depois. Null se ilegal. */
export function playAt(start: string, sans: string[], idx: number, from: string, to: string, promotion?: string): { sans: string[]; uci: string } | null {
  try {
    const c = new Chess(fenAt(start, sans, idx));
    const m = c.move({ from, to, promotion });
    return { sans: [...sans.slice(0, idx), m.san], uci: m.from + m.to + (m.promotion ?? '') };
  } catch { return null; }
}

// ---------- estudos ----------
export interface Estudo { id: string; nome: string; pgn: string; em: number }
export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

function defaultStore(): StorageLike | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function loadStudies(s: StorageLike | null = defaultStore()): Estudo[] {
  try {
    const v = JSON.parse(s?.getItem(STUDIES_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((e) => e && typeof e.id === 'string' && typeof e.nome === 'string' && typeof e.pgn === 'string') : [];
  } catch { return []; }
}

function write(list: Estudo[], s: StorageLike | null): boolean {
  try { s?.setItem(STUDIES_KEY, JSON.stringify(list)); return !!s; } catch { return false; }
}

export function saveStudy(nome: string, pgn: string, s: StorageLike | null = defaultStore(), now = Date.now()): Estudo[] {
  const e: Estudo = { id: `${now}-${Math.floor(Math.random() * 1e6)}`, nome: nome.trim() || 'Estudo sem nome', pgn, em: now };
  const list = [e, ...loadStudies(s)];
  write(list, s);
  return list;
}

export function deleteStudy(id: string, s: StorageLike | null = defaultStore()): Estudo[] {
  const list = loadStudies(s).filter((e) => e.id !== id);
  write(list, s);
  return list;
}

// ---------- montar posição ----------
/** Peça em FEN ('P', 'n'…) por casa ('e4'). */
export type Placement = Map<string, string>;

export function placementFromFen(fen: string): Placement {
  const m: Placement = new Map();
  const rows = fen.split(' ')[0]!.split('/');
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else { m.set('abcdefgh'[f]! + (8 - r), ch); f++; }
    }
  });
  return m;
}

export function fenFromPlacement(p: Placement, turn: 'w' | 'b'): string {
  const rows: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = '', empty = 0;
    for (const file of 'abcdefgh') {
      const pc = p.get(file + rank);
      if (pc) { if (empty) row += empty; empty = 0; row += pc; } else empty++;
    }
    rows.push(row + (empty || ''));
  }
  return `${rows.join('/')} ${turn} - - 0 1`;
}

/** Erro amigável se a posição montada for ilegal; null se estiver ok. */
export function validateBuilt(fen: string): string | null {
  const v = validateFen(fen);
  if (!v.ok) {
    const e = v.error ?? '';
    if (/king/i.test(e)) return 'Cada lado precisa de exatamente um rei.';
    if (/pawn|rank/i.test(e)) return 'Peões não podem ficar na primeira nem na última linha.';
    return 'Posição inválida. Confira as peças.';
  }
  try {
    const parts = fen.split(' ');
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    if (new Chess(parts.join(' '), { skipValidation: true }).isCheck()) return 'O rei de quem não joga está em xeque. Troque a vez ou mova as peças.';
  } catch { return 'Posição inválida.'; }
  return null;
}

/** Casa tocada (ex.: 'e4') a partir do clique dentro do retângulo do tabuleiro. */
export function squareFromPoint(x: number, y: number, rect: { left: number; top: number; width: number; height: number }, orientation: 'white' | 'black'): string | null {
  const fx = Math.floor(((x - rect.left) / rect.width) * 8);
  const fy = Math.floor(((y - rect.top) / rect.height) * 8);
  if (fx < 0 || fx > 7 || fy < 0 || fy > 7) return null;
  const file = orientation === 'white' ? fx : 7 - fx;
  const rank = orientation === 'white' ? 8 - fy : fy + 1;
  return 'abcdefgh'[file]! + rank;
}
