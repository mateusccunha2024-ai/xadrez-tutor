/**
 * Operações PURAS sobre os campos de economia de uma conta (moedas, inventário, XP, missões, permissões).
 * O Durable Object `Conta` chama estas funções e grava o resultado de uma vez: como o DO é serial e as funções não
 * têm `await`, cada operação é atômica (nunca saldo negativo, nunca compra em dobro, nunca resgate em dobro).
 */
import { contarDiario, contarVitoriaBau, darGratis, darPremio, type BausRec } from './baus';
import type { CurvaNivel, LimiteEvento, MissaoDef, TipoEvento } from './catalogo';
import type { BotsRec } from './bots';
import type { MercadoRec } from './mercado';
import type { TrocasRec } from './trocas';
import { ganharXp, type BauNivelLog, type PasseRec } from './passe';

export interface Permissoes {
  ilimitado?: boolean;
  /** Premium manual até esta data (ms). null/ausente = sem premium manual. */
  premiumAte?: number | null;
  [flag: string]: boolean | number | null | undefined;
}
export interface MissaoEstado { id: string; progresso: number; resgatada: boolean }
export interface MissoesRec {
  dia: string;
  semana: string;
  diarias: MissaoEstado[];
  semanais: MissaoEstado[];
  /** Quanto cada tipo de evento já subiu hoje (limite diário contra trapaça). */
  eventosDia: Partial<Record<TipoEvento, number>>;
  /** Quando foi o último evento de cada tipo (ms), para o intervalo mínimo. */
  ultimoEvento?: Partial<Record<TipoEvento, number>>;
  /** Moedas de missões já pagas hoje (teto diário). */
  moedasDia?: number;
}
export interface MovMoeda { em: number; delta: number; motivo: string; saldo: number }

export interface EcoCampos {
  moedas?: number;
  inventario?: string[];
  permissoes?: Permissoes;
  xp?: number;
  missoes?: MissoesRec;
  historicoMoedas?: MovMoeda[];
  /** Hash (32 hex) dos purchaseTokens de moedas já creditados; os mais recentes (a trava global fica em contador). */
  compras?: string[];
  /** Compras já estornadas (não descontar duas vezes). */
  estornos?: string[];
  /** Partida/vitória contadas pelo servidor no fim de partida online; entram nas missões na próxima leitura. */
  pendentes?: { partida?: number; vitoria?: number };
  /** Dia (Brasília, AAAA-MM-DD) em que o baú diário foi aberto pela última vez. */
  bauDia?: string;
  /** Baús de skins (estoque, garantia e registro). */
  baus?: BausRec;
  /** Parte de `moedas` que veio de compra na Play (não abre baú). */
  moedasPagas?: number;
  /** Itens presos à conta (comprados com moedas da Play ou ganhos de presente na vitrine): não desmancham nem vão para troca. */
  vinculados?: string[];
  /** Cópias EXTRAS de cada item da coleção (além da que está em `inventario`); só as de baú. Ver economia/copias.ts. */
  copias?: Record<string, number>;
  /** Vitórias contra bot pagas hoje (teto, intervalo e baú por faixa). Ver economia/bots.ts. */
  bots?: BotsRec;
  /** Mercado entre jogadores: passos já feitos (idempotência), espera para revender e compras do dia. Ver economia/mercado.ts. */
  mercado?: MercadoRec;
  /** Fichas de troca: ganhas só jogando (missão semanal, Liga, Baú Real); cada troca direta gasta 1 de cada lado. */
  fichas?: number;
  /** Trocas diretas e envio de moedas: passos já feitos, contadores do dia/semana e moedas recebidas travadas. Ver economia/trocas.ts. */
  trocas?: TrocasRec;
  /** Coleções com bônus: quantos marcos de cada coleção já foram resgatados. Ver economia/conjuntos.ts. */
  conjuntos?: Record<string, number>;
  /** Trilha da semana (passe gratuito). Ver economia/passe.ts. */
  passe?: PasseRec;
  /** Maior nível que já deu baú (contas antigas começam do nível que tinham: sem baús retroativos). */
  nivelPremiado?: number;
  /** Últimos baús ganhos por subir de nível. */
  bausNivel?: BauNivelLog[];
  /** XP de partidas já dado hoje (teto diário). */
  xpPartidas?: { dia: string; xp: number };
}

