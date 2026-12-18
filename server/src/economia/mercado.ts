/**
 * Mercado entre jogadores (fase 3), lado da CONTA (PURO). O Durable Object `Mercado` guarda os anúncios e chama
 * a conta do vendedor e a do comprador com estas funções; cada uma roda sem `await` no meio e grava uma vez.
 *
 * Regras:
 * - O item anunciado sai da coleção do vendedor na hora (custódia) e volta se o anúncio for cancelado ou expirar.
 * - Só cópias livres vão ao mercado (nunca item preso à conta) e só moedas GANHAS compram ou pagam a taxa de anúncio.
 * - O vendedor recebe o preço menos a taxa (a taxa some do jogo). Item comprado espera `esperaH` horas para ser revendido.
 * - Pedido de compra: quem quer um item oferece Gold; o Gold sai da conta na hora (fica guardado) e volta se o pedido
 *   for cancelado ou vencer. Quem tem o item entrega uma cópia livre e recebe o preço menos a taxa, como numa venda.
 * - Cada passo tem um id de operação: repetir o mesmo passo não cobra nem entrega de novo, e `resolver` fecha um passo
 *   que não chegou (o DO usa isso para consertar uma venda que caiu no meio).
 */
import { creditar, debitar, pagasDe, saldoDe, type EcoCampos, type Falha } from './carteira';
import { moedasGanhas } from './baus';
import { darCopia, livresDe, MAX_COPIAS_ITEM, presoDe, temItem, tirarCopias, totalDe } from './copias';
import { MOEDAS_DESMANCHE } from './vitrine';
import { RARIDADES_SKIN, skinPorId, type RaridadeSkin } from './skins';

export interface FaixaPreco { min: number; max: number }
/** Quem pode usar o mercado, as trocas e o envio de moedas. Menor de 13 nunca usa. */
export interface Requisitos {
  ativa: boolean;
  nivelMin: number;
  diasMin: number;
  partidasMin: number;
  exigeEmail: boolean;
}
export interface MercadoDef extends Requisitos {
  /** % do preço que fica com o jogo na venda (some de circulação). */
  taxaPct: number;
  /** Moedas para anunciar (não volta se o anúncio expirar ou for cancelado). */
  taxaAnuncio: number;
  /** Horas que um anúncio fica no ar. */
  duracaoH: number;
  /** Anúncios no ar por vendedor. */
  maxAtivos: number;
  /** Compras por dia por jogador. */
  comprasDia: number;
  /** Horas até um item comprado poder ser anunciado de novo. */
  esperaH: number;
  /**
   * Preço de referência por raridade. Não limita mais o preço (o jogador escolhe qualquer valor de 1 a
   * PRECO_MAX_LEILAO); serve para sugerir um preço quando o item não tem média da semana e para os apps antigos.
   */
  faixas: Record<RaridadeSkin, FaixaPreco>;
}

/** Maior preço aceito no Leilão (limite técnico, bem acima de qualquer saldo). Abaixo disso o jogador escolhe livre. */
export const PRECO_MAX_LEILAO = 1_000_000;

/** Preço que o Leilão aceita num anúncio ou pedido: Gold inteiro, de 1 a PRECO_MAX_LEILAO. */
export const precoLeilaoValido = (p: unknown): p is number => typeof p === 'number' && Number.isInteger(p) && p >= 1 && p <= PRECO_MAX_LEILAO;

export const MERCADO_PADRAO: MercadoDef = {
  ativa: true,
  taxaPct: 10,
  taxaAnuncio: 5,
  duracaoH: 48,
  maxAtivos: 5,
  comprasDia: 10,
  esperaH: 72,
  faixas: { comum: { min: 50, max: 300 }, raro: { min: 150, max: 900 }, epico: { min: 400, max: 2400 }, mitico: { min: 1000, max: 6000 }, lendario: { min: 2500, max: 15000 } },
  nivelMin: 3,
  diasMin: 0,
  partidasMin: 3,
  exigeEmail: true,
};

