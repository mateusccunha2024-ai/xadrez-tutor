// L13: posições parecidas. Compara material, estrutura de peões e padrões táticos (temas). Lógica pura.
import { Chess, type Color } from 'chess.js';
import { forks, hangingPieces, mateThreat, pins } from '../../analysis/tactics';

export interface Assinatura {
  /** Contagem de peças por letra (PNBRQ maiúsculas = brancas, minúsculas = pretas). */
  material: Record<string, number>;
  /** Quantidade de peões por coluna (a..h), por cor. */
  peoes: { w: number[]; b: number[] };
  /** Fase 0 (final) .. 1 (abertura), pelo material pesado restante. */
  fase: number;
  /** Padrões vistos na posição (nomes do Lichess: fork, pin, hangingPiece, mateIn1...). */
  temas: string[];
}

const PESO: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

/** FEN só com o tabuleiro (aceita FEN de 1 campo). */
function normalizar(fen: string): string {
  const campos = fen.trim().split(/\s+/);
  const tab = campos[0];
  return `${tab} ${campos[1] === 'b' ? 'b' : 'w'} ${campos[2] ?? '-'} ${campos[3] ?? '-'} 0 1`;
}

export function fenValida(fen: string): boolean {
  try { new Chess(normalizar(fen)); return true; } catch { return false; }
}

export function assinatura(fen: string, comTemas = true): Assinatura {
  const full = normalizar(fen);
  const material: Record<string, number> = {};
  const w = new Array(8).fill(0);
  const b = new Array(8).fill(0);
  let pesado = 0;
  let col = 0;
  for (const ch of full.split(' ')[0]) {
    if (ch === '/') { col = 0; continue; }
    if (/\d/.test(ch)) { col += Number(ch); continue; }
    if (ch.toLowerCase() !== 'k') material[ch] = (material[ch] ?? 0) + 1;
    const low = ch.toLowerCase();
    if (low === 'p') (ch === 'P' ? w : b)[col] += 1;
    else if (PESO[low]) pesado += PESO[low];
    col += 1;
  }
  const temas: string[] = [];
  if (comTemas) {
    try {
      const chess = new Chess(full);
      const vez: Color = chess.turn();
      const outra: Color = vez === 'w' ? 'b' : 'w';
      if (hangingPieces(full, outra).length) temas.push('hangingPiece');
      if (forks(full, vez).length) temas.push('fork');
      if (pins(full, outra).length) temas.push('pin');
      if (mateThreat(full).length) temas.push('mateIn1');
    } catch { /* posição ilegal: sem temas */ }
  }
  return { material, peoes: { w, b }, fase: Math.max(0, Math.min(1, pesado / 62)), temas };
}

/** 1 = iguais, 0 = totalmente diferentes (por quantidade de peças). */
export function similarMaterial(a: Assinatura, b: Assinatura): number {
  const chaves = new Set([...Object.keys(a.material), ...Object.keys(b.material)]);
  let dif = 0;
  let tot = 0;
  for (const k of chaves) {
    const va = a.material[k] ?? 0;
    const vb = b.material[k] ?? 0;
    const peso = PESO[k.toLowerCase()] ?? 1;
    dif += Math.abs(va - vb) * peso;
    tot += Math.max(va, vb) * peso;
  }
  return tot === 0 ? 1 : 1 - dif / tot;
}

/** Descreve a estrutura de peões de uma cor: colunas ocupadas, dobrados e isolados. */
export function estruturaPeoes(cols: number[]): { ocupadas: number; dobrados: number; isolados: number } {
  let ocupadas = 0, dobrados = 0, isolados = 0;
  for (let i = 0; i < 8; i++) {
    if (cols[i] > 0) {
      ocupadas += 1;
      if (cols[i] > 1) dobrados += cols[i] - 1;
      if ((i === 0 || cols[i - 1] === 0) && (i === 7 || cols[i + 1] === 0)) isolados += 1;
    }
  }
  return { ocupadas, dobrados, isolados };
}

/** Parecença da estrutura de peões: mesmas colunas ocupadas + mesmas fraquezas. */
export function similarPeoes(a: Assinatura, b: Assinatura): number {
  let tot = 0, igual = 0;
  for (const cor of ['w', 'b'] as const) {
    for (let i = 0; i < 8; i++) {
      const x = a.peoes[cor][i], y = b.peoes[cor][i];
      if (x === 0 && y === 0) continue;
      tot += Math.max(x, y);
      igual += Math.min(x, y);
    }
  }
  const colunas = tot === 0 ? 1 : igual / tot;
  const ea = [estruturaPeoes(a.peoes.w), estruturaPeoes(a.peoes.b)];
  const eb = [estruturaPeoes(b.peoes.w), estruturaPeoes(b.peoes.b)];
  let fraq = 0;
  for (let i = 0; i < 2; i++) fraq += Math.abs(ea[i].dobrados - eb[i].dobrados) + Math.abs(ea[i].isolados - eb[i].isolados);
  return 0.75 * colunas + 0.25 * Math.max(0, 1 - fraq / 6);
}

/** Jaccard dos temas; sem temas em nenhum dos lados = iguais (1). */
export function similarTemas(a: string[], b: string[]): number {
  if (!a.length && !b.length) return 1;
  const sa = new Set(a), sb = new Set(b);
  let inter = 0;
  for (const t of sa) if (sb.has(t)) inter += 1;
  return inter / (sa.size + sb.size - inter);
}

export function similaridade(a: Assinatura, b: Assinatura): number {
  const fase = 1 - Math.abs(a.fase - b.fase);
  return 0.4 * similarMaterial(a, b) + 0.25 * similarPeoes(a, b) + 0.25 * similarTemas(a.temas, b.temas) + 0.1 * fase;
}

export interface Candidata { id: string; fen: string; temas?: string[]; titulo?: string; tipo: 'puzzle' | 'licao' }
export interface Parecida extends Candidata { nota: number }

/** Lista as mais parecidas com a posição montada (nota 0..1, ordem decrescente). Duas fases: filtro barato e depois com táticas. */
export function acharParecidas(fen: string, pool: readonly Candidata[], n = 8): Parecida[] {
  if (!fenValida(fen)) return [];
  const barato = assinatura(fen, false);
  const pre: { c: Candidata; nota: number }[] = [];
  for (const c of pool) {
    if (!fenValida(c.fen)) continue;
    pre.push({ c, nota: similaridade(barato, assinatura(c.fen, false)) });
  }
  pre.sort((x, y) => y.nota - x.nota);
  const alvo = assinatura(fen);
  const out: Parecida[] = [];
  for (const { c } of pre.slice(0, Math.max(n * 8, 60))) {
    const sig = assinatura(c.fen);
    // temas declarados do puzzle (Lichess) somam aos detectados
    sig.temas = Array.from(new Set([...sig.temas, ...(c.temas ?? [])]));
    out.push({ ...c, nota: similaridade(alvo, sig) });
  }
  return out.sort((x, y) => y.nota - x.nota).slice(0, n);
}
