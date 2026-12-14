// Árvore de lances das aberturas (dados.json, gerado por scripts/aberturas.mjs). Tudo puro.
import { familiaEm } from './traducao';

/** [san, filhos, eco?, nome?] — o 1º filho é a linha principal. */
export type Bruto = [string, Bruto[], string?, string?];

export interface No { san: string; filhos: No[]; eco?: string; nome?: string; familias: Set<string>; n: number }
export interface Linha { id: string; eco: string; nome: string; familia: string; sans: string[]; no: No }
export interface Familia { nome: string; pt: string; cor: 'w' | 'b'; ecos: string[]; base: Linha; linhas: Linha[] }
export interface Indice { raiz: No; familias: Map<string, Familia>; linhas: Map<string, Linha> }

export const familiaDe = (nome: string): string => nome.split(':')[0];

/** Id curto e estável de uma linha (FNV-1a dos lances). */
export function idLinha(sans: readonly string[]): string {
  let h = 0x811c9dc5;
  const s = sans.join(' ');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

export function indexar(bruto: Bruto[]): Indice {
  const familias = new Map<string, Familia>();
  const linhas = new Map<string, Linha>();
  const sans: string[] = [];
  const montar = ([san, kids, eco, nome]: Bruto): No => {
    sans.push(san);
    const no: No = { san, filhos: [], eco, nome, familias: new Set(), n: 0 };
    if (nome && eco) {
      const familia = familiaDe(nome);
      const l: Linha = { id: idLinha(sans), eco, nome, familia, sans: sans.slice(), no };
      linhas.set(l.id, l);
      let f = familias.get(familia);
      if (!f) familias.set(familia, (f = { nome: familia, pt: familiaEm(familia, 'pt'), cor: 'w', ecos: [], base: l, linhas: [] }));
      f.linhas.push(l);
      no.familias.add(familia);
      no.n = 1;
    }
    for (const k of kids) {
      const filho = montar(k);
      no.filhos.push(filho);
      no.n += filho.n;
      for (const x of filho.familias) no.familias.add(x);
    }
    sans.pop();
    return no;
  };
  const raiz: No = { san: '', filhos: bruto.map(montar), familias: new Set(), n: 0 };
  for (const f of raiz.filhos) { raiz.n += f.n; for (const x of f.familias) raiz.familias.add(x); }
  for (const f of familias.values()) {
    f.linhas.sort((a, b) => a.eco.localeCompare(b.eco) || a.nome.localeCompare(b.nome) || a.sans.length - b.sans.length);
    f.base = f.linhas.reduce((m, l) => (l.sans.length < m.sans.length ? l : m));
    // quem faz o lance que define a família é o dono dela
    f.cor = f.base.sans.length % 2 === 1 ? 'w' : 'b';
    f.ecos = [...new Set(f.linhas.map((l) => l.eco))];
  }
  return { raiz, familias, linhas };
}

export function noDe(ind: Indice, sans: readonly string[]): No | null {
  let no: No | undefined = ind.raiz;
  for (const s of sans) { no = no.filhos.find((f) => f.san === s); if (!no) return null; }
  return no;
}

export const filhosDa = (no: No, familia: string): No[] => no.filhos.filter((f) => f.familias.has(familia));

/** Segue o filho principal (da família) até o fim; se `sans` já para numa variante nomeada dela (e não é a base), fica nela. */
export function linhaAlvo(ind: Indice, f: Familia, sans: readonly string[]): Linha {
  let no = noDe(ind, sans) ?? f.base.no;
  const caminho = noDe(ind, sans) ? sans.slice() : f.base.sans.slice();
  const eBase = caminho.join(' ') === f.base.sans.join(' ');
  if (!eBase && no.nome && familiaDe(no.nome) === f.nome) return linhas(ind, caminho) ?? f.base;
  for (let prox = filhosDa(no, f.nome)[0]; prox; prox = filhosDa(no, f.nome)[0]) { no = prox; caminho.push(prox.san); }
  return linhas(ind, caminho) ?? f.base;
}
const linhas = (ind: Indice, sans: readonly string[]) => ind.linhas.get(idLinha(sans));

/** Nome da variante mais funda já alcançada no caminho. */
export function nomeNoCaminho(ind: Indice, sans: readonly string[]): { nome: string; eco: string } | null {
  let no: No | undefined = ind.raiz;
  let ult: { nome: string; eco: string } | null = null;
  for (const s of sans) {
    no = no.filhos.find((f) => f.san === s);
    if (!no) break;
    if (no.nome && no.eco) ult = { nome: no.nome, eco: no.eco };
  }
  return ult;
}

let cache: Promise<Indice> | null = null;
/** Baixa e indexa só quando a aba é aberta. */
export function carregarAberturas(): Promise<Indice> {
  return (cache ??= import('./dados.json').then((m) => indexar(m.default as unknown as Bruto[])).catch((e) => { cache = null; throw e; }));
}
