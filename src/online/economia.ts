// Cliente da economia (Fase M3): carteira, missões e fila de eventos. Moedas são autoridade do servidor: o app só mostra.
// Sem conta, sem servidor configurado ou offline: nada trava; os eventos ficam na fila local (src/progress/jornada.ts) e vão depois.
import { ApiError, baseUrl, chamar, lerConta, onlineConfigurado } from './api';
import { descontarFila, filaDaConta, type ItemFila, type TipoMissaoCliente } from '../progress/jornada';

export interface NivelServidor { nivel: number; xp: number; xpNoNivel: number; xpDoNivel: number; xpProximo: number | null; faltam: number | null }
export interface MissaoServidor {
  id: string; texto: string; evento: string; meta: number;
  /** Progresso atual (0..meta), já limitado pelo servidor. */
  progresso: number; resgatada: boolean; pronta: boolean;
  recompensa: { moedas: number; xp: number };
}
export interface Missoes { dia: string; semana: string; diarias: MissaoServidor[]; semanais: MissaoServidor[] }
export interface EventoGlobalSrv { nome: string; multiplicador: number; de?: number; ate: number }
export interface BausSrv { madeira: number; prata: number; real: number; mestre: number; semEpico: number; vitorias: number; gratisHoje: number }
export type TipoBauApp = 'madeira' | 'prata' | 'real' | 'mestre';
/** Resposta de uma vitória contra bot: moedas (0 fora do teto do dia) e o baú da primeira vitória do dia na faixa, se houver. */
export interface RespVitoriaBot { ok: boolean; faixa: 'iniciante' | 'intermediario' | 'avancado' | 'mestre'; moedas: number; bau: TipoBauApp | null; vitoriasHoje: number; porDia: number; limiteDia: boolean; saldo: number; moedasGanhas: number; baus?: BausSrv }
export interface RespBauSkin { ok: boolean; saldo: number; moedasGanhas: number; baus: BausSrv; inventario: string[]; item?: string; raridade?: 'comum' | 'raro' | 'epico' | 'mitico' | 'lendario'; repetido?: boolean; moedas?: number; garantido?: boolean; copia?: boolean; copias?: Record<string, number> }
export interface Carteira {
  baus?: BausSrv;
  /** Saldo que veio do jogo (só ele compra baú). */
  moedasGanhas?: number;
  moedas: number;
  inventario: string[];
  /** Itens presos à conta (pagos com moedas compradas ou ganhos de presente): não desmancham. */
  vinculados?: string[];
  /** Cópias extras de cada item (além da que está no inventário); vêm de baú e podem ser desmanchadas. */
  copias?: Record<string, number>;
  xp: number;
  nivel: NivelServidor;
  permissoes?: Record<string, boolean>;
  missoes: Missoes;
  evento: EventoGlobalSrv | null;
  historicoMoedas: unknown[];
  bau?: { abertoHoje: boolean; proximoEm?: number | null };
}
export type RaridadeBau = 'comum' | 'boa' | 'rara' | 'lendaria';
export interface RespBau { ok: boolean; ganhou: { moedas: number; xp: number; raridade: RaridadeBau }; saldo: number; xp: number; nivel: NivelServidor; proximoEm?: number | null }
export interface RespProgresso { ok: boolean; aplicado: number; limiteDia?: number; missoes?: Missoes }
export interface RespResgate { ok: boolean; ganhou: { moedas: number; xp: number }; saldo: number; xp: number; nivel: NivelServidor; multiplicador: number; missoes: Missoes }

export const progressoDe = (m: MissaoServidor): number => Math.max(0, Math.min(m.meta, m.progresso ?? 0));
export const resgatada = (m: MissaoServidor): boolean => !!m.resgatada;
export const completa = (m: MissaoServidor): boolean => progressoDe(m) >= m.meta;
export const podeResgatar = (m: MissaoServidor): boolean => completa(m) && !resgatada(m);

