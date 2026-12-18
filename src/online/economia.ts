// Cliente da economia (Fase M3): carteira, missões e fila de eventos. Moedas são autoridade do servidor: o app só mostra.
// Sem conta, sem servidor configurado ou offline: nada trava; os eventos ficam na fila local (src/progress/jornada.ts) e vão depois.
import { ApiError, baseUrl, chamar, lerConta, onlineConfigurado } from './api';
import { COLECOES } from '../../server/src/economia/historia';
import { descontarFila, filaDaConta, type ItemFila, type TipoMissaoCliente } from '../progress/jornada';

/** Preço no Leilão nos últimos 7 dias (min, max e dias vêm de servidores novos). */
export interface MediaPreco { media: number; vendas: number; min?: number; max?: number; dias?: (number | null)[] }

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
export interface RespBauSkin { ok: boolean; saldo: number; moedasGanhas: number; baus: BausSrv; inventario: string[]; item?: string; raridade?: 'comum' | 'raro' | 'epico' | 'mitico' | 'lendario'; repetido?: boolean; moedas?: number; garantido?: boolean; copia?: boolean; copias?: Record<string, number>;
  /** Quando pediu vários de uma vez (`qtd`): um resultado por baú aberto, na ordem do sorteio. */
  aberturas?: { item: string; raridade: 'comum' | 'raro' | 'epico' | 'mitico' | 'lendario'; repetido: boolean; moedas: number; garantido?: boolean; copia?: boolean }[] }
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
  /** Trilha da semana (ausente em servidor antigo). */
  passe?: PasseSrv | null;
  /** Coleções com bônus: quantos marcos de cada coleção já foram pegos. */
  conjuntos?: Record<string, number>;
}
// ---- Trilha da semana (passe gratuito) e baús por nível. O servidor decide tudo; aqui só mostramos.
export type PremioPasseSrv =
  | { tipo: 'gold'; qtd: number }
  | { tipo: 'fragmentos'; qtd: number }
  | { tipo: 'bau'; bau: TipoBauApp }
  | { tipo: 'ficha'; qtd: number }
  | { tipo: 'item'; raridade: RaridadeSkinSrv };
export interface DegrauPasseSrv { n: number; premios: PremioPasseSrv[]; alcancado: boolean; coletado: boolean }
export interface BauNivelSrv { nivel: number; bau: TipoBauApp; em: number }
export interface PasseSrv {
  semana: string; fimEm: string; xp: number; xpPorDegrau: number; total: number; degrau: number; paraColetar: number;
  itemSemana: string; degraus: DegrauPasseSrv[];
  xpPartidasHoje: number; tetoPartidasDia: number; xpEvento: { partida: number; vitoria: number; bot: number; botv: number };
  entregues: { semana: string; degraus: number } | null;
  nivel: number; proximoBauNivel: { nivel: number; bau: TipoBauApp } | null; bausNivel: BauNivelSrv[];
}
export interface EntregaPasseSrv { degrau: number; premio: PremioPasseSrv; item?: string; repetido?: boolean; copia?: boolean; moedas?: number }
export interface RespPasse {
  ok: boolean; entregas: EntregaPasseSrv[]; passe: PasseSrv; saldo: number; moedasGanhas: number;
  baus: BausSrv; inventario: string[]; copias?: Record<string, number>; fichas?: number;
}

export type RaridadeBau = 'comum' | 'boa' | 'rara' | 'lendaria';
export interface RespBau { ok: boolean; ganhou: { moedas: number; xp: number; raridade: RaridadeBau }; saldo: number; moedasGanhas?: number; xp: number; nivel: NivelServidor; proximoEm?: number | null }
export interface RespProgresso { ok: boolean; aplicado: number; limiteDia?: number; missoes?: Missoes }
export interface RespResgate { ok: boolean; ganhou: { moedas: number; xp: number }; saldo: number; moedasGanhas?: number; xp: number; nivel: NivelServidor; multiplicador: number; missoes: Missoes }

export const progressoDe = (m: MissaoServidor): number => Math.max(0, Math.min(m.meta, m.progresso ?? 0));
export const resgatada = (m: MissaoServidor): boolean => !!m.resgatada;
export const completa = (m: MissaoServidor): boolean => progressoDe(m) >= m.meta;
export const podeResgatar = (m: MissaoServidor): boolean => completa(m) && !resgatada(m);

