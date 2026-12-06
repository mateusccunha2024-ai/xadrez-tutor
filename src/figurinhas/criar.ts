// Cria figurinha a partir de uma imagem (recorta quadrado, 256 px, WebP/PNG) ou de um vídeo (GIF animado, até 3 s). Usa canvas (só no app).
import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { base64ParaBytes, bytesParaBase64, LADO_FIGURINHA, MAX_FIGURINHA_BYTES, recorteQuadrado, tipoPelosBytes } from './logica';

const blobDe = (cv: HTMLCanvasElement, tipo: string, q?: number) => new Promise<Blob | null>((res) => cv.toBlob(res, tipo, q));

/** Devolve a figurinha em base64 (sem prefixo). Lança Error com mensagem em português se não der. */
export async function criarFigurinha(arq: Blob): Promise<string> {
  if (arq.type.startsWith('video/')) return criarFigurinhaVideo(arq);
  // WebP/GIF que já cabe (ex.: figurinha animada do WhatsApp): guarda como veio, para não perder a animação
  const orig = new Uint8Array(await arq.arrayBuffer());
  const t = tipoPelosBytes(orig);
  if ((t === 'image/webp' || t === 'image/gif') && orig.length <= MAX_FIGURINHA_BYTES) return bytesParaBase64(orig);
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(arq); } catch { throw new Error('Esse arquivo não parece ser uma imagem.'); }
  const { sx, sy, lado } = recorteQuadrado(bmp.width, bmp.height);
  const cv = document.createElement('canvas');
  cv.width = LADO_FIGURINHA; cv.height = LADO_FIGURINHA;
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('Não consegui processar a imagem neste aparelho.');
  ctx.drawImage(bmp, sx, sy, lado, lado, 0, 0, LADO_FIGURINHA, LADO_FIGURINHA);
  bmp.close?.();
  for (const [tipo, q] of [['image/webp', 0.9], ['image/webp', 0.75], ['image/webp', 0.55], ['image/webp', 0.4], ['image/png', undefined]] as const) {
    const b = await blobDe(cv, tipo, q);
    if (!b || b.size > MAX_FIGURINHA_BYTES) continue;
    const bytes = new Uint8Array(await b.arrayBuffer());
    if (tipoPelosBytes(bytes)) return bytesParaBase64(bytes);
  }
  throw new Error('A figurinha ficou pesada demais (máx. 200 KB). Tente uma imagem mais simples.');
}

/** Segundos do vídeo que viram figurinha. */
export const MAX_VIDEO_S = 3;

/** Vídeo → figurinha animada (GIF quadrado, em loop). Tenta tamanhos menores até caber em 200 KB. */
export async function criarFigurinhaVideo(arq: Blob): Promise<string> {
  const url = URL.createObjectURL(arq);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    await new Promise<void>((ok, erro) => {
      const t = setTimeout(() => erro(new Error('Não consegui abrir esse vídeo.')), 15000);
      v.onloadeddata = () => { clearTimeout(t); ok(); };
      v.onerror = () => { clearTimeout(t); erro(new Error('Esse formato de vídeo não abre neste aparelho.')); };
    });
    const dur = Math.min(MAX_VIDEO_S, Number.isFinite(v.duration) && v.duration > 0 ? v.duration : MAX_VIDEO_S);
    const { sx, sy, lado } = recorteQuadrado(v.videoWidth || 1, v.videoHeight || 1);
    for (const [px, fps, cores] of [[160, 10, 128], [128, 8, 64], [112, 6, 48], [96, 5, 32]] as const) {
      const cv = document.createElement('canvas');
      cv.width = px; cv.height = px;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Não consegui processar o vídeo neste aparelho.');
      const gif = GIFEncoder();
      const quadros = Math.max(1, Math.round(dur * fps));
      for (let i = 0; i < quadros; i++) {
        await irPara(v, Math.min(i / fps, Math.max(0, (v.duration || dur) - 0.05)));
        ctx.drawImage(v, sx, sy, lado, lado, 0, 0, px, px);
        const { data } = ctx.getImageData(0, 0, px, px);
        const paleta = quantize(data, cores);
        gif.writeFrame(applyPalette(data, paleta), px, px, { palette: paleta, delay: Math.round(1000 / fps) });
      }
      gif.finish();
      const bytes = gif.bytes();
      if (bytes.length <= MAX_FIGURINHA_BYTES) return bytesParaBase64(bytes);
    }
    throw new Error('O vídeo ficou pesado demais para figurinha. Tente um trecho mais simples.');
  } finally {
    v.removeAttribute('src'); v.load();
    URL.revokeObjectURL(url);
  }
}

function irPara(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((ok) => {
    if (Math.abs(v.currentTime - t) < 0.001 && v.readyState >= 2) { ok(); return; }
    const fim = () => { clearTimeout(to); v.removeEventListener('seeked', fim); ok(); };
    const to = setTimeout(fim, 2000);
    v.addEventListener('seeked', fim);
    v.currentTime = t;
  });
}

export { base64ParaBytes };
