// Escola: lógica pura (progresso, filtros, prática e livro local). Sem DOM e sem motor.
import { Chess } from 'chess.js';
import { LICOES, type Licao, type Nivel } from '../../content/escola';
import type { KV } from './logic';
import { maestria, type Maestria } from '../../progress/maestria';

export const ESCOLA_KEY = 'xt.escola';
export type EscolaProgress = Record<string, number>;

export function parseEscola(raw: string | null): EscolaProgress {
  if (!raw) return {};
  try {
    const o = JSON.parse(raw) as unknown;
    if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
    const out: EscolaProgress = {};
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (typeof v === 'number' && v >= 1 && v <= 3) out[k] = Math.floor(v);
    }
    return out;
  } catch { return {}; }
}
export const loadEscola = (s: KV): EscolaProgress => { try { return parseEscola(s.getItem(ESCOLA_KEY)); } catch { return {}; } };

/** Guarda só se melhorar. */
export function saveEscolaStars(s: KV, id: string, n: number): EscolaProgress {
  const cur = loadEscola(s);
  if (n >= 1 && n <= 3 && (cur[id] ?? 0) < n) {
    cur[id] = n;
    try { s.setItem(ESCOLA_KEY, JSON.stringify(cur)); } catch { /* sem armazenamento */ }
  }
  return cur;
}

/** Lições vencidas no modo desafio (Fase P8: sem seta de ajuda e sem erro). */
export const DESAFIO_KEY = 'xt.escola.desafio';
export function loadDesafios(s: KV): string[] {
  try { const o = JSON.parse(s.getItem(DESAFIO_KEY) ?? '[]') as unknown; return Array.isArray(o) ? o.filter((x): x is string => typeof x === 'string') : []; } catch { return []; }
}
export function saveDesafio(s: KV, id: string): string[] {
  const cur = loadDesafios(s);
  if (cur.includes(id)) return cur;
  const novo = [...cur, id];
  try { s.setItem(DESAFIO_KEY, JSON.stringify(novo)); } catch { /* sem armazenamento */ }
  return novo;
}

/** Maestria (selo Bronze/Prata/Ouro/Diamante) de uma trilha da Biblioteca. */
export const maestriaTrilha = (prog: EscolaProgress, trilha: string, all: Licao[] = LICOES, desafios: readonly string[] = []): Maestria => {
  const ls = all.filter((l) => l.trilha === trilha);
  return maestria(ls.map((l) => prog[l.id] ?? 0), ls.map((l) => desafios.includes(l.id)));
};

/** Próxima lição da mesma trilha ainda sem estrela (na ordem da Biblioteca), para seguir sem voltar à lista. */
export function proximaDaTrilha(atual: Licao, prog: EscolaProgress, all: Licao[] = LICOES): Licao | null {
  const ls = all.filter((l) => l.trilha === atual.trilha && l.id !== atual.id && !(prog[l.id] > 0));
  const i = all.indexOf(atual);
  return ls.find((l) => all.indexOf(l) > i) ?? ls[0] ?? null;
}

/** 3 estrelas sem erro, 2 com até 2 erros, 1 com mais. */
export const starsForErrors = (erros: number): number => (erros <= 0 ? 3 : erros <= 2 ? 2 : 1);

const norm = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filtrarLicoes(nivel: Nivel | 'todos', busca: string, all: Licao[] = LICOES): Licao[] {
  const q = norm(busca.trim());
  return all.filter((l) => (nivel === 'todos' || l.nivel === nivel) && (!q || norm(`${l.titulo} ${l.resumo}`).includes(q)));
}

export interface Passo { san: string; uci: string; from: string; to: string; promotion?: string; fen: string }

/** Percorre a linha da lição: SAN, UCI e FEN depois de cada lance. Lança se algum lance for ilegal. */
export function passosDaLinha(l: Licao): Passo[] {
  const g = new Chess();
  return l.lance.map((san) => {
    const m = g.move(san);
    return { san: m.san, uci: `${m.from}${m.to}${m.promotion ?? ''}`, from: m.from, to: m.to, promotion: m.promotion, fen: g.fen() };
  });
}

/** O lance (de→para) é o esperado na posição? Compara pela jogada, não pelo texto SAN. */
export function lanceCerto(fen: string, esperadoSan: string, from: string, to: string, promotion?: string): boolean {
  try {
    const e = new Chess(fen).move(esperadoSan);
    return e.from === from && e.to === to && (e.promotion ?? '') === (promotion ?? '');
  } catch { return false; }
}

/** Lado do aluno joga nos índices pares (brancas) ou ímpares (pretas). */
export const ehLanceDoAluno = (lado: 'w' | 'b', i: number): boolean => (lado === 'w' ? i % 2 === 0 : i % 2 === 1);

export const numeroLance = (i: number): string => `${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '...'}`;

// ---- Livro local (aberturas da Escola, offline) ----
export interface LivroLance { uci: string; san: string; linhas: string[] }
const posKey = (fen: string): string => fen.split(' ').slice(0, 4).join(' ');

let livro: Map<string, Map<string, LivroLance>> | null = null;
function montarLivro(): Map<string, Map<string, LivroLance>> {
  const idx = new Map<string, Map<string, LivroLance>>();
  for (const l of LICOES) {
    if (l.trilha === 'fundamentos' || l.trilha === 'estrategia') continue;
    let fen = new Chess().fen();
    for (const p of passosDaLinha(l)) {
      const k = posKey(fen);
      const m = idx.get(k) ?? new Map<string, LivroLance>();
      const e = m.get(p.uci) ?? { uci: p.uci, san: p.san, linhas: [] };
      if (!e.linhas.includes(l.titulo)) e.linhas.push(l.titulo);
      m.set(p.uci, e); idx.set(k, m);
      fen = p.fen;
    }
  }
  return idx;
}

/** Lances do livro da Escola a partir da posição, os mais comuns entre as lições primeiro. */
export function lancesDoLivro(fen: string): LivroLance[] {
  livro ??= montarLivro();
  return [...(livro.get(posKey(fen))?.values() ?? [])].sort((a, b) => b.linhas.length - a.linhas.length);
}