export type TipoItem = 'tabuleiro' | 'pecas' | 'tema' | 'acessorio' | 'efeito' | 'moldura' | 'titulo';
export interface ItemLojaSrv { id: string; tipo: TipoItem; nome: string; preco: number }
export interface PacoteSrv { productId: string; nome: string; moedas: number }
export interface LojaSrv { itens: ItemLojaSrv[]; pacotes: PacoteSrv[]; evento: EventoGlobalSrv | null }
export interface RespCompraItem { ok: boolean; itemId: string; preco: number; saldo: number; jaTinha: boolean; inventario: string[] }
export interface RespCompraMoedas { ok: boolean; creditado?: boolean; jaCreditado?: boolean; moedas?: number; saldo: number }
export type RaridadeSkinSrv = 'comum' | 'raro' | 'epico' | 'mitico' | 'lendario';
export interface OfertaVitrine { vaga: number; itemId: string; raridade: RaridadeSkinSrv; preco: number; presente: boolean }
export interface VitrineSrv { rodada: number; inicio: string; proximaEm: string; ofertas: OfertaVitrine[] }
export interface RespCompraVitrine { ok: boolean; itemId: string; preco: number; preso: boolean; saldo: number; moedasGanhas: number; inventario: string[]; vinculados: string[]; copias?: Record<string, number> }
export interface RespDesmanche { ok: boolean; itemId: string; qtd?: number; moedas: number; saldo: number; moedasGanhas: number; inventario: string[]; vinculados: string[]; copias?: Record<string, number> }
export interface MovMoeda { em: number; delta: number; motivo: string; saldo: number }

// ---- Mercado entre jogadores (fase 3): anúncios com preço fixo, item guardado pelo servidor até vender ou voltar
export interface FaixaPrecoSrv { min: number; max: number }
export interface RegrasMercado {
  taxaPct: number; taxaAnuncio: number; duracaoH: number; maxAtivos: number; comprasDia: number; esperaH: number;
  faixas: Record<RaridadeSkinSrv, FaixaPrecoSrv>; nivelMin: number; diasMin: number; partidasMin: number; exigeEmail: boolean;
}
export interface AnuncioSrv { id: string; apelido: string; itemId: string; raridade: RaridadeSkinSrv; preco: number; expira: number }
export type EstadoAnuncioSrv = 'ativo' | 'vendendo' | 'vendido' | 'expirado' | 'cancelado';
export interface MeuAnuncioSrv extends AnuncioSrv { estado: EstadoAnuncioSrv; liquido: number; fimEm?: number }
export interface MercadoSrv {
  aberto: boolean; regras: RegrasMercado; podeUsar: boolean; motivo: string | null; mensagem: string | null;
  comprasHoje: number; vendiveis: Record<string, number>; saldo: number; moedasGanhas: number;
  anuncios: AnuncioSrv[]; meus: MeuAnuncioSrv[]; medias: Record<string, { media: number; vendas: number }>;
}
export interface RespMercado { ok: boolean; saldo: number; moedasGanhas: number; inventario: string[]; vinculados: string[]; copias?: Record<string, number>; devolvido?: boolean; anuncio?: AnuncioSrv | MeuAnuncioSrv }

