// Plano de fundo escolhido pela pessoa. Fica SÓ no aparelho (localStorage): não vai para o servidor nem para o backup.
export const FUNDO_KEY = 'xt.fundo';
export const FUNDO_MAX = 2 * 1024 * 1024;

export function erroDoArquivo(f: { type: string; size: number }): string {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return 'Escolha uma imagem JPG, PNG ou WebP.';
  return f.size > FUNDO_MAX ? 'A imagem passa de 2 MB. Escolha uma menor.' : '';
}

export function lerFundo(): string {
  try { const v = localStorage.getItem(FUNDO_KEY) ?? ''; return v.startsWith('data:image/jpeg;base64,') ? v : ''; } catch { return ''; }
}

export function aplicarFundo(doc: Document = document): void {
  const v = lerFundo();
  const root = doc.documentElement;
  if (v) root.style.setProperty('--fundo-img', `url("${v}")`); else root.style.removeProperty('--fundo-img');
  root.toggleAttribute('data-fundo', !!v);
}

/** Reduz a imagem (lado maior 1280) para caber no aparelho e não pesar em celular fraco, e aplica. */
export async function salvarFundo(f: File): Promise<void> {
  const erro = erroDoArquivo(f);
  if (erro) throw new Error(erro);
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    localStorage.setItem(FUNDO_KEY, c.toDataURL('image/jpeg', 0.72));
  } catch {
    throw new Error('Não deu para usar essa imagem. Tente outra.');
  } finally { URL.revokeObjectURL(url); }
  aplicarFundo();
}

export function tirarFundo(): void {
  try { localStorage.removeItem(FUNDO_KEY); } catch { /* sem storage */ }
  aplicarFundo();
}
