// Mídia do chat: comprimir imagem (JPEG, máx. 1280 px, ≤ 1 MB) e gravar áudio (opus/webm, máx. 60 s, ≤ 1 MB).
import { MAX_AUDIO_S, MAX_IMAGEM_PX, MAX_MIDIA_BYTES } from './protocol';

/** Lado maior limitado a `max`, mantendo a proporção. Lógica pura (testável). */
export function dimensoesAlvo(w: number, h: number, max = MAX_IMAGEM_PX): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Comprime no navegador. Se passar de 1 MB, baixa a qualidade até caber. */
export async function comprimirImagem(arq: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(arq);
  const { w, h } = dimensoesAlvo(bmp.width, bmp.height);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('sem canvas');
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  for (const q of [0.7, 0.55, 0.4, 0.3]) {
    const b = await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/jpeg', q));
    if (b && b.size <= MAX_MIDIA_BYTES) return b;
  }
  throw new Error('A imagem ficou grande demais.');
}

export function gravacaoSuportada(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export interface Gravacao { parar(): Promise<{ blob: Blob; dur: number } | null>; cancelar(): void }

/** Começa a gravar (segure o botão). Para sozinho aos 60 s. */
export async function gravarAudio(aoLimite?: () => void): Promise<Gravacao> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported?.(m));
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
  const partes: Blob[] = [];
  const t0 = Date.now();
  rec.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
  rec.start();
  let fim: (() => void) | null = null;
  const soltar = () => stream.getTracks().forEach((t) => t.stop());
  const timer = setTimeout(() => { aoLimite?.(); if (rec.state !== 'inactive') rec.stop(); }, MAX_AUDIO_S * 1000);
  rec.onstop = () => { clearTimeout(timer); soltar(); fim?.(); };
  const esperar = () => new Promise<void>((r) => { if (rec.state === 'inactive') r(); else { fim = r; } });
  return {
    async parar() {
      if (rec.state !== 'inactive') rec.stop();
      await esperar();
      const blob = new Blob(partes, { type: rec.mimeType || 'audio/webm' });
      const dur = Math.min(MAX_AUDIO_S, (Date.now() - t0) / 1000);
      if (!blob.size || dur < 0.5) return null;
      if (blob.size > MAX_MIDIA_BYTES) throw new Error('O áudio ficou grande demais.');
      return { blob, dur };
    },
    cancelar() { clearTimeout(timer); if (rec.state !== 'inactive') rec.stop(); soltar(); },
  };
}