export type TipoItem = 'tabuleiro' | 'pecas' | 'tema' | 'acessorio' | 'efeito' | 'moldura' | 'titulo';
export interface ItemLojaSrv { id: string; tipo: TipoItem; nome: string; preco: number }
export interface PacoteSrv { productId: string; nome: string; moedas: number }
export interface LojaSrv { itens: ItemLojaSrv[]; pacotes: PacoteSrv[]; evento: EventoGlobalSrv | null }
export interface RespCompraItem { ok: boolean; itemId: string; preco: number; saldo: number; moedasGanhas?: number; jaTinha: boolean; inventario: string[] }
export interface RespCompraMoedas { ok: boolean; creditado?: boolean; jaCreditado?: boolean; moedas?: number; saldo: number; moedasGanhas?: number }
export type RaridadeSkinSrv = 'comum' | 'raro' | 'epico' | 'mitico' | 'lendario';
export interface OfertaVitrine { vaga: number; itemId: string; raridade: RaridadeSkinSrv; preco: number; presente: boolean }
/** Oferta relâmpago: 1 item com desconto que troca a cada hora cheia. */
export interface OfertaRelampagoSrv extends OfertaVitrine { precoCheio: number; fimEm: string }
export interface VitrineSrv { rodada: number; inicio: string; proximaEm: string; ofertas: OfertaVitrine[]; relampago: OfertaRelampagoSrv | null }
export interface RespCompraVitrine { ok: boolean; itemId: string; preco: number; preso: boolean; saldo: number; moedasGanhas: number; inventario: string[]; vinculados: string[]; copias?: Record<string, number> }
export interface RespDesmanche { ok: boolean; itemId: string; qtd?: number; moedas: number; saldo: number; moedasGanhas: number; inventario: string[]; vinculados: string[]; copias?: Record<string, number> }
/** Forja: 3 cópias livres de `de` viraram 1 `item` da raridade de cima. `novo` = não tinha ainda (senão virou cópia extra). */
export interface RespConjunto { ok: boolean; gold: number; item: string | null; saldo: number; moedasGanhas: number; conjuntos: Record<string, number>; inventario: string[]; vinculados: string[]; copias?: Record<string, number> }
export interface RespForja { ok: boolean; de: string; item: string; raridade: 'comum' | 'raro' | 'epico' | 'mitico' | 'lendario'; novo: boolean; inventario: string[]; vinculados: string[]; copias?: Record<string, number> }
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
/** Pedido de compra: alguém oferece Gold por um item; `liquido` é o que quem entregar recebe. */
export interface PedidoSrv { id: string; apelido: string; itemId: string; raridade: RaridadeSkinSrv; preco: number; liquido: number; expira: number }
export type EstadoPedidoSrv = 'ativo' | 'entregando' | 'atendido' | 'expirado' | 'cancelado';
export interface MeuPedidoSrv extends PedidoSrv { estado: EstadoPedidoSrv; fimEm?: number }
/** Leilão com lances: 24h abertas, o maior lance leva. `lance` null = ninguém deu lance ainda. */
export type EstadoLoteSrv = 'pendente' | 'ativo' | 'encerrado' | 'sem_lances' | 'cancelado';
export type SituacaoLanceSrv = 'ganhando' | 'coberto' | 'venceu' | 'perdeu';
export interface LoteSrv {
  id: string; apelido: string; itemId: string; raridade: RaridadeSkinSrv; inicial: number; lance: number | null; minimo: number;
  qtdLances: number; fim: number; estado: EstadoLoteSrv; situacao?: SituacaoLanceSrv; meuLance?: number; liquido?: number;
}
export interface RespLote extends Omit<RespMercado, 'anuncio' | 'pedido'> { lote?: LoteSrv }
export interface MercadoSrv {
  aberto: boolean; regras: RegrasMercado; podeUsar: boolean; motivo: string | null; mensagem: string | null;
  comprasHoje: number; vendiveis: Record<string, number>; saldo: number; moedasGanhas: number;
  anuncios: AnuncioSrv[]; meus: MeuAnuncioSrv[]; medias: Record<string, MediaPreco>;
  pedidos: PedidoSrv[]; meusPedidos: MeuPedidoSrv[];
  lotes: LoteSrv[]; meusLotes: LoteSrv[]; lancesFechados: LoteSrv[];
}
export interface RespMercado {
  ok: boolean; saldo: number; moedasGanhas: number; inventario: string[]; vinculados: string[]; copias?: Record<string, number>;
  devolvido?: boolean; anuncio?: AnuncioSrv | MeuAnuncioSrv; pedido?: PedidoSrv | MeuPedidoSrv; reembolsado?: boolean;
}

