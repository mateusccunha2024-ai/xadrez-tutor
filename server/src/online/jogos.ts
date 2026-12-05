import type { Env } from '../types';
import { agora } from './config';
import type { ContaInfo } from './conta';
import type { GameInit, JogadorInfo } from './game-core';
import type { Ritmo } from './protocol';

export function novoId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const JOGO_ID_RE = /^[a-f0-9]{24}$/;

export function jogadorDe(c: Pick<ContaInfo, 'id' | 'apelido' | 'rating' | 'rd' | 'vol'>): JogadorInfo {
  return { id: c.id, apelido: c.apelido, rating: c.rating, rd: c.rd, vol: c.vol };
}

export function contaStub(env: Env, id: string) {
  return env.CONTAS!.get(env.CONTAS!.idFromName(id));
}

/** Cria a partida no Durable Object `Game` e avisa as contas (para voltar à partida em andamento). */
export async function criarJogo(env: Env, a: JogadorInfo, b: JogadorInfo, ritmo: Ritmo, valendo: boolean, brancasPrimeiro?: boolean): Promise<string> {
  const id = novoId();
  const aBrancas = brancasPrimeiro ?? (crypto.getRandomValues(new Uint8Array(1))[0] & 1) === 0;
  const init: GameInit = { id, ritmo, valendo, brancas: aBrancas ? a : b, pretas: aBrancas ? b : a, criadoEm: agora(env) };
  const g = env.GAMES!.get(env.GAMES!.idFromName(id));
  await g.fetch('https://game/init', { method: 'POST', body: JSON.stringify(init) });
  for (const j of [a, b]) {
    await contaStub(env, j.id).fetch('https://conta/ativo', { method: 'POST', body: JSON.stringify({ jogoId: id }) });
  }
  return id;
}
