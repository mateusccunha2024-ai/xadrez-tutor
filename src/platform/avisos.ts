// Avisos na barra do Android vindos do próprio app (sem Firebase): usados quando o app está aberto em segundo plano.
// Com o app fechado quem avisa é o push do servidor (Firebase), se configurado.
import { Capacitor } from '@capacitor/core';
import { aoTocar, type DadosPush } from './push';

interface LN {
  schedule(o: { notifications: unknown[] }): Promise<unknown>;
  checkPermissions(): Promise<{ display: string }>;
  addListener(ev: 'localNotificationActionPerformed', cb: (a: { notification?: { extra?: DadosPush } }) => void): Promise<unknown>;
}
async function ln(): Promise<LN | null> {
  try {
    if (!Capacitor.isNativePlatform()) return null;
    return (await import('@capacitor/local-notifications')).LocalNotifications as unknown as LN;
  } catch { return null; }
}

let proximoId = 7000;
/** id dentro de uma faixa própria (o lembrete diário usa 4101). */
export function idAviso(): number { proximoId = proximoId >= 7999 ? 7000 : proximoId + 1; return proximoId; }

/** Mostra um aviso agora. Nunca lança; sem permissão, não faz nada. */
export async function avisar(titulo: string, corpo: string, dados: DadosPush = {}): Promise<void> {
  const api = await ln();
  if (!api) {
    try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) new Notification(titulo, { body: corpo }); } catch { /* sem aviso */ }
    return;
  }
  try {
    if ((await api.checkPermissions()).display !== 'granted') return;
    await api.schedule({ notifications: [{ id: idAviso(), title: titulo, body: corpo, extra: dados }] });
  } catch { /* sem aviso */ }
}

/** Ao abrir o app: tocar num aviso local leva para a conversa/partida certa (igual ao push). */
export async function iniciarAvisos(): Promise<void> {
  const api = await ln();
  if (!api) return;
  try {
    await api.addListener('localNotificationActionPerformed', (a) => {
      const d = a?.notification?.extra;
      if (d && typeof d === 'object' && 'tipo' in d) aoTocar(d);
    });
  } catch { /* sem toque */ }
}
