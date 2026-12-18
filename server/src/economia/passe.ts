/**
 * Trilha da semana (passe gratuito) e baús por nível (PURO, sem `await`).
 *
 * - Todo XP que o servidor credita (missões, baú diário, partidas) passa por `ganharXp`: sobe o nível da conta e,
 *   junto, a trilha da semana. Subir de nível dá um baú (Madeira; Prata a cada 5; Real a cada 10), só para níveis novos.
 * - Partidas rendem XP no servidor (`xpDeEvento`): online e contra bot, com teto por dia.
 * - A trilha tem degraus de XP fixo, cada um com prêmios. O jogador coleta o que alcançou; na virada da semana
 *   (segunda 00h de Brasília) o que ficou alcançado e não coletado é entregue sozinho e a trilha recomeça do zero.
 * O Durable Object `Conta` chama estas funções sem `await` no meio e grava uma vez (atômico).
 */
import { creditar, darFicha, pagasDe, MAX_INVENTARIO, type EcoCampos, type Falha } from './carteira';
import { darPremio } from './baus';
import { diaBR, hash32, nivelPorXp, NIVEL_MAX, semanaBR, type CurvaNivel } from './catalogo';
import { guardarCopia, type CopiasDef } from './copias';
import { MOEDAS_REPETIDO, SKINS, type RaridadeSkin, type TipoBau } from './skins';

export type PremioPasse =
  | { tipo: 'gold'; qtd: number }
  | { tipo: 'fragmentos'; qtd: number }
  | { tipo: 'bau'; bau: TipoBau }
  | { tipo: 'ficha'; qtd: number }
  | { tipo: 'item'; raridade: RaridadeSkin };

export interface PasseDef { xpPorDegrau: number; degraus: PremioPasse[][] }

const g = (qtd: number): PremioPasse => ({ tipo: 'gold', qtd });
const b = (bau: TipoBau): PremioPasse => ({ tipo: 'bau', bau });

/** A trilha de toda semana: 20 degraus de 100 XP (2.000 XP). Índice 0 = degrau 1. */
export const PASSE: PasseDef = {
  xpPorDegrau: 100,
  degraus: [
    [g(30)], [b('madeira')], [g(30)], [g(40)], [b('madeira')],
    [g(40)], [g(40)], [b('prata')], [b('madeira')], [{ tipo: 'fragmentos', qtd: 20 }],
    [g(40)], [{ tipo: 'item', raridade: 'raro' }], [b('madeira')], [g(40)], [{ tipo: 'ficha', qtd: 1 }],
    [b('prata')], [g(50)], [b('real')], [g(50)], [b('mestre'), { tipo: 'fragmentos', qtd: 30 }],
  ],
};
export const TOTAL_DEGRAUS = PASSE.degraus.length;
export const XP_TRILHA = PASSE.xpPorDegrau * TOTAL_DEGRAUS;

/** XP por partida, dado pelo servidor. partida/vitoria: online (o servidor viu a partida); bot/botv: contra o computador (o app informa, o servidor limita). */
export const XP_EVENTO = { partida: 20, vitoria: 15, bot: 10, botv: 10 } as const;
export type EventoXp = keyof typeof XP_EVENTO;
/** Teto diário do XP de partidas (missões e baú diário não entram nele). */
export const TETO_XP_PARTIDAS_DIA = 400;

export interface PasseRec {
  semana: string;
  /** XP da trilha nesta semana (para no total da trilha). */
  xp: number;
  /** Degraus (1..N) já coletados nesta semana. */
  coletados: number[];
  /** Quantos degraus da semana anterior foram entregues sozinhos na virada (para avisar uma vez). */
  entregues?: { semana: string; degraus: number };
}
export interface BauNivelLog { nivel: number; bau: TipoBau; em: number }
export const MAX_LOG_NIVEL = 10;

/** Baú que cada nível dá ao ser alcançado. */
export const bauDoNivel = (n: number): TipoBau => (n % 10 === 0 ? 'real' : n % 5 === 0 ? 'prata' : 'madeira');

/** Item da semana (mesmo para todo mundo): sorteio fixo pela data entre os itens da raridade. */
export function itemDaSemana(semana: string, raridade: RaridadeSkin): string {
  const ops = SKINS.filter((s) => s.r === raridade).map((s) => s.id).sort();
  return ops[hash32(`passe:${semana}:${raridade}`) % ops.length];
}

/** Próxima virada da trilha (segunda 00h de Brasília), em ISO. */
export function fimDaSemana(semana: string): string {
  const [a, m, d] = semana.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + 7) + 3 * 3600_000).toISOString();
}

const degrauAlcancado = (xp: number, def: PasseDef = PASSE) => Math.min(def.degraus.length, Math.floor(Math.max(0, xp) / def.xpPorDegrau));