/** res/pag/rec/dev: anúncio. gua/ent/col/reb: pedido de compra (guardar o Gold, entregar, receber o item, reembolsar). */
export type TipoOp = 'res' | 'pag' | 'rec' | 'dev' | 'gua' | 'ent' | 'col' | 'reb' | 'x';
export interface OpMercado { id: string; t: TipoOp; em: number }
export interface MercadoRec { ops: OpMercado[]; espera?: { item: string; ate: number }[]; dia?: string; compras?: number }

export const MAX_OPS = 300;
export const OP_RE = /^[rpvdgecb]:[a-z0-9]{6,32}(:\d{1,4})?$/;

const falha = (codigo: string, status = 409): Falha => ({ ok: false, codigo, status });
const inteiro = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** Valor que o vendedor recebe por uma venda de `preco`. */
export const liquidoDe = (preco: number, taxaPct: number) => preco - Math.ceil((preco * taxaPct) / 100);

function recDe(c: EcoCampos & { mercado?: MercadoRec }): MercadoRec {
  const m = c.mercado;
  if (!m || !Array.isArray(m.ops)) c.mercado = { ops: [], ...(Array.isArray(m?.espera) ? { espera: m!.espera } : {}) };
  return c.mercado!;
}

function anotar(m: MercadoRec, id: string, t: TipoOp, now: number) {
  m.ops = [{ id, t, em: now }, ...m.ops.filter((o) => o.id !== id)].slice(0, MAX_OPS);
}

const opDe = (m: MercadoRec, id: string) => m.ops.find((o) => o.id === id);

/** Cópias de `item` que ainda esperam para poder ser revendidas. */
export function emEspera(c: EcoCampos & { mercado?: MercadoRec }, item: string, now: number): number {
  return (c.mercado?.espera ?? []).filter((e) => e.item === item && e.ate > now).length;
}

/** Marca uma cópia recém-recebida (compra no mercado ou troca) para só sair da conta depois de `horas`. */
export function marcarEspera(c: EcoCampos & { mercado?: MercadoRec }, item: string, horas: number, now: number) {
  if (horas <= 0) return;
  const m = recDe(c);
  m.espera = [...(m.espera ?? []).filter((e) => e.ate > now), { item, ate: now + horas * 3_600_000 }].slice(-200);
}

/** Cópias que podem ir ao mercado agora (livres e fora da espera). */
export const vendiveisDe = (c: EcoCampos & { mercado?: MercadoRec }, item: string, now: number) => Math.max(0, livresDe(c, item) - emEspera(c, item, now));

/** Débito só das moedas ganhas (as compradas na Play não entram no mercado). */
export function debitarGanhas(c: EcoCampos, n: number, motivo: string, now: number): { ok: true } | Falha {
  if (n <= 0) return { ok: true };
  if (moedasGanhas(c) < n) return falha(saldoDe(c) >= n ? 'so_moedas_ganhas' : 'saldo_insuficiente', 402);
  const pagas = pagasDe(c);
  const r = debitar(c, n, motivo, now);
  if (!r.ok) return r;
  c.moedasPagas = pagas;
  return { ok: true };
}

export interface Perfil { suspenso: boolean; maior13: boolean | null; temEmail: boolean; nivel: number; criadoEm: number; partidas: number }

/** null = pode usar; senão, o código do motivo. `fechado` = código quando a função está desligada no ADM. */
export function motivoInelegivel(p: Perfil, def: Requisitos, now: number, fechado = 'mercado_fechado'): string | null {
  if (!def.ativa) return fechado;
  if (p.suspenso) return 'conta_suspensa';
  if (p.maior13 !== true) return p.maior13 === false ? 'menor_de_13' : 'idade_nao_informada';
  if (def.exigeEmail && !p.temEmail) return 'sem_email';
  if (p.nivel < def.nivelMin) return 'nivel_baixo';
  if (now - p.criadoEm < def.diasMin * 86_400_000) return 'conta_nova';
  if (p.partidas < def.partidasMin) return 'poucas_partidas';
  return null;
}

