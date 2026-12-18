// Abre o convite quando o app é aberto por um link de desafio (metchess://desafio/CÓDIGO).
import { useEffect } from 'preact/hooks';
import { App as AppNativo } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { rotaDoLink } from '../online/linkDesafio';

export function LinkWatcher() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const ir = (url?: string) => { const r = url ? rotaDoLink(url) : null; if (r) location.hash = r; };
    void AppNativo.getLaunchUrl().then((u) => ir(u?.url)).catch(() => {});
    const h = AppNativo.addListener('appUrlOpen', (e) => ir(e.url));
    return () => { void h.then((x) => x.remove()).catch(() => {}); };
  }, []);
  return null;
}
