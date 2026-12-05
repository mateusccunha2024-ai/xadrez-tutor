import { SERVER_URL } from '../../platform/config';
// Professor online opcional: só ativo se VITE_COACH_URL estiver definido. Qualquer falha = null (fica o offline).
import { criarCoachClient, type CoachClient } from '../../coachclient';
import type { MoveReview } from '../../analysis';
import type { ReviewInput } from './state';

let client: CoachClient | null | undefined;

function installId(): string {
  const k = 'xt.installId';
  try {
    let v = localStorage.getItem(k);
    if (!v) {
      v = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(k, v);
    }
    return v;
  } catch {
    return 'anon-' + '0'.repeat(16);
  }
}

function getClient(): CoachClient | null {
  if (client === undefined) {
    const url = SERVER_URL;
    client = url ? criarCoachClient({ baseUrl: url, installId: installId() }) : null;
  }
  return client;
}

/** Fala extra do servidor sobre o erro, usando o gameRef da partida. null = sem servidor/sem gameRef/falha. */
export async function onlineComment(input: ReviewInput, m: MoveReview): Promise<string | null> {
  const c = getClient();
  if (!c || !input.gameRef) return null;
  try {
    const r = await c.coach({
      contexto: 'partida-terminada',
      fen: m.fenBefore,
      gameRef: input.gameRef,
      lanceAluno: m.uci,
      lancesRecentes: input.moves.slice(Math.max(0, m.ply - 6), m.ply),
      pergunta: { intencao: 'porque_erro' },
    });
    return r?.fala ?? null;
  } catch {
    return null;
  }
}
