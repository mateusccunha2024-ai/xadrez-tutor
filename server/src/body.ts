/**
 * Lê um corpo em streaming com teto de bytes. Evita alocar o corpo inteiro antes de validar
 * Content-Length (que pode estar ausente em uploads chunked).
 */
export async function readBytesLimited(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) return null;
  const header = request.headers.get('content-length');
  if (header !== null && /^\d+$/.test(header) && Number(header) > maxBytes) return null;
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        // Em Request.clone(), cancel() pode aguardar o consumo do outro ramo do tee.
        // Não aguardamos aqui: o handler original precisa continuar e também rejeitar o corpo.
        void reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } catch {
    void reader.cancel().catch(() => {});
    return null;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.byteLength; }
  return out;
}

export async function readTextLimited(request: Request, maxBytes: number): Promise<string | null> {
  const bytes = await readBytesLimited(request, maxBytes);
  if (!bytes) return null;
  try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes); }
  catch { return null; }
}