function passeLimpo(v: PasseRec | undefined, semana: string): PasseRec {
  return {
    semana,
    xp: Number.isFinite(v?.xp) && v!.xp > 0 ? Math.floor(v!.xp) : 0,
    coletados: Array.isArray(v?.coletados) ? [...new Set(v!.coletados.filter((n) => Number.isInteger(n) && n >= 1 && n <= TOTAL_DEGRAUS))] : [],
    ...(v?.entregues ? { entregues: v.entregues } : {}),
  };
}

export interface Entrega { degrau: number; premio: PremioPasse; item?: string; repetido?: boolean; copia?: boolean; moedas?: number }

/** Entrega um prêmio (sem conferir nada da trilha). */
function entregar(c: EcoCampos, degrau: number, p: PremioPasse, semana: string, now: number, copias: CopiasDef): Entrega {
  const motivo = `passe:degrau-${degrau}`;
  switch (p.tipo) {
    case 'gold':
      creditar(c, p.qtd, motivo, now);
      return { degrau, premio: p };
    case 'fragmentos': {
      const pagas = pagasDe(c);
      const r = creditar(c, p.qtd, motivo, now);
      if (r.ok) c.moedasPagas = pagas + p.qtd; // Fragmentos: não abrem baú nem saem da conta
      return { degrau, premio: p };
    }
    case 'bau':
      darPremio(c, p.bau);
      return { degrau, premio: p };
    case 'ficha':
      darFicha(c, p.qtd);
      return { degrau, premio: p };
    case 'item': {
      const id = itemDaSemana(semana, p.raridade);
      const inv = c.inventario ?? [];
      if (!inv.includes(id) && inv.length < MAX_INVENTARIO) {
        c.inventario = [...inv, id];
        return { degrau, premio: p, item: id, repetido: false };
      }
      if (copias.ativa && guardarCopia(c, id, copias.maxPorItem)) return { degrau, premio: p, item: id, repetido: true, copia: true };
      const moedas = MOEDAS_REPETIDO[p.raridade];
      creditar(c, moedas, `repetido:${id}`, now);
      return { degrau, premio: p, item: id, repetido: true, moedas };
    }
  }
}

function entregarDegrau(c: EcoCampos, p: PasseRec, n: number, now: number, copias: CopiasDef): Entrega[] {
  p.coletados = [...p.coletados, n].sort((a, b) => a - b);
  return PASSE.degraus[n - 1].map((x) => entregar(c, n, x, p.semana, now, copias));
}

const COPIAS_PADRAO: CopiasDef = { ativa: true, maxPorItem: 20 };

/**
 * Trilha desta semana. Se a semana virou, entrega sozinho o que ficou alcançado e não coletado na anterior e recomeça.
 * Conta sem trilha começa do zero (sem prêmio retroativo).
 */
export function rolarPasse(c: EcoCampos, now: number, copias: CopiasDef = COPIAS_PADRAO): PasseRec {
  const semana = semanaBR(now);
  const atual = c.passe;
  if (atual && atual.semana === semana) return (c.passe = passeLimpo(atual, semana));
  let entregues: PasseRec['entregues'];
  if (atual && typeof atual.semana === 'string' && atual.semana < semana) {
    const velho = passeLimpo(atual, atual.semana);
    const faltam: number[] = [];
    for (let n = 1; n <= degrauAlcancado(velho.xp); n++) if (!velho.coletados.includes(n)) faltam.push(n);
    for (const n of faltam) entregarDegrau(c, velho, n, now, copias);
    if (faltam.length) entregues = { semana: velho.semana, degraus: faltam.length };
  }
  c.passe = { semana, xp: 0, coletados: [], ...(entregues ? { entregues } : {}) };
  return c.passe;
}

/** Nível já premiado com baú. Conta sem o campo começa do nível atual (sem baús retroativos). */
function nivelPremiado(c: EcoCampos, curva?: CurvaNivel): number {
  if (!Number.isInteger(c.nivelPremiado) || c.nivelPremiado! < 1) c.nivelPremiado = nivelPorXp(c.xp ?? 0, curva).nivel;
  return c.nivelPremiado!;
}

/** Prepara a conta (trilha da semana, nível premiado) sem dar XP. Chamado na leitura da carteira. */
export function prepararPasse(c: EcoCampos, now: number, curva?: CurvaNivel, copias?: CopiasDef) {
  nivelPremiado(c, curva);
  rolarPasse(c, now, copias);
}

/**
 * Credita XP do jogo: sobe o nível (com baús dos níveis novos) e a trilha da semana.
 * Devolve os baús de nível ganhos agora (para o app avisar).
 */
