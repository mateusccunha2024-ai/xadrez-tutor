/**
 * Trocas diretas entre amigos e envio de moedas (fase 4), lado da CONTA (PURO).
 * O Durable Object `Trocas` guarda as propostas e os envios e chama a conta de cada lado com estas funções;
 * cada uma roda sem `await` no meio e grava uma vez (atômica).
 *
 * Trocas:
 * - Só entre amigos há `amizadeDias` dias, item por item, sem moedas. Os dois lados precisam valer o mesmo:
 *   cada raridade vale `proporcao` vezes a de baixo (3 Comuns = 1 Raro, 3 Raros = 1 Épico...).
 * - Quem propõe já entrega os itens e 1 ficha ao servidor (custódia). Se a troca não sair, tudo volta.
 * - Quem aceita entrega os itens e 1 ficha e recebe os do outro na mesma operação.
 *
 * Envio de moedas:
 * - Só moedas ganhas, com taxa (some do jogo), limites por dia e semana para quem envia e por dia para quem recebe.
 * - Moedas recebidas ficam `travaH` horas sem poder ser enviadas de novo (contra correntes de contas falsas).
 *
 * Cada passo tem um id: repetir o mesmo passo não cobra nem entrega de novo, e `resolverTroca` fecha um passo que não chegou.
 */
import { creditar, darFicha, fichasDe, saldoDe, type EcoCampos, type Falha } from './carteira';
import { moedasGanhas } from './baus';
import { darCopia, livresDe, MAX_COPIAS_ITEM, presoDe, tirarCopias, totalDe } from './copias';
import { debitarGanhas, marcarEspera, vendiveisDe, type MercadoRec, type Requisitos } from './mercado';
import { MOEDAS_DESMANCHE } from './vitrine';
import { RARIDADES_SKIN, skinPorId } from './skins';

export interface TrocasDef extends Requisitos {
  /** Dias de amizade antes da primeira troca. */
  amizadeDias: number;
  /** Quantos itens de uma raridade valem um da raridade de cima. */
  proporcao: number;
  /** Itens de cada lado numa troca. */
  maxItens: number;
  /** Propostas abertas que uma conta pode ter enviado ao mesmo tempo. */
  maxAbertas: number;
  /** Horas que uma proposta espera resposta (depois os itens voltam). */
  duracaoH: number;
  /** Horas até um item recebido em troca poder sair da conta de novo (mercado ou outra troca). */
  esperaH: number;
}

export const TROCAS_PADRAO: TrocasDef = {
  ativa: true, amizadeDias: 3, proporcao: 3, maxItens: 6, maxAbertas: 3, duracaoH: 24, esperaH: 72,
  nivelMin: 10, diasMin: 7, partidasMin: 3, exigeEmail: true,
};

export interface EnvioDef extends Requisitos {
  /** Menor envio. */
  minimo: number;
  /** Moedas enviadas por dia e por semana. */
  porDia: number;
  porSemana: number;
  /** Moedas recebidas por dia. */
  recebeDia: number;
  /** % de cada envio que sai do jogo (no mínimo 1 moeda). Quem recebe ganha o valor menos a taxa. */
  taxaPct: number;
  /** Horas que as moedas recebidas ficam sem poder ser enviadas de novo. */
  travaH: number;
}

export const ENVIO_PADRAO: EnvioDef = {
  ativa: true, minimo: 10, porDia: 500, porSemana: 2000, recebeDia: 1000, taxaPct: 5, travaH: 24,
  nivelMin: 10, diasMin: 7, partidasMin: 3, exigeEmail: true,
};

/** Mensagens prontas do envio (sem texto livre). */
export const FRASES_ENVIO = { presente: 'Presente', troca: 'Pagamento de troca', obrigado: 'Obrigado!', parabens: 'Parabéns!' } as const;
export type FraseEnvio = keyof typeof FRASES_ENVIO;
export const ehFrase = (v: unknown): v is FraseEnvio => typeof v === 'string' && Object.prototype.hasOwnProperty.call(FRASES_ENVIO, v);

export type TipoOpTroca = 'tr' | 'tp' | 'tv' | 'td' | 'ed' | 'ec' | 'ee' | 'x';
export interface TrocasRec {
  ops: { id: string; t: TipoOpTroca; em: number }[];
  /** ADM: conta sem trocas nem envios (fraude). */
  bloqueado?: boolean;
  envDia?: string;
  envDiaN?: number;
  envSem?: string;
  envSemN?: number;
  recDia?: string;
  recDiaN?: number;
  /** Moedas recebidas por envio que ainda não podem ser enviadas de novo. */
  travas?: { v: number; ate: number }[];
}

