/**
 * Economia do app (Fase M): catálogo da loja, pacotes de moedas, missões, curva de nível e evento global.
 * Tudo é PURO (sem rede). O padrão mora aqui no código; o ADM pode sobrescrever com JSON no KV (`economia:v1`),
 * que é validado: se estiver inválido, vale o padrão.
 */
import type { Env } from '../types';
import { RARIDADES_SKIN, TIPOS_BAU, type RaridadeSkin } from './skins';
import type { CopiasDef } from './copias';
import type { BotsDef, FaixaBot } from './bots';
import type { MercadoDef } from './mercado';
import type { EnvioDef, TrocasDef } from './trocas';

export const TIPOS_ITEM = ['tabuleiro', 'pecas', 'tema', 'acessorio', 'efeito', 'moldura', 'titulo'] as const;
export type TipoItem = (typeof TIPOS_ITEM)[number];
/** bot/botv: partida terminada / vitória contra o computador (o app informa; o servidor limita por dia e por intervalo). */
export const TIPOS_EVENTO = ['licao', 'exercicio', 'prova', 'puzzle', 'partida', 'vitoria', 'sequencia', 'bot', 'botv', 'perfeita'] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

export interface ItemLoja { id: string; tipo: TipoItem; nome: string; preco: number; ativo: boolean }
export interface Pacote { productId: string; nome: string; moedas: number; ativo: boolean }
export interface MissaoDef { id: string; texto: string; meta: number; evento: TipoEvento; moedas: number; xp: number }
export interface LimiteEvento { porChamada: number; porDia: number; /** Intervalo mínimo entre dois eventos do mesmo tipo (s). */ intervaloSeg?: number }
/** Eventos que só o servidor conta (fim de partida online): o app não pode declará-los. */
export const EVENTOS_SERVIDOR: readonly TipoEvento[] = ['partida', 'vitoria'];
export interface EventoGlobal { nome: string; multiplicador: number; de?: number; ate: number }
export interface CurvaNivel { base: number; passo: number }
export const RARIDADES = ['comum', 'boa', 'rara', 'lendaria'] as const;
export type Raridade = (typeof RARIDADES)[number];
/** Faixa do baú: sorteada com probabilidade proporcional a `peso`; paga um valor entre `min` e `max` moedas. */
export interface FaixaBau { peso: number; min: number; max: number; raridade: Raridade }
export interface BauDef { xp: number; faixas: FaixaBau[] }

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
  /** Baú diário grátis: 1 por dia, recompensa variável (não conta no teto de missões nem no evento "dobro"). */
  bau: BauDef;
  /** Vitrine de 12 em 12 horas (itens da coleção com preço fixo). */
  vitrine: VitrineDef;
  /** Repetido de baú vira cópia extra na coleção (desmanchável; base do mercado). Desligado = vira moedas, como antes. */
  copias: CopiasDef;
  /** Moedas e baús por vitória contra bot, por faixa de rating (ver economia/bots.ts). */
  bots: BotsDef;
  /** Mercado entre jogadores: taxas, limites, faixas de preço e quem pode usar (ver economia/mercado.ts). */
  mercado: MercadoDef;
  /** Trocas diretas entre amigos com fichas (ver economia/trocas.ts). */
  trocas: TrocasDef;
  /** Envio de moedas entre jogadores: limites, taxa e quem pode usar (ver economia/trocas.ts). */
  envio: EnvioDef;
}

export interface VitrineDef {
  ativa: boolean;
  /** Preço de cada raridade (moedas). O presente da rodada sai de graça. */
  precos: Record<RaridadeSkin, number>;
}

export const CHAVE_ECONOMIA = 'economia:v1';
export const NIVEL_MAX = 100;

