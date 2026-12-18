// Compra de moedas (Fase M4): regras de bloqueio, fila de compras pagas sem crédito e reenvio ao abrir o app.
// Compra paga na Play NUNCA se perde: o purchaseToken vai para a fila local ANTES de falar com o servidor e só sai
// quando o servidor creditou (ou recusou de vez). O servidor confere na Play, credita e consome; o app não consome.
import { ApiError, lerConta } from './api';
import { economia, type RespCompraMoedas } from './economia';
import { guardarPosse } from './posse';
import { lerIdade } from '../social/state';
import { social } from '../social/api';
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
  web: 'Fragmentos só se compram no app Android. Gold vem de graça nas missões e no baú.',
  'sem-conta': 'Entre na conta para comprar Fragmentos.',
  idade: 'Para comprar Fragmentos, responda antes se você tem 13 anos ou mais (na aba Amigos).',
  menor: 'Menores de 13 anos não podem comprar Fragmentos. Você pode ganhar Gold nas missões e no baú!',
};

// ---------------------------------------------------------------- fila local
type Arm = Pick<Storage, 'getItem' | 'setItem'>;
const arm = (): Arm | null => (typeof localStorage === 'undefined' ? null : localStorage);
/** Item da fila: `conta` = dona da compra (só ela reenvia; as de outra conta ficam guardadas até ela entrar). */
export interface Pendente extends CompraMoedas { conta?: string }