type Conta = EcoCampos & { mercado?: MercadoRec; trocas?: TrocasRec };

export const MAX_OPS_TROCA = 300;
export const OP_TROCA_RE = /^(t[rpvd]|e[dce]):[a-z0-9]{6,32}(:\d{1,4})?$/;
const DIA_MS = 86_400_000;

const falha = (codigo: string, status = 409): Falha => ({ ok: false, codigo, status });
const inteiro = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

function recDe(c: Conta): TrocasRec {
  if (!c.trocas || !Array.isArray(c.trocas.ops)) c.trocas = { ...(c.trocas ?? {}), ops: [] };
  return c.trocas;
}
function anotar(r: TrocasRec, id: string, t: TipoOpTroca, now: number) {
  r.ops = [{ id, t, em: now }, ...r.ops.filter((o) => o.id !== id)].slice(0, MAX_OPS_TROCA);
}
const opDe = (r: TrocasRec, id: string) => r.ops.find((o) => o.id === id);

/** Estado das partes da conta que um passo pode mexer, para desfazer se algo falhar no meio. */
function foto(c: Conta) {
  return { inventario: c.inventario, copias: c.copias, fichas: c.fichas, mercado: c.mercado && structuredClone(c.mercado) };
}
function voltar(c: Conta, f: ReturnType<typeof foto>) {
  c.inventario = f.inventario;
  c.copias = f.copias;
  if (!c.copias) delete c.copias;
  c.fichas = f.fichas;
  if (c.fichas === undefined) delete c.fichas;
  c.mercado = f.mercado;
  if (!c.mercado) delete c.mercado;
}

export const bloqueadoTrocas = (c: Conta) => c.trocas?.bloqueado === true;

// ---------------------------------------------------------------- trocas

/** Pontos de um lado da troca: Comum 1, e cada raridade vale `proporcao` vezes a de baixo. */
export function pontosDe(itens: readonly string[], proporcao: number): number {
  return itens.reduce((t, id) => t + proporcao ** Math.max(0, RARIDADES_SKIN.indexOf(skinPorId(id)?.r ?? 'comum')), 0);
}
/** Os dois lados valem o mesmo? */
export const equilibrada = (da: readonly string[], pede: readonly string[], proporcao: number) => pontosDe(da, proporcao) === pontosDe(pede, proporcao);

/** Lista de itens de um lado (1 a `max` ids de skins existentes; repetir o id = mais de uma cópia). Estranha = null. */
export function itensDoCorpo(v: unknown, max: number): string[] | null {
  if (!Array.isArray(v) || v.length < 1 || v.length > max) return null;
  if (!v.every((x) => typeof x === 'string' && !!skinPorId(x))) return null;
  return [...(v as string[])].sort();
}

function contar(itens: readonly string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const id of itens) m.set(id, (m.get(id) ?? 0) + 1);
  return m;
}

/** null = a conta pode entregar estas cópias agora (livres e fora da espera); senão, o código do motivo. */
export function motivoNaoPodeDar(c: Conta, itens: readonly string[], now: number): string | null {
  for (const [id, n] of contar(itens)) {
    if (totalDe(c, id) === 0) return 'nao_tem';
    if (livresDe(c, id) < n) return presoDe(c, id) && livresDe(c, id) < 1 ? 'item_preso' : 'nao_tem';
    if (vendiveisDe(c, id, now) < n) return 'item_em_espera';
  }
  return null;
}

/** Quantas cópias de cada item a conta pode trocar agora. */
export function trocaveisDe(c: Conta, now: number): Record<string, number> {
  return Object.fromEntries((c.inventario ?? []).filter((id) => !!skinPorId(id)).map((id) => [id, vendiveisDe(c, id, now)] as const).filter(([, n]) => n > 0));
}

function tirarTodos(c: Conta, itens: readonly string[]): { ok: true } | Falha {
  for (const [id, n] of contar(itens)) {
    const t = tirarCopias(c, id, n);
    if (!t.ok) return t;
  }
  return { ok: true };
}