export const economia = {
  loja: (token: string) => chamar<LojaSrv>('GET', '/online/loja', undefined, token),
  comprarItem: (token: string, itemId: string) => chamar<RespCompraItem>('POST', '/online/loja/comprar', { itemId }, token),
  comprarMoedas: (token: string, productId: string, purchaseToken: string) => chamar<RespCompraMoedas>('POST', '/online/moedas/compra', { productId, purchaseToken }, token),
  carteira: (token: string) => chamar<Carteira>('GET', '/online/carteira', undefined, token),
  progresso: (token: string, tipo: TipoMissaoCliente, n: number) => chamar<RespProgresso>('POST', '/online/missoes/progresso', { tipo, n }, token),
  bau: (token: string) => chamar<RespBau>('POST', '/online/bau', undefined, token),
  bauSkin: (token: string, acao: 'abrir' | 'comprar', bau: TipoBauApp) => chamar<RespBauSkin>('POST', `/online/baus/${acao}`, { bau }, token),
  vitoriaBot: (token: string, rating: number) => chamar<RespVitoriaBot>('POST', '/online/bots/vitoria', { rating: Math.round(rating) }, token),
  resgatar: (token: string, missaoId: string) => chamar<RespResgate>('POST', '/online/missoes/resgatar', { missaoId }, token),
  vitrine: (token: string) => chamar<VitrineSrv>('GET', '/online/vitrine', undefined, token),
  comprarVitrine: (token: string, vaga: number, itemId: string) => chamar<RespCompraVitrine>('POST', '/online/vitrine/comprar', { vaga, itemId }, token),
  desmanchar: (token: string, itemId: string, qtd = 1) => chamar<RespDesmanche>('POST', '/online/colecao/desmanchar', { itemId, qtd }, token),
  mercado: (token: string) => chamar<MercadoSrv>('GET', '/online/mercado', undefined, token),
  anunciar: (token: string, itemId: string, preco: number) => chamar<RespMercado>('POST', '/online/mercado/anunciar', { itemId, preco: Math.round(preco) }, token),
  comprarAnuncio: (token: string, anuncioId: string) => chamar<RespMercado>('POST', '/online/mercado/comprar', { anuncioId }, token),
  cancelarAnuncio: (token: string, anuncioId: string) => chamar<RespMercado>('POST', '/online/mercado/cancelar', { anuncioId }, token),
};

const numero = (v: unknown, pad = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : pad);
function normMissao(m: unknown): MissaoServidor | null {
  if (!m || typeof m !== 'object') return null;
  const x = m as Partial<MissaoServidor>;
  const meta = Math.floor(numero(x.meta));
  if (typeof x.id !== 'string' || meta < 1) return null; // meta 0 daria divisão por zero
  const rec = (x.recompensa ?? {}) as { moedas?: number; xp?: number };
  return {
    id: x.id, texto: typeof x.texto === 'string' ? x.texto : x.id, evento: typeof x.evento === 'string' ? x.evento : '', meta,
    progresso: Math.max(0, Math.min(meta, numero(x.progresso))), resgatada: !!x.resgatada, pronta: !!x.pronta, recompensa: { moedas: numero(rec.moedas), xp: numero(rec.xp) },
  };
}
export function normalizarMissoes(m: unknown): Missoes {
  const o = (m && typeof m === 'object' ? m : {}) as Partial<Missoes>;
  const lista = (v: unknown) => (Array.isArray(v) ? v.map(normMissao).filter((x): x is MissaoServidor => !!x) : []);
  return { dia: typeof o.dia === 'string' ? o.dia : '', semana: typeof o.semana === 'string' ? o.semana : '', diarias: lista(o.diarias), semanais: lista(o.semanais) };
}
/** Cópias extras por item: só números inteiros positivos. */
export function normalizarCopias(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [id, n] of Object.entries(v as Record<string, unknown>)) if (typeof n === 'number' && Number.isInteger(n) && n > 0) out[id] = n;
  return out;
}
/** Valida a carteira do servidor antes de renderizar (campos ausentes viram valores seguros). */
export function normalizarCarteira(raw: unknown): Carteira | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Partial<Carteira>;
  const n = (c.nivel ?? {}) as Partial<NivelServidor>;
  return {
    moedas: Math.max(0, numero(c.moedas)), inventario: Array.isArray(c.inventario) ? c.inventario.filter((x): x is string => typeof x === 'string') : [], xp: Math.max(0, numero(c.xp)),
    vinculados: Array.isArray(c.vinculados) ? c.vinculados.filter((x): x is string => typeof x === 'string') : [],
    copias: normalizarCopias(c.copias),
    nivel: { nivel: Math.max(1, numero(n.nivel, 1)), xp: numero(n.xp), xpNoNivel: numero(n.xpNoNivel), xpDoNivel: numero(n.xpDoNivel), xpProximo: n.xpProximo ?? null, faltam: n.faltam ?? null },
    permissoes: c.permissoes, missoes: normalizarMissoes(c.missoes), evento: c.evento && typeof c.evento === 'object' ? c.evento : null,
    historicoMoedas: Array.isArray(c.historicoMoedas) ? c.historicoMoedas : [],
    baus: c.baus && typeof c.baus === 'object' ? { madeira: numero(c.baus.madeira), prata: numero(c.baus.prata), real: numero(c.baus.real), mestre: numero(c.baus.mestre), semEpico: numero(c.baus.semEpico), vitorias: numero(c.baus.vitorias), gratisHoje: numero(c.baus.gratisHoje) } : undefined,
    moedasGanhas: Math.max(0, numero(c.moedasGanhas)),
    bau: c.bau && typeof c.bau === 'object' ? { abertoHoje: !!c.bau.abertoHoje, proximoEm: c.bau.proximoEm ?? null } : undefined,
  };
}

