// Compra de moedas (Fase M4): regras de bloqueio, fila de compras pagas sem crédito e reenvio ao abrir o app.
// Compra paga na Play NUNCA se perde: o purchaseToken vai para a fila local ANTES de falar com o servidor e só sai
// quando o servidor creditou (ou recusou de vez). O servidor confere na Play, credita e consome; o app não consome.
import { ApiError, lerConta } from './api';
import { economia, type RespCompraMoedas } from './economia';
import { guardarPosse } from './posse';
import { lerIdade } from '../social/state';
import { comprarPacoteMoedas, comprasMoedasNaPlay, isNativeAndroid, type CompraMoedas, type ResultadoCompraPlay } from '../platform/billing';

export const PENDENTES_KEY = 'xt.moedas.pendentes';

export type BloqueioMoedas = 'web' | 'sem-conta' | 'idade' | 'menor' | null;
/** Quem pode comprar moedas: só Android, com conta e com 13 anos ou mais. A ordem importa: a mensagem mais útil primeiro. */
export function bloqueioCompraMoedas(o: { android: boolean; conta: boolean; maior13: boolean | null }): BloqueioMoedas {
  if (!o.android) return 'web';
  if (!o.conta) return 'sem-conta';
  if (o.maior13 === false) return 'menor';
  if (o.maior13 !== true) return 'idade';
  return null;
}
export const TEXTO_BLOQUEIO: Record<Exclude<BloqueioMoedas, null>, string> = {
  web: 'Compra de moedas só no app Android; moedas também vêm das missões e do baú.',
  'sem-conta': 'Entre na conta para comprar moedas.',
  idade: 'Para comprar moedas, responda antes se você tem 13 anos ou mais (na aba Amigos).',
  menor: 'Menores de 13 anos não podem comprar moedas. Você pode ganhar moedas nas missões e no baú!',
};

// ---------------------------------------------------------------- fila local
type Arm = Pick<Storage, 'getItem' | 'setItem'>;
const arm = (): Arm | null => (typeof localStorage === 'undefined' ? null : localStorage);

