// Peças que reagem: detecta garfo de cavalo e rei em xeque (lógica pura, sem chess.js).

const VALOR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const SALTOS: [number, number][] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

function tabuleiro(fen: string): Map<string, string> {
  const m = new Map<string, string>();
  const linhas = (fen.split(' ')[0] ?? '').split('/');
  linhas.forEach((ln, i) => {
    let f = 0;
    for (const ch of ln) {
      if (/\d/.test(ch)) f += Number(ch);
      else { m.set(String.fromCharCode(97 + f) + (8 - i), ch); f++; }
    }
  });
  return m;
}

/** Casas dos cavalos que atacam 2+ peças valiosas (rei, dama, torre, bispo ou cavalo), com ao menos uma de peso (rei/dama/torre). */
export function garfosDeCavalo(fen: string): string[] {
  const b = tabuleiro(fen);
  const res: string[] = [];
  for (const [sq, p] of b) {
    if (p.toLowerCase() !== 'n') continue;
    const branca = p === 'N';
    let alvos = 0, pesada = false;
    for (const [df, dr] of SALTOS) {
      const f = sq.charCodeAt(0) - 97 + df, r = Number(sq[1]) + dr;
      if (f < 0 || f > 7 || r < 1 || r > 8) continue;
      const q = b.get(String.fromCharCode(97 + f) + r);
      if (!q || (q === q.toUpperCase()) === branca) continue; // vazio ou da mesma cor
      const v = VALOR[q.toLowerCase()] ?? 0;
      if (v >= 3) { alvos++; if (v >= 5) pesada = true; }
    }
    if (alvos >= 2 && pesada) res.push(sq);
  }
  return res;
}

/** Casa do rei de quem joga, se estiver em xeque (confia em `check`, que vem do jogo). */
export function reiEmXeque(fen: string, check: boolean): string | null {
  if (!check) return null;
  const vez = fen.split(' ')[1] === 'b' ? 'k' : 'K';
  for (const [sq, p] of tabuleiro(fen)) if (p === vez) return sq;
  return null;
}