export const MAX_HISTORICO_MOEDAS = 50;
export const MAX_COMPRAS = 300;
export const MAX_INVENTARIO = 500;
export const MAX_MOEDAS = 100_000_000;

export type Falha = { ok: false; codigo: string; status: number };
const falha = (codigo: string, status = 409): Falha => ({ ok: false, codigo, status });

export const saldoDe = (c: EcoCampos) => c.moedas ?? 0;

/** Teto de fichas de troca guardadas. */
export const MAX_FICHAS = 20;
export const fichasDe = (c: EcoCampos) => (Number.isInteger(c.fichas) && c.fichas! > 0 ? Math.min(MAX_FICHAS, c.fichas!) : 0);
/** Dá fichas de troca (até o teto). */
export function darFicha(c: EcoCampos, n = 1) {
  c.fichas = Math.min(MAX_FICHAS, fichasDe(c) + n);
}
/** Moedas compradas ainda no saldo. Conta antiga com compra e sem o campo: tudo conta como comprado. */
export const pagasDe = (c: EcoCampos) => Math.min(saldoDe(c), c.moedasPagas ?? (c.compras?.length ? saldoDe(c) : 0));
const fixarPagas = (c: EcoCampos) => { if (c.moedasPagas === undefined && c.compras?.length) c.moedasPagas = saldoDe(c); };
const motivoLimpo = (m: string) => m.replace(/\s+/g, ' ').trim().slice(0, 200);

function registrar(c: EcoCampos, delta: number, motivo: string, now: number) {
  c.historicoMoedas = [{ em: now, delta, motivo: motivoLimpo(motivo), saldo: saldoDe(c) }, ...(c.historicoMoedas ?? [])].slice(0, MAX_HISTORICO_MOEDAS);
}

export function creditar(c: EcoCampos, n: number, motivo: string, now: number): { ok: true; saldo: number } | Falha {
  if (!Number.isInteger(n) || n <= 0 || n > MAX_MOEDAS) return falha('quantia_invalida', 400);
  fixarPagas(c);
  c.moedas = Math.min(MAX_MOEDAS, saldoDe(c) + n);
  registrar(c, n, motivo, now);
  return { ok: true, saldo: c.moedas };
}

/** Débito atômico: sem saldo, não muda nada. */
export function debitar(c: EcoCampos, n: number, motivo: string, now: number): { ok: true; saldo: number } | Falha {
  if (!Number.isInteger(n) || n <= 0 || n > MAX_MOEDAS) return falha('quantia_invalida', 400);
  if (saldoDe(c) < n) return falha('saldo_insuficiente', 402);
  fixarPagas(c);
  if (c.moedasPagas) c.moedasPagas = Math.max(0, c.moedasPagas - n); // gasta primeiro as compradas: as ganhas ficam para os baús
  c.moedas = saldoDe(c) - n;
  registrar(c, -n, motivo, now);
  return { ok: true, saldo: c.moedas };
}

/** Ajuste do ADM (±). Negativo que passaria de zero é recusado (saldo nunca fica negativo). */
export function ajustar(c: EcoCampos, delta: number, motivo: string, now: number) {
  return delta >= 0 ? creditar(c, delta, motivo, now) : debitar(c, -delta, motivo, now);
}

/** Compra de item: debita e entrega numa operação só. Item que já é da conta não cobra de novo. */
export function comprarItem(c: EcoCampos, itemId: string, preco: number, now: number): { ok: true; saldo: number; jaTinha: boolean } | Falha {
  const inv = c.inventario ?? [];
  if (inv.includes(itemId)) return { ok: true, saldo: saldoDe(c), jaTinha: true };
  if (inv.length >= MAX_INVENTARIO) return falha('inventario_cheio', 409);
  if (preco > 0) {
    const d = debitar(c, preco, `loja:${itemId}`, now);
    if (!d.ok) return d;
  }
  c.inventario = [...inv, itemId];
  return { ok: true, saldo: saldoDe(c), jaTinha: false };
}

