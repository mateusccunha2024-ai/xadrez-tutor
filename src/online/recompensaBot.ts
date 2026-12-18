// Vitória contra bot: pede ao servidor as moedas e o baú da vitória (o servidor decide e limita por dia).
import { lerConta } from './api';
import { economia, temConta, type RespVitoriaBot } from './economia';
import { guardarPosse } from './posse';
import { somMoedas } from '../platform/sound';

/** Disparado quando a recompensa chega (detail: RespVitoriaBot). A tela de fim de partida mostra o que veio. */
export const EVENTO_RECOMPENSA_BOT = 'xt:recompensa-bot';

export async function pedirRecompensaBot(rating: number): Promise<RespVitoriaBot | null> {
  const token = lerConta()?.token;
  if (!token || !temConta() || !Number.isFinite(rating)) return null;
  try {
    const r = await economia.vitoriaBot(token, rating);
    guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas });
    if (r.moedas > 0 || r.bau) somMoedas(r.bau ? 6 : 3);
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_RECOMPENSA_BOT, { detail: r }));
    return r;
  } catch { return null; } // sem rede ou devagar demais: a vitória ainda conta nas missões pela fila
}