// ---- Trocas com amigos e Enviar moedas (fase 4): o servidor guarda os itens da proposta e conduz cada envio
export interface RegrasTrocas { amizadeDias: number; proporcao: number; maxItens: number; maxAbertas: number; duracaoH: number; esperaH: number; nivelMin: number; diasMin: number; partidasMin: number; exigeEmail: boolean }
export type EstadoPropostaSrv = 'aberta' | 'fechando' | 'feita' | 'recusada' | 'cancelada' | 'expirada';
export interface PropostaSrv { id: string; deApelido: string; paraApelido: string; da: string[]; pede: string[]; estado: EstadoPropostaSrv; criado: number; expira: number; fimEm?: number; minha: boolean }
export interface AmigoTrocaSrv { id: string; apelido: string; liberadoEm: number }
export interface TrocasSrv { aberto: boolean; regras: RegrasTrocas; podeUsar: boolean; motivo: string | null; mensagem: string | null; fichas: number; trocaveis: Record<string, number>; amigos: AmigoTrocaSrv[]; propostas: PropostaSrv[] }
export interface AmigoTrocaveisSrv { id: string; apelido: string; podeTrocar: boolean; mensagem: string | null; trocaveis: Record<string, number> }
export interface RespTroca { ok: boolean; proposta?: PropostaSrv; fichas?: number; inventario?: string[]; saldo?: number; moedasGanhas?: number; devolvido?: boolean }

export type FraseEnvioSrv = 'presente' | 'troca' | 'obrigado' | 'parabens';
export interface RegrasEnvio { minimo: number; porDia: number; porSemana: number; recebeDia: number; taxaPct: number; travaH: number; nivelMin: number; diasMin: number; partidasMin: number; exigeEmail: boolean }
export type EstadoEnvioSrv = 'debitando' | 'creditando' | 'feito' | 'estornando' | 'estornado';
export interface EnvioSrv { id: string; enviado: boolean; apelido: string; valor: number; liquido: number; msg: FraseEnvioSrv; estado: EstadoEnvioSrv; em: number; erro?: string }
export interface EnvioPainelSrv {
  aberto: boolean; regras: RegrasEnvio; podeUsar: boolean; motivo: string | null; mensagem: string | null;
  disponivel: number; travadas: number; enviadoHoje: number; enviadoSemana: number; recebidoHoje: number; saldo: number; moedasGanhas: number;
  frases: Record<FraseEnvioSrv, string>; envios: EnvioSrv[];
}
export interface AlvoEnvioSrv { apelido: string; avatar?: string; nivel: number; amigo: boolean; pode: boolean; mensagem: string | null }
export interface RespEnvio { ok: boolean; pendente?: boolean; repetido?: boolean; envio?: EnvioSrv; saldo?: number; moedasGanhas?: number; disponivel?: number; taxa?: number; liquido?: number }