/** Ajuste do ADM. Item dado pelo ADM fica preso à conta; item tirado leva junto as cópias extras e a trava. */
export function inventarioAjustar(c: EcoCampos, itemId: string, dar: boolean): string[] {
  const tinha = (c.inventario ?? []).includes(itemId);
  const l = (c.inventario ?? []).filter((x) => x !== itemId);
  c.inventario = dar ? [...l, itemId].slice(-MAX_INVENTARIO) : l;
  if (!dar) {
    if (c.copias) { const m = { ...c.copias }; delete m[itemId]; if (Object.keys(m).length) c.copias = m; else delete c.copias; }
    if (c.vinculados?.includes(itemId)) { c.vinculados = c.vinculados.filter((x) => x !== itemId); if (!c.vinculados.length) delete c.vinculados; }
  } else if (!tinha) {
    c.vinculados = [...(c.vinculados ?? []).filter((x) => x !== itemId), itemId].slice(-MAX_INVENTARIO);
  }
  return c.inventario;
}

export function somarXp(c: EcoCampos, n: number): { ok: true; xp: number } | Falha {
  if (!Number.isInteger(n) || Math.abs(n) > 10_000_000) return falha('quantia_invalida', 400);
  c.xp = Math.max(0, (c.xp ?? 0) + n);
  return { ok: true, xp: c.xp };
}

// ---------------------------------------------------------------- permissões

export const FLAG_RE = /^[a-zA-Z][a-zA-Z0-9_]{0,29}$/;
/** Junta um pedido de alteração de permissões (do ADM) às atuais. Devolve null se o pedido for inválido. */
export function mesclarPermissoes(atual: Permissoes | undefined, pedido: unknown): Permissoes | null {
  if (!pedido || typeof pedido !== 'object' || Array.isArray(pedido)) return null;
  const out: Permissoes = { ...(atual ?? {}) };
  for (const [k, v] of Object.entries(pedido as Record<string, unknown>)) {
    if (!FLAG_RE.test(k)) return null;
    if (k === 'premiumAte') {
      if (v === null) delete out.premiumAte;
      else if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out.premiumAte = Math.floor(v);
      else return null;
    } else if (typeof v === 'boolean') {
      if (v) out[k] = true;
      else delete out[k];
    } else return null;
  }
  return out;
}

export interface PermissoesEfetivas { ilimitado: boolean; premium: boolean; premiumAte: number | null; flags: string[] }
/** O que vale AGORA: `premiumAte` no futuro = premium; `ilimitado` = sem cota nem limites do plano grátis. */
export function permissoesEfetivas(p: Permissoes | undefined, now: number): PermissoesEfetivas {
  const ate = typeof p?.premiumAte === 'number' ? p.premiumAte : null;
  return {
    ilimitado: p?.ilimitado === true,
    premium: ate !== null && ate > now,
    premiumAte: ate !== null && ate > now ? ate : null,
    flags: Object.entries(p ?? {}).filter(([k, v]) => k !== 'ilimitado' && v === true).map(([k]) => k).sort(),
  };
}

// ---------------------------------------------------------------- missões

export interface MissoesDoDia { diarias: MissaoDef[]; semanais: MissaoDef[] }
export interface MissaoView {
  id: string; texto: string; evento: TipoEvento; meta: number; progresso: number; resgatada: boolean; pronta: boolean;
  recompensa: { moedas: number; xp: number };
}

/** Atualiza o estado ao virar o dia/semana e garante uma entrada para cada missão de hoje. */
export function rolarMissoes(c: EcoCampos, defs: MissoesDoDia, dia: string, semana: string): MissoesRec {
  const m: MissoesRec = c.missoes ?? { dia, semana, diarias: [], semanais: [], eventosDia: {} };
  if (m.dia !== dia) {
    m.dia = dia;
    m.diarias = [];
    m.eventosDia = {};
    m.ultimoEvento = {};
    m.moedasDia = 0;
  }
  if (m.semana !== semana) {
    m.semana = semana;
    m.semanais = [];
  }
  for (const [lista, ds] of [[m.diarias, defs.diarias], [m.semanais, defs.semanais]] as const) {
    for (const d of ds) if (!lista.some((x) => x.id === d.id)) lista.push({ id: d.id, progresso: 0, resgatada: false });
  }
  c.missoes = m;
  return m;
}

function achar(m: MissoesRec, defs: MissoesDoDia, id: string): { def: MissaoDef; est: MissaoEstado } | null {
  for (const [lista, ds] of [[m.diarias, defs.diarias], [m.semanais, defs.semanais]] as const) {
    const def = ds.find((d) => d.id === id);
    const est = lista.find((x) => x.id === id);
    if (def && est) return { def, est };
  }
  return null;
}