/** Valida a resposta de GET /online/vitrine (ofertas malformadas saem). */
export function normalizarVitrine(raw: unknown): VitrineSrv | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Partial<VitrineSrv>;
  if (typeof v.proximaEm !== 'string' || !Array.isArray(v.ofertas)) return null;
  const RAR: readonly string[] = ['comum', 'raro', 'epico', 'mitico', 'lendario'];
  const ofertas = v.ofertas.filter((o): o is OfertaVitrine => !!o && typeof o === 'object' && Number.isInteger(o.vaga) && typeof o.itemId === 'string'
    && RAR.includes(o.raridade) && Number.isInteger(o.preco) && o.preco >= 0 && typeof o.presente === 'boolean');
  return { rodada: numero(v.rodada), inicio: typeof v.inicio === 'string' ? v.inicio : '', proximaEm: v.proximaEm, ofertas };
}

const RARIDADES_APP: readonly RaridadeSkinSrv[] = ['comum', 'raro', 'epico', 'mitico', 'lendario'];
const ESTADOS_ANUNCIO: readonly string[] = ['ativo', 'vendendo', 'vendido', 'expirado', 'cancelado'];
function anuncioOk(x: unknown): x is AnuncioSrv {
  const a = x as Partial<AnuncioSrv> | null;
  return !!a && typeof a === 'object' && typeof a.id === 'string' && typeof a.itemId === 'string' && RARIDADES_APP.includes(a.raridade as RaridadeSkinSrv)
    && Number.isInteger(a.preco) && (a.preco as number) > 0 && typeof a.apelido === 'string';
}

/** Valida a resposta de GET /online/mercado (anúncios malformados saem; regras ausentes = mercado fechado). */
export function normalizarMercado(raw: unknown): MercadoSrv | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<MercadoSrv>;
  const r = m.regras as Partial<RegrasMercado> | undefined;
  if (!r || typeof r !== 'object' || !r.faixas || !RARIDADES_APP.every((x) => Number.isInteger(r.faixas?.[x]?.min) && Number.isInteger(r.faixas?.[x]?.max))) return null;
  const vendiveis: Record<string, number> = {};
  for (const [id, n] of Object.entries(m.vendiveis ?? {})) if (Number.isInteger(n) && n > 0) vendiveis[id] = n;
  const medias: Record<string, { media: number; vendas: number }> = {};
  for (const [id, v] of Object.entries(m.medias ?? {})) if (v && Number.isFinite(v.media) && Number.isFinite(v.vendas)) medias[id] = { media: v.media, vendas: v.vendas };
  return {
    aberto: m.aberto === true, regras: r as RegrasMercado, podeUsar: m.podeUsar === true, motivo: typeof m.motivo === 'string' ? m.motivo : null,
    mensagem: typeof m.mensagem === 'string' ? m.mensagem : null, comprasHoje: Math.max(0, numero(m.comprasHoje)), vendiveis,
    saldo: Math.max(0, numero(m.saldo)), moedasGanhas: Math.max(0, numero(m.moedasGanhas)),
    anuncios: Array.isArray(m.anuncios) ? m.anuncios.filter(anuncioOk) : [],
    meus: Array.isArray(m.meus) ? m.meus.filter((a): a is MeuAnuncioSrv => anuncioOk(a) && ESTADOS_ANUNCIO.includes((a as MeuAnuncioSrv).estado) && Number.isFinite((a as MeuAnuncioSrv).liquido)) : [],
    medias,
  };
}

