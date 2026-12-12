/**
 * Métricas de retenção ANÔNIMAS (estratégia de engajamento, 2026-12).
 * O app manda { instalado, dias: { 'AAAA-MM-DD': { evento: n } } } sem nenhum id.
 * Guardamos só somas por (instalado, dia, evento) num banco D1. Sem banco ligado, a rota aceita e descarta.
 * D1/D7/D30 = soma de `ativo` em instalado+N ÷ soma de `ativo` no próprio dia da instalação.
 */
import type { Env } from './types';

export const EVENTOS = new Set([
  'ativo', 'abertura', 'meta', 'seq_mantida', 'seq_congelada', 'seq_reparada', 'seq_quebrada',
  'vit_1m', 'vit_2m', 'vit_5m', 'vit_15m', 'vit_60m', 'vit_mais',
  'quebra_1', 'quebra_3', 'quebra_7', 'quebra_30',
  'selo', 'desafio', 'bau', 'pausa_sim', 'pausa_nao',
  'continuar', 'sessao10', 'usar', 'exame', 'diploma', 'objetivo', 'revisar_tema',
]);
export const FAIXAS_VITORIA = ['vit_1m', 'vit_2m', 'vit_5m', 'vit_15m', 'vit_60m', 'vit_mais'] as const;
/** Limite de segundos de cada faixa (para a mediana). */
const FIM_FAIXA: Record<string, number> = { vit_1m: 60, vit_2m: 120, vit_5m: 300, vit_15m: 900, vit_60m: 3600, vit_mais: Infinity };
export const MAX_DIAS = 14;
export const MAX_N = 50;
const DIA_RE = /^\d{4}-\d{2}-\d{2}$/;
const DIA_MS = 86_400_000;

export const SQL_TABELA =
  'CREATE TABLE IF NOT EXISTS metricas (instalado TEXT NOT NULL, dia TEXT NOT NULL, evento TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (instalado, dia, evento))';

export interface Linha { instalado: string; dia: string; evento: string; n: number }

const diaMs = (d: string): number => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const somaDias = (d: string, n: number): string => new Date(diaMs(d) + n * DIA_MS).toISOString().slice(0, 10);
const valido = (d: string): boolean => DIA_RE.test(d) && !Number.isNaN(diaMs(d)) && new Date(diaMs(d)).toISOString().slice(0, 10) === d;

/**
 * Valida o envio do app (puro). Recusa tudo que não for o formato exato.
 * Datas: instalado entre 2026-01-01 e amanhã; cada dia entre instalado e amanhã (fuso do aparelho).
 */
export function validarEnvio(corpo: unknown, agora: number): Linha[] | null {
  if (!corpo || typeof corpo !== 'object') return null;
  const { instalado, dias } = corpo as { instalado?: unknown; dias?: unknown };
  if (typeof instalado !== 'string' || !valido(instalado)) return null;
  const amanha = new Date(agora + DIA_MS).toISOString().slice(0, 10);
  if (instalado < '2026-01-01' || instalado > amanha) return null;
  if (!dias || typeof dias !== 'object' || Array.isArray(dias)) return null;
  const entradas = Object.entries(dias as Record<string, unknown>);
  if (entradas.length === 0 || entradas.length > MAX_DIAS) return null;
  const linhas: Linha[] = [];
  for (const [dia, evs] of entradas) {
    if (!valido(dia) || dia > amanha) return null;
    if (dia < instalado) continue; // dia anterior à instalação (ex.: app atualizado): descarta só esse dia
    if (!evs || typeof evs !== 'object' || Array.isArray(evs)) return null;
    for (const [evento, n] of Object.entries(evs as Record<string, unknown>)) {
      if (!EVENTOS.has(evento)) return null;
      if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > MAX_N) return null;
      // `ativo` e a primeira vitória são 1 por aparelho por dia: corta exagero
      linhas.push({ instalado, dia, evento, n: evento === 'ativo' || evento.startsWith('vit_') ? 1 : n });
    }
  }
  return linhas.length > 0 ? linhas : null;
}

export async function gravar(env: Env, linhas: Linha[]): Promise<void> {
  const db = env.DB;
  if (!db) return;
  const st = db.prepare(
    'INSERT INTO metricas (instalado, dia, evento, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (instalado, dia, evento) DO UPDATE SET n = n + excluded.n',
  );
  try {
    await db.batch(linhas.map((l) => st.bind(l.instalado, l.dia, l.evento, l.n)));
  } catch {
    // primeira vez: cria a tabela e tenta de novo
    await db.exec(SQL_TABELA);
    await db.batch(linhas.map((l) => st.bind(l.instalado, l.dia, l.evento, l.n)));
  }
}