function lerTodos(s: Pick<Storage, 'getItem'> | null): Pendente[] {
  try {
    const v = JSON.parse(s?.getItem(PENDENTES_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is Pendente => !!x && typeof x.productId === 'string' && typeof x.purchaseToken === 'string') : [];
  } catch { return []; }
}
/** Pendentes da conta informada (sem `conta`: todos). Nunca se descarta item pendente de crédito: sem limite que corte a fila. */
export function lerPendentes(s: Pick<Storage, 'getItem'> | null = arm(), conta?: string | null): Pendente[] {
  const l = lerTodos(s);
  return conta === undefined ? l : l.filter((x) => x.conta === (conta ?? undefined));
}
function gravarTodos(l: Pendente[], s: Arm | null): void { try { s?.setItem(PENDENTES_KEY, JSON.stringify(l)); } catch { /* sem storage */ } }
export function guardarPendente(c: CompraMoedas, s: Arm | null = arm(), conta?: string | null): void {
  const l = lerTodos(s);
  if (!l.some((x) => x.purchaseToken === c.purchaseToken)) gravarTodos([...l, { ...c, ...(conta ? { conta } : {}) }], s);
}
export function tirarPendente(token: string, s: Arm | null = arm()): void { gravarTodos(lerTodos(s).filter((x) => x.purchaseToken !== token), s); }

// ---------------------------------------------------------------- envio ao servidor
export type DestinoEnvio = 'creditado' | 'ja-creditado' | 'descartado' | 'bloqueado-idade' | 'adiar';
export interface ResultadoEnvio { destino: DestinoEnvio; saldo?: number; moedasGanhas?: number; moedas?: number; codigo?: string }

/** Recusa definitiva (o servidor entendeu e disse que essa compra não vale): sai da fila. O resto fica para depois. */
const DESCARTAR = new Set(['compra_invalida', 'produto_invalido', 'compra_de_teste', 'compra_ja_usada']);
export function classificarErro(e: unknown): { destino: 'descartado' | 'bloqueado-idade' | 'adiar'; codigo?: string } {
  if (e instanceof ApiError) {
    const ok400 = e.status === 400 && (e.codigo === 'compra_invalida' || e.codigo === 'produto_invalido' || e.codigo === 'compra_de_teste');
    const ok409 = e.status === 409 && e.codigo === 'compra_ja_usada';
    if (e.codigo && DESCARTAR.has(e.codigo) && (ok400 || ok409)) return { destino: 'descartado', codigo: e.codigo };
    // só "menor de 13" é recusa de vez; "idade não informada" é o servidor sem a resposta: a compra fica na fila
    if (e.status === 403 && e.codigo === 'menor_de_13') return { destino: 'bloqueado-idade', codigo: e.codigo };
    return { destino: 'adiar', codigo: e.codigo };
  }
  return { destino: 'adiar' };
}

export interface DepsMoedas {
  enviar: (compra: CompraMoedas) => Promise<RespCompraMoedas>;
  storage: Arm | null;
  /** Conta logada: dona dos itens novos da fila; o reenvio só pega os dela. */
  conta?: string | null;
  /** Reenvia ao servidor a idade guardada no aparelho (quando ele responde `idade_nao_informada`). true = enviou. */
  informarIdade?: () => Promise<boolean>;
}

/** Tokens com envio em andamento: compra e reenvio nunca mandam o mesmo token ao mesmo tempo. */
const emEnvio = new Set<string>();

/** Manda UMA compra ao servidor e arruma a fila conforme a resposta. */
export async function enviarCompra(c: CompraMoedas, d: DepsMoedas): Promise<ResultadoEnvio> {
  if (emEnvio.has(c.purchaseToken)) return { destino: 'adiar', codigo: 'em_andamento' };
  emEnvio.add(c.purchaseToken);
  try {
    let r: RespCompraMoedas;
    try { r = await d.enviar(c); } catch (e) {
      // o servidor não sabe a idade (respondida só neste aparelho): manda a idade e tenta de novo uma vez
      if (!(e instanceof ApiError && e.status === 403 && e.codigo === 'idade_nao_informada' && d.informarIdade && (await d.informarIdade().catch(() => false)))) throw e;
      r = await d.enviar(c);
    }
    if (r.jaCreditado === true) { tirarPendente(c.purchaseToken, d.storage); return { destino: 'ja-creditado', saldo: r.saldo, moedasGanhas: r.moedasGanhas }; }
    if (r.creditado === true) { tirarPendente(c.purchaseToken, d.storage); return { destino: 'creditado', saldo: r.saldo, moedasGanhas: r.moedasGanhas, moedas: r.moedas }; }
    return { destino: 'adiar', codigo: 'sem_confirmacao' }; // resposta sem confirmação de crédito: fica na fila
  } catch (e) {
    const k = classificarErro(e);
    if (k.destino !== 'adiar') tirarPendente(c.purchaseToken, d.storage);
    return { destino: k.destino, codigo: k.codigo };
  } finally { emEnvio.delete(c.purchaseToken); }
}

export interface ResultadoCompra { ok: boolean; message: string; saldo?: number; moedasGanhas?: number; moedas?: number; cancelada?: boolean }
export const MSG_IDADE = 'Compra bloqueada por idade; a Google devolve o valor em até 3 dias.';

/** Fluxo completo: Play -> fila local -> servidor. A fila é gravada antes do envio, então uma queda de rede não perde a compra. */
export async function comprarMoedas(productId: string, d: DepsMoedas & { comprarNaPlay: (id: string) => Promise<ResultadoCompraPlay> }): Promise<ResultadoCompra> {
  const p = await d.comprarNaPlay(productId);
  if (!p.ok) return { ok: false, cancelada: p.cancelada, message: p.message };
  guardarPendente(p.compra, d.storage, d.conta);
  const r = await enviarCompra(p.compra, d);
  if (r.destino === 'creditado') return { ok: true, saldo: r.saldo, moedasGanhas: r.moedasGanhas, moedas: r.moedas, message: `Pronto! ${r.moedas ?? ''} Fragmentos na sua conta.`.replace('  ', ' ') };
  if (r.destino === 'ja-creditado') return { ok: true, saldo: r.saldo, moedasGanhas: r.moedasGanhas, message: 'Essa compra já estava creditada.' };
  if (r.destino === 'bloqueado-idade') return { ok: false, message: MSG_IDADE };
  if (r.destino === 'descartado') return { ok: false, message: 'O servidor não aceitou essa compra. Se você foi cobrado, a Google devolve o valor sozinha.' };
  return { ok: true, message: 'Compra feita! Os Fragmentos chegam assim que o servidor responder; pode fechar o app, nós reenviamos sozinhos.' };
}

/** Reenvia a fila DA CONTA LOGADA (e o que a Play ainda mostra). Chamado ao abrir o app e ao abrir a Loja. */
export async function reenviarPendentes(d: DepsMoedas & { daPlay?: () => Promise<CompraMoedas[]> }): Promise<{ creditadas: number; saldo?: number; moedasGanhas?: number; restantes: number }> {
  let extras: CompraMoedas[] = [];
  try { extras = (await d.daPlay?.()) ?? []; } catch { extras = []; }
  for (const c of extras) guardarPendente(c, d.storage, d.conta);
  let creditadas = 0;
  let saldo: number | undefined;
  let moedasGanhas: number | undefined;
  for (const c of lerPendentes(d.storage, d.conta ?? null)) {
    const r = await enviarCompra(c, d);
    if (r.destino === 'creditado') creditadas++;
    if (r.saldo !== undefined) { saldo = r.saldo; moedasGanhas = r.moedasGanhas; }
  }
  return { creditadas, saldo, moedasGanhas, restantes: lerPendentes(d.storage, d.conta ?? null).length };
}

// ---------------------------------------------------------------- ligação com o app real
function depsReais(token: string): DepsMoedas {
  return {
    enviar: (c) => economia.comprarMoedas(token, c.productId, c.purchaseToken), storage: arm(), conta: lerConta()?.id ?? null,
    informarIdade: async () => { const v = lerIdade(); if (v === null) return false; await social.idade(v); return true; },
  };
}
const aplicarSaldo = (r: { saldo?: number; moedasGanhas?: number }) => { if (typeof r.saldo === 'number') guardarPosse({ moedas: r.saldo, moedasGanhas: r.moedasGanhas }); };

/** Pode comprar? (usa o aparelho real). */
export function bloqueioAtual(): BloqueioMoedas {
  return bloqueioCompraMoedas({ android: isNativeAndroid(), conta: !!lerConta()?.token, maior13: lerIdade() });
}

export async function comprarMoedasReal(productId: string): Promise<ResultadoCompra> {
  const token = lerConta()?.token;
  if (!token || bloqueioAtual()) return { ok: false, message: TEXTO_BLOQUEIO[bloqueioAtual() ?? 'sem-conta'] };
  const r = await comprarMoedas(productId, { ...depsReais(token), comprarNaPlay: comprarPacoteMoedas });
  aplicarSaldo(r);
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
    aplicarSaldo(r);
  })().catch(() => {}).finally(() => { emVoo = null; });
  return emVoo;
}
