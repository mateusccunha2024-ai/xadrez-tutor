// Id estável de uma fala (texto normalizado → 16 hex), para achar o áudio gravado em public/voz/<id>.mp3.
export function normalizarFala(t: string): string {
  return t.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/[*_#>|]/g, ' ').replace(/\s+/g, ' ').trim();
}
function fnv(s: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
export function vozId(t: string): string {
  const n = normalizarFala(t).toLowerCase();
  return fnv(n, 0x811c9dc5) + fnv(n, 0x01234567);
}
