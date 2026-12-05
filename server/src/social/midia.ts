import { MAX_AUDIO_S, MAX_MIDIA_BYTES } from './protocol';

const asc = (b: Uint8Array, i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));

/** Confere o conteúdo (não confia no Content-Type): devolve o mime ou null. */
export function detectarMime(b: Uint8Array, tipo: 'imagem' | 'audio'): string | null {
  if (tipo === 'imagem') {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b[0] === 0x89 && asc(b, 1, 'PNG')) return 'image/png';
    if (asc(b, 0, 'RIFF') && asc(b, 8, 'WEBP')) return 'image/webp';
    return null;
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'audio/webm';
  if (asc(b, 0, 'OggS')) return 'audio/ogg';
  if (asc(b, 4, 'ftyp')) return 'audio/mp4';
  return null;
}

export function midiaValida(b: Uint8Array, tipo: unknown, dur: unknown): { ok: true; mime: string; tipo: 'imagem' | 'audio'; dur?: number } | { ok: false; codigo: 'midia_invalida' | 'midia_grande' } {
  if (tipo !== 'imagem' && tipo !== 'audio') return { ok: false, codigo: 'midia_invalida' };
  if (b.byteLength > MAX_MIDIA_BYTES) return { ok: false, codigo: 'midia_grande' };
  if (b.byteLength < 16) return { ok: false, codigo: 'midia_invalida' };
  const mime = detectarMime(b, tipo);
  if (!mime) return { ok: false, codigo: 'midia_invalida' };
  let d: number | undefined;
  if (tipo === 'audio') {
    d = Number(dur);
    if (!Number.isFinite(d) || d < 0 || d > MAX_AUDIO_S + 1) return { ok: false, codigo: 'midia_invalida' };
    d = Math.round(d);
  }
  return { ok: true, mime, tipo, dur: d };
}
