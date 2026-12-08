// Foto de perfil e avatares prontos. Avatar = 'p:<peça>-<cor>' (pronto) ou 'f:...' (foto).
// No aparelho: 'f:data:image/jpeg;base64,...'. No servidor: 'f:<versão>' (todos os jogadores logados veem).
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

// ---- sincronização com a conta online ----
// Antes a foto só ia ao servidor no instante em que era escolhida, e só se a idade (13+) já estivesse
// salva no aparelho. Quem escolheu a foto antes (ou com a rede fora) ficava com ela só no celular,
// e ninguém via. Agora o app guarda qual versão já subiu e reenvia quando o servidor não tem.
const CHAVE_SYNC = 'xt.perfil.avatar.sync';

/** Resumo curto de um avatar, por conta (para saber se esta versão já subiu para ESTA conta). */
export function marcaAvatar(v: string, contaId = ''): string {
  let h = 5381;
  for (let i = 0; i < v.length; i++) h = ((h * 33) ^ v.charCodeAt(i)) >>> 0;
  return `${contaId}|${v.length}:${h.toString(36)}`;
}
export function lerMarcaSync(s: Pick<Storage, 'getItem'> = localStorage): string | null {
  try { return s.getItem(CHAVE_SYNC); } catch { return null; }
}
export function salvarMarcaSync(v: string | null, contaId: string, s: A = localStorage): void {
  try { if (v) s.setItem(CHAVE_SYNC, marcaAvatar(v, contaId)); else s.removeItem(CHAVE_SYNC); } catch { /* sem armazenamento */ }
}

/**
 * O avatar do aparelho precisa subir para a conta?
 * - foto local e o servidor sem foto ('f:'), ou com outra versão (marca diferente) → sim
 * - avatar pronto diferente do que está no servidor → sim
 * - menor de 13 confirmado: foto nunca sobe
 */
export function precisaSincronizarAvatar(local: string | null, servidor: string | null | undefined, marca: string | null, maior13: boolean | null, contaId = ''): boolean {
  // foto apagada no aparelho (talvez sem rede) mas ainda no servidor: remove lá também
  if (!local) return !!marca && !!servidor;
  if (local.startsWith('p:')) return servidor !== local;
  if (!local.startsWith('f:data:image/') || maior13 === false) return false;
  return !servidor?.startsWith('f:') || marca !== marcaAvatar(local, contaId);
}
