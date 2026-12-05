// Lógica pura do mini-jogo "Visão do tabuleiro": achar casas por coordenada em 30 segundos.
export type Orientation = 'white' | 'black';

export const VISION_SECONDS = 30;
export const VISION_KEY = 'xt.visao';
export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export interface VisionRecords { white: number; black: number }

/** Casas na ordem em que aparecem na tela (linha de cima primeiro). */
export function displaySquares(o: Orientation): string[] {
  const ranks = o === 'white' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const files = o === 'white' ? FILES : [...FILES].reverse();
  return ranks.flatMap((r) => files.map((f) => `${f}${r}`));
}

/** Sorteia uma casa diferente da anterior. `rng` devolve [0,1). */
export function pickSquare(prev: string | null, rng: () => number = Math.random): string {
  const all = displaySquares('white').filter((s) => s !== prev);
  return all[Math.min(all.length - 1, Math.floor(rng() * all.length))];
}

export function otherOrientation(o: Orientation): Orientation {
  return o === 'white' ? 'black' : 'white';
}

export function parseRecords(raw: string | null): VisionRecords {
  const out: VisionRecords = { white: 0, black: 0 };
  try {
    const o = JSON.parse(raw ?? '') as Partial<VisionRecords>;
    for (const k of ['white', 'black'] as const) {
      const v = o?.[k];
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
    }
  } catch { /* sem recorde */ }
  return out;
}

export function loadRecords(): VisionRecords {
  try { return parseRecords(localStorage.getItem(VISION_KEY)); } catch { return { white: 0, black: 0 }; }
}

/** Atualiza o recorde da orientação; devolve os novos recordes e se bateu o anterior. */
export function applyScore(rec: VisionRecords, o: Orientation, score: number): { records: VisionRecords; isRecord: boolean } {
  const isRecord = score > rec[o];
  return { records: isRecord ? { ...rec, [o]: score } : rec, isRecord };
}

export function saveRecords(rec: VisionRecords): void {
  try { localStorage.setItem(VISION_KEY, JSON.stringify(rec)); } catch { /* sem armazenamento */ }
}

/** Fala do Mestre Bispo no fim da partida. */
export function endMessage(score: number, misses: number, isRecord: boolean): string {
  if (score === 0) return 'Nenhum acerto desta vez, tudo bem! Olhe as letras embaixo e os números ao lado e tente de novo.';
  if (isRecord) return `Novo recorde: ${score} ${score === 1 ? 'casa' : 'casas'}! Seus olhos já enxergam o tabuleiro.`;
  if (misses === 0) return `${score} acertos sem errar nenhuma! Impecável.`;
  if (score >= 20) return `${score} acertos! Você lê o tabuleiro quase sem pensar.`;
  return `${score} ${score === 1 ? 'acerto' : 'acertos'}. Cada rodada deixa a visão mais afiada. Quer outra?`;
}
