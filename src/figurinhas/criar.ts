// Cria figurinha a partir de uma imagem: recorta quadrado, 256 px, WebP (ou PNG), até 60 KB. Usa canvas (só no app).
import { base64ParaBytes, bytesParaBase64, LADO_FIGURINHA, MAX_FIGURINHA_BYTES, recorteQuadrado, tipoPelosBytes } from './logica';

const blobDe = (cv: HTMLCanvasElement, tipo: string, q?: number) => new Promise<Blob | null>((res) => cv.toBlob(res, tipo, q));

/** Devolve a figurinha em base64 (sem prefixo). Lança Error com mensagem em português se não der. */
export async function criarFigurinha(arq: Blob): Promise<string> {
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
  throw new Error('A figurinha ficou pesada demais (máx. 60 KB). Tente uma imagem mais simples.');
}

export { base64ParaBytes };
