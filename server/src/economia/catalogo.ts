/**
 * Economia do app (Fase M): catálogo da loja, pacotes de moedas, missões, curva de nível e evento global.
 * Tudo é PURO (sem rede). O padrão mora aqui no código; o ADM pode sobrescrever com JSON no KV (`economia:v1`),
 * que é validado: se estiver inválido, vale o padrão.
 */
import type { Env } from '../types';

export const TIPOS_ITEM = ['tabuleiro', 'pecas', 'tema', 'acessorio', 'efeito', 'moldura', 'titulo'] as const;
export type TipoItem = (typeof TIPOS_ITEM)[number];
export const TIPOS_EVENTO = ['licao', 'exercicio', 'prova', 'puzzle', 'partida', 'vitoria', 'sequencia'] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

export interface ItemLoja { id: string; tipo: TipoItem; nome: string; preco: number; ativo: boolean }
export interface Pacote { productId: string; nome: string; moedas: number; ativo: boolean }
export interface MissaoDef { id: string; texto: string; meta: number; evento: TipoEvento; moedas: number; xp: number }
export interface LimiteEvento { porChamada: number; porDia: number; /** Intervalo mínimo entre dois eventos do mesmo tipo (s). */ intervaloSeg?: number }
/** Eventos que só o servidor conta (fim de partida online): o app não pode declará-los. */
export const EVENTOS_SERVIDOR: readonly TipoEvento[] = ['partida', 'vitoria'];
export interface EventoGlobal { nome: string; multiplicador: number; de?: number; ate: number }
export interface CurvaNivel { base: number; passo: number }

export interface Economia {
  itens: ItemLoja[];
  pacotes: Pacote[];
  missoesDiarias: MissaoDef[];
  missoesSemanais: MissaoDef[];
  /** Quantas missões do catálogo valem por dia / por semana (sorteio determinístico pela data). */
  qtdDiarias: number;
  qtdSemanais: number;
  limites: Record<TipoEvento, LimiteEvento>;
  /** Teto diário de moedas vindas de missões (acima disso o resgate paga só o que falta; o XP vem inteiro). */
  tetoMoedasDia: number;
  nivel: CurvaNivel;
  evento: EventoGlobal | null;
}

export const CHAVE_ECONOMIA = 'economia:v1';
export const NIVEL_MAX = 100;

