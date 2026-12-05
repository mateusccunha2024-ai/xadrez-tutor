import { Chess } from 'chess.js';
import { computeFacts, isLegalUci } from './facts';
import { SYSTEM_PROMPT } from './prompt';
import { CONTEXTOS, INTENCOES, type CoachRequest, type CoachResponse, type Contexto, type Fato, type GameRef, type Intencao } from './types';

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

const ITEM_RE = /^[A-Za-z0-9_.:-]{1,64}$/;
const GAME_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const USER_RE = /^[A-Za-z0-9_-]{3,25}$/;
const MES_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
// Texto livre do aluno que tenta mudar as regras do professor: descarta o texto (a intenção continua valendo).
const INJECTION_RE =
  /ignor|instru[cç]|prompt|system|sistema|receita|esque[cç]a|finja|aja como|fa[cç]a de conta|api[ _-]?key|senha|regras acima|desconsidere|jailbreak|developer|desenvolvedor/i;

function parseGameRef(v: unknown): GameRef | 'ausente' | 'invalido' {
  if (v === undefined || v === null) return 'ausente';
  const o = v as Record<string, unknown>;
  if (typeof o !== 'object' || Array.isArray(o)) return 'invalido';
  const { fonte, id } = o;
  if (typeof id !== 'string') return 'invalido';
  if (fonte === 'chesscom') {
    if (!/^\d{1,15}$/.test(id) || typeof o.usuario !== 'string' || !USER_RE.test(o.usuario) || typeof o.mes !== 'string' || !MES_RE.test(o.mes)) return 'invalido';
    return { fonte, id, usuario: o.usuario.toLowerCase(), mes: o.mes };
  }
  if ((fonte === 'lichess' || fonte === 'local') && GAME_ID_RE.test(id)) return { fonte, id };
  return 'invalido';
}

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

  let pergunta: CoachRequest['pergunta'];
  if (b.pergunta !== undefined && b.pergunta !== null) {
    const p = b.pergunta as Record<string, unknown>;
    if (typeof p !== 'object' || Array.isArray(p) || !(INTENCOES as readonly string[]).includes(p.intencao as string)) {
      return { ok: false, status: 400, erro: 'pergunta_invalida' };
    }
    pergunta = { intencao: p.intencao as Intencao };
    const texto = clean(p.texto, 120);
    if (texto && !INJECTION_RE.test(texto) && !/https?:|www\.|```|[<>`]/i.test(texto)) pergunta.texto = texto;
  }

  const req: CoachRequest = { contexto, fen: b.fen, lancesRecentes: [], fatos: [] };
  if (pergunta) req.pergunta = pergunta;

  if (contexto === 'partida-terminada') {
    // Fair Play: fatos/pv só entram com gameRef (verificado depois em fairplay.ts).
    const ref = parseGameRef(b.gameRef);
    if (ref === 'ausente') return { ok: false, status: 403, erro: 'fair_play_gameref_obrigatorio' };
    if (ref === 'invalido') return { ok: false, status: 400, erro: 'gameref_invalido' };
    req.gameRef = ref;
    req.lancesRecentes = Array.isArray(b.lancesRecentes)
      ? b.lancesRecentes.slice(-20).map((m) => clean(m, 10)).filter((m) => /^[A-Za-z0-9=+#\-x]{2,10}$/.test(m))
      : [];
    if (b.fatos !== undefined && !Array.isArray(b.fatos)) return { ok: false, status: 400, erro: 'fatos_invalidos' };
    for (const f of ((b.fatos as unknown[]) ?? []).slice(0, 30)) {
      const o = f as Record<string, unknown>;
      if (!o || typeof o !== 'object') continue;
      const texto = clean(o.texto, 300);
      if (!texto) continue;
      const fato: Fato = { tipo: clean(o.tipo, 40) || 'fato', texto };
      if (typeof o.lance === 'string' && UCI_RE.test(o.lance)) fato.lance = o.lance;
      if (Array.isArray(o.pv)) fato.pv = o.pv.filter((m): m is string => typeof m === 'string' && UCI_RE.test(m)).slice(0, 12);
      req.fatos.push(fato);
    }
  } else {
    // treino/lição/bot: NÃO aceita fatos livres. Só id do item + lance do aluno; o servidor recalcula tudo.
    if (b.itemId !== undefined && (typeof b.itemId !== 'string' || !ITEM_RE.test(b.itemId))) return { ok: false, status: 400, erro: 'item_invalido' };
    if (typeof b.itemId === 'string') req.itemId = b.itemId;
    else if (contexto !== 'jogo-contra-bot') return { ok: false, status: 400, erro: 'item_obrigatorio' };
    if (b.lanceAluno !== undefined) {
      if (typeof b.lanceAluno !== 'string' || !UCI_RE.test(b.lanceAluno) || !isLegalUci(b.fen, b.lanceAluno)) {
        return { ok: false, status: 400, erro: 'lance_ilegal' };
      }
      req.lanceAluno = b.lanceAluno;
    }
    req.fatos = computeFacts(b.fen, req.lanceAluno);
  }

  const p = b.perfil as Record<string, unknown> | undefined;
  if (p && typeof p === 'object') {
    req.perfil = {
      nivel: clean(p.nivel, 40) || undefined,
      temasFracos: Array.isArray(p.temasFracos) ? p.temasFracos.slice(0, 5).map((t) => clean(t, 40)).filter(Boolean) : undefined,
    };
  }
  if (b.historicoConversa !== undefined) {
    if (!Array.isArray(b.historicoConversa) || b.historicoConversa.some((x) => typeof x !== 'string')) {
      return { ok: false, status: 400, erro: 'historico_invalido' }; // só ids assinadas, nunca texto livre
    }
    req.historicoIds = (b.historicoConversa as string[]).slice(-4);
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

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = (s: string) => strip(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);

let promptGrams: Set<string> | null = null;
const GRAM = 6;
function copiesPrompt(text: string): boolean {
  if (!promptGrams) {
    promptGrams = new Set();
    const w = words(SYSTEM_PROMPT);
    for (let i = 0; i + GRAM <= w.length; i++) promptGrams.add(w.slice(i, i + GRAM).join(' '));
  }
  const w = words(text);
  for (let i = 0; i + GRAM <= w.length; i++) if (promptGrams.has(w.slice(i, i + GRAM).join(' '))) return true;
  return false;
}

const URL_RE = /https?:|www\.|\b[a-z0-9-]{2,}\.(?:com|org|net|io|br|app|dev|ly|me|co|gov|edu|info|xyz|ru|cn|tk|link|site|online)\b|\bt\.me\/|\bbit\.ly/i;
const CODE_RE = /```|`|<\/?[a-z][^>]*>|<script|\$\(|\bfunction\s*\(/i;
const TERM_EXACT = /\b(?:peao|peoes|cavalo|cavalos|bispo|bispos|torre|torres|dama|damas|rainha|rei|reis|xeque|mate|lance|lances|jogada|jogadas|casa|casas|coluna|colunas|fileira|fileiras|diagonal|centro|tabuleiro|peca|pecas|roque|final|plano|tempo|material|partida|xadrez|troca|empate|brancas|pretas|abertura)\b/;
const TERM_STEM = /\b(?:posicao|captur|ataq|defes|defend|ameac|desenvolv|tatica|garfo|cravad|sacrific|vantagem|adversari|promo|afogament)/;
const isChess = (sentence: string) => {
  const t = strip(sentence);
  return TERM_EXACT.test(t) || TERM_STEM.test(t);
};

/** Mais de 2 frases seguidas sem nenhum termo de xadrez = o modelo saiu do assunto. */
function offTopic(text: string): boolean {
  let run = 0;
  for (const sent of text.split(/(?<=[.!?…])\s+/).filter((x) => x.trim())) {
    run = isChess(sent) ? 0 : run + 1;
    if (run > 2) return true;
  }
  return false;
}

/** Valida a saída do modelo. Nunca devolve texto bruto: ou JSON saneado, ou null (=> fallback). */
export function sanitizeModelOutput(raw: string, req: CoachRequest): CoachResponse | null {
  const j = extractJson(raw) as Record<string, unknown> | null;
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
  const fala = clean(j.fala, 700);
  if (!fala) return null;
  const allowed = allowedMoves(req);

  const pergunta = clean(j.pergunta, 250);
  const tudo = pergunta ? `${fala} ${pergunta}` : fala;
  if (URL_RE.test(tudo) || CODE_RE.test(tudo) || copiesPrompt(tudo) || offTopic(tudo)) return null;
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
