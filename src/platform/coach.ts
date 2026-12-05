// Cliente do servidor do professor com IA, ligado às configurações do app.
import { criarCoachClient, type CoachClient } from '../coachclient';
import { SERVER_URL } from './config';
import { getSettings } from './settings';

let client: CoachClient | null | undefined;

/** Premium/IA ativados? (precisa de SERVER_URL). */
export function serverEnabled(url: string = SERVER_URL): boolean {
  return url.trim().length > 0;
}

/** Cliente do professor IA; null quando o servidor não está configurado. */
export function getCoachClient(): CoachClient | null {
  if (client === undefined) {
    client = serverEnabled()
      ? criarCoachClient({ baseUrl: SERVER_URL, installId: getSettings().get().installId, getCompra: () => getSettings().get().compra })
      : null;
  }
  return client;
}