export function visaoMissoes(m: MissoesRec, defs: MissoesDoDia): { diarias: MissaoView[]; semanais: MissaoView[] } {
  const ver = (lista: MissaoEstado[], ds: MissaoDef[]): MissaoView[] => ds.map((d) => {
    const e = lista.find((x) => x.id === d.id) ?? { progresso: 0, resgatada: false };
    const progresso = Math.min(d.meta, e.progresso);
    return { id: d.id, texto: d.texto, evento: d.evento, meta: d.meta, progresso, resgatada: e.resgatada, pronta: progresso >= d.meta && !e.resgatada, recompensa: { moedas: d.moedas, xp: d.xp } };
  });
  return { diarias: ver(m.diarias, defs.diarias), semanais: ver(m.semanais, defs.semanais) };
}

function somar(m: MissoesRec, defs: MissoesDoDia, tipo: TipoEvento, aplicado: number) {
  m.eventosDia[tipo] = (m.eventosDia[tipo] ?? 0) + aplicado;
  for (const [lista, ds] of [[m.diarias, defs.diarias], [m.semanais, defs.semanais]] as const) {
    for (const d of ds) {
      if (d.evento !== tipo) continue;
      const e = lista.find((x) => x.id === d.id);
      if (e && !e.resgatada) e.progresso = Math.min(d.meta, e.progresso + aplicado);
    }
  }
}

/**
 * Sobe o progresso das missões de hoje que usam este tipo de evento. O servidor limita: `n` por chamada, o total do dia
 * por tipo e o intervalo mínimo entre eventos do mesmo tipo (o app só informa o que aconteceu; ninguém sobe 1000 lições de uma vez).
 */
export function aplicarProgresso(
  c: EcoCampos, tipo: TipoEvento, n: number, defs: MissoesDoDia, limites: LimiteEvento, dia: string, semana: string, now = 0,
): { ok: true; aplicado: number; limiteDia: boolean } | Falha {
  if (!Number.isInteger(n) || n < 1 || n > limites.porChamada) return falha('n_invalido', 400);
  const m = rolarMissoes(c, defs, dia, semana);
  const ult = m.ultimoEvento?.[tipo];
  if (limites.intervaloSeg && ult !== undefined && now - ult < limites.intervaloSeg * 1000) return falha('muito_rapido', 429);
  const usado = m.eventosDia[tipo] ?? 0;
  const aplicado = Math.max(0, Math.min(n, limites.porDia - usado));
  if (aplicado === 0) return { ok: true, aplicado: 0, limiteDia: true };
  m.ultimoEvento = { ...m.ultimoEvento, [tipo]: now };
  somar(m, defs, tipo, aplicado);
  if (tipo === 'botv') contarVitoriaBau(c, aplicado, dia);
  return { ok: true, aplicado, limiteDia: false };
}

/** Conta partida (e vitória) de uma partida online terminada, vista pelo servidor. Idempotência: quem chama garante (1 vez por jogo). */
export function contarPartida(c: EcoCampos, vitoria: boolean) {
  const p = c.pendentes ?? {};
  p.partida = (p.partida ?? 0) + 1;
  if (vitoria) p.vitoria = (p.vitoria ?? 0) + 1;
  c.pendentes = p;
}

/** Passa as partidas/vitórias contadas pelo servidor para as missões de hoje, respeitando o teto diário do tipo. */
export function absorverPendentes(c: EcoCampos, defs: MissoesDoDia, limites: Record<string, LimiteEvento>, dia: string, semana: string) {
  const m = rolarMissoes(c, defs, dia, semana);
  const p = c.pendentes;
  if (p) {
    for (const tipo of ['partida', 'vitoria'] as const) {
      const n = p[tipo] ?? 0;
      const lim = limites[tipo]?.porDia ?? 0;
      const aplicado = Math.max(0, Math.min(n, lim - (m.eventosDia[tipo] ?? 0)));
      if (aplicado > 0) {
        somar(m, defs, tipo, aplicado);
        if (tipo === 'vitoria') contarVitoriaBau(c, aplicado, dia);
      }
    }
    delete c.pendentes;
  }
  return m;
}