export const PADRAO: Economia = {
  itens: [
    { id: 'tab-madeira', tipo: 'tabuleiro', nome: 'Tabuleiro de madeira', preco: 300, ativo: true },
    { id: 'tab-marmore', tipo: 'tabuleiro', nome: 'Tabuleiro de mármore', preco: 500, ativo: true },
    { id: 'pecas-classicas', tipo: 'pecas', nome: 'Peças clássicas', preco: 400, ativo: true },
    { id: 'pecas-neon', tipo: 'pecas', nome: 'Peças neon', preco: 700, ativo: true },
    { id: 'tema-noite', tipo: 'tema', nome: 'Tema Noite', preco: 600, ativo: true },
    { id: 'tema-floresta', tipo: 'tema', nome: 'Tema Floresta', preco: 600, ativo: true },
    { id: 'acc-cartola', tipo: 'acessorio', nome: 'Cartola do Clever Hans', preco: 250, ativo: true },
    { id: 'acc-oculos', tipo: 'acessorio', nome: 'Óculos do Clever Hans', preco: 200, ativo: true },
    { id: 'efeito-faiscas', tipo: 'efeito', nome: 'Faíscas no lance', preco: 350, ativo: true },
    { id: 'efeito-confete', tipo: 'efeito', nome: 'Confete na vitória', preco: 450, ativo: true },
    { id: 'moldura-dourada', tipo: 'moldura', nome: 'Moldura dourada', preco: 400, ativo: true },
    { id: 'titulo-estrategista', tipo: 'titulo', nome: 'Título: Estrategista', preco: 800, ativo: true },
  ],
  pacotes: [
    { productId: 'moedas_500', nome: '500 moedas', moedas: 500, ativo: true },
    { productId: 'moedas_1200', nome: '1.200 moedas', moedas: 1200, ativo: true },
    { productId: 'moedas_3000', nome: '3.000 moedas', moedas: 3000, ativo: true },
  ],
  missoesDiarias: [
    { id: 'd-licao-1', texto: 'Complete 1 lição', meta: 1, evento: 'licao', moedas: 20, xp: 30 },
    { id: 'd-exercicio-5', texto: 'Acerte 5 exercícios', meta: 5, evento: 'exercicio', moedas: 25, xp: 40 },
    { id: 'd-puzzle-3', texto: 'Resolva 3 puzzles', meta: 3, evento: 'puzzle', moedas: 25, xp: 40 },
    { id: 'd-partida-1', texto: 'Jogue 1 partida', meta: 1, evento: 'partida', moedas: 20, xp: 30 },
    { id: 'd-vitoria-1', texto: 'Vença 1 partida', meta: 1, evento: 'vitoria', moedas: 30, xp: 50 },
    { id: 'd-prova-1', texto: 'Faça 1 prova', meta: 1, evento: 'prova', moedas: 30, xp: 50 },
  ],
  missoesSemanais: [
    { id: 's-licao-7', texto: 'Complete 7 lições', meta: 7, evento: 'licao', moedas: 120, xp: 200 },
    { id: 's-puzzle-20', texto: 'Resolva 20 puzzles', meta: 20, evento: 'puzzle', moedas: 120, xp: 200 },
    { id: 's-vitoria-5', texto: 'Vença 5 partidas', meta: 5, evento: 'vitoria', moedas: 150, xp: 250 },
    { id: 's-sequencia-5', texto: 'Estude em 5 dias da semana', meta: 5, evento: 'sequencia', moedas: 150, xp: 250 },
    { id: 's-prova-3', texto: 'Faça 3 provas', meta: 3, evento: 'prova', moedas: 100, xp: 150 },
  ],
  qtdDiarias: 3,
  qtdSemanais: 3,
  limites: {
    licao: { porChamada: 3, porDia: 30, intervaloSeg: 20 },
    exercicio: { porChamada: 10, porDia: 200, intervaloSeg: 10 },
    prova: { porChamada: 1, porDia: 10, intervaloSeg: 20 },
    puzzle: { porChamada: 5, porDia: 100, intervaloSeg: 10 },
    partida: { porChamada: 1, porDia: 30 },
    vitoria: { porChamada: 1, porDia: 30 },
    sequencia: { porChamada: 1, porDia: 1 },
  },
  tetoMoedasDia: 600,
  nivel: { base: 100, passo: 50 },
  evento: null,
};

// ---------------------------------------------------------------- validação

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const PRODUTO_RE = /^[\w.\-]{1,100}$/;
const ehObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const inteiro = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const texto = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length >= 1 && v.length <= max;