/** Tira uma cópia do item para o anúncio e cobra a taxa de anúncio. */
export function reservar(c: EcoCampos & { mercado?: MercadoRec }, op: string, itemId: string, taxa: number, now: number): { ok: true; repetida: boolean } | Falha {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t === 'res' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (!skinPorId(itemId)) return falha('item_inexistente', 404);
  if (!inteiro(taxa, 0, 1_000_000)) return falha('quantia_invalida', 400);
  if (totalDe(c, itemId) === 0) return falha('nao_tem');
  if (livresDe(c, itemId) < 1) return falha(presoDe(c, itemId) ? 'item_preso' : 'nao_tem');
  if (vendiveisDe(c, itemId, now) < 1) return falha('item_em_espera');
  if (taxa > 0 && moedasGanhas(c) < taxa) return falha(saldoDe(c) >= taxa ? 'so_moedas_ganhas' : 'saldo_insuficiente', 402);
  const antes = { inventario: c.inventario, copias: c.copias };
  const t = tirarCopias(c, itemId, 1);
  if (!t.ok) return t;
  const d = debitarGanhas(c, taxa, `mercado:anuncio:${itemId}`, now);
  if (!d.ok) { c.inventario = antes.inventario; c.copias = antes.copias; if (!c.copias) delete c.copias; return d; }
  anotar(m, op, 'res', now);
  return { ok: true, repetida: false };
}

/** Compra: debita as moedas ganhas do comprador e entrega a cópia. */
export function pagar(
  c: EcoCampos & { mercado?: MercadoRec }, op: string, itemId: string, preco: number,
  o: { comprasDia: number; esperaH: number; maxPorItem: number; dia: string }, now: number,
): { ok: true; repetida: boolean } | Falha {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t === 'pag' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (!skinPorId(itemId)) return falha('item_inexistente', 404);
  if (!inteiro(preco, 1, PRECO_MAX_LEILAO)) return falha('quantia_invalida', 400);
  if (m.dia !== o.dia) { m.dia = o.dia; m.compras = 0; }
  if ((m.compras ?? 0) >= o.comprasDia) return falha('limite_compras', 429);
  if (temItem(c, itemId) && o.maxPorItem <= 0) return falha('ja_tem');
  if (moedasGanhas(c) < preco) return falha(saldoDe(c) >= preco ? 'so_moedas_ganhas' : 'saldo_insuficiente', 402);
  const antes = { inventario: c.inventario, copias: c.copias };
  const d = darCopia(c, itemId, o.maxPorItem);
  if (!d.ok) return d;
  const r = debitarGanhas(c, preco, `mercado:compra:${itemId}`, now);
  if (!r.ok) { c.inventario = antes.inventario; c.copias = antes.copias; if (!c.copias) delete c.copias; return r; }
  m.compras = (m.compras ?? 0) + 1;
  marcarEspera(c, itemId, o.esperaH, now);
  anotar(m, op, 'pag', now);
  return { ok: true, repetida: false };
}

/** O vendedor recebe o valor líquido da venda (moedas ganhas). */
export function receber(c: EcoCampos & { mercado?: MercadoRec }, op: string, valor: number, itemId: string, now: number): { ok: true; repetida: boolean } | Falha {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t === 'rec' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (!inteiro(valor, 0, 1_000_000)) return falha('quantia_invalida', 400);
  if (valor > 0) {
    const r = creditar(c, valor, `mercado:venda:${itemId}`, now);
    if (!r.ok) return r;
  }
  anotar(m, op, 'rec', now);
  return { ok: true, repetida: false };
}

/** Devolve a cópia de um anúncio cancelado ou expirado. Sem espaço na coleção, vira o valor do desmanche. */
export function devolver(c: EcoCampos & { mercado?: MercadoRec }, op: string, itemId: string, now: number): { ok: true; repetida: boolean; moedas: number } | Falha {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t === 'dev' ? { ok: true, repetida: true, moedas: 0 } : falha('operacao_encerrada');
  const s = skinPorId(itemId);
  if (!s) return falha('item_inexistente', 404);
  let moedas = 0;
  if (!darCopia(c, itemId, MAX_COPIAS_ITEM).ok) {
    moedas = MOEDAS_DESMANCHE[s.r];
    const r = creditar(c, moedas, `mercado:devolucao:${itemId}`, now);
    if (!r.ok) return r;
  }
  anotar(m, op, 'dev', now);
  return { ok: true, repetida: false, moedas };
}