/** Quanto o vendedor recebe por uma venda (a taxa arredonda para cima, como no servidor). */
export const liquidoVenda = (preco: number, taxaPct: number) => preco - Math.ceil((preco * taxaPct) / 100);

/** Valida a resposta de GET /online/loja (ignora entradas malformadas). */
export function normalizarLoja(raw: unknown): LojaSrv | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as { itens?: unknown; pacotes?: unknown; evento?: unknown };
  const itens: ItemLojaSrv[] = [];
  for (const x of Array.isArray(o.itens) ? o.itens : []) {
    const i = x as Partial<ItemLojaSrv> | null;
    if (i && typeof i.id === 'string' && typeof i.tipo === 'string' && Number.isFinite(i.preco) && (i.preco as number) >= 0) itens.push({ id: i.id, tipo: i.tipo, nome: typeof i.nome === 'string' ? i.nome : i.id, preco: Math.floor(i.preco as number) });
  }
  const pacotes: PacoteSrv[] = [];
  for (const x of Array.isArray(o.pacotes) ? o.pacotes : []) {
    const p = x as Partial<PacoteSrv> | null;
    if (p && typeof p.productId === 'string' && Number.isFinite(p.moedas) && (p.moedas as number) > 0) pacotes.push({ productId: p.productId, nome: typeof p.nome === 'string' ? p.nome : `${p.moedas} moedas`, moedas: Math.floor(p.moedas as number) });
  }
  return { itens, pacotes, evento: o.evento && typeof o.evento === 'object' ? (o.evento as EventoGlobalSrv) : null };
}

/** Histórico de moedas vindo da carteira (entradas inválidas somem). */
export function normalizarHistorico(h: unknown): MovMoeda[] {
  if (!Array.isArray(h)) return [];
  const out: MovMoeda[] = [];
  for (const x of h) {
    const m = x as Partial<MovMoeda> | null;
    if (m && Number.isFinite(m.em) && Number.isFinite(m.delta) && Number.isFinite(m.saldo) && typeof m.motivo === 'string') out.push({ em: m.em as number, delta: m.delta as number, motivo: m.motivo, saldo: m.saldo as number });
  }
  return out;
}

/** Texto amigável do motivo de uma movimentação ("loja:tema-neon" -> "Compra na Loja: tema-neon"). */
export function rotuloMotivo(motivo: string, nomeItem?: (id: string) => string | undefined): string {
  if (motivo.startsWith('loja:')) { const id = motivo.slice(5); return `Compra na Loja: ${nomeItem?.(id) ?? id}`; }
  if (motivo.startsWith('vitrine:')) { const id = motivo.slice(8); return `Compra na vitrine: ${nomeItem?.(id) ?? id}`; }
  if (motivo.startsWith('mercado:')) {
    const [, tipo, id = ''] = motivo.split(':');
    const nome = nomeItem?.(id) ?? id;
    if (tipo === 'compra') return `Compra no mercado: ${nome}`;
    if (tipo === 'venda') return `Venda no mercado: ${nome}`;
    if (tipo === 'anuncio') return `Anúncio no mercado: ${nome}`;
    if (tipo === 'devolucao') return `Anúncio devolvido: ${nome}`;
  }
  if (motivo.startsWith('desmanche:')) { const id = motivo.slice(10); return `Item desmanchado: ${nomeItem?.(id) ?? id}`; }
  if (motivo.startsWith('compra:')) return 'Compra de moedas';
  if (motivo.startsWith('missao:')) return 'Missão resgatada';
  if (motivo.startsWith('bot:')) return 'Vitória contra bot';
  if (motivo === 'bau' || motivo.startsWith('bau')) return 'Baú diário';
  return motivo;
}

export type MotivoResgate = 'incompleta' | 'ja_resgatada' | 'erro';
export function motivoResgate(e: unknown): MotivoResgate {
  if (e instanceof ApiError && e.status === 409) return /já foi resgatada|ja_resgatada/i.test(e.message) ? 'ja_resgatada' : /ainda não|incompleta/i.test(e.message) ? 'incompleta' : 'erro';
  return 'erro';
}

