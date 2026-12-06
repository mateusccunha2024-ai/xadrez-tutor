// Lembrete diário: UMA notificação local repetida todo dia. Só funciona no app nativo.
import { Capacitor } from '@capacitor/core';
import type { Lembrete } from './settings';
import { configurarLembreteNativo, garantirNotificacoesNativo, sistemaDisponivel } from './sistema';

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
      // só "on": o Android repete todo dia nesse horário. Com "every" junto ele ignorava o horário (disparava 24 h depois de ligar).
      schedule: { on: { hour: l.hora, minute: l.minuto }, allowWhileIdle: true },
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
/** Motivo da última falha (aparece no aviso do Perfil para diagnosticar). */
export let ultimoErro = '';

/** Android: alarme nativo. `garantir` pede a permissão (ou abre os ajustes); `nativo` agenda/cancela. */
export async function aplicarNativo(
  l: Lembrete,
  garantir: () => Promise<'sim' | 'nao' | 'ajustes' | null>,
  nativo: (l: Lembrete) => Promise<unknown>,
): Promise<ResultadoLembrete> {
  if (!l.ativo) { await nativo(l); return 'desligado'; }
  const n = await garantir();
  if (n === 'nao' || n === 'ajustes') { await nativo({ ...l, ativo: false }); return 'negado'; }
  await nativo(l);
  return 'ativo';
}

const agendarNativo = (l: Lembrete) => configurarLembreteNativo(l, REMINDER_TITLE, FRASES);

/** Lembrete agendado pela versão antiga (plugin de notificações locais): some para não aparecer em dobro. */
async function cancelarAntigo(): Promise<void> {
  const api = await carregar();
  try { await api?.cancel({ notifications: [{ id: REMINDER_ID }] }); } catch { /* nada agendado */ }
}

export async function aplicarLembrete(l: Lembrete): Promise<ResultadoLembrete> {
  if (sistemaDisponivel()) {
    void cancelarAntigo();
    try { return await aplicarNativo(l, garantirNotificacoesNativo, agendarNativo); } catch (e) { ultimoErro = e instanceof Error ? e.message : String(e); return 'indisponivel'; }
  }
  const api = await carregar();
  if (!api) return 'indisponivel';
  if (l.ativo) {
    // pedido do próprio Android (13+); se já foi negado de vez, abre os ajustes de notificação do app
    const n = await garantirNotificacoesNativo();
    if (n === 'nao' || n === 'ajustes') { try { await api.cancel({ notifications: [{ id: REMINDER_ID }] }); } catch { /* nada agendado */ } return 'negado'; }
  }
  try { return await aplicarCom(api, l, true); } catch (e) { ultimoErro = e instanceof Error ? e.message : String(e); return 'indisponivel'; }
}

/** Ao abrir o app: reagenda (renova o texto do dia) sem pedir permissão. */
export async function reagendarLembrete(l: Lembrete): Promise<void> {
  if (!l.ativo) return;
  if (sistemaDisponivel()) {
    void cancelarAntigo();
    try { await agendarNativo(l); } catch { /* reagenda na próxima abertura */ }
    return;
  }
  const api = await carregar();
  if (!api) return;
  try { await aplicarCom(api, l, false); } catch { /* sem notificação: segue */ }
}
