// Foto de perfil e avatares prontos. Avatar = 'p:<peça>-<cor>' (pronto) ou 'f:...' (foto).
// No aparelho: 'f:data:image/jpeg;base64,...'. No servidor: 'f:<versão>' (a foto só vai para amigos).
import type { NomeIcone } from '../ui/icons';

export const PECAS_AVATAR = ['rei', 'dama', 'torre', 'bispo', 'cavalo', 'peao'] as const;
export const CORES_AVATAR: Record<string, [string, string]> = {
  azul: ['#3b82f6', '#1d4ed8'], verde: ['#22c55e', '#15803d'], roxo: ['#a855f7', '#6d28d9'],
  laranja: ['#fb923c', '#c2410c'], rosa: ['#f472b6', '#be185d'], cinza: ['#94a3b8', '#475569'],
};
export const ICONE_PECA: Record<(typeof PECAS_AVATAR)[number], NomeIcone> = {
  rei: 'king', dama: 'queen', torre: 'rook', bispo: 'bishop', cavalo: 'knight', peao: 'pawn',
};
export const PRESETS_AVATAR: string[] = PECAS_AVATAR.flatMap((p) => Object.keys(CORES_AVATAR).map((c) => `${p}-${c}`));

export function presetValido(id: string): boolean { return PRESETS_AVATAR.includes(id); }
/** Partes de um avatar pronto, ou null. */
export function lerPreset(av: string | undefined): { icone: NomeIcone; cores: [string, string] } | null {
  if (!av?.startsWith('p:')) return null;
  const [p, c] = av.slice(2).split('-');
  const icone = ICONE_PECA[p as (typeof PECAS_AVATAR)[number]];
  const cores = CORES_AVATAR[c];
  return icone && cores ? { icone, cores } : null;
}

const CHAVE = 'xt.perfil.avatar';
type A = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export function lerAvatarLocal(s: Pick<Storage, 'getItem'> = localStorage): string | null {
  try { const v = s.getItem(CHAVE); return v && (v.startsWith('p:') || v.startsWith('f:data:image/')) ? v : null; } catch { return null; }
}
export function salvarAvatarLocal(v: string | null, s: A = localStorage): void {
  try { if (v) s.setItem(CHAVE, v); else s.removeItem(CHAVE); } catch { /* sem armazenamento */ }
}

/** Recorta no centro (quadrado) e reduz para 256 px em JPEG. Devolve data URL (≈ 20–40 KB). */
export async function fotoQuadrada(arq: Blob, lado = 256): Promise<string> {
  const bmp = await createImageBitmap(arq);
  const m = Math.min(bmp.width, bmp.height);
  const cv = document.createElement('canvas');
  cv.width = lado; cv.height = lado;
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('sem canvas');
  ctx.drawImage(bmp, (bmp.width - m) / 2, (bmp.height - m) / 2, m, m, 0, 0, lado, lado);
  bmp.close?.();
  for (const q of [0.82, 0.7, 0.55]) {
    const url = cv.toDataURL('image/jpeg', q);
    if (url.length < 190_000) return url;
  }
  throw new Error('A foto ficou grande demais.');
}

/** Base64 puro de um data URL (para o servidor). */
export const base64DeDataUrl = (u: string): string => u.slice(u.indexOf(',') + 1);