/** Limite por chamada que o servidor aceita (espelha PADRAO.limites.porChamada). Mandar mais só seria cortado. */
export const POR_CHAMADA: Record<TipoMissaoCliente, number> = { licao: 3, exercicio: 10, prova: 1, puzzle: 5, sequencia: 1, bot: 1, botv: 1, perfeita: 1 };

export const temConta = (): boolean => onlineConfigurado() && !!lerConta()?.token;

export interface ResultadoEnvio {
  /** Fila que sobrou (o que falhou por rede/servidor continua; o que o servidor recusou de vez sai). */
  fila: ItemFila[];
  /** Última lista de missões devolvida pelo servidor, se alguma chamada deu certo. */
  missoes: Missoes | null;
  enviou: boolean;
  /** Parou por falha temporária (rede, 5xx, 401/403/404): quem chama deve esperar mais antes de tentar de novo.
   *  429 (intervalo mínimo entre eventos) NÃO é falha: a fila só espera o próximo envio normal, sem atraso crescente. */
  falhou: boolean;
  /** Tipos que bateram o teto diário do servidor nesta rodada (o app avisa o aluno). */
  limiteDia?: TipoMissaoCliente[];
}

type EnviarFn = (tipo: TipoMissaoCliente, n: number) => Promise<RespProgresso>;
/** Só estes status significam "o servidor entendeu e recusou este evento": o item sai da fila. */
const RECUSA_DEFINITIVA = new Set([400, 409, 422]);

/**
 * Envia a fila em ordem, um item por vez. Recusas são silenciosas:
 *  - 400/409/422: descarta só aquele item e segue;
 *  - qualquer outro erro (rede, 401/403/404, 429, 5xx): para e mantém a fila para depois.
 */
export async function enviarFila(fila: readonly ItemFila[], enviar: EnviarFn): Promise<ResultadoEnvio> {
  let restante = fila.map((i) => ({ ...i }));
  let missoes: Missoes | null = null;
  let enviou = false;
  const limiteDia: TipoMissaoCliente[] = [];
  const fim = (falhou: boolean): ResultadoEnvio => ({ fila: restante, missoes, enviou, falhou, ...(limiteDia.length ? { limiteDia } : {}) });
  for (const item of fila) {
    let falta = item.n;
    const tira = (n: number) => { restante = descontarFila(restante, item.tipo, n, item.conta); };
    while (falta > 0) {
      const n = Math.min(falta, POR_CHAMADA[item.tipo] ?? 1);
      try {
        const r = await enviar(item.tipo, n);
        tira(n);
        falta -= n;
        enviou = true;
        if (r?.missoes) missoes = normalizarMissoes(r.missoes);
        if (r && typeof r.aplicado === 'number' && r.aplicado < n && !limiteDia.includes(item.tipo)) limiteDia.push(item.tipo);
        if ((r && r.ok === false) || (r && typeof r.aplicado === 'number' && r.aplicado < n)) { tira(falta); falta = 0; }
      } catch (e) {
        const st = e instanceof ApiError ? e.status : 0;
        if (st === 429) return fim(false); // cedo demais desde o último evento: tenta no próximo envio, sem atraso crescente
        if (!RECUSA_DEFINITIVA.has(st)) return fim(true);
        tira(falta);
        falta = 0;
      }
    }
  }
  return fim(false);
}

/** Envia só os itens da conta logada. Sem conta/servidor: nada sai e a fila volta intacta. */
export async function sincronizarFila(fila: readonly ItemFila[]): Promise<ResultadoEnvio> {
  const conta = lerConta();
  const propria = conta ? filaDaConta(fila, conta.id) : [];
  if (!conta?.token || !onlineConfigurado() || propria.length === 0) return { fila: fila.map((i) => ({ ...i })), missoes: null, enviou: false, falhou: false };
  const r = await enviarFila(propria, (t, n) => economia.progresso(conta.token, t, n));
  return { ...r, fila: [...fila.filter((i) => i.conta !== conta.id).map((i) => ({ ...i })), ...r.fila] };
}

export { baseUrl };
