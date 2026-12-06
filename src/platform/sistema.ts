import { Capacitor, registerPlugin } from '@capacitor/core';

/** Plugin nativo (android/.../SistemaPlugin.java): permissão de notificações sem depender do Firebase. */
interface SistemaPlugin {
  estadoNotificacoes(): Promise<EstadoNotif>;
  pedirNotificacoes(): Promise<EstadoNotif>;
  abrirAjustesNotificacoes(): Promise<void>;
}
export interface EstadoNotif { ligadas: boolean; permissao: string }
const Sistema = registerPlugin<SistemaPlugin>('Sistema');

export function sistemaDisponivel(): boolean {
  try { return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'; } catch { return false; }
}

/** sim = pode notificar; nao = negado de vez (só pelos ajustes); perguntar = o Android ainda pode mostrar o pedido. */
export function lerEstadoNotif(e: EstadoNotif): 'sim' | 'nao' | 'perguntar' {
  if (e.ligadas) return 'sim';
  if (e.permissao === 'granted' || e.permissao === 'denied') return 'nao'; // concedida mas desligada nos ajustes, ou negada de vez
  return 'perguntar';
}

export async function estadoNotificacoesNativo(): Promise<'sim' | 'nao' | 'perguntar' | null> {
  if (!sistemaDisponivel()) return null;
  try { return lerEstadoNotif(await Sistema.estadoNotificacoes()); } catch { return null; }
}

/** Mostra o pedido do Android; se ele não puder aparecer (negado de vez), abre os ajustes de notificação do app. */
export async function garantirNotificacoesNativo(): Promise<'sim' | 'nao' | 'ajustes' | null> {
  if (!sistemaDisponivel()) return null;
  try {
    const antes = lerEstadoNotif(await Sistema.estadoNotificacoes());
    if (antes === 'sim') return 'sim';
    if (antes === 'perguntar') {
      const depois = lerEstadoNotif(await Sistema.pedirNotificacoes());
      if (depois === 'sim') return 'sim';
      if (depois === 'perguntar') return 'nao'; // recusou agora; dá para perguntar outra vez depois
    }
    await Sistema.abrirAjustesNotificacoes();
    return 'ajustes';
  } catch { return null; }
}

export async function abrirAjustesNotificacoesNativo(): Promise<boolean> {
  if (!sistemaDisponivel()) return false;
  try { await Sistema.abrirAjustesNotificacoes(); return true; } catch { return false; }
}