export interface Coorte {
  /** Segunda-feira da semana de instalação. */
  semana: string;
  instalados: number;
  d1: number | null;
  d7: number | null;
  d30: number | null;
}
export interface Resumo {
  coortes: Coorte[];
  /** Últimos 7 dias completos. */
  ultimos7: { ativosDia: number; sessoesPorAtivo: number | null; metaPorAtivo: number | null; mantidas: number; congeladas: number; reparadas: number; quebradas: number; progressao: Record<string, number> };
  vitoria: { faixas: Record<string, number>; medianaAte: string | null };
  /** Últimos DIAS_SERIE dias completos, do mais antigo ao mais novo (gráfico do painel). */
  porDia: { dia: string; ativos: number; instalacoes: number; sessoes: number; d1: number | null }[];
  /** Sequências nos últimos DIAS_SERIE dias: por dia e quebras pelo tamanho da sequência perdida. */
  sequencias: {
    porDia: { dia: string; mantidas: number; congeladas: number; quebradas: number }[];
    quebrasPorTamanho: Record<(typeof FAIXAS_QUEBRA)[number], number>;
    totais: { mantidas: number; congeladas: number; quebradas: number };
  };
}
export const FAIXAS_QUEBRA = ['quebra_1', 'quebra_3', 'quebra_7', 'quebra_30'] as const;
export const DIAS_SERIE = 28;

const segunda = (d: string): string => {
  const dow = (new Date(diaMs(d)).getUTCDay() + 6) % 7;
  return somaDias(d, -dow);
};

/** Monta o painel a partir das linhas (puro). Uma coorte só mostra D+N quando o dia N já passou para todos. */
export function resumir(linhas: readonly Linha[], hoje: string, semanas = 8): Resumo {
  const inicio = somaDias(segunda(hoje), -7 * (semanas - 1));
  const porCoorte = new Map<string, { inst: number; d1: number; d7: number; d30: number; ultimoInstalado: string }>();
  for (const l of linhas) {
    if (l.evento !== 'ativo' || l.instalado < inicio) continue;
    const s = segunda(l.instalado);
    const c = porCoorte.get(s) ?? { inst: 0, d1: 0, d7: 0, d30: 0, ultimoInstalado: l.instalado };
    if (l.instalado > c.ultimoInstalado) c.ultimoInstalado = l.instalado;
    if (l.dia === l.instalado) c.inst += l.n;
    else if (l.dia === somaDias(l.instalado, 1)) c.d1 += l.n;
    else if (l.dia === somaDias(l.instalado, 7)) c.d7 += l.n;
    else if (l.dia === somaDias(l.instalado, 30)) c.d30 += l.n;
    porCoorte.set(s, c);
  }
  const taxa = (x: number, c: { inst: number }, n: number, fimSemana: string) =>
    c.inst === 0 || somaDias(fimSemana, n) >= hoje ? null : Math.round((1000 * x) / c.inst) / 10;
  const coortes: Coorte[] = [...porCoorte.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([semana, c]) => {
      const fim = somaDias(semana, 6);
      return { semana, instalados: c.inst, d1: taxa(c.d1, c, 1, fim), d7: taxa(c.d7, c, 7, fim), d30: taxa(c.d30, c, 30, fim) };
    });

  const de = somaDias(hoje, -7);
  const soma = (ev: string) => linhas.filter((l) => l.evento === ev && l.dia >= de && l.dia < hoje).reduce((s, l) => s + l.n, 0);
  const ativos = soma('ativo');
  const faixas: Record<string, number> = {};
  for (const f of FAIXAS_VITORIA) faixas[f] = 0;
  for (const l of linhas) if (l.evento in faixas && l.instalado >= inicio) faixas[l.evento] += l.n;
  const total = Object.values(faixas).reduce((s, n) => s + n, 0);
  let acum = 0;
  let medianaAte: string | null = null;
  for (const f of FAIXAS_VITORIA) {
    acum += faixas[f];
    if (total > 0 && acum * 2 >= total) { medianaAte = FIM_FAIXA[f] === Infinity ? 'mais de 1 h' : `até ${FIM_FAIXA[f] / 60} min`; break; }
  }
  return {
    coortes,
    ultimos7: {
      ativosDia: Math.round((ativos / 7) * 10) / 10,
      sessoesPorAtivo: ativos ? Math.round((soma('abertura') / ativos) * 100) / 100 : null,
      metaPorAtivo: ativos ? Math.round((1000 * soma('meta')) / ativos) / 10 : null,
      mantidas: soma('seq_mantida'),
      congeladas: soma('seq_congelada'),
      reparadas: soma('seq_reparada'),
      quebradas: soma('seq_quebrada'),
      progressao: Object.fromEntries(['selo', 'desafio', 'bau', 'pausa_sim', 'pausa_nao', 'continuar', 'sessao10', 'usar', 'exame', 'diploma', 'objetivo', 'revisar_tema'].map((e) => [e, soma(e)])),
    },
    vitoria: { faixas, medianaAte },
    porDia: serieDiaria(linhas, hoje),
    sequencias: serieSequencias(linhas, hoje),
  };
}

