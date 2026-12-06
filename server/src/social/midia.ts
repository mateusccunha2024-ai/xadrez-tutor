import { MAX_AUDIO_S, MAX_FIGURINHA_BYTES, MAX_MIDIA_BYTES } from './protocol';

const asc = (b: Uint8Array, i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));

/** Confere o conteúdo (não confia no Content-Type): devolve o mime ou null. */
export function detectarMime(b: Uint8Array, tipo: 'imagem' | 'audio'): string | null {
  if (tipo === 'imagem') {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b[0] === 0x89 && asc(b, 1, 'PNG')) return 'image/png';
    if (asc(b, 0, 'RIFF') && asc(b, 8, 'WEBP')) return 'image/webp';
    if (asc(b, 0, 'GIF87a') || asc(b, 0, 'GIF89a')) return 'image/gif';
    return null;
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'audio/webm';
  if (asc(b, 0, 'OggS')) return 'audio/ogg';
  if (asc(b, 4, 'ftyp')) return 'audio/mp4';
  return null;
}

/** Figurinha: PNG, WebP (também animado) ou GIF (pelos bytes), até 200 KB. */
export function figurinhaValida(b: Uint8Array): { ok: true; mime: string } | { ok: false; codigo: 'midia_invalida' | 'midia_grande' } {
  if (b.byteLength > MAX_FIGURINHA_BYTES) return { ok: false, codigo: 'midia_grande' };
  if (b.byteLength < 16) return { ok: false, codigo: 'midia_invalida' };
  const mime = detectarMime(b, 'imagem');
  if (mime !== 'image/png' && mime !== 'image/webp' && mime !== 'image/gif') return { ok: false, codigo: 'midia_invalida' };
  return { ok: true, mime };
}

/** Base64 (sem prefixo data:) -> bytes, ou null se inválido/grande demais. */
export function base64Bytes(s: unknown): Uint8Array | null {
  if (typeof s !== 'string' || s.length === 0 || s.length > Math.ceil((MAX_FIGURINHA_BYTES * 4) / 3) + 8 || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return null;
  try {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

export function midiaValida(b: Uint8Array, tipo: unknown, dur: unknown): { ok: true; mime: string; tipo: 'imagem' | 'audio' | 'figurinha'; dur?: number } | { ok: false; codigo: 'midia_invalida' | 'midia_grande' } {
  if (tipo === 'figurinha') {
    const f = figurinhaValida(b);
    return f.ok ? { ok: true, mime: f.mime, tipo: 'figurinha' } : f;
  }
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
