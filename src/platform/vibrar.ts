// Vibração curta. No Android o WebView usa navigator.vibrate (permissão VIBRATE no manifesto).
export function vibrar(ms = 60): void {
  try { if (typeof navigator !== 'undefined') navigator.vibrate?.(ms); } catch { /* sem vibração */ }
}