export const economia = {
  loja: (token: string) => chamar<LojaSrv>('GET', '/online/loja', undefined, token),
  comprarItem: (token: string, itemId: string) => chamar<RespCompraItem>('POST', '/online/loja/comprar', { itemId }, token),
  comprarMoedas: (token: string, productId: string, purchaseToken: string) => chamar<RespCompraMoedas>('POST', '/online/moedas/compra', { productId, purchaseToken }, token),
  carteira: (token: string) => chamar<Carteira>('GET', '/online/carteira', undefined, token),
  progresso: (token: string, tipo: TipoMissaoCliente, n: number) => chamar<RespProgresso>('POST', '/online/missoes/progresso', { tipo, n }, token),
  bau: (token: string) => chamar<RespBau>('POST', '/online/bau', undefined, token),
  /** `qtd` só em abrir: abre vários do mesmo tipo de uma vez (para no fim do estoque). */
  bauSkin: (token: string, acao: 'abrir' | 'comprar', bau: TipoBauApp, qtd?: number) =>
    chamar<RespBauSkin>('POST', `/online/baus/${acao}`, qtd && qtd > 1 ? { bau, qtd } : { bau }, token),
  vitoriaBot: (token: string, rating: number) => chamar<RespVitoriaBot>('POST', '/online/bots/vitoria', { rating: Math.round(rating) }, token),
  resgatar: (token: string, missaoId: string) => chamar<RespResgate>('POST', '/online/missoes/resgatar', { missaoId }, token),
  coletarPasse: (token: string, degrau: number) => chamar<RespPasse>('POST', '/online/passe/coletar', { degrau }, token),
  vitrine: (token: string) => chamar<VitrineSrv>('GET', '/online/vitrine', undefined, token),
  comprarVitrine: (token: string, vaga: number, itemId: string) => chamar<RespCompraVitrine>('POST', '/online/vitrine/comprar', { vaga, itemId }, token),
  desmanchar: (token: string, itemId: string, qtd = 1) => chamar<RespDesmanche>('POST', '/online/colecao/desmanchar', { itemId, qtd }, token),
  forjar: (token: string, itemId: string) => chamar<RespForja>('POST', '/online/colecao/forjar', { itemId }, token),
  conjunto: (token: string, col: string, marco: number) => chamar<RespConjunto>('POST', '/online/colecao/conjunto', { col, marco }, token),
  mercado: (token: string) => chamar<MercadoSrv>('GET', '/online/mercado', undefined, token),
  anunciar: (token: string, itemId: string, preco: number) => chamar<RespMercado>('POST', '/online/mercado/anunciar', { itemId, preco: Math.round(preco) }, token),
  /** `preco` = o preço que o jogador viu; se o vendedor mudou, o servidor recusa com `preco_mudou` e nada é cobrado. */
  comprarAnuncio: (token: string, anuncioId: string, preco: number) => chamar<RespMercado>('POST', '/online/mercado/comprar', { anuncioId, preco }, token),
  mudarPreco: (token: string, anuncioId: string, preco: number) => chamar<RespMercado>('POST', '/online/mercado/mudar-preco', { anuncioId, preco: Math.round(preco) }, token),
  cancelarAnuncio: (token: string, anuncioId: string) => chamar<RespMercado>('POST', '/online/mercado/cancelar', { anuncioId }, token),
  pedirItem: (token: string, itemId: string, preco: number) => chamar<RespMercado>('POST', '/online/mercado/pedir', { itemId, preco: Math.round(preco) }, token),
  atenderPedido: (token: string, pedidoId: string) => chamar<RespMercado>('POST', '/online/mercado/atender', { pedidoId }, token),
  cancelarPedido: (token: string, pedidoId: string) => chamar<RespMercado>('POST', '/online/mercado/cancelar-pedido', { pedidoId }, token),
  leiloar: (token: string, itemId: string, inicial: number) => chamar<RespLote>('POST', '/online/mercado/leiloar', { itemId, inicial: Math.round(inicial) }, token),
  darLance: (token: string, loteId: string, valor: number) => chamar<RespLote>('POST', '/online/mercado/lance', { loteId, valor: Math.round(valor) }, token),
  cancelarLote: (token: string, loteId: string) => chamar<RespLote>('POST', '/online/mercado/cancelar-lote', { loteId }, token),
  trocas: (token: string) => chamar<TrocasSrv>('GET', '/online/trocas', undefined, token),
  trocasAmigo: (token: string, id: string) => chamar<AmigoTrocaveisSrv>('GET', `/online/trocas/amigo?id=${encodeURIComponent(id)}`, undefined, token),
  propor: (token: string, para: string, da: string[], pede: string[]) => chamar<RespTroca>('POST', '/online/trocas/propor', { para, da, pede }, token),
  responderTroca: (token: string, acao: 'aceitar' | 'recusar' | 'cancelar', id: string) => chamar<RespTroca>('POST', `/online/trocas/${acao}`, { id }, token),
  envio: (token: string) => chamar<EnvioPainelSrv>('GET', '/online/envio', undefined, token),
  alvoEnvio: (token: string, apelido: string) => chamar<AlvoEnvioSrv>('GET', `/online/envio/alvo?apelido=${encodeURIComponent(apelido.trim())}`, undefined, token),
  enviarMoedas: (token: string, apelido: string, valor: number, msg: FraseEnvioSrv, id: string) => chamar<RespEnvio>('POST', '/online/envio', { apelido: apelido.trim(), valor: Math.round(valor), msg, id }, token),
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
    passe: normalizarPasse(c.passe),
    conjuntos: normalizarCopias(c.conjuntos),
  };
}

