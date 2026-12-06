// Detecta tablet em tempo de execução (um APK só) e marca <html class="tablet">.
// Tablet = menor lado da tela >= 600 px CSS, ou largura da janela >= 768 px.

export interface DeviceInfo { screenW: number; screenH: number; viewportW: number }

export const TABLET_MIN_SHORT_SIDE = 600;
export const TABLET_MIN_VIEWPORT = 768;

export function isTablet(d: DeviceInfo): boolean {
  const short = Math.min(d.screenW || 0, d.screenH || 0);
  return (short > 0 && short >= TABLET_MIN_SHORT_SIDE) || (d.viewportW || 0) >= TABLET_MIN_VIEWPORT;
}

export function readDevice(w: Window = window): DeviceInfo {
  return { screenW: w.screen?.width ?? 0, screenH: w.screen?.height ?? 0, viewportW: w.innerWidth ?? 0 };
}

/** Aplica/remove a classe `tablet` no <html>. Devolve o resultado. */
export function applyDeviceClass(w: Window = window): boolean {
  const t = isTablet(readDevice(w));
  w.document.documentElement.classList.toggle('tablet', t);
  return t;
}

/** Aplica agora e a cada resize/rotação. Devolve a função que desfaz. */
export function initDevice(w: Window = window): () => void {
  const on = () => { applyDeviceClass(w); };
  on();
  w.addEventListener('resize', on);
  w.addEventListener('orientationchange', on);
  return () => { w.removeEventListener('resize', on); w.removeEventListener('orientationchange', on); };
}
