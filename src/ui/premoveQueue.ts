/**
 * Fila de pré-lances (premoves): vários lances preparados na vez do adversário,
 * inclusive com a mesma peça. Cada um sai, em ordem, quando chega a sua vez;
 * se o próximo da fila não for legal naquela hora, a fila inteira é descartada.
 *
 * Tudo aqui é lógica pura (sem chessground), para dar para testar.
 */

export type CorPeca = 'w' | 'b';
export type Papel = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export interface Peca { c: CorPeca; r: Papel }
export type Posicao = Map<string, Peca>;
export interface PreLance {
  from: string;
  to: string;
  /** peça escolhida na promoção (sem ela: dama) */
  promo?: 'q' | 'r' | 'b' | 'n';
  /** na hora de preparar, o caminho/destino tinha peça minha: só sai quando essa peça já tiver saído (ver `precisaEspera`) */
  espera?: boolean;
}
/** Máximo de lances na fila: dá para montar uma partida inteira de pré-lances (ver docs/PREMOVE.md). */
export const MAX_FILA = 40;

const FILES = 'abcdefgh';

function sq(f: number, r: number): string | null {
  return f >= 0 && f < 8 && r >= 0 && r < 8 ? FILES[f] + (r + 1) : null;
}
function fr(s: string): [number, number] {
  return [FILES.indexOf(s[0]), Number(s[1]) - 1];
}

/** Lê a parte das peças de uma FEN (aceita a FEN inteira). */
export function lerPosicao(fen: string): Posicao {
  const pos: Posicao = new Map();
  const linhas = fen.split(' ')[0].split('/');
  linhas.forEach((linha, i) => {
    const r = 7 - i;
    let f = 0;
    for (const ch of linha) {
      if (/\d/.test(ch)) { f += Number(ch); continue; }
      const s = sq(f, r);
      if (s) pos.set(s, { c: ch === ch.toUpperCase() ? 'w' : 'b', r: ch.toLowerCase() as Papel });
      f++;
    }
  });
  return pos;
}

/** Posição → parte das peças da FEN (o que o chessground aceita em `fen`). */
export function escreverPosicao(pos: Posicao): string {
  const linhas: string[] = [];
  for (let r = 7; r >= 0; r--) {
    let s = '';
    let vazio = 0;
    for (let f = 0; f < 8; f++) {
      const p = pos.get(sq(f, r)!);
      if (!p) { vazio++; continue; }
      if (vazio) { s += vazio; vazio = 0; }
      s += p.c === 'w' ? p.r.toUpperCase() : p.r;
    }
    if (vazio) s += vazio;
    linhas.push(s);
  }
  return linhas.join('/');
}

/** Peão chega à última fileira com este lance? */
export function promove(pos: Posicao, l: PreLance): boolean {
  const p = pos.get(l.from);
  if (!p || p.r !== 'p') return false;
  return l.to[1] === (p.c === 'w' ? '8' : '1');
}

/**
 * Aplica um pré-lance "no imaginário": move a peça mesmo fora da vez.
 * Roque leva a torre junto; peão que chega ao fim vira dama (como no app de referência);
 * peão que anda na diagonal para casa vazia tira o peão ao lado (en passant).
 * Devolve null se não houver peça na origem.
 */
export function aplicarPreLance(pos: Posicao, l: PreLance): Posicao | null {
  const p = pos.get(l.from);
  if (!p) return null;
  const nova: Posicao = new Map(pos);
  const [f0, r0] = fr(l.from);
  const [f1, r1] = fr(l.to);
  nova.delete(l.from);
  if (p.r === 'k' && Math.abs(f1 - f0) === 2 && r0 === r1) {
    const [de, para] = f1 > f0 ? [sq(7, r0)!, sq(5, r0)!] : [sq(0, r0)!, sq(3, r0)!];
    const torre = nova.get(de);
    if (torre && torre.r === 'r' && torre.c === p.c) { nova.delete(de); nova.set(para, torre); }
  }
  if (p.r === 'p' && f1 !== f0 && !nova.get(l.to)) {
    const lado = sq(f1, r0)!;
    const alvo = nova.get(lado);
    if (alvo && alvo.r === 'p' && alvo.c !== p.c) nova.delete(lado);
  }
  nova.set(l.to, promove(pos, l) ? { c: p.c, r: l.promo ?? 'q' } : p);
  return nova;
}

/**
 * O lance esbarra em peça da própria cor? (destino ocupado por peça minha; no roque, também as casas
 * entre o rei e a torre.) Esse lance só será legal quando essa peça tiver saído.
 */
export function precisaEspera(pos: Posicao, l: PreLance): boolean {
  const p = pos.get(l.from);
  if (!p) return false;
  if (pos.get(l.to)?.c === p.c) return true;
  if (p.r === 'k') {
    const [f0, r0] = fr(l.from);
    const [f1, r1] = fr(l.to);
    if (Math.abs(f1 - f0) === 2 && r0 === r1) {
      const casas = f1 > f0 ? [5, 6] : [1, 2, 3];
      return casas.some((f) => pos.get(sq(f, r0)!)?.c === p.c);
    }
  }
  return false;
}