const TIPOS_BAU_APP: readonly string[] = ['madeira', 'prata', 'real', 'mestre'];
function premioOk(p: unknown): p is PremioPasseSrv {
  if (!p || typeof p !== 'object') return false;
  const x = p as Record<string, unknown>;
  if (x.tipo === 'gold' || x.tipo === 'fragmentos' || x.tipo === 'ficha') return Number.isInteger(x.qtd) && (x.qtd as number) > 0;
  if (x.tipo === 'bau') return TIPOS_BAU_APP.includes(x.bau as string);
  if (x.tipo === 'item') return RARIDADES_APP.includes(x.raridade as RaridadeSkinSrv);
  return false;
}

/** Valida a trilha da semana que vem na carteira. Sem trilha (ou malformada): null, e o app esconde a tela. */
export function normalizarPasse(raw: unknown): PasseSrv | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<PasseSrv>;
  if (typeof p.semana !== 'string' || typeof p.fimEm !== 'string' || !Array.isArray(p.degraus)) return null;
  const degraus = p.degraus
    .filter((d): d is DegrauPasseSrv => !!d && typeof d === 'object' && Number.isInteger(d.n) && Array.isArray(d.premios))
    .map((d) => ({ n: d.n, premios: d.premios.filter(premioOk), alcancado: !!d.alcancado, coletado: !!d.coletado }));
  if (!degraus.length) return null;
  const ev = (p.xpEvento ?? {}) as Partial<PasseSrv['xpEvento']>;
  const prox = p.proximoBauNivel;
  return {
    semana: p.semana, fimEm: p.fimEm, xp: Math.max(0, numero(p.xp)), xpPorDegrau: Math.max(1, numero(p.xpPorDegrau, 100)), total: degraus.length,
    degrau: Math.max(0, Math.min(degraus.length, numero(p.degrau))), paraColetar: Math.max(0, numero(p.paraColetar)),
    itemSemana: typeof p.itemSemana === 'string' ? p.itemSemana : '', degraus,
    xpPartidasHoje: Math.max(0, numero(p.xpPartidasHoje)), tetoPartidasDia: Math.max(0, numero(p.tetoPartidasDia)),
    xpEvento: { partida: numero(ev.partida), vitoria: numero(ev.vitoria), bot: numero(ev.bot), botv: numero(ev.botv) },
    entregues: p.entregues && typeof p.entregues === 'object' && typeof p.entregues.semana === 'string' ? { semana: p.entregues.semana, degraus: Math.max(0, numero(p.entregues.degraus)) } : null,
    nivel: Math.max(1, numero(p.nivel, 1)),
    proximoBauNivel: prox && typeof prox === 'object' && TIPOS_BAU_APP.includes(prox.bau) ? { nivel: numero(prox.nivel), bau: prox.bau } : null,
    bausNivel: Array.isArray(p.bausNivel) ? p.bausNivel.filter((b): b is BauNivelSrv => !!b && typeof b === 'object' && TIPOS_BAU_APP.includes(b.bau) && Number.isInteger(b.nivel)) : [],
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
  const rl = v.relampago as Partial<OfertaRelampagoSrv> | null | undefined;
  const relampago = rl && typeof rl === 'object' && Number.isInteger(rl.vaga) && typeof rl.itemId === 'string' && RAR.includes(rl.raridade as string)
    && Number.isInteger(rl.preco) && (rl.preco as number) > 0 && Number.isInteger(rl.precoCheio) && (rl.precoCheio as number) >= (rl.preco as number)
    && typeof rl.fimEm === 'string' && Number.isFinite(Date.parse(rl.fimEm))
    ? { vaga: rl.vaga!, itemId: rl.itemId!, raridade: rl.raridade!, preco: rl.preco!, precoCheio: rl.precoCheio!, presente: false, fimEm: rl.fimEm! } : null;
  return { rodada: numero(v.rodada), inicio: typeof v.inicio === 'string' ? v.inicio : '', proximaEm: v.proximaEm, ofertas, relampago };
}

