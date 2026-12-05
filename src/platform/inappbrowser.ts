/**
 * Navegador interno do app (plugin cordova-plugin-inappbrowser no Android).
 * Este módulo só abre a janela e repassa eventos de URL/mensagem.
 * Nunca lê cookies, senha ou conteúdo da página; quem decide injetar algo é a tela (livegate).
 */

export interface BrowserEvents {
  /** Página terminou de carregar (só a URL; nada do conteúdo). */
  onLoadStop?: (url: string) => void;
  /** Página começou a carregar (usado para o fallback por hash). */
  onLoadStart?: (url: string) => void;
  /** Mensagem enviada pelo painel injetado (JSON já interpretado, ou texto). */
  onMessage?: (data: unknown) => void;
  onExit?: () => void;
}

export interface BrowserHandle {
  executeScript(code: string): Promise<void>;
  insertCSS(css: string): Promise<void>;
  close(): void;
}

interface IabRef {
  addEventListener(name: string, cb: (e: { url?: string; data?: unknown }) => void): void;
  executeScript(d: { code: string }, cb: () => void): void;
  insertCSS(d: { code: string }, cb: () => void): void;
  close(): void;
}

interface CordovaWindow {
  cordova?: { InAppBrowser?: { open(url: string, target: string, opts: string): IabRef } };
  Capacitor?: { isNativePlatform?: () => boolean };
}

function w(): CordovaWindow {
  return window as unknown as CordovaWindow;
}

/** true no app Android (Capacitor) com o plugin disponível. */
export function hasInAppBrowser(): boolean {
  return typeof window !== 'undefined' && !!w().cordova?.InAppBrowser;
}

export function isNativeApp(): boolean {
  return typeof window !== 'undefined' && w().Capacitor?.isNativePlatform?.() === true;
}

function parseMessage(d: unknown): unknown {
  if (typeof d === 'string') {
    try { return JSON.parse(d); } catch { return d; }
  }
  return d;
}

/**
 * Abre a URL no navegador interno. No navegador comum abre uma nova aba e devolve null
 * (guia e painel só funcionam no app).
 */
export function openBrowser(url: string, ev: BrowserEvents = {}): BrowserHandle | null {
  const iab = typeof window !== 'undefined' ? w().cordova?.InAppBrowser : undefined;
  if (!iab) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return null;
  }
  const ref = iab.open(url, '_blank', 'location=yes,hidenavigationbuttons=no,zoom=no,hideurlbar=no,toolbarposition=top,clearcache=no,clearsessioncache=no');
  ref.addEventListener('loadstop', (e) => { if (e.url) ev.onLoadStop?.(e.url); });
  ref.addEventListener('loadstart', (e) => { if (e.url) ev.onLoadStart?.(e.url); });
  ref.addEventListener('message', (e) => ev.onMessage?.(parseMessage(e.data)));
  ref.addEventListener('exit', () => ev.onExit?.());
  return {
    executeScript: (code) => new Promise((res) => ref.executeScript({ code }, () => res())),
    insertCSS: (css) => new Promise((res) => ref.insertCSS({ code: css }, () => res())),
    close: () => ref.close(),
  };
}

/** Abre fora do app (navegador do sistema). Usado para baixar o APK de atualização. */
export function openExternal(url: string): void {
  const iab = typeof window !== 'undefined' ? w().cordova?.InAppBrowser : undefined;
  if (iab) iab.open(url, '_system', '');
  else window.open(url, '_blank', 'noopener,noreferrer');
}