/** Entrega cópias que a conta não pode recusar (o outro lado já entregou): sem lugar, vira o valor do desmanche. */
function entregarSempre(c: Conta, itens: readonly string[], motivo: string, esperaH: number, now: number): number {
  let moedas = 0;
  for (const id of itens) {
    if (darCopia(c, id, MAX_COPIAS_ITEM).ok) marcarEspera(c, id, esperaH, now);
    else moedas += MOEDAS_DESMANCHE[skinPorId(id)!.r];
  }
  if (moedas > 0) creditar(c, moedas, `${motivo}:desmanche`, now);
  return moedas;
}

/** Quem propõe: entrega os itens oferecidos e 1 ficha à custódia do servidor. */
export function reservarTroca(c: Conta, op: string, itens: readonly string[], now: number): { ok: true; repetida: boolean } | Falha {
  const r = recDe(c);
  const ja = opDe(r, op);
  if (ja) return ja.t === 'tr' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (r.bloqueado) return falha('trocas_bloqueadas', 403);
  if (!itens.length || !itens.every((id) => !!skinPorId(id))) return falha('item_inexistente', 404);
  if (fichasDe(c) < 1) return falha('sem_fichas');
  const motivo = motivoNaoPodeDar(c, itens, now);
  if (motivo) return falha(motivo);
  const f = foto(c);
  const t = tirarTodos(c, itens);
  if (!t.ok) { voltar(c, f); return t; }
  c.fichas = fichasDe(c) - 1;
  anotar(r, op, 'tr', now);
  return { ok: true, repetida: false };
}

/**
 * Quem aceita: entrega os itens pedidos e 1 ficha e recebe os oferecidos, tudo de uma vez.
 * Se não couber algum item recebido, nada muda (a proposta continua aberta).
 */
export function fecharTroca(
  c: Conta, op: string, dar: readonly string[], receber: readonly string[], o: { maxPorItem: number; esperaH: number }, now: number,
): { ok: true; repetida: boolean } | Falha {
  const r = recDe(c);
  const ja = opDe(r, op);
  if (ja) return ja.t === 'tp' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (r.bloqueado) return falha('trocas_bloqueadas', 403);
  if (!dar.length || !receber.length || ![...dar, ...receber].every((id) => !!skinPorId(id))) return falha('item_inexistente', 404);
  if (fichasDe(c) < 1) return falha('sem_fichas');
  const motivo = motivoNaoPodeDar(c, dar, now);
  if (motivo) return falha(motivo);
  const f = foto(c);
  const t = tirarTodos(c, dar);
  if (!t.ok) { voltar(c, f); return t; }
  for (const id of receber) {
    const d = darCopia(c, id, o.maxPorItem);
    if (!d.ok) { voltar(c, f); return d; }
    marcarEspera(c, id, o.esperaH, now);
  }
  c.fichas = fichasDe(c) - 1;
  anotar(r, op, 'tp', now);
  return { ok: true, repetida: false };
}

/** Quem propôs recebe os itens do outro lado (troca feita). */
export function receberTroca(c: Conta, op: string, itens: readonly string[], esperaH: number, now: number): { ok: true; repetida: boolean; moedas: number } | Falha {
  const r = recDe(c);
  const ja = opDe(r, op);
  if (ja) return ja.t === 'tv' ? { ok: true, repetida: true, moedas: 0 } : falha('operacao_encerrada');
  if (!itens.length || !itens.every((id) => !!skinPorId(id))) return falha('item_inexistente', 404);
  const moedas = entregarSempre(c, itens, 'troca:recebida', esperaH, now);
  anotar(r, op, 'tv', now);
  return { ok: true, repetida: false, moedas };
}

/** A troca não saiu (recusada, cancelada ou vencida): quem propôs recebe de volta os itens e a ficha. */
export function devolverTroca(c: Conta, op: string, itens: readonly string[], now: number): { ok: true; repetida: boolean; moedas: number } | Falha {
  const r = recDe(c);
  const ja = opDe(r, op);
  if (ja) return ja.t === 'td' ? { ok: true, repetida: true, moedas: 0 } : falha('operacao_encerrada');
  if (!itens.length || !itens.every((id) => !!skinPorId(id))) return falha('item_inexistente', 404);
  const moedas = entregarSempre(c, itens, 'troca:devolucao', 0, now);
  darFicha(c);
  anotar(r, op, 'td', now);
  return { ok: true, repetida: false, moedas };
}