function itens(v: unknown, erros: string[]): ItemLoja[] | null {
  if (!Array.isArray(v) || v.length > 500) return (erros.push('itens: lista inválida (até 500)'), null);
  const ids = new Set<string>();
  const out: ItemLoja[] = [];
  for (const [i, x] of v.entries()) {
    if (!ehObj(x) || typeof x.id !== 'string' || !ID_RE.test(x.id) || ids.has(x.id) || !(TIPOS_ITEM as readonly string[]).includes(x.tipo as string)
      || !texto(x.nome, 60) || !inteiro(x.preco, 0, 1_000_000) || (x.ativo !== undefined && typeof x.ativo !== 'boolean')) {
      erros.push(`itens[${i}] inválido`);
      return null;
    }
    ids.add(x.id);
    out.push({ id: x.id, tipo: x.tipo as TipoItem, nome: x.nome as string, preco: x.preco as number, ativo: x.ativo !== false });
  }
  return out;
}
function pacotes(v: unknown, erros: string[]): Pacote[] | null {
  if (!Array.isArray(v) || v.length > 50) return (erros.push('pacotes: lista inválida (até 50)'), null);
  const ids = new Set<string>();
  const out: Pacote[] = [];
  for (const [i, x] of v.entries()) {
    if (!ehObj(x) || typeof x.productId !== 'string' || !PRODUTO_RE.test(x.productId) || ids.has(x.productId) || !inteiro(x.moedas, 1, 10_000_000)
      || (x.nome !== undefined && !texto(x.nome, 60)) || (x.ativo !== undefined && typeof x.ativo !== 'boolean')) {
      erros.push(`pacotes[${i}] inválido`);
      return null;
    }
    ids.add(x.productId);
    out.push({ productId: x.productId, nome: (x.nome as string | undefined) ?? `${x.moedas} moedas`, moedas: x.moedas as number, ativo: x.ativo !== false });
  }
  return out;
}
function missoes(v: unknown, nome: string, erros: string[]): MissaoDef[] | null {
  if (!Array.isArray(v) || v.length > 100) return (erros.push(`${nome}: lista inválida (até 100)`), null);
  const ids = new Set<string>();
  const out: MissaoDef[] = [];
  for (const [i, x] of v.entries()) {
    if (!ehObj(x) || typeof x.id !== 'string' || !ID_RE.test(x.id) || ids.has(x.id) || !texto(x.texto, 120) || !inteiro(x.meta, 1, 100_000)
      || !(TIPOS_EVENTO as readonly string[]).includes(x.evento as string) || !inteiro(x.moedas, 0, 100_000) || !inteiro(x.xp, 0, 100_000)) {
      erros.push(`${nome}[${i}] inválida`);
      return null;
    }
    ids.add(x.id);
    out.push({ id: x.id, texto: x.texto as string, meta: x.meta as number, evento: x.evento as TipoEvento, moedas: x.moedas as number, xp: x.xp as number });
  }
  return out;
}
function limites(v: unknown, erros: string[]): Record<TipoEvento, LimiteEvento> | null {
  if (!ehObj(v)) return (erros.push('limites: objeto inválido'), null);
  const out = { ...PADRAO.limites };
  for (const [k, x] of Object.entries(v)) {
    if (!(TIPOS_EVENTO as readonly string[]).includes(k) || !ehObj(x) || !inteiro(x.porChamada, 1, 1000) || !inteiro(x.porDia, 1, 100_000) || (x.porDia as number) < (x.porChamada as number)
      || (x.intervaloSeg !== undefined && !inteiro(x.intervaloSeg, 0, 3600))) {
      erros.push(`limites.${k} inválido`);
      return null;
    }
    out[k as TipoEvento] = { porChamada: x.porChamada as number, porDia: x.porDia as number, ...(x.intervaloSeg !== undefined ? { intervaloSeg: x.intervaloSeg as number } : {}) };
  }
  return out;
}

export type ResultadoEconomia = { ok: true; economia: Economia } | { ok: false; erros: string[] };

/** Valida um JSON de sobrescrita (qualquer subconjunto das seções) e o junta ao padrão. */
export function validarEconomia(raw: unknown): ResultadoEconomia {
  const erros: string[] = [];
  if (!ehObj(raw)) return { ok: false, erros: ['economia: objeto esperado'] };
  const e: Economia = structuredClone(PADRAO);
  const conhecidas = new Set(['itens', 'pacotes', 'missoesDiarias', 'missoesSemanais', 'qtdDiarias', 'qtdSemanais', 'limites', 'tetoMoedasDia', 'nivel', 'evento']);
  for (const k of Object.keys(raw)) if (!conhecidas.has(k)) erros.push(`campo desconhecido: ${k}`);
  if (raw.itens !== undefined) e.itens = itens(raw.itens, erros) ?? e.itens;
  if (raw.pacotes !== undefined) e.pacotes = pacotes(raw.pacotes, erros) ?? e.pacotes;
  if (raw.missoesDiarias !== undefined) e.missoesDiarias = missoes(raw.missoesDiarias, 'missoesDiarias', erros) ?? e.missoesDiarias;
  if (raw.missoesSemanais !== undefined) e.missoesSemanais = missoes(raw.missoesSemanais, 'missoesSemanais', erros) ?? e.missoesSemanais;
  for (const k of ['qtdDiarias', 'qtdSemanais'] as const) {
    if (raw[k] === undefined) continue;
    if (inteiro(raw[k], 0, 10)) e[k] = raw[k] as number;
    else erros.push(`${k} inválido (0 a 10)`);
  }
  if (raw.limites !== undefined) e.limites = limites(raw.limites, erros) ?? e.limites;
  if (raw.tetoMoedasDia !== undefined) {
    if (inteiro(raw.tetoMoedasDia, 0, 10_000_000)) e.tetoMoedasDia = raw.tetoMoedasDia as number;
    else erros.push('tetoMoedasDia inválido');
  }
  if (raw.nivel !== undefined) {
    const n = raw.nivel;
    if (ehObj(n) && inteiro(n.base, 1, 100_000) && inteiro(n.passo, 0, 100_000)) e.nivel = { base: n.base as number, passo: n.passo as number };
    else erros.push('nivel inválido');
  }
  if (raw.evento !== undefined) {
    const v = raw.evento;
    if (v === null) e.evento = null;
    else if (ehObj(v) && texto(v.nome, 60) && typeof v.multiplicador === 'number' && v.multiplicador >= 1 && v.multiplicador <= 10 && typeof v.ate === 'number' && Number.isFinite(v.ate)
      && (v.de === undefined || (typeof v.de === 'number' && Number.isFinite(v.de)))) {
      e.evento = { nome: v.nome as string, multiplicador: v.multiplicador, ate: v.ate, ...(typeof v.de === 'number' ? { de: v.de } : {}) };
    } else erros.push('evento inválido');
  }
  return erros.length ? { ok: false, erros } : { ok: true, economia: e };
}

