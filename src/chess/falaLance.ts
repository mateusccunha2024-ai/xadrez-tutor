// Interpreta frases faladas em português ("cavalo f3", "bispo toma c4", "roque pequeno", "e4", "dama d8 xeque")
// e acha o lance legal na posição. Lógica pura.
import { Chess } from 'chess.js';

export type ResultadoFala =
  | { ok: true; from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n'; san: string }
  | { ok: false; motivo: 'nao-entendi' | 'ilegal' | 'ambiguo'; opcoes?: string[] };

const PECAS: Record<string, string> = {
  rei: 'k', dama: 'q', rainha: 'q', torre: 'r', bispo: 'b', cavalo: 'n', peao: 'p',
};
const LETRAS: Record<string, string> = {
  a: 'a', be: 'b', b: 'b', ce: 'c', c: 'c', de: 'd', d: 'd', e: 'e', efe: 'f', f: 'f',
  ge: 'g', je: 'g', g: 'g', aga: 'h', ha: 'h', h: 'h',
};
const NUMEROS: Record<string, string> = {
  um: '1', uma: '1', dois: '2', duas: '2', tres: '3', quatro: '4', cinco: '5', seis: '6', sete: '7', oito: '8',
};
const CAPTURA = new Set(['toma', 'tomando', 'captura', 'capturando', 'come', 'comendo', 'x', 'por']);
const PROMOCAO = new Set(['promove', 'promovendo', 'promocao', 'vira', 'coroa']);
const IGNORAR = new Set(['xeque', 'mate', 'xequemate', 'cheque', 'chequemate', 'para', 'pra', 'pro', 'em', 'na', 'no', 'o', 'ao', 'a', 'lance', 'joga', 'jogar', 'mover', 'move', 'vai', 'pela', 'pelo', 'com']);

type Item =
  | { k: 'peca'; v: string }
  | { k: 'letra'; v: string }
  | { k: 'num'; v: string }
  | { k: 'casa'; v: string }
  | { k: 'captura' }
  | { k: 'promocao' }
  | { k: 'roque' }
  | { k: 'lado'; v: 'k' | 'q' };

export function normalizar(t: string): string {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[.,;:!?()"']/g, ' ').replace(/\s+/g, ' ').trim();
}

function itens(texto: string): Item[] {
  let t = normalizar(texto);
  // "exd5" / "cxd5" (peão que toma) e "nf3"/"bc4" não são tratados aqui; só o peão.
  t = t.replace(/\b([a-h])x([a-h])\s?([1-8])\b/g, '$1 toma $2$3');
  t = t.replace(/\b([a-h])\s?([1-8])\b/g, '$1$2'); // "f 3" -> "f3"
  const out: Item[] = [];
  const ws = t.split(' ').filter(Boolean);
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]!;
    if (/^[a-h][1-8]$/.test(w)) { out.push({ k: 'casa', v: w }); continue; }
    if (w in PECAS) { out.push({ k: 'peca', v: PECAS[w]! }); continue; }
    if (CAPTURA.has(w)) { out.push({ k: 'captura' }); continue; }
    if (PROMOCAO.has(w) || w === '=') { out.push({ k: 'promocao' }); continue; }
    if (w === 'roque' || w === 'castelo') { out.push({ k: 'roque' }); continue; }
    if (['pequeno', 'curto', 'menor'].includes(w)) { out.push({ k: 'lado', v: 'k' }); continue; }
    if (['grande', 'longo', 'maior'].includes(w)) { out.push({ k: 'lado', v: 'q' }); continue; }
    if (IGNORAR.has(w) && !(w === 'a' && /^[1-8a-h][1-8]?$|^(um|uma|dois|tres|quatro|cinco|seis|sete|oito)$/.test(ws[i + 1] ?? ''))) continue;
    if (w in NUMEROS) { out.push({ k: 'num', v: NUMEROS[w]! }); continue; }
    if (/^[1-8]$/.test(w)) { out.push({ k: 'num', v: w }); continue; }
    // "de" antes de outra letra/casa é preposição ("cavalo de f3")
    if (w === 'de' && (ws[i + 1] ?? '') !== '' && !/^[1-8]$/.test(ws[i + 1]!) && !(ws[i + 1]! in NUMEROS)) continue;
    if (w in LETRAS) { out.push({ k: 'letra', v: LETRAS[w]! }); continue; }
  }
  // junta letra + número em casa
  const res: Item[] = [];
  for (let i = 0; i < out.length; i++) {
    const a = out[i]!, b = out[i + 1];
    if (a.k === 'letra' && b && b.k === 'num') { res.push({ k: 'casa', v: a.v + b.v }); i++; } else res.push(a);
  }
  return res;
}