export function lerPendentes(s: Pick<Storage, 'getItem'> | null = arm()): CompraMoedas[] {
  try {
    const v = JSON.parse(s?.getItem(PENDENTES_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is CompraMoedas => !!x && typeof x.productId === 'string' && typeof x.purchaseToken === 'string') : [];
  } catch { return []; }
}
export function gravarPendentes(l: CompraMoedas[], s: Arm | null = arm()): void { try { s?.setItem(PENDENTES_KEY, JSON.stringify(l.slice(-50))); } catch { /* sem storage */ } }
export function guardarPendente(c: CompraMoedas, s: Arm | null = arm()): void {
  const l = lerPendentes(s);
  if (!l.some((x) => x.purchaseToken === c.purchaseToken)) gravarPendentes([...l, c], s);
}
export function tirarPendente(token: string, s: Arm | null = arm()): void { gravarPendentes(lerPendentes(s).filter((x) => x.purchaseToken !== token), s); }

// ---------------------------------------------------------------- envio ao servidor
export type DestinoEnvio = 'creditado' | 'ja-creditado' | 'descartado' | 'adiar';
export interface ResultadoEnvio { destino: DestinoEnvio; saldo?: number; moedas?: number; codigo?: string }

/** Recusa definitiva (o servidor entendeu e disse que essa compra não vale): sai da fila. O resto fica para depois. */
const DESCARTAR = new Set(['compra_invalida', 'produto_invalido', 'compra_de_teste', 'compra_ja_usada']);
export function classificarErro(e: unknown): { destino: 'descartado' | 'adiar'; codigo?: string } {
  if (e instanceof ApiError) {
    if (e.codigo && DESCARTAR.has(e.codigo)) return { destino: 'descartado', codigo: e.codigo };
    return { destino: 'adiar', codigo: e.codigo };
  }
  return { destino: 'adiar' };
}

export interface DepsMoedas {
  enviar: (compra: CompraMoedas) => Promise<RespCompraMoedas>;
  storage: Arm | null;
}

/** Manda UMA compra ao servidor e arruma a fila conforme a resposta. */
export async function enviarCompra(c: CompraMoedas, d: DepsMoedas): Promise<ResultadoEnvio> {
  try {
    const r = await d.enviar(c);
    tirarPendente(c.purchaseToken, d.storage);
    if (r.jaCreditado || r.creditado === false) return { destino: 'ja-creditado', saldo: r.saldo };
    return { destino: 'creditado', saldo: r.saldo, moedas: r.moedas };
  } catch (e) {
    const k = classificarErro(e);
    if (k.destino === 'descartado') tirarPendente(c.purchaseToken, d.storage);
    return { destino: k.destino, codigo: k.codigo };
  }
}

export interface ResultadoCompra { ok: boolean; message: string; saldo?: number; moedas?: number; cancelada?: boolean }

/** Fluxo completo: Play -> fila local -> servidor. A fila é gravada antes do envio, então uma queda de rede não perde a compra. */
export async function comprarMoedas(productId: string, d: DepsMoedas & { comprarNaPlay: (id: string) => Promise<ResultadoCompraPlay> }): Promise<ResultadoCompra> {
  const p = await d.comprarNaPlay(productId);
  if (!p.ok) return { ok: false, cancelada: p.cancelada, message: p.message };
  guardarPendente(p.compra, d.storage);
  const r = await enviarCompra(p.compra, d);
  if (r.destino === 'creditado') return { ok: true, saldo: r.saldo, moedas: r.moedas, message: `Pronto! ${r.moedas ?? ''} moedas na sua conta.`.replace('  ', ' ') };
  if (r.destino === 'ja-creditado') return { ok: true, saldo: r.saldo, message: 'Essa compra já estava creditada.' };
  if (r.destino === 'descartado') return { ok: false, message: 'O servidor não aceitou essa compra. Se você foi cobrado, a Google devolve o valor sozinha.' };
  return { ok: true, message: 'Compra feita! As moedas chegam assim que o servidor responder; pode fechar o app, nós reenviamos sozinhos.' };
}

/** Reenvia o que ficou na fila (e o que a Play ainda mostra como não consumido). Chamado ao abrir o app e ao abrir a Loja. */
export async function reenviarPendentes(d: DepsMoedas & { daPlay?: () => Promise<CompraMoedas[]> }): Promise<{ creditadas: number; saldo?: number; restantes: number }> {
  let extras: CompraMoedas[] = [];
  try { extras = (await d.daPlay?.()) ?? []; } catch { extras = []; }
  for (const c of extras) guardarPendente(c, d.storage);
  let creditadas = 0;
  let saldo: number | undefined;
  for (const c of lerPendentes(d.storage)) {
    const r = await enviarCompra(c, d);
    if (r.destino === 'creditado') { creditadas++; }
    if (r.saldo !== undefined) saldo = r.saldo;
    if (r.destino === 'adiar' && (r.codigo === 'menor_de_13' || r.codigo === 'idade_nao_informada')) break; // não adianta insistir nas outras
  }
  return { creditadas, saldo, restantes: lerPendentes(d.storage).length };
}

// ---------------------------------------------------------------- ligação com o app real
function depsReais(token: string): DepsMoedas {
  return { enviar: (c) => economia.comprarMoedas(token, c.productId, c.purchaseToken), storage: arm() };
}
const aplicarSaldo = (saldo?: number) => { if (typeof saldo === 'number') guardarPosse({ moedas: saldo }); };

/** Pode comprar? (usa o aparelho real). */
export function bloqueioAtual(): BloqueioMoedas {
  return bloqueioCompraMoedas({ android: isNativeAndroid(), conta: !!lerConta()?.token, maior13: lerIdade() });
}

export async function comprarMoedasReal(productId: string): Promise<ResultadoCompra> {
  const token = lerConta()?.token;
  if (!token || bloqueioAtual()) return { ok: false, message: TEXTO_BLOQUEIO[bloqueioAtual() ?? 'sem-conta'] };
  const r = await comprarMoedas(productId, { ...depsReais(token), comprarNaPlay: comprarPacoteMoedas });
  aplicarSaldo(r.saldo);
  return r;
}

export const PACOTES_PADRAO = ['moedas_500', 'moedas_1200', 'moedas_3000'];
let emVoo: Promise<void> | null = null;
/** Ao abrir o app: reenvia compras pagas sem crédito. Silencioso e sem corrida (uma de cada vez). */
export function reenviarPendentesAoAbrir(): Promise<void> {
  const token = lerConta()?.token;
  if (emVoo || !token || bloqueioAtual()) return emVoo ?? Promise.resolve();
  emVoo = (async () => {
    let ids = PACOTES_PADRAO;
    try { const l = await economia.loja(token); const x = l.pacotes?.map((p) => p.productId) ?? []; if (x.length) ids = x; } catch { /* usa os padrões */ }
    const r = await reenviarPendentes({ ...depsReais(token), daPlay: () => comprasMoedasNaPlay(ids) });
    aplicarSaldo(r.saldo);
  })().catch(() => {}).finally(() => { emVoo = null; });
  return emVoo;
}