/** Diz se um passo já foi feito; se não foi, fecha-o (um pedido atrasado com esse id passa a ser recusado). */
export function resolverTroca(c: Conta, op: string, now: number): TipoOpTroca {
  const r = recDe(c);
  const ja = opDe(r, op);
  if (ja) return ja.t;
  anotar(r, op, 'x', now);
  return 'x';
}

// ---------------------------------------------------------------- envio de moedas

/** Taxa de um envio: `taxaPct`% arredondado para cima, no mínimo 1 moeda (0 se a taxa estiver desligada). */
export const taxaEnvio = (valor: number, pct: number) => (pct > 0 ? Math.max(1, Math.ceil((valor * pct) / 100)) : 0);
/** Quanto chega a quem recebe. */
export const liquidoEnvio = (valor: number, pct: number) => valor - taxaEnvio(valor, pct);

/** Moedas recebidas por envio que ainda estão travadas. */
export const travadasDe = (c: Conta, now: number) => (c.trocas?.travas ?? []).filter((t) => t.ate > now).reduce((s, t) => s + t.v, 0);
/** Moedas que a conta pode enviar agora (ganhas e fora da trava). */
export const disponivelEnvio = (c: Conta, now: number) => Math.max(0, moedasGanhas(c) - travadasDe(c, now));

/** Quanto já foi enviado hoje e na semana, e recebido hoje (contadores de outro dia valem 0). */
export function contadoresEnvio(c: Conta, dia: string, semana: string) {
  const r = c.trocas;
  return {
    enviadoHoje: r?.envDia === dia ? (r.envDiaN ?? 0) : 0,
    enviadoSemana: r?.envSem === semana ? (r.envSemN ?? 0) : 0,
    recebidoHoje: r?.recDia === dia ? (r.recDiaN ?? 0) : 0,
  };
}

/** Quem envia: debita as moedas ganhas (o valor cheio; a taxa sai do que chega ao outro). */
export function debitarEnvio(
  c: Conta, op: string, valor: number, def: EnvioDef, o: { dia: string; semana: string; para: string }, now: number,
): { ok: true; repetida: boolean } | Falha {
  const r = recDe(c);
  const ja = opDe(r, op);
  if (ja) return ja.t === 'ed' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (r.bloqueado) return falha('envio_bloqueado', 403);
  if (!inteiro(valor, 1, 1_000_000)) return falha('quantia_invalida', 400);
  if (valor < def.minimo) return falha('valor_minimo', 400);
  const k = contadoresEnvio(c, o.dia, o.semana);
  if (k.enviadoHoje + valor > def.porDia) return falha('limite_envio_dia', 429);
  if (k.enviadoSemana + valor > def.porSemana) return falha('limite_envio_semana', 429);
  if (disponivelEnvio(c, now) < valor) {
    const codigo = moedasGanhas(c) >= valor ? 'moedas_travadas' : saldoDe(c) >= valor ? 'so_moedas_ganhas' : 'saldo_insuficiente';
    return falha(codigo, 402);
  }
  const d = debitarGanhas(c, valor, `envio:para:${o.para}`, now);
  if (!d.ok) return d;
  r.envDia = o.dia; r.envDiaN = k.enviadoHoje + valor;
  r.envSem = o.semana; r.envSemN = k.enviadoSemana + valor;
  anotar(r, op, 'ed', now);
  return { ok: true, repetida: false };
}

/** Quem recebe: credita o valor menos a taxa (moedas ganhas, travadas por `travaH` horas). */
export function creditarEnvio(
  c: Conta, op: string, liquido: number, def: EnvioDef, o: { dia: string; de: string; msg: FraseEnvio }, now: number,
): { ok: true; repetida: boolean } | Falha {
  const r = recDe(c);
  const ja = opDe(r, op);
  if (ja) return ja.t === 'ec' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (r.bloqueado) return falha('destino_indisponivel', 403);
  if (!inteiro(liquido, 1, 1_000_000)) return falha('quantia_invalida', 400);
  const recebido = r.recDia === o.dia ? (r.recDiaN ?? 0) : 0;
  if (recebido + liquido > def.recebeDia) return falha('limite_recebimento');
  const cr = creditar(c, liquido, `envio:de:${o.de}:${o.msg}`, now);
  if (!cr.ok) return cr;
  r.recDia = o.dia; r.recDiaN = recebido + liquido;
  if (def.travaH > 0) r.travas = [...(r.travas ?? []).filter((t) => t.ate > now), { v: liquido, ate: now + def.travaH * 3_600_000 }].slice(-100);
  anotar(r, op, 'ec', now);
  return { ok: true, repetida: false };
}