/** Acha o lance legal correspondente à frase. */
export function interpretarLance(texto: string, fen: string): ResultadoFala {
  let chess: Chess;
  try { chess = new Chess(fen); } catch { return { ok: false, motivo: 'nao-entendi' }; }
  const moves = chess.moves({ verbose: true });
  const its = itens(texto);
  if (!its.length) return { ok: false, motivo: 'nao-entendi' };

  const fmt = (m: (typeof moves)[number]) => ({ ok: true as const, from: m.from, to: m.to, promotion: m.promotion as 'q' | 'r' | 'b' | 'n' | undefined, san: m.san });

  // roque
  if (its.some((x) => x.k === 'roque')) {
    const lado = its.find((x): x is Extract<Item, { k: 'lado' }> => x.k === 'lado')?.v;
    const cands = moves.filter((m) => (lado ? m.flags.includes(lado) : m.flags.includes('k') || m.flags.includes('q')));
    if (cands.length === 1) return fmt(cands[0]!);
    return { ok: false, motivo: cands.length ? 'ambiguo' : 'ilegal', opcoes: cands.map((m) => m.san) };
  }

  const casas = its.filter((x): x is Extract<Item, { k: 'casa' }> => x.k === 'casa');
  const pecas = its.map((x, i) => ({ x, i })).filter((p) => p.x.k === 'peca');
  const primeiraCasaIdx = its.findIndex((x) => x.k === 'casa');
  if (!casas.length) {
    // última tentativa: o texto já é um SAN ("Nf3", "e4")
    const limpo = texto.replace(/[\s+#!?]/g, '').replace(/x/gi, '');
    const m = moves.find((mv) => mv.san.replace(/[+#x=]/g, '').toLowerCase() === limpo.toLowerCase());
    return m ? fmt(m) : { ok: false, motivo: 'nao-entendi' };
  }
  const destino = casas[casas.length - 1]!.v;
  const origemCasa = casas.length >= 2 ? casas[0]!.v : null;
  // peça que se move: a que vem antes da primeira casa; sem peça = peão
  const antes = pecas.find((p) => p.i < primeiraCasaIdx);
  let tipo = antes && antes.x.k === 'peca' ? antes.x.v : 'p';
  // peça depois do destino = promoção
  let promo: string | undefined;
  const ultimaCasaIdx = its.map((x) => x.k).lastIndexOf('casa');
  const depois = pecas.find((p) => p.i > ultimaCasaIdx);
  if (depois && depois.x.k === 'peca' && tipo === 'p') promo = depois.x.v;
  else if (its.some((x) => x.k === 'promocao') && depois && depois.x.k === 'peca') promo = depois.x.v;
  if (casas.length >= 2 && !antes) tipo = ''; // "e2 e4": qualquer peça, vale a origem
  const captura = its.some((x) => x.k === 'captura');
  // dica de coluna de origem ("e toma d5"): letra solta antes do destino
  const letraSolta = its.find((x, i) => x.k === 'letra' && i < its.length && !(its[i + 1]?.k === 'num')) as Extract<Item, { k: 'letra' }> | undefined;
  const numSolto = its.find((x) => x.k === 'num') as Extract<Item, { k: 'num' }> | undefined;

  let c = moves.filter((m) => m.to === destino && (!tipo || m.piece === tipo));
  if (origemCasa) c = c.filter((m) => m.from === origemCasa);
  // dicas soltas de origem ("torre a d1"); se não baterem com nada, é só palavra solta e são ignoradas
  if (letraSolta && !origemCasa) { const f = c.filter((m) => m.from[0] === letraSolta.v); if (f.length) c = f; }
  if (numSolto && !origemCasa) { const f = c.filter((m) => m.from[1] === numSolto.v); if (f.length) c = f; }
  if (captura) {
    const soCaptura = c.filter((m) => m.flags.includes('c') || m.flags.includes('e'));
    if (soCaptura.length) c = soCaptura;
  }
  if (!c.length) return { ok: false, motivo: 'ilegal' };
  // promoção: sem peça dita, dama
  const promocoes = c.filter((m) => m.promotion);
  if (promocoes.length) {
    const alvo = promo ?? 'q';
    c = promocoes.filter((m) => m.promotion === alvo);
    if (!c.length) return { ok: false, motivo: 'ilegal' };
  }
  if (c.length === 1) return fmt(c[0]!);
  return { ok: false, motivo: 'ambiguo', opcoes: c.map((m) => m.san) };
}