/** Resgata uma missão pronta (uma vez só): moedas × multiplicador do evento + XP. */
export function resgatarMissao(
  c: EcoCampos, id: string, defs: MissoesDoDia, mult: number, dia: string, semana: string, now: number, teto = Infinity, curva?: CurvaNivel,
): { ok: true; moedas: number; xp: number; saldo: number; xpTotal: number; limitado: boolean; bausNivel: BauNivelLog[] } | Falha {
  const m = rolarMissoes(c, defs, dia, semana);
  const a = achar(m, defs, id);
  if (!a) return falha('missao_inexistente', 404);
  if (a.est.resgatada) return falha('ja_resgatada', 409);
  if (a.est.progresso < a.def.meta) return falha('missao_incompleta', 409);
  const devido = Math.floor(a.def.moedas * Math.max(1, mult));
  const moedas = Math.max(0, Math.min(devido, teto - (m.moedasDia ?? 0))); // teto diário de moedas de missões
  m.moedasDia = (m.moedasDia ?? 0) + moedas;
  a.est.resgatada = true;
  if (moedas > 0) creditar(c, moedas, `missao:${id}`, now);
  // baú: cada missão da semana dá um Real; completar todas as do dia dá um de Madeira
  if (defs.semanais.some((d) => d.id === id)) { darPremio(c, 'real'); darFicha(c); } // missão da semana também dá 1 ficha de troca
  else if (defs.diarias.every((d) => m.diarias.find((x) => x.id === d.id)?.resgatada)) darGratis(c, dia);
  const x = ganharXp(c, a.def.xp, now, curva); // nível (com baús de nível) e trilha da semana
  return { ok: true, moedas, xp: a.def.xp, saldo: saldoDe(c), xpTotal: x.xpTotal, limitado: moedas < devido, bausNivel: x.bausNivel };
}

// ---------------------------------------------------------------- compra de moedas (Play)

/** Credita um pacote de moedas uma vez só por purchaseToken (`hash` = parte do SHA-256 do token). */
export function creditarCompra(c: EcoCampos, hash: string, qtd: number, productId: string, now: number): { ok: true; creditado: boolean; saldo: number } | Falha {
  if ((c.compras ?? []).includes(hash)) return { ok: true, creditado: false, saldo: saldoDe(c) };
  const r = creditar(c, qtd, `compra:${productId}`, now);
  if (!r.ok) return r;
  c.moedasPagas = (c.moedasPagas ?? 0) + qtd;
  c.compras = [hash, ...(c.compras ?? [])].slice(0, MAX_COMPRAS);
  return { ok: true, creditado: true, saldo: r.saldo };
}

/** Estorno da Play: tira do saldo as moedas daquela compra (no máximo o saldo), uma vez só. */
export function estornarCompra(c: EcoCampos, hash: string, qtd: number, now: number): { estornado: boolean; saldo: number } {
  if (!(c.compras ?? []).includes(hash) || (c.estornos ?? []).includes(hash) || !Number.isInteger(qtd) || qtd <= 0) return { estornado: false, saldo: saldoDe(c) };
  const tirar = Math.min(qtd, saldoDe(c));
  if (tirar > 0) debitar(c, tirar, 'estorno:play', now);
  c.estornos = [hash, ...(c.estornos ?? [])].slice(0, MAX_COMPRAS);
  return { estornado: true, saldo: saldoDe(c) };
}

// ---------------------------------------------------------------- baú diário grátis

/** Abre o baú do dia (uma vez só por dia de Brasília): moedas + XP já sorteados pelo Worker. Não passa pelo teto de missões nem pelo evento. */
export function abrirBau(c: EcoCampos, dia: string, moedas: number, xp: number, now: number, curva?: CurvaNivel): { ok: true; saldo: number; xpTotal: number; bausNivel: BauNivelLog[] } | Falha {
  if (c.bauDia === dia) return falha('ja_aberto', 409);
  if (!Number.isInteger(moedas) || moedas <= 0 || moedas > MAX_MOEDAS || !Number.isInteger(xp) || xp < 0 || xp > 10_000_000) return falha('quantia_invalida', 400);
  const r = creditar(c, moedas, 'Baú diário', now);
  if (!r.ok) return r;
  c.bauDia = dia;
  contarDiario(c, dia);
  const x = ganharXp(c, xp, now, curva);
  return { ok: true, saldo: r.saldo, xpTotal: x.xpTotal, bausNivel: x.bausNivel };
}