/**
 * Posição real + todos os pré-lances da fila (os que não acharem peça são ignorados).
 * Um lance que depende de peça minha ainda parada (`espera`) fica adiado e só é aplicado
 * quando a casa for liberada por um lance seguinte da fila.
 */
export function posicaoComFila(fen: string, fila: PreLance[]): Posicao {
  let pos = lerPosicao(fen);
  let adiados: PreLance[] = [];
  for (const l of fila) {
    if (l.espera && precisaEspera(pos, l)) { adiados.push(l); continue; }
    pos = aplicarPreLance(pos, l) ?? pos;
    let mudou = true;
    while (mudou && adiados.length) {
      mudou = false;
      for (const a of adiados) {
        if (precisaEspera(pos, a)) continue;
        pos = aplicarPreLance(pos, a) ?? pos;
        adiados = adiados.filter((x) => x !== a);
        mudou = true;
        break;
      }
    }
  }
  return pos;
}

const RETAS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAGS: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const CAVALO: [number, number][] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

/**
 * Destinos possíveis de pré-lance para cada peça de `cor`, pela geometria da peça.
 * Ignora bloqueios (a peça do meio pode sair até lá). Casa ocupada por peça minha também
 * vale (só rei não): o lance espera essa peça sair antes (ver `precisaEspera`).
 * Roque só com direito na FEN e torre no lugar.
 */
export function destinosPreLance(pos: Posicao, cor: CorPeca, roques = 'KQkq'): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [s, p] of pos) {
    if (p.c !== cor) continue;
    const [f, r] = fr(s);
    const ds: string[] = [];
    const add = (x: number, y: number) => { const t = sq(x, y); if (t && !(pos.get(t)?.c === cor && pos.get(t)?.r === 'k')) ds.push(t); };
    const linha = (dirs: [number, number][]) => {
      for (const [dx, dy] of dirs) for (let k = 1; k < 8; k++) add(f + dx * k, r + dy * k);
    };
    switch (p.r) {
      case 'p': {
        const dir = cor === 'w' ? 1 : -1;
        add(f, r + dir);
        if (r === (cor === 'w' ? 1 : 6)) add(f, r + 2 * dir);
        add(f - 1, r + dir);
        add(f + 1, r + dir);
        break;
      }
      case 'n': for (const [dx, dy] of CAVALO) add(f + dx, r + dy); break;
      case 'b': linha(DIAGS); break;
      case 'r': linha(RETAS); break;
      case 'q': linha(RETAS); linha(DIAGS); break;
      case 'k': {
        for (const [dx, dy] of [...RETAS, ...DIAGS]) add(f + dx, r + dy);
        const base = cor === 'w' ? 0 : 7;
        if (f === 4 && r === base) {
          const torre = (x: number) => { const t = pos.get(sq(x, base)!); return t?.r === 'r' && t.c === cor; };
          const [rei, dama] = cor === 'w' ? ['K', 'Q'] : ['k', 'q'];
          if (roques.includes(rei) && torre(7)) add(6, base);
          if (roques.includes(dama) && torre(0)) add(2, base);
        }
        break;
      }
    }
    if (ds.length) out.set(s, ds);
  }
  return out;
}

/** Direitos de roque da FEN ('-' vira ''). */
export function roquesDaFen(fen: string): string {
  const r = fen.split(' ')[2] ?? '';
  return r === '-' ? '' : r;
}

/**
 * Chegou a sua vez: decide o que fazer com a fila.
 * Sai o primeiro pré-lance legal agora (está em `dests`); o resto espera.
 * Lance marcado `espera` que ainda não é legal (a peça minha que atrapalha não saiu) fica na fila
 * e deixa passar o seguinte. Qualquer outro lance ilegal descarta a fila toda (como no app de referência).
 */
export function proximoPreLance(fila: PreLance[], dests: Map<string, string[]> | undefined): { lance: PreLance | null; resto: PreLance[] } {
  for (let i = 0; i < fila.length; i++) {
    const l = fila[i];
    if (dests?.get(l.from)?.includes(l.to)) return { lance: l, resto: fila.filter((_, j) => j !== i) };
    if (!l.espera) return { lance: null, resto: [] };
  }
  return { lance: null, resto: fila };
}

/** Casas a destacar: origem e destino de cada pré-lance da fila. */
export function casasDaFila(fila: PreLance[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const l of fila) { m.set(l.from, 'xt-pre'); m.set(l.to, 'xt-pre'); }
  return m;
}

const TIRA_ROQUE: Record<string, string> = { e1: 'KQ', h1: 'K', a1: 'Q', e8: 'kq', h8: 'k', a8: 'q' };

/** Direitos de roque depois da fila: rei ou torre que já se mexeu (ou torre capturada) perde o roque. */
export function roquesComFila(roques: string, fila: PreLance[]): string {
  let r = roques;
  for (const l of fila) for (const s of [l.from, l.to]) for (const ch of TIRA_ROQUE[s] ?? '') r = r.replace(ch, '');
  return r;
}

/** Meio-lances jogados, lidos da FEN (para notar quando a posição volta). */
export function plyDaFen(fen: string): number {
  const p = fen.split(' ');
  const n = Number(p[5]);
  return (Number.isFinite(n) && n > 0 ? n - 1 : 0) * 2 + (p[1] === 'b' ? 1 : 0);
}
