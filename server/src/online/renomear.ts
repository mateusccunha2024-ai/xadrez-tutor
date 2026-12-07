import type { Env } from '../types';
import { soc } from '../social/routes';
import type { ContaInfo } from './conta';
import { contaStub } from './jogos';
import { idDaConta, validarApelido } from './nick';

export const RENOMEAR_MS = 7 * 86_400_000;

export type Renomeado = { ok: true; conta: ContaInfo } | { ok: false; codigo: string; status: number };

/**
 * Troca o apelido de uma conta (o id não muda; o apelido novo fica reservado para ela). Usada pelo jogador e pelo ADM.
 * `forcar` (ADM) ignora a espera de 7 dias.
 */
export async function renomearConta(env: Env, eu: ContaInfo, apelido: unknown, now: number, forcar = false): Promise<Renomeado> {
  const v = validarApelido(apelido);
  if (!v.ok) return { ok: false, codigo: v.codigo, status: 400 };
  if (v.apelido === eu.apelido) return { ok: true, conta: eu };
  if (!forcar && eu.renomeadoEm && now - eu.renomeadoEm < RENOMEAR_MS) return { ok: false, codigo: 'renomear_cedo', status: 429 };
  const novoId = await idDaConta(v.apelido);
  let alias: string | undefined;
  if (novoId !== eu.id) {
    const r = await contaStub(env, novoId).fetch('https://conta/reservar', { method: 'POST', body: JSON.stringify({ dono: eu.id }) });
    if (r.status !== 200) return { ok: false, codigo: 'apelido_em_uso', status: 409 };
    alias = novoId;
  }
  if (eu.alias && eu.alias !== alias) await contaStub(env, eu.alias).fetch('https://conta/liberar', { method: 'POST', body: JSON.stringify({ dono: eu.id }) });
  const r = await contaStub(env, eu.id).fetch('https://conta/renomear', { method: 'POST', body: JSON.stringify({ apelido: v.apelido, alias }) });
  // conversas: o nome novo aparece para os amigos (mensagens antigas guardam o nome da época)
  if (env.CHATS) {
    try {
      const s = await soc(env, eu.id);
      await Promise.all(s.conversas.map((cv) => env.CHATS!.get(env.CHATS!.idFromName(cv.id)).fetch('https://chat/renomear', { method: 'POST', body: JSON.stringify({ id: eu.id, apelido: v.apelido }) })));
    } catch { /* melhor esforço */ }
  }
  const conta = (await r.json()) as ContaInfo;
  // o índice do painel ADM (ativ:<id> = apelido) acompanha o apelido novo
  await env.KV.put(`ativ:${eu.id}`, conta.apelido);
  return { ok: true, conta };
}