/** Economia efetiva: JSON do KV validado sobre o padrão; KV ausente, ilegível ou inválido = padrão. */
export async function carregarEconomia(env: Pick<Env, 'KV'>): Promise<Economia> {
  try {
    const raw = await env.KV.get(CHAVE_ECONOMIA);
    if (!raw) return structuredClone(PADRAO);
    const r = validarEconomia(JSON.parse(raw));
    return r.ok ? r.economia : structuredClone(PADRAO);
  } catch {
    return structuredClone(PADRAO);
  }
}

// ---------------------------------------------------------------- nível, evento, datas

/** XP total necessário para ALCANÇAR o nível n (nível 1 = 0). Curva crescente: base·(n-1) + passo·(n-1)(n-2)/2. */
export function xpParaNivel(n: number, c: CurvaNivel = PADRAO.nivel): number {
  const k = Math.max(1, Math.min(NIVEL_MAX, Math.floor(n))) - 1;
  return c.base * k + (c.passo * k * (k - 1)) / 2;
}
export interface InfoNivel { nivel: number; xp: number; xpNoNivel: number; xpDoNivel: number; xpProximo: number | null; faltam: number | null }
export function nivelPorXp(xp: number, c: CurvaNivel = PADRAO.nivel): InfoNivel {
  const x = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let n = 1;
  while (n < NIVEL_MAX && x >= xpParaNivel(n + 1, c)) n++;
  const ini = xpParaNivel(n, c);
  const prox = n >= NIVEL_MAX ? null : xpParaNivel(n + 1, c);
  return { nivel: n, xp: x, xpNoNivel: x - ini, xpDoNivel: prox === null ? 0 : prox - ini, xpProximo: prox, faltam: prox === null ? null : prox - x };
}

/** Multiplicador de moedas ganhas (missões etc.) do evento global, se estiver valendo agora. Compras não são afetadas. */
export function multiplicadorMoedas(e: Economia, now: number): number {
  const ev = e.evento;
  return ev && now < ev.ate && (ev.de === undefined || now >= ev.de) ? ev.multiplicador : 1;
}
export function eventoAtivo(e: Economia, now: number): EventoGlobal | null {
  return multiplicadorMoedas(e, now) > 1 ? e.evento : null;
}

const BR_OFFSET_MS = 3 * 3600_000;
/** Dia (fuso de Brasília, UTC-3) em "AAAA-MM-DD". */
export function diaBR(now: number): string {
  return new Date(now - BR_OFFSET_MS).toISOString().slice(0, 10);
}
/** Semana (começa na segunda-feira, fuso de Brasília): data da segunda em "AAAA-MM-DD". */
export function semanaBR(now: number): string {
  const d = new Date(now - BR_OFFSET_MS);
  const dow = (d.getUTCDay() + 6) % 7; // segunda = 0
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow)).toISOString().slice(0, 10);
}

function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
/** Escolha determinística (mesma data = mesmas missões para todo mundo). */
export function escolherMissoes(defs: MissaoDef[], qtd: number, chave: string): MissaoDef[] {
  return [...defs].sort((a, b) => hash32(`${chave}|${a.id}`) - hash32(`${chave}|${b.id}`) || (a.id < b.id ? -1 : 1)).slice(0, Math.max(0, qtd));
}
/** As missões que valem agora: {diarias, semanais}. */
export function missoesDeHoje(e: Economia, now: number): { diarias: MissaoDef[]; semanais: MissaoDef[] } {
  return {
    diarias: escolherMissoes(e.missoesDiarias, e.qtdDiarias, `d:${diaBR(now)}`),
    semanais: escolherMissoes(e.missoesSemanais, e.qtdSemanais, `s:${semanaBR(now)}`),
  };
}