const RARIDADES_APP: readonly RaridadeSkinSrv[] = ['comum', 'raro', 'epico', 'mitico', 'lendario'];
const ESTADOS_ANUNCIO: readonly string[] = ['ativo', 'vendendo', 'vendido', 'expirado', 'cancelado'];
function anuncioOk(x: unknown): x is AnuncioSrv {
  const a = x as Partial<AnuncioSrv> | null;
  return !!a && typeof a === 'object' && typeof a.id === 'string' && typeof a.itemId === 'string' && RARIDADES_APP.includes(a.raridade as RaridadeSkinSrv)
    && Number.isInteger(a.preco) && (a.preco as number) > 0 && typeof a.apelido === 'string';
}

const ESTADOS_PEDIDO: readonly string[] = ['ativo', 'entregando', 'atendido', 'expirado', 'cancelado'];
function pedidoOk(x: unknown): x is PedidoSrv {
  const p = x as Partial<PedidoSrv> | null;
  return anuncioOk(x) && Number.isInteger(p!.liquido) && (p!.liquido as number) >= 0 && (p!.liquido as number) <= (p!.preco as number);
}

const ESTADOS_LOTE: readonly string[] = ['pendente', 'ativo', 'encerrado', 'sem_lances', 'cancelado'];
const SITUACOES: readonly string[] = ['ganhando', 'coberto', 'venceu', 'perdeu'];
export function loteOk(x: unknown): x is LoteSrv {
  const l = x as Partial<LoteSrv> | null;
  return !!l && typeof l.id === 'string' && typeof l.itemId === 'string' && typeof l.apelido === 'string' && RARIDADES_APP.includes(l.raridade as RaridadeSkinSrv)
    && Number.isInteger(l.inicial) && Number.isInteger(l.minimo) && (l.lance === null || Number.isInteger(l.lance)) && Number.isInteger(l.qtdLances)
    && Number.isFinite(l.fim) && ESTADOS_LOTE.includes(l.estado as string) && (l.situacao === undefined || SITUACOES.includes(l.situacao));
}
const lotes = (v: unknown): LoteSrv[] => (Array.isArray(v) ? v.filter(loteOk) : []);

/** Valida a resposta de GET /online/mercado (anúncios malformados saem; regras ausentes = mercado fechado). */
export function normalizarMercado(raw: unknown): MercadoSrv | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<MercadoSrv>;
  const r = m.regras as Partial<RegrasMercado> | undefined;
  if (!r || typeof r !== 'object' || !r.faixas || !RARIDADES_APP.every((x) => Number.isInteger(r.faixas?.[x]?.min) && Number.isInteger(r.faixas?.[x]?.max))) return null;
  const vendiveis: Record<string, number> = {};
  for (const [id, n] of Object.entries(m.vendiveis ?? {})) if (Number.isInteger(n) && n > 0) vendiveis[id] = n;
  const medias: Record<string, MediaPreco> = {};
  for (const [id, v] of Object.entries(m.medias ?? {}) as [string, any][]) {
    if (!v || !Number.isFinite(v.media) || !Number.isFinite(v.vendas)) continue;
    const x: MediaPreco = { media: v.media, vendas: v.vendas };
    if (Number.isFinite(v.min) && Number.isFinite(v.max)) { x.min = v.min; x.max = v.max; }
    if (Array.isArray(v.dias) && v.dias.length === 7 && v.dias.every((d: unknown) => d === null || Number.isFinite(d))) x.dias = v.dias;
    medias[id] = x;
  }
  return {
    aberto: m.aberto === true, regras: r as RegrasMercado, podeUsar: m.podeUsar === true, motivo: typeof m.motivo === 'string' ? m.motivo : null,
    mensagem: typeof m.mensagem === 'string' ? m.mensagem : null, comprasHoje: Math.max(0, numero(m.comprasHoje)), vendiveis,
    saldo: Math.max(0, numero(m.saldo)), moedasGanhas: Math.max(0, numero(m.moedasGanhas)),
    anuncios: Array.isArray(m.anuncios) ? m.anuncios.filter(anuncioOk) : [],
    meus: Array.isArray(m.meus) ? m.meus.filter((a): a is MeuAnuncioSrv => anuncioOk(a) && ESTADOS_ANUNCIO.includes((a as MeuAnuncioSrv).estado) && Number.isFinite((a as MeuAnuncioSrv).liquido)) : [],
    medias,
    pedidos: Array.isArray(m.pedidos) ? m.pedidos.filter(pedidoOk) : [],
    meusPedidos: Array.isArray(m.meusPedidos) ? m.meusPedidos.filter((p): p is MeuPedidoSrv => pedidoOk(p) && ESTADOS_PEDIDO.includes((p as MeuPedidoSrv).estado)) : [],
    lotes: lotes(m.lotes), meusLotes: lotes(m.meusLotes), lancesFechados: lotes(m.lancesFechados),
  };
}

