import { Chess } from 'chess.js';
import { CONTEXTOS, type CoachRequest, type CoachResponse, type Contexto, type Fato } from './types';

export const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const SQ_RE = /^[a-h][1-8]$/;
// Controles, zero-width e overrides bidi (texto invisível usado em injeção de prompt).
const CTRL_RE = new RegExp('[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f\\u200b-\\u200f\\u2028-\\u202e\\u2066-\\u2069]', 'g');

export const FALLBACK: CoachResponse = {
  fala: 'Vamos olhar a posição com calma. Antes de eu falar: o que você acha que o seu adversário quer fazer agora?',
  setas: [],
  lancesCitados: [],
  fallback: true,
};

export const clean = (s: unknown, max: number): string =>
  typeof s === 'string' ? s.replace(CTRL_RE, '').replace(/\s+/g, ' ').trim().slice(0, max) : '';

export type Parsed =
  | { ok: true; req: CoachRequest }
  | { ok: false; status: number; erro: string };

export function parseCoachRequest(body: unknown): Parsed {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return { ok: false, status: 400, erro: 'corpo_invalido' };

  // Fair Play: só contextos sem partida ao vivo.
  if (b.contexto === 'chesscom-ao-vivo') return { ok: false, status: 403, erro: 'fair_play_contexto_ao_vivo' };
  if (typeof b.contexto !== 'string' || !(CONTEXTOS as readonly string[]).includes(b.contexto)) {
    return { ok: false, status: 400, erro: 'contexto_invalido' };
  }
  const contexto = b.contexto as Contexto;

  if (typeof b.fen !== 'string' || b.fen.length > 100) return { ok: false, status: 400, erro: 'fen_invalida' };
  try {
    new Chess(b.fen);
  } catch {
    return { ok: false, status: 400, erro: 'fen_invalida' };
  }

  const lancesRecentes = Array.isArray(b.lancesRecentes)
    ? b.lancesRecentes.slice(-20).map((m) => clean(m, 10)).filter((m) => /^[A-Za-z0-9=+#\-x]{2,10}$/.test(m))
    : [];

  const fatos: Fato[] = [];
  if (b.fatos !== undefined && !Array.isArray(b.fatos)) return { ok: false, status: 400, erro: 'fatos_invalidos' };
  for (const f of ((b.fatos as unknown[]) ?? []).slice(0, 30)) {
    const o = f as Record<string, unknown>;
    if (!o || typeof o !== 'object') continue;
    const texto = clean(o.texto, 300);
    if (!texto) continue;
    const fato: Fato = { tipo: clean(o.tipo, 40) || 'fato', texto };
    if (typeof o.lance === 'string' && UCI_RE.test(o.lance)) fato.lance = o.lance;
    if (Array.isArray(o.pv)) fato.pv = o.pv.filter((m): m is string => typeof m === 'string' && UCI_RE.test(m)).slice(0, 12);
    fatos.push(fato);
  }

  const req: CoachRequest = { contexto, fen: b.fen, lancesRecentes, fatos };
  const pergunta = clean(b.pergunta, 300);
  if (pergunta) req.pergunta = pergunta;
  const p = b.perfil as Record<string, unknown> | undefined;
  if (p && typeof p === 'object') {
    req.perfil = {
      nivel: clean(p.nivel, 40) || undefined,
      temasFracos: Array.isArray(p.temasFracos) ? p.temasFracos.slice(0, 5).map((t) => clean(t, 40)).filter(Boolean) : undefined,
    };
  }
  if (Array.isArray(b.historicoConversa)) {
    req.historicoConversa = b.historicoConversa
      .slice(-6)
      .map((h: any) => ({ papel: h?.papel === 'professor' ? ('professor' as const) : ('aluno' as const), texto: clean(h?.texto, 400) }))
      .filter((h) => h.texto);
  }
  return { ok: true, req };
}

/** Lances UCI legais na FEN que aparecem nos fatos (lance ou pv). */
export function allowedMoves(req: CoachRequest): Map<string, string> {
  const chess = new Chess(req.fen);
  const legal = new Map<string, string>(); // uci -> san
  for (const m of chess.moves({ verbose: true })) legal.set(m.from + m.to + (m.promotion ?? ''), m.san);
  const mentioned = new Set<string>();
  for (const f of req.fatos) {
    if (f.lance) mentioned.add(f.lance);
    for (const m of f.pv ?? []) mentioned.add(m);
  }
  const out = new Map<string, string>();
  for (const u of mentioned) if (legal.has(u)) out.set(u, legal.get(u)!);
  return out;
}

const SAN_PIECE_RE = /\b(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])(=[QRBN])?[+#]?/g;

/** Notação SAN (inglês) citada em `fala` que não vem de fatos/lances permitidos => inventada. */
function mentionsInventedMove(text: string, req: CoachRequest, allowed: Map<string, string>): boolean {
  const ok = new Set<string>();
  const norm = (s: string) => s.replace(/[+#]/g, '');
  for (const san of allowed.values()) ok.add(norm(san));
  for (const m of req.lancesRecentes) ok.add(norm(m));
  for (const f of req.fatos) for (const t of f.texto.match(SAN_PIECE_RE) ?? []) ok.add(norm(t));
  for (const t of text.match(SAN_PIECE_RE) ?? []) if (!ok.has(norm(t))) return true;
  return false;
}

function extractJson(raw: string): unknown | null {
  let s = raw.trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(s);
  } catch {
    const i = s.indexOf('{');
    const j = s.lastIndexOf('}');
    if (i < 0 || j <= i) return null;
    try {
      return JSON.parse(s.slice(i, j + 1));
    } catch {
      return null;
    }
  }
}

/** Valida a saída do modelo. Nunca devolve texto bruto: ou JSON saneado, ou null (=> fallback). */
export function sanitizeModelOutput(raw: string, req: CoachRequest): CoachResponse | null {
  const j = extractJson(raw) as Record<string, unknown> | null;
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
  const fala = clean(j.fala, 700);
  if (!fala) return null;
  const allowed = allowedMoves(req);

  const pergunta = clean(j.pergunta, 250);
  if (mentionsInventedMove(fala + ' ' + pergunta, req, allowed)) return null;

  const lancesCitados = Array.isArray(j.lancesCitados)
    ? [...new Set(j.lancesCitados.filter((m): m is string => typeof m === 'string' && allowed.has(m)))].slice(0, 6)
    : [];

  const allowedFT = new Set([...allowed.keys()].map((u) => u.slice(0, 4)));
  const setas: { de: string; para: string }[] = [];
  if (Array.isArray(j.setas)) {
    for (const s of j.setas.slice(0, 6)) {
      const o = s as Record<string, unknown>;
      if (typeof o?.de !== 'string' || typeof o?.para !== 'string') continue;
      if (!SQ_RE.test(o.de) || !SQ_RE.test(o.para)) continue;
      if (!allowedFT.has(o.de + o.para)) continue;
      if (!setas.some((x) => x.de === o.de && x.para === o.para)) setas.push({ de: o.de, para: o.para });
    }
  }
  const out: CoachResponse = { fala, setas, lancesCitados };
  if (pergunta) out.pergunta = pergunta;
  return out;
}