/** O envio não chegou: as moedas voltam para quem enviou e saem dos limites dele. */
export function estornarEnvio(c: Conta, op: string, valor: number, o: { dia: string; semana: string; para: string }, now: number): { ok: true; repetida: boolean } | Falha {
  const r = recDe(c);
  const ja = opDe(r, op);
  if (ja) return ja.t === 'ee' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (!inteiro(valor, 1, 1_000_000)) return falha('quantia_invalida', 400);
  const cr = creditar(c, valor, `envio:volta:${o.para}`, now);
  if (!cr.ok) return cr;
  if (r.envDia === o.dia) r.envDiaN = Math.max(0, (r.envDiaN ?? 0) - valor);
  if (r.envSem === o.semana) r.envSemN = Math.max(0, (r.envSemN ?? 0) - valor);
  anotar(r, op, 'ee', now);
  return { ok: true, repetida: false };
}

/** ADM: liga ou desliga as trocas e os envios desta conta. */
export function bloquearTrocas(c: Conta, bloquear: boolean) {
  const r = recDe(c);
  if (bloquear) r.bloqueado = true;
  else delete r.bloqueado;
}

// ---------------------------------------------------------------- configuração vinda do Worker

const requisitosOk = (o: Record<string, unknown>) =>
  inteiro(o.nivelMin, 0, 1000) && inteiro(o.diasMin, 0, 365) && inteiro(o.partidasMin, 0, 10_000) && typeof o.exigeEmail === 'boolean';

/** Lê a configuração das trocas que vem no corpo; qualquer coisa estranha = trocas fechadas. */
export function trocasDoCorpo(v: unknown): TrocasDef {
  const o = v as Record<string, unknown> | null;
  const ok = !!o && typeof o === 'object' && o.ativa === true && requisitosOk(o) && inteiro(o.amizadeDias, 0, 365) && inteiro(o.proporcao, 2, 10)
    && inteiro(o.maxItens, 1, 10) && inteiro(o.maxAbertas, 1, 20) && inteiro(o.duracaoH, 1, 168) && inteiro(o.esperaH, 0, 720);
  if (!ok) return { ...TROCAS_PADRAO, ativa: false };
  const x = o as unknown as TrocasDef;
  return {
    ativa: true, amizadeDias: x.amizadeDias, proporcao: x.proporcao, maxItens: x.maxItens, maxAbertas: x.maxAbertas, duracaoH: x.duracaoH, esperaH: x.esperaH,
    nivelMin: x.nivelMin, diasMin: x.diasMin, partidasMin: x.partidasMin, exigeEmail: x.exigeEmail,
  };
}

/** Lê a configuração do envio de moedas que vem no corpo; qualquer coisa estranha = envio fechado. */
export function envioDoCorpo(v: unknown): EnvioDef {
  const o = v as Record<string, unknown> | null;
  const ok = !!o && typeof o === 'object' && o.ativa === true && requisitosOk(o) && inteiro(o.minimo, 1, 100_000) && inteiro(o.porDia, 1, 1_000_000)
    && inteiro(o.porSemana, 1, 10_000_000) && inteiro(o.recebeDia, 1, 1_000_000) && inteiro(o.taxaPct, 0, 50) && inteiro(o.travaH, 0, 720);
  if (!ok) return { ...ENVIO_PADRAO, ativa: false };
  const x = o as unknown as EnvioDef;
  return {
    ativa: true, minimo: x.minimo, porDia: x.porDia, porSemana: x.porSemana, recebeDia: x.recebeDia, taxaPct: x.taxaPct, travaH: x.travaH,
    nivelMin: x.nivelMin, diasMin: x.diasMin, partidasMin: x.partidasMin, exigeEmail: x.exigeEmail,
  };
}

/** Amizade com `outro` (no perfil social desta conta) há pelo menos `dias` dias? */
export function motivoAmizade(amigos: readonly { id: string; desde: number }[] | undefined, outro: string, dias: number, now: number): string | null {
  const a = (amigos ?? []).find((x) => x.id === outro);
  if (!a) return 'nao_amigos';
  if (now - a.desde < dias * DIA_MS) return 'amizade_recente';
  return null;
}