const contagens = (v: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (v && typeof v === 'object') for (const [id, n] of Object.entries(v)) if (Number.isInteger(n) && (n as number) > 0) out[id] = n as number;
  return out;
};
const lista = (v: unknown): string[] | null => (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string') ? (v as string[]) : null);
const ESTADOS_PROPOSTA: readonly string[] = ['aberta', 'fechando', 'feita', 'recusada', 'cancelada', 'expirada'];
const ESTADOS_ENVIO: readonly string[] = ['debitando', 'creditando', 'feito', 'estornando', 'estornado'];
export const FRASES_APP: readonly FraseEnvioSrv[] = ['presente', 'troca', 'obrigado', 'parabens'];

/** Valida a resposta de GET /online/trocas (propostas e amigos malformados saem; regras ausentes = null). */
export function normalizarTrocas(raw: unknown): TrocasSrv | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Partial<TrocasSrv>;
  const r = t.regras as Partial<RegrasTrocas> | undefined;
  if (!r || !Number.isInteger(r.proporcao) || !Number.isInteger(r.maxItens) || (r.maxItens as number) < 1) return null;
  const propostas = (Array.isArray(t.propostas) ? t.propostas : []).filter((p): p is PropostaSrv => {
    const x = p as Partial<PropostaSrv> | null;
    return !!x && typeof x.id === 'string' && typeof x.deApelido === 'string' && typeof x.paraApelido === 'string' && !!lista(x.da) && !!lista(x.pede)
      && ESTADOS_PROPOSTA.includes(x.estado as string) && Number.isFinite(x.expira) && typeof x.minha === 'boolean';
  });
  const amigos = (Array.isArray(t.amigos) ? t.amigos : []).filter((a): a is AmigoTrocaSrv => !!a && typeof a.id === 'string' && typeof a.apelido === 'string' && Number.isFinite(a.liberadoEm));
  return {
    aberto: t.aberto === true, regras: r as RegrasTrocas, podeUsar: t.podeUsar === true, motivo: typeof t.motivo === 'string' ? t.motivo : null,
    mensagem: typeof t.mensagem === 'string' ? t.mensagem : null, fichas: Math.max(0, Math.floor(numero(t.fichas))), trocaveis: contagens(t.trocaveis), amigos, propostas,
  };
}
export const normalizarTrocaveis = contagens;

/** Valida a resposta de GET /online/envio (comprovantes malformados saem; regras ausentes = null). */
export function normalizarEnvio(raw: unknown): EnvioPainelSrv | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Partial<EnvioPainelSrv>;
  const r = e.regras as Partial<RegrasEnvio> | undefined;
  if (!r || !Number.isInteger(r.minimo) || !Number.isInteger(r.taxaPct) || !Number.isInteger(r.porDia)) return null;
  const frases = {} as Record<FraseEnvioSrv, string>;
  for (const f of FRASES_APP) frases[f] = typeof e.frases?.[f] === 'string' ? e.frases[f] : f;
  const envios = (Array.isArray(e.envios) ? e.envios : []).filter((x): x is EnvioSrv => {
    const v = x as Partial<EnvioSrv> | null;
    return !!v && typeof v.id === 'string' && typeof v.apelido === 'string' && typeof v.enviado === 'boolean' && Number.isFinite(v.valor) && Number.isFinite(v.liquido)
      && FRASES_APP.includes(v.msg as FraseEnvioSrv) && ESTADOS_ENVIO.includes(v.estado as string) && Number.isFinite(v.em);
  });
  const n = (v: unknown) => Math.max(0, Math.floor(numero(v)));
  return {
    aberto: e.aberto === true, regras: r as RegrasEnvio, podeUsar: e.podeUsar === true, motivo: typeof e.motivo === 'string' ? e.motivo : null,
    mensagem: typeof e.mensagem === 'string' ? e.mensagem : null, disponivel: n(e.disponivel), travadas: n(e.travadas), enviadoHoje: n(e.enviadoHoje),
    enviadoSemana: n(e.enviadoSemana), recebidoHoje: n(e.recebidoHoje), saldo: n(e.saldo), moedasGanhas: n(e.moedasGanhas), frases, envios,
  };
}

