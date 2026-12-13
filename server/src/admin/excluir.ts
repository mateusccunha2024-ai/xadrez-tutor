/**
 * Exclusão definitiva de uma conta pelo ADM (LGPD): apaga o Durable Object `Conta` (perfil, e-mail, senha, progresso, foto, carteira),
 * tira dos rankings, limpa os índices no KV e anonimiza o que ficou nas conversas dos outros. Não tem volta.
 * O D1 só guarda métricas anônimas (sem id de conta), por isso não entra aqui.
 */
import type { Env } from '../types';
import { sha256Hex } from '../util';
import type { ContaInfo } from '../online/conta';
import { contaStub } from '../online/jogos';
import { rankingStub } from '../ranking/ranking';
import type { SocRec } from '../social/soc';

export const NOME_EXCLUIDA = 'Conta excluída';
const post = (body: unknown = {}): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

async function chaves(env: Env, prefix: string): Promise<string[]> {
  const l = await env.KV.list?.({ prefix, limit: 1000 });
  return l ? l.keys.map((k) => k.name) : [];
}
const json = <T>(raw: string | null): T | null => { try { return JSON.parse(raw ?? 'null') as T; } catch { return null; } };

export async function excluirConta(env: Env, c: ContaInfo, now: number): Promise<void> {
  const { id, apelido } = c;
  const conta = contaStub(env, id);
  // 1) bane antes: nada novo entra (fila, chat, ranking) enquanto a limpeza roda
  await conta.fetch('https://conta/suspender', post({ ate: null, motivo: 'exclusão' }));
  await env.FILA?.get(env.FILA.idFromName('fila')).fetch('https://fila/sair', post({ id }));

  // 2) conversas e amizades
  const s = (await (await conta.fetch('https://conta/soc/get', post())).json()) as SocRec;
  if (env.CHATS) {
    for (const cv of s.conversas) await env.CHATS.get(env.CHATS.idFromName(cv.id)).fetch('https://chat/anonimizar', post({ id, nome: NOME_EXCLUIDA }));
  }
  const outros = new Set([...s.amigos, ...s.recebidos, ...s.enviados].map((x) => x.id));
  for (const o of outros) await contaStub(env, o).fetch('https://conta/soc/remover', post({ id }));

  // 3) aparelhos com aviso
  const alvo = await conta.fetch('https://conta/push/alvo', post({ de: '' }));
  const tokens = alvo.ok ? ((await alvo.json()) as { tokens?: string[] }).tokens ?? [] : [];
  for (const t of tokens) await env.KV.delete(`pushtok:${await sha256Hex(t)}`);

  // 4) rankings e liga
  await rankingStub(env)?.fetch('https://ranking/apagar', post({ id }));

  // 5) índices e registros no KV
  const desafio = await env.KV.get(`descr:${id}`);
  if (desafio) await env.KV.delete(`des:${desafio}`);
  for (const k of [`ativ:${id}`, `descr:${id}`, `dueloi:${id}`]) await env.KV.delete(k);
  for (const k of await chaves(env, 'fp:')) if (json<{ apelido?: string }>(await env.KV.get(k))?.apelido === apelido) await env.KV.delete(k);
  for (const k of await chaves(env, 'repsoc:')) {
    const raw = await env.KV.get(k);
    const alvoNome = JSON.stringify(apelido);
    if (!raw?.includes(alvoNome)) continue;
    const rec = json<{ em: number }>(raw.split(alvoNome).join(JSON.stringify(NOME_EXCLUIDA)));
    if (rec) await env.KV.put(k, JSON.stringify(rec), { expirationTtl: Math.max(60, Math.floor((rec.em + 30 * 86_400_000 - now) / 1000)) });
  }

  // 6) apelido reservado (quem trocou de nome) e, por último, a própria conta
  if (c.alias) await contaStub(env, c.alias).fetch('https://conta/liberar', post({ dono: id }));
  await conta.fetch('https://conta/excluir', post());
}