export function ganharXp(c: EcoCampos, n: number, now: number, curva?: CurvaNivel): { xpTotal: number; bausNivel: BauNivelLog[] } {
  const xp = Number.isFinite(n) ? Math.floor(n) : 0;
  if (xp <= 0) return { xpTotal: c.xp ?? 0, bausNivel: [] };
  const premiado = nivelPremiado(c, curva);
  c.xp = Math.min(Number.MAX_SAFE_INTEGER, (c.xp ?? 0) + xp);
  const p = rolarPasse(c, now);
  p.xp = Math.min(XP_TRILHA, p.xp + xp);
  const nivel = nivelPorXp(c.xp, curva).nivel;
  const novos: BauNivelLog[] = [];
  for (let k = premiado + 1; k <= nivel; k++) {
    const bau = bauDoNivel(k);
    darPremio(c, bau);
    novos.push({ nivel: k, bau, em: now });
  }
  if (nivel > premiado) {
    c.nivelPremiado = nivel;
    c.bausNivel = [...novos.slice().reverse(), ...(c.bausNivel ?? [])].slice(0, MAX_LOG_NIVEL);
  }
  return { xpTotal: c.xp, bausNivel: novos };
}

/** XP de uma partida (online ou contra bot), com teto diário. `n` = quantos eventos o servidor aceitou. */
export function xpDeEvento(c: EcoCampos, tipo: EventoXp, n: number, now: number, curva?: CurvaNivel): { xp: number; bausNivel: BauNivelLog[] } {
  const dia = diaBR(now);
  const r = c.xpPartidas && c.xpPartidas.dia === dia && Number.isFinite(c.xpPartidas.xp) ? c.xpPartidas : { dia, xp: 0 };
  const bruto = XP_EVENTO[tipo] * Math.max(0, Math.floor(n));
  const dar = Math.max(0, Math.min(bruto, TETO_XP_PARTIDAS_DIA - r.xp));
  c.xpPartidas = { dia, xp: r.xp + dar };
  if (dar <= 0) return { xp: 0, bausNivel: [] };
  return { xp: dar, ...ganharXp(c, dar, now, curva) };
}

/** Coleta um degrau alcançado (ou todos com `degrau = 0`). */
export function coletarPasse(c: EcoCampos, degrau: number, now: number, copias: CopiasDef = COPIAS_PADRAO): ({ ok: true; entregas: Entrega[] }) | Falha {
  if (!Number.isInteger(degrau) || degrau < 0 || degrau > TOTAL_DEGRAUS) return { ok: false, codigo: 'degrau_invalido', status: 400 };
  const p = rolarPasse(c, now, copias);
  const alc = degrauAlcancado(p.xp);
  if (degrau === 0) {
    const faltam = Array.from({ length: alc }, (_, i) => i + 1).filter((n) => !p.coletados.includes(n));
    if (!faltam.length) return { ok: false, codigo: 'nada_para_coletar', status: 409 };
    return { ok: true, entregas: faltam.flatMap((n) => entregarDegrau(c, p, n, now, copias)) };
  }
  if (degrau > alc) return { ok: false, codigo: 'degrau_bloqueado', status: 409 };
  if (p.coletados.includes(degrau)) return { ok: false, codigo: 'ja_coletado', status: 409 };
  return { ok: true, entregas: entregarDegrau(c, p, degrau, now, copias) };
}

export interface VisaoDegrau { n: number; premios: PremioPasse[]; alcancado: boolean; coletado: boolean }
export interface VisaoPasse {
  semana: string; fimEm: string; xp: number; xpPorDegrau: number; total: number; degrau: number; paraColetar: number;
  itemSemana: string; degraus: VisaoDegrau[];
  xpPartidasHoje: number; tetoPartidasDia: number; xpEvento: typeof XP_EVENTO;
  entregues: { semana: string; degraus: number } | null;
  nivel: number; proximoBauNivel: { nivel: number; bau: TipoBau } | null; bausNivel: BauNivelLog[];
}

/** O que o app mostra (depois de `prepararPasse`). */
export function visaoPasse(c: EcoCampos, now: number, curva?: CurvaNivel): VisaoPasse {
  const p = c.passe && c.passe.semana === semanaBR(now) ? passeLimpo(c.passe, c.passe.semana) : passeLimpo(undefined, semanaBR(now));
  const alc = degrauAlcancado(p.xp);
  const nivel = nivelPorXp(c.xp ?? 0, curva).nivel;
  const dia = diaBR(now);
  return {
    semana: p.semana, fimEm: fimDaSemana(p.semana), xp: p.xp, xpPorDegrau: PASSE.xpPorDegrau, total: TOTAL_DEGRAUS, degrau: alc,
    paraColetar: Array.from({ length: alc }, (_, i) => i + 1).filter((n) => !p.coletados.includes(n)).length,
    itemSemana: itemDaSemana(p.semana, 'raro'),
    degraus: PASSE.degraus.map((premios, i) => ({ n: i + 1, premios, alcancado: i + 1 <= alc, coletado: p.coletados.includes(i + 1) })),
    xpPartidasHoje: c.xpPartidas?.dia === dia ? c.xpPartidas.xp : 0, tetoPartidasDia: TETO_XP_PARTIDAS_DIA, xpEvento: XP_EVENTO,
    entregues: p.entregues ?? null,
    nivel, proximoBauNivel: nivel >= NIVEL_MAX ? null : { nivel: nivel + 1, bau: bauDoNivel(nivel + 1) }, bausNivel: c.bausNivel ?? [],
  };
}
