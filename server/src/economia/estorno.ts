/**
 * Estorno (Voided Purchases API da Play): compra devolvida ou contestada perde o que deu.
 * Roda no agendamento do Worker. Assinatura: desativa. Moedas: tira o que ainda está no saldo (nunca fica negativo;
 * itens já comprados com essas moedas não são recolhidos).
 */
import { getGoogleAccessToken, purchaseKey, readRecord } from '../play';
import type { Deps, Env } from '../types';
import { sha256Hex } from '../util';

export const CURSOR = 'estorno:cursor';
export const donoDaCompra = (hash: string) => `coin:dono:${hash}`;
const DIA_MS = 86_400_000;
/** A API só olha 30 dias para trás. */
const JANELA_MS = 29 * DIA_MS;
const MAX_PAGINAS = 10;

export interface ResumoEstorno { vistos: number; assinaturas: number; moedas: number; semDono: number; erro?: string }

export async function processarEstornos(env: Env, deps: Deps): Promise<ResumoEstorno> {
  const res: ResumoEstorno = { vistos: 0, assinaturas: 0, moedas: 0, semDono: 0 };
  if (!env.ANDROID_PACKAGE) return { ...res, erro: 'sem_pacote' };
  const access = await getGoogleAccessToken(env, deps);
  if (!access) return { ...res, erro: 'sem_credencial' };
  const now = deps.now();
  const cursor = Number(await env.KV.get(CURSOR)) || 0;
  // um dia de sobreposição: o processamento é idempotente
  const inicio = Math.max(now - JANELA_MS, cursor ? cursor - DIA_MS : 0);
  let pagina = '';
  for (let i = 0; i < MAX_PAGINAS; i++) {
    const url =
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(env.ANDROID_PACKAGE)}` +
      `/purchases/voidedpurchases?type=1&maxResults=1000&startTime=${inicio}` + (pagina ? `&token=${encodeURIComponent(pagina)}` : '');
    const r = await deps.fetch(url, { headers: { authorization: `Bearer ${access}` } });
    if (!r.ok) return { ...res, erro: `google_${r.status}` }; // cursor fica: tenta de novo na próxima
    const j = (await r.json()) as { voidedPurchases?: { purchaseToken?: string }[]; tokenPagination?: { nextPageToken?: string } };
    for (const v of j.voidedPurchases ?? []) {
      if (typeof v.purchaseToken !== 'string') continue;
      res.vistos++;
      if (!(await estornar(env, v.purchaseToken, now, res))) return { ...res, erro: 'conta_indisponivel' };
    }
    pagina = j.tokenPagination?.nextPageToken ?? '';
    if (!pagina) break;
  }
  if (pagina) return { ...res, erro: 'muitas_paginas' };
  await env.KV.put(CURSOR, String(now));
  return res;
}

async function estornar(env: Env, token: string, now: number, res: ResumoEstorno): Promise<boolean> {
  const chave = await purchaseKey(token);
  const assinatura = await readRecord(env, chave);
  if (assinatura) {
    if (assinatura.active) {
      await env.KV.put(chave, JSON.stringify({ ...assinatura, state: 'VOIDED', active: false, checkedAt: now }), { expirationTtl: 400 * 86_400 });
      res.assinaturas++;
    }
    return true;
  }
  const hash = (await sha256Hex(token)).slice(0, 32);
  const bruto = await env.KV.get(donoDaCompra(hash));
  if (!bruto || !env.CONTAS) { res.semDono++; return true; }
  const { conta, qtd } = JSON.parse(bruto) as { conta: string; qtd: number };
  const r = await env.CONTAS.get(env.CONTAS.idFromName(conta)).fetch('https://conta/eco/estorno', { method: 'POST', body: JSON.stringify({ hash, qtd }) });
  if (r.status === 404) return true; // conta excluída
  if (r.status !== 200) return false;
  if (((await r.json()) as { estornado?: boolean }).estornado) res.moedas++;
  return true;
}