export const PADRAO: Economia = {
  // ids = os do app: tab-<id do tabuleiro>, pecas-<id do conjunto>, tema-<id do tema>, acc-<id do acessório>, titulo-<id do título de loja>
  itens: [
    { id: 'tab-tangerina', tipo: 'tabuleiro', nome: 'Tabuleiro tangerina', preco: 300, ativo: true },
    { id: 'tab-rubro-negro', tipo: 'tabuleiro', nome: 'Tabuleiro rubro-negro', preco: 400, ativo: true },
    { id: 'tab-mogno', tipo: 'tabuleiro', nome: 'Tabuleiro de mogno', preco: 450, ativo: true },
    { id: 'tab-listrado', tipo: 'tabuleiro', nome: 'Tabuleiro listrado', preco: 400, ativo: true },
    { id: 'pecas-brilho', tipo: 'pecas', nome: 'Peças Brilho 3D', preco: 500, ativo: true },
    { id: 'pecas-bronze', tipo: 'pecas', nome: 'Peças Ouro velho', preco: 500, ativo: true },
    { id: 'pecas-entalhe', tipo: 'pecas', nome: 'Peças Entalhe', preco: 400, ativo: true },
    { id: 'tab-marmore', tipo: 'tabuleiro', nome: 'Tabuleiro de mármore', preco: 500, ativo: true },
    { id: 'tab-oceano', tipo: 'tabuleiro', nome: 'Tabuleiro oceano', preco: 400, ativo: true },
    { id: 'tab-areia', tipo: 'tabuleiro', nome: 'Tabuleiro areia do deserto', preco: 400, ativo: true },
    { id: 'tab-neon', tipo: 'tabuleiro', nome: 'Tabuleiro neon', preco: 600, ativo: true },
    { id: 'tab-nogueira', tipo: 'tabuleiro', nome: 'Tabuleiro nogueira', preco: 450, ativo: true },
    { id: 'tab-marmore-verde', tipo: 'tabuleiro', nome: 'Tabuleiro mármore verde', preco: 500, ativo: true },
    { id: 'tab-vidro-azul', tipo: 'tabuleiro', nome: 'Tabuleiro vidro fosco azul', preco: 500, ativo: true },
    { id: 'tab-metal', tipo: 'tabuleiro', nome: 'Tabuleiro metal escovado', preco: 450, ativo: true },
    { id: 'pecas-chessnut', tipo: 'pecas', nome: 'Peças castanha', preco: 400, ativo: true },
    { id: 'pecas-rhosgfx', tipo: 'pecas', nome: 'Peças gráficas', preco: 400, ativo: true },
    { id: 'pecas-fantasy', tipo: 'pecas', nome: 'Peças de fantasia', preco: 500, ativo: true },
    { id: 'pecas-spatial', tipo: 'pecas', nome: 'Peças espaciais', preco: 400, ativo: true },
    { id: 'pecas-celtic', tipo: 'pecas', nome: 'Peças celtas', preco: 400, ativo: true },
    { id: 'pecas-firi', tipo: 'pecas', nome: 'Peças Firi', preco: 500, ativo: true },
    { id: 'pecas-totoy', tipo: 'pecas', nome: 'Peças Totoy', preco: 500, ativo: true },
    { id: 'tema-aurora', tipo: 'tema', nome: 'Tema Aurora', preco: 300, ativo: true },
    { id: 'tema-floresta', tipo: 'tema', nome: 'Tema Floresta', preco: 300, ativo: true },
    { id: 'tema-poente', tipo: 'tema', nome: 'Tema Poente', preco: 400, ativo: true },
    { id: 'tema-neon', tipo: 'tema', nome: 'Tema Neon', preco: 500, ativo: true },
    { id: 'tema-menta', tipo: 'tema', nome: 'Tema Menta', preco: 300, ativo: true },
    { id: 'tema-areia', tipo: 'tema', nome: 'Tema Areia', preco: 300, ativo: true },
    { id: 'tema-sakura', tipo: 'tema', nome: 'Tema Sakura', preco: 400, ativo: true },
    { id: 'tema-cereja', tipo: 'tema', nome: 'Tema Cereja', preco: 300, ativo: true },
    { id: 'tema-vinho', tipo: 'tema', nome: 'Tema Vinho', preco: 300, ativo: true },
    { id: 'tema-marsala', tipo: 'tema', nome: 'Tema Marsala', preco: 400, ativo: true },
    { id: 'acc-gorro', tipo: 'acessorio', nome: 'Gorro do Clever Hans', preco: 250, ativo: true },
    { id: 'acc-monoculo', tipo: 'acessorio', nome: 'Monóculo do Clever Hans', preco: 200, ativo: true },
    { id: 'acc-capa', tipo: 'acessorio', nome: 'Capa do Clever Hans', preco: 350, ativo: true },
    { id: 'acc-fone', tipo: 'acessorio', nome: 'Fone do Clever Hans', preco: 300, ativo: true },
    { id: 'acc-laco', tipo: 'acessorio', nome: 'Bandana do Clever Hans', preco: 150, ativo: true },
    { id: 'titulo-estrategista', tipo: 'titulo', nome: 'Título: Estrategista', preco: 800, ativo: true },
    { id: 'titulo-gambito-de-ouro', tipo: 'titulo', nome: 'Título: Gambito de Ouro', preco: 900, ativo: true },
    { id: 'titulo-xeque-mate', tipo: 'titulo', nome: 'Título: Xeque-mate', preco: 1000, ativo: true },
  ],
  pacotes: [
    { productId: 'moedas_500', nome: '500 Fragmentos', moedas: 500, ativo: true },
    { productId: 'moedas_1200', nome: '1.200 Fragmentos', moedas: 1200, ativo: true },
    { productId: 'moedas_3000', nome: '3.000 Fragmentos', moedas: 3000, ativo: true },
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
    puzzle: { porChamada: 5, porDia: 300, intervaloSeg: 10 },
    partida: { porChamada: 1, porDia: 30 },
    vitoria: { porChamada: 1, porDia: 30 },
    sequencia: { porChamada: 1, porDia: 1 },
    bot: { porChamada: 1, porDia: 30, intervaloSeg: 60 },
    botv: { porChamada: 1, porDia: 20, intervaloSeg: 60 },
    perfeita: { porChamada: 1, porDia: 10, intervaloSeg: 20 },
  },
  tetoMoedasDia: 600,
  nivel: { base: 100, passo: 50 },
  evento: null,
  bau: {
    xp: 20,
    faixas: [
      { peso: 60, min: 10, max: 20, raridade: 'comum' },
      { peso: 30, min: 25, max: 40, raridade: 'boa' },
      { peso: 9, min: 60, max: 60, raridade: 'rara' },
      { peso: 1, min: 100, max: 100, raridade: 'lendaria' },
    ],
  },
  vitrine: { ativa: true, precos: { comum: 100, raro: 300, epico: 800, mitico: 2000, lendario: 5000 } },
  copias: { ativa: true, maxPorItem: 20 },
  // = BOTS_PADRAO (economia/bots.ts); literal aqui para o catálogo não depender da carteira
  bots: { ativa: true, moedas: { iniciante: 5, intermediario: 10, avancado: 15, mestre: 25 }, porDia: 10, intervaloSeg: 60, baus: { avancado: 'prata', mestre: 'real' } },
  // = MERCADO_PADRAO (economia/mercado.ts)
  mercado: {
    ativa: true, taxaPct: 10, taxaAnuncio: 5, duracaoH: 48, maxAtivos: 5, comprasDia: 10, esperaH: 72,
    faixas: { comum: { min: 50, max: 300 }, raro: { min: 150, max: 900 }, epico: { min: 400, max: 2400 }, mitico: { min: 1000, max: 6000 }, lendario: { min: 2500, max: 15000 } },
    nivelMin: 10, diasMin: 7, partidasMin: 3, exigeEmail: true,
  },
  // = TROCAS_PADRAO e ENVIO_PADRAO (economia/trocas.ts)
  trocas: { ativa: true, amizadeDias: 3, proporcao: 3, maxItens: 6, maxAbertas: 3, duracaoH: 24, esperaH: 72, nivelMin: 10, diasMin: 7, partidasMin: 3, exigeEmail: true },
  envio: { ativa: true, minimo: 10, porDia: 500, porSemana: 2000, recebeDia: 1000, taxaPct: 5, travaH: 24, nivelMin: 10, diasMin: 7, partidasMin: 3, exigeEmail: true },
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
    out.push({ productId: x.productId, nome: (x.nome as string | undefined) ?? `${x.moedas} Fragmentos`, moedas: x.moedas as number, ativo: x.ativo !== false });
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

function bau(v: unknown, erros: string[]): BauDef | null {
  if (!ehObj(v) || !inteiro(v.xp, 0, 100_000) || !Array.isArray(v.faixas) || v.faixas.length < 1 || v.faixas.length > 10) return (erros.push('bau inválido'), null);
  const faixas: FaixaBau[] = [];
  for (const [i, f] of v.faixas.entries()) {
    if (!ehObj(f) || !inteiro(f.peso, 1, 1_000_000) || !inteiro(f.min, 1, 100_000) || !inteiro(f.max, 1, 100_000) || (f.max as number) < (f.min as number)
      || !(RARIDADES as readonly string[]).includes(f.raridade as string)) {
      erros.push(`bau.faixas[${i}] inválida`);
      return null;
    }
    faixas.push({ peso: f.peso as number, min: f.min as number, max: f.max as number, raridade: f.raridade as Raridade });
  }
  return { xp: v.xp as number, faixas };
}

function vitrine(v: unknown, erros: string[]): VitrineDef | null {
  const p = ehObj(v) ? v.precos : undefined;
  if (!ehObj(v) || typeof v.ativa !== 'boolean' || !ehObj(p) || !RARIDADES_SKIN.every((r) => inteiro(p[r], 1, 1_000_000))) return (erros.push('vitrine inválida'), null);
  return { ativa: v.ativa, precos: Object.fromEntries(RARIDADES_SKIN.map((r) => [r, p[r] as number])) as Record<RaridadeSkin, number> };
}

function copias(v: unknown, erros: string[]): CopiasDef | null {
  // teto 99 = MAX_COPIAS_ITEM (economia/copias.ts)
  if (!ehObj(v) || typeof v.ativa !== 'boolean' || !inteiro(v.maxPorItem, 1, 99)) return (erros.push('copias inválida'), null);
  return { ativa: v.ativa, maxPorItem: v.maxPorItem as number };
}

const FAIXAS: readonly FaixaBot[] = ['iniciante', 'intermediario', 'avancado', 'mestre'];
function bots(v: unknown, erros: string[]): BotsDef | null {
  const m = ehObj(v) ? v.moedas : undefined;
  const b = ehObj(v) && v.baus !== undefined ? v.baus : {};
  if (!ehObj(v) || typeof v.ativa !== 'boolean' || !ehObj(m) || !FAIXAS.every((f) => inteiro(m[f], 0, 500))
    || !inteiro(v.porDia, 0, 100) || !inteiro(v.intervaloSeg, 0, 3600) || !ehObj(b)
    || Object.entries(b).some(([f, t]) => !FAIXAS.includes(f as FaixaBot) || !(TIPOS_BAU as readonly unknown[]).includes(t))) return (erros.push('bots inválida'), null);
  return { ativa: v.ativa, moedas: Object.fromEntries(FAIXAS.map((f) => [f, m[f] as number])) as Record<FaixaBot, number>, porDia: v.porDia as number, intervaloSeg: v.intervaloSeg as number, baus: { ...b } as BotsDef['baus'] };
}

function mercado(v: unknown, erros: string[]): MercadoDef | null {
  const f = ehObj(v) ? v.faixas : undefined;
  if (!ehObj(v) || typeof v.ativa !== 'boolean' || !inteiro(v.taxaPct, 0, 50) || !inteiro(v.taxaAnuncio, 0, 1000) || !inteiro(v.duracaoH, 1, 168)
    || !inteiro(v.maxAtivos, 1, 50) || !inteiro(v.comprasDia, 1, 100) || !inteiro(v.esperaH, 0, 720) || !inteiro(v.nivelMin, 0, 1000)
    || !inteiro(v.diasMin, 0, 365) || !inteiro(v.partidasMin, 0, 10_000) || typeof v.exigeEmail !== 'boolean' || !ehObj(f)
    || !RARIDADES_SKIN.every((r) => ehObj(f[r]) && inteiro(f[r].min, 1, 1_000_000) && inteiro(f[r].max, f[r].min as number, 1_000_000))) return (erros.push('mercado inválido'), null);
  const faixas = Object.fromEntries(RARIDADES_SKIN.map((r) => { const x = f[r] as Record<string, number>; return [r, { min: x.min, max: x.max }]; })) as MercadoDef['faixas'];
  return {
    ativa: v.ativa, taxaPct: v.taxaPct as number, taxaAnuncio: v.taxaAnuncio as number, duracaoH: v.duracaoH as number, maxAtivos: v.maxAtivos as number,
    comprasDia: v.comprasDia as number, esperaH: v.esperaH as number, faixas, nivelMin: v.nivelMin as number, diasMin: v.diasMin as number,
    partidasMin: v.partidasMin as number, exigeEmail: v.exigeEmail,
  };
}

const requisitosOk = (v: Record<string, unknown>) =>
  typeof v.ativa === 'boolean' && inteiro(v.nivelMin, 0, 1000) && inteiro(v.diasMin, 0, 365) && inteiro(v.partidasMin, 0, 10_000) && typeof v.exigeEmail === 'boolean';
const requisitosDe = (v: Record<string, unknown>) => ({ ativa: v.ativa as boolean, nivelMin: v.nivelMin as number, diasMin: v.diasMin as number, partidasMin: v.partidasMin as number, exigeEmail: v.exigeEmail as boolean });

function trocas(v: unknown, erros: string[]): TrocasDef | null {
  if (!ehObj(v) || !requisitosOk(v) || !inteiro(v.amizadeDias, 0, 365) || !inteiro(v.proporcao, 2, 10) || !inteiro(v.maxItens, 1, 10)
    || !inteiro(v.maxAbertas, 1, 20) || !inteiro(v.duracaoH, 1, 168) || !inteiro(v.esperaH, 0, 720)) return (erros.push('trocas inválida'), null);
  return {
    ...requisitosDe(v), amizadeDias: v.amizadeDias as number, proporcao: v.proporcao as number, maxItens: v.maxItens as number,
    maxAbertas: v.maxAbertas as number, duracaoH: v.duracaoH as number, esperaH: v.esperaH as number,
  };
}

function envio(v: unknown, erros: string[]): EnvioDef | null {
  if (!ehObj(v) || !requisitosOk(v) || !inteiro(v.minimo, 1, 100_000) || !inteiro(v.porDia, 1, 1_000_000) || !inteiro(v.porSemana, 1, 10_000_000)
    || !inteiro(v.recebeDia, 1, 1_000_000) || !inteiro(v.taxaPct, 0, 50) || !inteiro(v.travaH, 0, 720)) return (erros.push('envio inválido'), null);
  return {
    ...requisitosDe(v), minimo: v.minimo as number, porDia: v.porDia as number, porSemana: v.porSemana as number,
    recebeDia: v.recebeDia as number, taxaPct: v.taxaPct as number, travaH: v.travaH as number,
  };
}

/** Sorteia a recompensa do baú. `r1`/`r2` ∈ [0,1): escolhem a faixa (por peso) e o valor dentro dela. Puro e testável. */
export function sortearBau(b: BauDef, r1: number, r2: number): { moedas: number; xp: number; raridade: Raridade } {
  const total = b.faixas.reduce((t, f) => t + f.peso, 0);
  let alvo = Math.min(Math.max(r1, 0), 0.999999999) * total;
  let faixa = b.faixas[b.faixas.length - 1];
  for (const f of b.faixas) {
    if (alvo < f.peso) { faixa = f; break; }
    alvo -= f.peso;
  }
  const moedas = faixa.min + Math.floor(Math.min(Math.max(r2, 0), 0.999999999) * (faixa.max - faixa.min + 1));
  return { moedas, xp: b.xp, raridade: faixa.raridade };
}

export type ResultadoEconomia = { ok: true; economia: Economia } | { ok: false; erros: string[] };

/** Valida um JSON de sobrescrita (qualquer subconjunto das seções) e o junta ao padrão. */
export function validarEconomia(raw: unknown): ResultadoEconomia {
  const erros: string[] = [];
  if (!ehObj(raw)) return { ok: false, erros: ['economia: objeto esperado'] };
  const e: Economia = structuredClone(PADRAO);
  const conhecidas = new Set(['itens', 'pacotes', 'missoesDiarias', 'missoesSemanais', 'qtdDiarias', 'qtdSemanais', 'limites', 'tetoMoedasDia', 'nivel', 'evento', 'bau', 'vitrine', 'copias', 'bots', 'mercado', 'trocas', 'envio']);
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
  if (raw.bau !== undefined) e.bau = bau(raw.bau, erros) ?? e.bau;
  if (raw.vitrine !== undefined) e.vitrine = vitrine(raw.vitrine, erros) ?? e.vitrine;
  if (raw.copias !== undefined) e.copias = copias(raw.copias, erros) ?? e.copias;
  if (raw.bots !== undefined) e.bots = bots(raw.bots, erros) ?? e.bots;
  if (raw.mercado !== undefined) e.mercado = mercado(raw.mercado, erros) ?? e.mercado;
  if (raw.trocas !== undefined) e.trocas = trocas(raw.trocas, erros) ?? e.trocas;
  if (raw.envio !== undefined) e.envio = envio(raw.envio, erros) ?? e.envio;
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

/** Início (ms UTC) do próximo dia de Brasília, em ISO. */
export function proximoDiaBR(now: number): string {
  const [a, m, d] = diaBR(now).split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + 1) + BR_OFFSET_MS).toISOString();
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

export function hash32(s: string): number {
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
