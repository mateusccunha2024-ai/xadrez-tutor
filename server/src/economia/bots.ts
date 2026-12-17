/**
 * Recompensa por vitória contra bot (PURO). O Durable Object `Conta` chama sem `await` no meio e grava uma vez.
 *
 * O app informa o rating do bot vencido; o servidor não vê a partida, então tudo aqui tem teto:
 * vitórias pagas por dia, intervalo mínimo entre vitórias e no máximo um baú por faixa por dia.
 * As moedas entram como moedas GANHAS (abrem baú e compram na vitrine).
 */
import { creditar, type EcoCampos, type Falha } from './carteira';
import { darPremio } from './baus';
import { ehTipoBau, type TipoBau } from './skins';

export const FAIXAS_BOT = ['iniciante', 'intermediario', 'avancado', 'mestre'] as const;
export type FaixaBot = (typeof FAIXAS_BOT)[number];
export const NOME_FAIXA: Record<FaixaBot, string> = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado', mestre: 'Mestre' };
/** Rating a partir do qual começa cada faixa (iniciante: abaixo de 800). */
export const INICIO_FAIXA: Record<FaixaBot, number> = { iniciante: 0, intermediario: 800, avancado: 1400, mestre: 2000 };
export const RATING_BOT_MIN = 100;
export const RATING_BOT_MAX = 3200;

export function faixaDoRating(rating: number): FaixaBot {
  let f: FaixaBot = 'iniciante';
  for (const x of FAIXAS_BOT) if (rating >= INICIO_FAIXA[x]) f = x;
  return f;
}

export interface BotsDef {
  ativa: boolean;
  /** Moedas por vitória em cada faixa. */
  moedas: Record<FaixaBot, number>;
  /** Vitórias pagas por dia (as seguintes contam para missões e ranking, mas não dão moedas nem baú). */
  porDia: number;
  /** Segundos mínimos entre duas vitórias pagas. */
  intervaloSeg: number;
  /** Primeira vitória do dia na faixa dá este baú (faixa ausente = sem baú). */
  baus: Partial<Record<FaixaBot, TipoBau>>;
}

export const BOTS_PADRAO: BotsDef = {
  ativa: true,
  moedas: { iniciante: 5, intermediario: 10, avancado: 15, mestre: 25 },
  porDia: 10,
  intervaloSeg: 60,
  baus: { avancado: 'prata', mestre: 'real' },
};

export interface BotsRec { dia: string; vitorias: number; ultima?: number; bausHoje: FaixaBot[] }

export interface VitoriaBot { faixa: FaixaBot; moedas: number; bau: TipoBau | null; vitoriasHoje: number; porDia: number; limiteDia: boolean }

function rolarDia(c: EcoCampos, dia: string): BotsRec {
  const r = c.bots;
  if (!r || r.dia !== dia || !Number.isInteger(r.vitorias) || !Array.isArray(r.bausHoje)) {
    c.bots = { dia, vitorias: 0, bausHoje: [], ...(Number.isFinite(r?.ultima) ? { ultima: r!.ultima } : {}) };
  }
  return c.bots!;
}

/** Paga uma vitória contra bot de `rating`. Fora do teto do dia: ok, sem moedas e sem baú. */
export function vitoriaBot(c: EcoCampos, rating: unknown, def: BotsDef, dia: string, now: number): ({ ok: true } & VitoriaBot) | Falha {
  if (typeof rating !== 'number' || !Number.isFinite(rating) || rating < RATING_BOT_MIN || rating > RATING_BOT_MAX) return { ok: false, codigo: 'rating_invalido', status: 400 };
  const faixa = faixaDoRating(rating);
  if (!def.ativa) return { ok: true, faixa, moedas: 0, bau: null, vitoriasHoje: 0, porDia: 0, limiteDia: true };
  const r = rolarDia(c, dia);
  if (r.ultima !== undefined && r.ultima <= now && now - r.ultima < def.intervaloSeg * 1000) return { ok: false, codigo: 'muito_rapido', status: 429 };
  if (r.vitorias >= def.porDia) return { ok: true, faixa, moedas: 0, bau: null, vitoriasHoje: r.vitorias, porDia: def.porDia, limiteDia: true };
  const moedas = Math.max(0, Math.floor(def.moedas[faixa] ?? 0));
  if (moedas > 0) {
    const cr = creditar(c, moedas, `bot:${faixa}`, now);
    if (!cr.ok) return cr;
  }
  r.vitorias++;
  r.ultima = now;
  const tipo = def.baus[faixa];
  let bau: TipoBau | null = null;
  if (tipo && !r.bausHoje.includes(faixa)) {
    darPremio(c, tipo);
    r.bausHoje.push(faixa);
    bau = tipo;
  }
  return { ok: true, faixa, moedas, bau, vitoriasHoje: r.vitorias, porDia: def.porDia, limiteDia: false };
}

/** Lê a config vinda do Worker; qualquer coisa estranha desliga (nunca paga a mais por engano). */
export function botsDoCorpo(v: unknown): BotsDef {
  const off: BotsDef = { ...BOTS_PADRAO, ativa: false };
  if (!v || typeof v !== 'object') return off;
  const d = v as Record<string, unknown>;
  const m = d.moedas as Record<string, unknown> | undefined;
  const inteiro = (x: unknown, max: number) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;
  if (d.ativa !== true || !m || !FAIXAS_BOT.every((f) => inteiro(m[f], 500)) || !inteiro(d.porDia, 100) || !inteiro(d.intervaloSeg, 3600)) return off;
  const baus: Partial<Record<FaixaBot, TipoBau>> = {};
  const b = d.baus && typeof d.baus === 'object' ? (d.baus as Record<string, unknown>) : {};
  for (const f of FAIXAS_BOT) if (ehTipoBau(b[f])) baus[f] = b[f] as TipoBau;
  return { ativa: true, moedas: Object.fromEntries(FAIXAS_BOT.map((f) => [f, m[f] as number])) as Record<FaixaBot, number>, porDia: d.porDia as number, intervaloSeg: d.intervaloSeg as number, baus };
}
