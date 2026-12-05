// Lembrete diário: UMA notificação local repetida todo dia. Só funciona no app nativo.
import { Capacitor } from '@capacitor/core';
import type { Lembrete } from './settings';

export const REMINDER_ID = 4101;
export const REMINDER_TITLE = 'Clever Hans';

export const FRASES = [
  'Seu puzzle do dia está esperando ♟',
  'Que tal 5 minutinhos de xadrez hoje?',
  'Mantenha a sequência: um puzzle e pronto!',
  'O tabuleiro está montado. Bora jogar?',
  'Um lance por dia deixa o cérebro afiado.',
  'Hora de treinar uma tática nova.',
  'Sua partida diária espera por um lance ♟',
  'Seu rei sente sua falta. Vamos treinar?',
  'Pequenos treinos, grandes avanços no xadrez.',
];

/** Escolha determinística por dia (mesma data = mesma frase). */
export function fraseDoDia(d: Date = new Date()): string {
  const dia = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
  return FRASES[((dia % FRASES.length) + FRASES.length) % FRASES.length];
}

export type ResultadoLembrete = 'ativo' | 'desligado' | 'negado' | 'indisponivel';

/** Parte do plugin que usamos (permite plugin falso nos testes). */
export interface NotifApi {
  checkPermissions(): Promise<{ display: string }>;
  requestPermissions(): Promise<{ display: string }>;
  cancel(o: { notifications: { id: number }[] }): Promise<void>;
  schedule(o: { notifications: unknown[] }): Promise<unknown>;
}

export async function aplicarCom(api: NotifApi, l: Lembrete, pedirPermissao: boolean, hoje: Date = new Date()): Promise<ResultadoLembrete> {
  if (!l.ativo) {
    await api.cancel({ notifications: [{ id: REMINDER_ID }] });
    return 'desligado';
  }
  let perm = (await api.checkPermissions()).display;
  if (perm !== 'granted' && pedirPermissao) perm = (await api.requestPermissions()).display;
  if (perm !== 'granted') {
    await api.cancel({ notifications: [{ id: REMINDER_ID }] });
    return 'negado';
  }
  await api.cancel({ notifications: [{ id: REMINDER_ID }] });
  await api.schedule({
    notifications: [{
      id: REMINDER_ID,
      title: REMINDER_TITLE,
      body: fraseDoDia(hoje),
      schedule: { on: { hour: l.hora, minute: l.minuto }, every: 'day', allowWhileIdle: true },
    }],
  });
  return 'ativo';
}

async function carregar(): Promise<NotifApi | null> {
  try {
    if (!Capacitor.isNativePlatform()) return null;
    const m = await import('@capacitor/local-notifications');
    return m.LocalNotifications as unknown as NotifApi;
  } catch { return null; }
}

/** Liga/desliga/reagenda; pede permissão se ainda não houver. */
export async function aplicarLembrete(l: Lembrete): Promise<ResultadoLembrete> {
  const api = await carregar();
  if (!api) return 'indisponivel';
  try { return await aplicarCom(api, l, true); } catch { return 'indisponivel'; }
}

/** Ao abrir o app: reagenda (renova o texto do dia) sem pedir permissão. */
export async function reagendarLembrete(l: Lembrete): Promise<void> {
  if (!l.ativo) return;
  const api = await carregar();
  if (!api) return;
  try { await aplicarCom(api, l, false); } catch { /* sem notificação: segue */ }
}