/** Taxa e quanto chega num envio (a mesma conta do servidor: % para cima, no mínimo 1 moeda). */
export const taxaDoEnvio = (valor: number, pct: number) => (pct > 0 && valor > 0 ? Math.max(1, Math.ceil((valor * pct) / 100)) : 0);
export const chegaNoEnvio = (valor: number, pct: number) => Math.max(0, valor - taxaDoEnvio(valor, pct));
/** Quanto ainda dá para enviar hoje (moedas disponíveis e limites do dia e da semana). */
export const podeEnviarAte = (e: Pick<EnvioPainelSrv, 'disponivel' | 'enviadoHoje' | 'enviadoSemana' | 'regras'>) =>
  Math.max(0, Math.min(e.disponivel, e.regras.porDia - e.enviadoHoje, e.regras.porSemana - e.enviadoSemana));
/** Código único de um envio: repetir o pedido com ele nunca paga duas vezes. */
export function novoIdEnvio(): string {
  const b = new Uint8Array(10);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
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

const nomeColecao = (id: string) => COLECOES.find((c) => c.id === id)?.nome;
/** Texto amigável do motivo de uma movimentação ("loja:tema-neon" -> "Compra na Loja: tema-neon"). */
export function rotuloMotivo(motivo: string, nomeItem?: (id: string) => string | undefined): string {
  if (motivo.startsWith('loja:')) { const id = motivo.slice(5); return `Compra na Loja: ${nomeItem?.(id) ?? id}`; }
  if (motivo.startsWith('vitrine:')) { const id = motivo.slice(8); return `Compra na vitrine: ${nomeItem?.(id) ?? id}`; }
  if (motivo.startsWith('mercado:')) {
    const [, tipo, id = ''] = motivo.split(':');
    const nome = nomeItem?.(id) ?? id;
    if (tipo === 'compra') return `Compra no Leilão: ${nome}`;
    if (tipo === 'venda') return `Venda no Leilão: ${nome}`;
    if (tipo === 'anuncio') return `Anúncio no Leilão: ${nome}`;
    if (tipo === 'devolucao') return `Anúncio devolvido: ${nome}`;
    if (tipo === 'pedido') return `Pedido de compra: ${nome}`;
    if (tipo === 'pedidotaxa') return `Taxa do pedido de compra: ${nome}`;
    if (tipo === 'reembolso') return `Gold devolvido no Leilão: ${nome}`;
    if (tipo === 'lance') return `Lance no Leilão: ${nome}`;
  }
  if (motivo.startsWith('envio:')) {
    const [, tipo, quem = '?', frase] = motivo.split(':');
    if (tipo === 'para') return `Gold enviado para ${quem}`;
    if (tipo === 'volta') return `Envio para ${quem} voltou`;
    if (tipo === 'de') { const t = ({ presente: 'Presente', troca: 'Pagamento de troca', obrigado: 'Obrigado!', parabens: 'Parabéns!' } as Record<string, string>)[frase ?? '']; return `Gold de ${quem}${t ? ` (${t})` : ''}`; }
  }
  if (motivo.startsWith('troca:')) return 'Troca: item repetido virou Gold';
  if (motivo.startsWith('desmanche:')) { const id = motivo.slice(10); return `Item desmanchado: ${nomeItem?.(id) ?? id}`; }
  if (motivo.startsWith('compra:')) return 'Compra de Fragmentos';
  if (motivo.startsWith('colecao:')) { const [, col = ''] = motivo.split(':'); return `Prêmio da coleção ${nomeColecao(col) ?? col}`; }
  if (motivo.startsWith('missao:')) return 'Missão resgatada';
  if (motivo.startsWith('problema:')) return 'Problema do dia resolvido';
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
