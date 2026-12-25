// Avisos na barra do Android vindos do próprio app (sem Firebase): usados quando o app está aberto em segundo plano.
// Com o app fechado quem avisa é o push do servidor (Firebase), se configurado.
import { Capacitor } from '@capacitor/core';
import { aoTocar, FCM_CONFIGURADO, lerEstado, type DadosPush } from './push';
import { avisosNativosLigados, ouvirToquesAvisos, sincronizarAvisos } from './sistema';
import { baseUrl, EVENTO_CONTA_ATUALIZADA, lerConta } from '../online/api';
import { avisoLiberado, lerTela } from './tela';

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
  if (!avisoLiberado(dados.tipo)) return;
  if (avisosNativosLigados()) return; // o serviço nativo já avisa (sem repetir)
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
  void ouvirToquesAvisos((d) => aoTocar(d));
  // push do Firebase ligado neste aparelho: ele avisa. Senão (sem Firebase, token não registrou), o serviço nativo
  // consulta o servidor (como no StomperBTC): assim sempre tem quem avise.
  const sync = () => { if (!document.hidden) void sincronizarAvisos(!lerTela().avisos || (FCM_CONFIGURADO && lerEstado().ativo) ? null : lerConta(), baseUrl()); };
  sync();
  document.addEventListener('visibilitychange', sync);
  // A conta pode ser criada ou autenticada depois da inicialização do app. Sem este evento,
  // o serviço nativo continuava desligado até o usuário fechar/reabrir o Metchess.
  window.addEventListener(EVENTO_CONTA_ATUALIZADA, sync);
  const api = await ln();
  if (!api) return;
  try {
    await api.addListener('localNotificationActionPerformed', (a) => {
      const d = a?.notification?.extra;
      if (d && typeof d === 'object' && 'tipo' in d) aoTocar(d);
    });
  } catch { /* sem toque */ }
}
