// Figurinhas feitas de imagens e vídeos (GIF animado): lógica pura (recorte, validação, coleção local). Sem DOM, testável.
export const LADO_FIGURINHA = 256;
/** Figurinha: até 200 KB (cabe figurinha animada do WhatsApp e GIF feito de vídeo). */
export const MAX_FIGURINHA_BYTES = 200 * 1024;
export const MAX_COLECAO = 80;
/** Orçamento do localStorage para a coleção (caracteres base64), para não estourar a cota de ~5 MB do WebView. */
export const ORCAMENTO_B64 = 3_800_000;
export type MimeFigurinha = 'image/webp' | 'image/png' | 'image/gif';
export interface Figurinha { id: string; mime: MimeFigurinha; b64: string; em: number }

/** Recorte quadrado centralizado: retângulo de origem dentro da imagem w×h. */
export function recorteQuadrado(w: number, h: number): { sx: number; sy: number; lado: number } {
  const lado = Math.max(1, Math.floor(Math.min(w, h)));
  return { sx: Math.floor((w - lado) / 2), sy: Math.floor((h - lado) / 2), lado };
}

const asc = (b: Uint8Array, i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
/** Tipo pelos bytes (não pela extensão): PNG, WebP (também animado) e GIF servem de figurinha. */
export function tipoPelosBytes(b: Uint8Array): MimeFigurinha | null {
  if (b.length >= 16 && b[0] === 0x89 && asc(b, 1, 'PNG')) return 'image/png';
  if (b.length >= 16 && asc(b, 0, 'RIFF') && asc(b, 8, 'WEBP')) return 'image/webp';
  if (b.length >= 16 && (asc(b, 0, 'GIF87a') || asc(b, 0, 'GIF89a'))) return 'image/gif';
  return null;
}
/** Qualquer imagem que o app sabe abrir (JPEG, PNG, WebP, GIF): para importar do aparelho. */
export function ehImagem(b: Uint8Array): boolean {
  return tipoPelosBytes(b) !== null || (b.length >= 4 && ((b[0] === 0xff && b[1] === 0xd8) || asc(b, 0, 'GIF8')));
}

export function bytesParaBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export function base64ParaBytes(b64: unknown): Uint8Array | null {
  if (typeof b64 !== 'string' || !b64 || b64.length > Math.ceil((MAX_FIGURINHA_BYTES * 4) / 3) + 8 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  try { const s = atob(b64); const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; } catch { return null; }
}
/** O mime de uma figurinha em base64 válida (≤ 200 KB, PNG/WebP/GIF) ou null. */
export function validarFigurinha(b64: unknown): MimeFigurinha | null {
  const b = base64ParaBytes(b64);
  return b && b.length <= MAX_FIGURINHA_BYTES ? tipoPelosBytes(b) : null;
}
export const dataUrl = (f: { mime: string; b64: string }) => `data:${f.mime};base64,${f.b64}`;

/** Id curto e estável (FNV-1a) para não duplicar a mesma figurinha. */
export function idFigurinha(b64: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < b64.length; i++) { h ^= b64.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${h.toString(36)}${b64.length.toString(36)}`;
}

export type ResultadoAdd = { ok: true; lista: Figurinha[]; f: Figurinha } | { ok: false; motivo: 'invalida' | 'repetida' | 'cheia' | 'espaco' };
export function adicionar(lista: Figurinha[], b64: string, agora = Date.now()): ResultadoAdd {
  const mime = validarFigurinha(b64);
  if (!mime) return { ok: false, motivo: 'invalida' };
  const id = idFigurinha(b64);
  if (lista.some((x) => x.id === id)) return { ok: false, motivo: 'repetida' };
  if (lista.length >= MAX_COLECAO) return { ok: false, motivo: 'cheia' };
  if (lista.reduce((n, x) => n + x.b64.length, b64.length) > ORCAMENTO_B64) return { ok: false, motivo: 'espaco' };
  const f: Figurinha = { id, mime, b64, em: agora };
  return { ok: true, lista: [f, ...lista], f };
}
export const remover = (lista: Figurinha[], id: string): Figurinha[] => lista.filter((x) => x.id !== id);
export const textoMotivo = (m: 'invalida' | 'repetida' | 'cheia' | 'espaco'): string =>
  m === 'repetida' ? 'Você já tem essa figurinha.'
  : m === 'cheia' ? `Coleção cheia (máximo ${MAX_COLECAO}). Apague alguma.`
  : m === 'espaco' ? 'Sem espaço no aparelho para mais figurinhas. Apague algumas.'
  : 'Não consegui usar essa imagem como figurinha.';

const CHAVE = 'xt.figurinhas';
type R = Pick<Storage, 'getItem'>;
type W = Pick<Storage, 'setItem'>;
export function lerColecao(s: R | null = typeof localStorage === 'undefined' ? null : localStorage): Figurinha[] {
  try {
    const v = JSON.parse(s?.getItem(CHAVE) ?? '[]');
    if (!Array.isArray(v)) return [];
    return v.filter((f): f is Figurinha => !!f && typeof f.id === 'string' && typeof f.b64 === 'string' && validarFigurinha(f.b64) !== null).slice(0, MAX_COLECAO);
  } catch { return []; }
}
/** false se não coube (cota do aparelho). */
export function salvarColecao(lista: Figurinha[], s: W | null = typeof localStorage === 'undefined' ? null : localStorage): boolean {
  try { s?.setItem(CHAVE, JSON.stringify(lista)); return true; } catch { return false; }
}

/** Guarda na coleção uma figurinha que já está pronta (ex.: a que alguém mandou). Devolve o erro ('' = ok). */
export function guardarFigurinha(b64: string, s: (R & W) | null = typeof localStorage === 'undefined' ? null : localStorage): string {
  const r = adicionar(lerColecao(s), b64);
  if (!r.ok) return textoMotivo(r.motivo);
  return salvarColecao(r.lista, s) ? '' : 'Sem espaço no aparelho para guardar a figurinha.';
}

// ---------- Figurinha com áudio ----------
// O som vai no fim do arquivo da imagem: [imagem][áudio]["MCAU"][tamanho do áudio, 4 bytes]. Os navegadores
// ignoram bytes depois da imagem, então o servidor e apps antigos veem só a figurinha; o app novo toca o som.
export const MAX_AUDIO_FIG_S = 5;
export const MAX_AUDIO_FIG_BYTES = 60 * 1024;
const MARCA = [0x4d, 0x43, 0x41, 0x55]; // "MCAU"

export function juntarAudio(img: Uint8Array, audio: Uint8Array): Uint8Array | null {
  if (!audio.length || audio.length > MAX_AUDIO_FIG_BYTES || img.length + audio.length + 8 > MAX_FIGURINHA_BYTES) return null;
  const out = new Uint8Array(img.length + audio.length + 8);
  out.set(img, 0); out.set(audio, img.length); out.set(MARCA, img.length + audio.length);
  new DataView(out.buffer).setUint32(out.length - 4, audio.length);
  return out;
}

export function separarAudio(b: Uint8Array): { img: Uint8Array; audio: Uint8Array | null } {
  const n = b.length;
  if (n < 24 || !MARCA.every((c, i) => b[n - 8 + i] === c)) return { img: b, audio: null };
  const len = new DataView(b.buffer, b.byteOffset, n).getUint32(n - 4);
  if (len === 0 || len > MAX_AUDIO_FIG_BYTES || len + 8 >= n) return { img: b, audio: null };
  return { img: b.subarray(0, n - 8 - len), audio: b.subarray(n - 8 - len, n - 8) };
}

/** A figurinha (base64) tem áudio? */
export function figurinhaTemAudio(b64: string): boolean {
  const b = base64ParaBytes(b64);
  return !!b && separarAudio(b).audio !== null;
}