/** Pedido de compra: guarda o Gold da oferta (e cobra a taxa de pedido) na conta de quem pede. Conta como compra do dia. */
export function guardarOferta(
  c: EcoCampos & { mercado?: MercadoRec }, op: string, itemId: string, preco: number, taxa: number,
  o: { comprasDia: number; maxPorItem: number; dia: string }, now: number,
): { ok: true; repetida: boolean } | Falha {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t === 'gua' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (!skinPorId(itemId)) return falha('item_inexistente', 404);
  if (!inteiro(preco, 1, PRECO_MAX_LEILAO) || !inteiro(taxa, 0, 1_000_000)) return falha('quantia_invalida', 400);
  if (m.dia !== o.dia) { m.dia = o.dia; m.compras = 0; }
  if ((m.compras ?? 0) >= o.comprasDia) return falha('limite_compras', 429);
  if (totalDe(c, itemId) >= 1 + Math.max(0, o.maxPorItem)) return falha('ja_tem'); // não cabe mais uma cópia
  const total = preco + taxa;
  if (moedasGanhas(c) < total) return falha(saldoDe(c) >= total ? 'so_moedas_ganhas' : 'saldo_insuficiente', 402);
  const t = debitarGanhas(c, taxa, `mercado:pedidotaxa:${itemId}`, now);
  if (!t.ok) return t;
  const d = debitarGanhas(c, preco, `mercado:pedido:${itemId}`, now);
  if (!d.ok) return d; // não acontece: o total foi conferido acima
  m.compras = (m.compras ?? 0) + 1;
  anotar(m, op, 'gua', now);
  return { ok: true, repetida: false };
}

/**
 * Lance num leilão: guarda o Gold do lance na conta de quem dá o lance (volta se alguém cobrir ou o leilão for
 * cancelado). Não conta como compra do dia; só confere se ainda cabe mais uma cópia do item.
 */
export function guardarLance(
  c: EcoCampos & { mercado?: MercadoRec }, op: string, itemId: string, valor: number, o: { maxPorItem: number }, now: number,
): { ok: true; repetida: boolean } | Falha {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t === 'gua' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (!skinPorId(itemId)) return falha('item_inexistente', 404);
  if (!inteiro(valor, 1, PRECO_MAX_LEILAO)) return falha('quantia_invalida', 400);
  if (totalDe(c, itemId) >= 1 + Math.max(0, o.maxPorItem)) return falha('ja_tem');
  const d = debitarGanhas(c, valor, `mercado:lance:${itemId}`, now);
  if (!d.ok) return d;
  anotar(m, op, 'gua', now);
  return { ok: true, repetida: false };
}

/** Quem atende um pedido: tira uma cópia livre do item e recebe o valor líquido, no mesmo passo. */
export function entregar(c: EcoCampos & { mercado?: MercadoRec }, op: string, itemId: string, valor: number, now: number): { ok: true; repetida: boolean } | Falha {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t === 'ent' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (!skinPorId(itemId)) return falha('item_inexistente', 404);
  if (!inteiro(valor, 0, 1_000_000)) return falha('quantia_invalida', 400);
  if (totalDe(c, itemId) === 0) return falha('nao_tem');
  if (livresDe(c, itemId) < 1) return falha(presoDe(c, itemId) ? 'item_preso' : 'nao_tem');
  if (vendiveisDe(c, itemId, now) < 1) return falha('item_em_espera');
  const antes = { inventario: c.inventario, copias: c.copias };
  const t = tirarCopias(c, itemId, 1);
  if (!t.ok) return t;
  if (valor > 0) {
    const r = creditar(c, valor, `mercado:venda:${itemId}`, now);
    if (!r.ok) { c.inventario = antes.inventario; c.copias = antes.copias; if (!c.copias) delete c.copias; return r; }
  }
  anotar(m, op, 'ent', now);
  return { ok: true, repetida: false };
}

