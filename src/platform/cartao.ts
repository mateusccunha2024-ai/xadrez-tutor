// Cartão de compartilhar: imagem (canvas) com a posição desenhada, uma frase e o nome do app.
// Só tem a posição de xadrez: sem nome, rating, conta ou outros dados pessoais.
import { SHARE_LINK, shareText, type ShareOutcome } from './share';

export const FRASES_CARTAO = [
  'Consegue achar o melhor lance?',
  'Uma boa posição para pensar.',
  'Xadrez é treino: um lance de cada vez.',
  'Qual é o plano aqui?',
];
export const NOME_APP = 'Xadrez Tutor';

/** Glifos cheios (♚♛…) para as duas cores; a cor vem do preenchimento. */
const GLIFOS: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };

/** Peças da FEN como lista [casa 0..63 de cima p/ baixo, letra]. */
export function pecasDaFen(fen: string): { col: number; lin: number; p: string }[] {
  const out: { col: number; lin: number; p: string }[] = [];
  (fen.split(' ')[0] ?? '').split('/').slice(0, 8).forEach((ln, lin) => {
    let col = 0;
    for (const ch of ln) { if (/\d/.test(ch)) col += Number(ch); else { out.push({ col, lin, p: ch }); col++; } }
  });
  return out.filter((x) => x.col < 8);
}

export function fraseDoCartao(seed = 0): string {
  return FRASES_CARTAO[Math.abs(Math.trunc(seed)) % FRASES_CARTAO.length];
}

type Ctx = CanvasRenderingContext2D;
/** Desenha o cartão (1080x1350) no canvas. */
export function desenharCartao(canvas: HTMLCanvasElement, fen: string, frase: string, orientation: 'white' | 'black' = 'white'): void {
  const W = 1080, H = 1350;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d') as Ctx | null;
  if (!c) return;
  c.fillStyle = '#1f2a37'; c.fillRect(0, 0, W, H);
  const T = 120, X = (W - T * 8) / 2, Y = 150;
  for (let l = 0; l < 8; l++) for (let k = 0; k < 8; k++) {
    c.fillStyle = (l + k) % 2 ? '#7a9a6b' : '#ecefd6';
    c.fillRect(X + k * T, Y + l * T, T, T);
  }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${T * 0.82}px serif`;
  for (const { col, lin, p } of pecasDaFen(fen)) {
    const cx = X + (orientation === 'white' ? col : 7 - col) * T + T / 2;
    const cy = Y + (orientation === 'white' ? lin : 7 - lin) * T + T / 2 + 4;
    const branca = p === p.toUpperCase();
    const g = GLIFOS[p.toLowerCase()] ?? '';
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillText(g, cx + 3, cy + 4); // sombra
    c.fillStyle = branca ? '#ffffff' : '#111111';
    c.fillText(g, cx, cy);
  }
  c.fillStyle = '#ffffff'; c.font = 'bold 56px sans-serif'; c.fillText(NOME_APP, W / 2, 80);
  c.font = '48px sans-serif'; c.fillStyle = '#e5e7eb'; c.fillText(frase, W / 2, Y + T * 8 + 90);
  c.font = '34px sans-serif'; c.fillStyle = '#9ca3af'; c.fillText('Treine também no ' + NOME_APP, W / 2, H - 60);
}

function paraBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/png'));
}

/** Gera e compartilha o cartão pelo compartilhamento do sistema; sem suporte a imagem, cai para texto. Nunca lança. */
export async function compartilharCartao(fen: string, frase: string, orientation: 'white' | 'black' = 'white'): Promise<ShareOutcome> {
  try {
    const canvas = document.createElement('canvas');
    desenharCartao(canvas, fen, frase, orientation);
    const blob = await paraBlob(canvas);
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
    if (blob && typeof nav.share === 'function') {
      const file = new File([blob], 'xadrez-tutor.png', { type: 'image/png' });
      if (nav.canShare?.({ files: [file] })) {
        try { await nav.share({ files: [file], text: `${frase} ${NOME_APP}` }); return 'shared'; } catch (e) {
          if ((e as { name?: string })?.name === 'AbortError') return 'cancelled';
        }
      }
    }
  } catch { /* cai para texto */ }
  return shareText(`${frase}\n${NOME_APP}: ${SHARE_LINK}`);
}