/** Sequências por dia (o dia é o que foi mantido/congelado/perdido) e quebras por tamanho. Puro. */
export function serieSequencias(linhas: readonly Linha[], hoje: string, dias = DIAS_SERIE): Resumo['sequencias'] {
  const de = somaDias(hoje, -dias);
  const mapa = new Map<string, { mantidas: number; congeladas: number; quebradas: number }>();
  for (let i = 0; i < dias; i++) mapa.set(somaDias(de, i), { mantidas: 0, congeladas: 0, quebradas: 0 });
  const quebrasPorTamanho = { quebra_1: 0, quebra_3: 0, quebra_7: 0, quebra_30: 0 };
  for (const l of linhas) {
    const d = mapa.get(l.dia);
    if (!d) continue;
    if (l.evento === 'seq_mantida') d.mantidas += l.n;
    else if (l.evento === 'seq_congelada') d.congeladas += l.n;
    else if (l.evento === 'seq_quebrada') d.quebradas += l.n;
    else if (l.evento in quebrasPorTamanho) quebrasPorTamanho[l.evento as keyof typeof quebrasPorTamanho] += l.n;
  }
  const porDia = [...mapa.entries()].map(([dia, d]) => ({ dia, ...d }));
  const totais = porDia.reduce((t, d) => ({ mantidas: t.mantidas + d.mantidas, congeladas: t.congeladas + d.congeladas, quebradas: t.quebradas + d.quebradas }), { mantidas: 0, congeladas: 0, quebradas: 0 });
  return { porDia, quebrasPorTamanho, totais };
}

/** Série diária: ativos, instalações, sessões e D1 de quem instalou naquele dia (null se o D1 ainda não passou). */
export function serieDiaria(linhas: readonly Linha[], hoje: string, dias = DIAS_SERIE): Resumo['porDia'] {
  const de = somaDias(hoje, -dias);
  const mapa = new Map<string, { ativos: number; instalacoes: number; sessoes: number; voltaram: number }>();
  for (let i = 0; i < dias; i++) mapa.set(somaDias(de, i), { ativos: 0, instalacoes: 0, sessoes: 0, voltaram: 0 });
  for (const l of linhas) {
    const d = mapa.get(l.dia);
    if (d && l.evento === 'ativo') { d.ativos += l.n; if (l.dia === l.instalado) d.instalacoes += l.n; }
    if (d && l.evento === 'abertura') d.sessoes += l.n;
    // D1: volta no dia seguinte, contada no dia da instalação
    const inst = mapa.get(l.instalado);
    if (inst && l.evento === 'ativo' && l.dia === somaDias(l.instalado, 1)) inst.voltaram += l.n;
  }
  return [...mapa.entries()].map(([dia, d]) => ({
    dia, ativos: d.ativos, instalacoes: d.instalacoes, sessoes: d.sessoes,
    d1: d.instalacoes === 0 || somaDias(dia, 1) >= hoje ? null : Math.round((1000 * d.voltaram) / d.instalacoes) / 10,
  }));
}

/** Lê as linhas das coortes recentes (até `semanas` semanas + 30 dias de D30). */
export async function lerLinhas(env: Env, hoje: string, semanas = 8): Promise<Linha[]> {
  if (!env.DB) return [];
  const desde = somaDias(segunda(hoje), -7 * (semanas - 1));
  try {
    const r = await env.DB.prepare('SELECT instalado, dia, evento, n FROM metricas WHERE instalado >= ?1 OR dia >= ?2')
      .bind(desde, somaDias(hoje, -(DIAS_SERIE + 1)))
      .all<Linha>();
    return r.results ?? [];
  } catch {
    return []; // tabela ainda não existe
  }
}