/** Quem pediu recebe a cópia entregue (com a espera de revenda). Sem espaço na coleção, vira o valor do desmanche. */
export function receberPedido(c: EcoCampos & { mercado?: MercadoRec }, op: string, itemId: string, esperaH: number, now: number): { ok: true; repetida: boolean; moedas: number } | Falha {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t === 'col' ? { ok: true, repetida: true, moedas: 0 } : falha('operacao_encerrada');
  const s = skinPorId(itemId);
  if (!s) return falha('item_inexistente', 404);
  if (!inteiro(esperaH, 0, 720)) return falha('quantia_invalida', 400);
  let moedas = 0;
  if (darCopia(c, itemId, MAX_COPIAS_ITEM).ok) marcarEspera(c, itemId, esperaH, now);
  else {
    moedas = MOEDAS_DESMANCHE[s.r];
    const r = creditar(c, moedas, `mercado:devolucao:${itemId}`, now);
    if (!r.ok) return r;
  }
  anotar(m, op, 'col', now);
  return { ok: true, repetida: false, moedas };
}

/** Pedido cancelado ou vencido: o Gold guardado volta (a taxa de pedido não volta). */
export function reembolsar(c: EcoCampos & { mercado?: MercadoRec }, op: string, valor: number, itemId: string, now: number): { ok: true; repetida: boolean } | Falha {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t === 'reb' ? { ok: true, repetida: true } : falha('operacao_encerrada');
  if (!inteiro(valor, 0, 1_000_000)) return falha('quantia_invalida', 400);
  if (valor > 0) {
    const r = creditar(c, valor, `mercado:reembolso:${itemId}`, now);
    if (!r.ok) return r;
  }
  anotar(m, op, 'reb', now);
  return { ok: true, repetida: false };
}

/** Diz se um passo já foi feito; se não foi, fecha-o (um pedido atrasado com esse id passa a ser recusado). */
export function resolver(c: EcoCampos & { mercado?: MercadoRec }, op: string, now: number): TipoOp {
  const m = recDe(c);
  const ja = opDe(m, op);
  if (ja) return ja.t;
  anotar(m, op, 'x', now);
  return 'x';
}

/** Lê a configuração que vem no corpo; qualquer coisa estranha = mercado fechado. */
export function mercadoDoCorpo(v: unknown): MercadoDef {
  const o = v as MercadoDef | null;
  const ok = !!o && typeof o === 'object' && o.ativa === true && inteiro(o.taxaPct, 0, 50) && inteiro(o.taxaAnuncio, 0, 1000)
    && inteiro(o.duracaoH, 1, 168) && inteiro(o.maxAtivos, 1, 50) && inteiro(o.comprasDia, 1, 100) && inteiro(o.esperaH, 0, 720)
    && inteiro(o.nivelMin, 0, 1000) && inteiro(o.diasMin, 0, 365) && inteiro(o.partidasMin, 0, 10_000) && typeof o.exigeEmail === 'boolean'
    && !!o.faixas && typeof o.faixas === 'object' && RARIDADES_SKIN.every((r) => inteiro(o.faixas[r]?.min, 1, 1_000_000) && inteiro(o.faixas[r]?.max, o.faixas[r].min, 1_000_000));
  if (!ok) return { ...structuredClone(MERCADO_PADRAO), ativa: false };
  const { taxaPct, taxaAnuncio, duracaoH, maxAtivos, comprasDia, esperaH, nivelMin, diasMin, partidasMin, exigeEmail } = o!;
  const faixas = Object.fromEntries(RARIDADES_SKIN.map((r) => [r, { min: o!.faixas[r].min, max: o!.faixas[r].max }])) as MercadoDef['faixas'];
  return { ativa: true, taxaPct, taxaAnuncio, duracaoH, maxAtivos, comprasDia, esperaH, faixas, nivelMin, diasMin, partidasMin, exigeEmail };
}

