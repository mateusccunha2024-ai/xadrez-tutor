/** Rotas do jogador da economia (Fase M): carteira, loja, missões e compra de moedas. Todas autenticadas como /online/*. */
import { counterOp } from '../limits';
import { contaStub } from '../online/jogos';
import type { ContaInfo } from '../online/conta';
import { confirmarConsumivel, verifyConsumable } from '../play';
import type { Deps, Env } from '../types';
import { sha256Hex } from '../util';
import { permissoesEfetivas } from './carteira';
import { EVENTOS_SERVIDOR, carregarEconomia, diaBR, eventoAtivo, missoesDeHoje, multiplicadorMoedas, nivelPorXp, proximoDiaBR, semanaBR, sortearBau, TIPOS_EVENTO, type Economia, type TipoEvento } from './catalogo';
import { donoDaCompra } from './estorno';
import { ofertaRelampago, ofertasDaRodada, rodadaDe, VAGA_RELAMPAGO } from './vitrine';
import { ehTipoBau, type TipoBau } from './skins';
import { MAX_ABRIR_VEZ } from './baus';
import { mercadoStub } from './mercado-do';
import { PRECO_MAX_LEILAO, precoLeilaoValido, type MercadoDef } from './mercado';
import { trocasStub } from './trocas-do';
import { FRASES_ENVIO, liquidoEnvio, taxaEnvio, type EnvioDef, type TrocasDef } from './trocas';
import { contaPorApelido } from '../online/jogos';
import { avatarPublico } from '../ranking/pontos';
import type { SocRec } from '../social/soc';

type Cors = Record<string, string>;
const resp = (data: unknown, status: number, cors: Cors) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });

const MSGS: Record<string, string> = {
  corpo_invalido: 'Pedido inválido.',
  item_inexistente: 'Esse item não está à venda.',
  saldo_insuficiente: 'Você não tem Gold e Fragmentos suficientes.',
  inventario_cheio: 'Seu inventário está cheio.',
  n_invalido: 'Quantidade inválida.',
  tipo_somente_servidor: 'Esse tipo de evento é contado pelo servidor.',
  muito_rapido: 'Devagar! Espere alguns segundos entre um evento e outro.',
  compra_de_teste: 'Compra de teste não é aceita.',
  missao_inexistente: 'Missão não encontrada para hoje.',
  ja_resgatada: 'Essa missão já foi resgatada.',
  missao_incompleta: 'A missão ainda não foi concluída.',
  produto_invalido: 'Pacote de Fragmentos inválido.',
  compra_invalida: 'Compra não encontrada na Google Play.',
  compra_nao_concluida: 'A compra ainda não foi concluída na Google Play.',
  compra_ja_usada: 'Essa compra já foi usada.',
  verificacao_indisponivel: 'Não foi possível verificar a compra agora. Tente de novo mais tarde.',
  google_indisponivel: 'A Google Play não respondeu. Tente de novo mais tarde.',
  menor_de_13: 'Menores de 13 anos não podem comprar Fragmentos. Você pode ganhar Gold jogando!',
  idade_nao_informada: 'Informe sua idade no perfil para comprar Fragmentos.',
  ja_aberto: 'O baú de hoje já foi aberto. Volte amanhã!',
  sem_bau: 'Você não tem esse baú.',
  so_moedas_ganhas: 'Baús só podem ser comprados com Gold, a moeda ganha jogando.',
  estoque_cheio: 'Abra alguns baús antes de comprar mais.',
  muitas_requisicoes: 'Calma! Muitas tentativas, espere um pouco.',
  vitrine_fechada: 'A vitrine está fechada agora.',
  vitrine_mudou: 'A vitrine acabou de mudar. Veja as ofertas novas.',
  ja_tem: 'Esse item já é seu.',
  nao_tem: 'Esse item não está na sua coleção.',
  copias_cheias: 'Você já tem o máximo de cópias deste item.',
  item_preso: 'Esse item está preso à sua conta e não pode ser desmanchado.',
  copias_insuficientes: 'Você precisa de 3 cópias livres desse item para forjar.',
  raridade_maxima: 'Itens Lendários já estão no topo e não vão para a forja.',
  colecao_incompleta: 'Você ainda não tem itens suficientes dessa coleção para esse prêmio.',
  ja_resgatado: 'Esse prêmio da coleção já é seu.',
  marco_fora_de_ordem: 'Pegue primeiro o prêmio anterior dessa coleção.',
  quantia_invalida: 'Quantidade inválida.',
  rating_invalido: 'Bot inválido.',
  degrau_invalido: 'Degrau inválido.',
  degrau_bloqueado: 'Você ainda não chegou nesse degrau da trilha.',
  ja_coletado: 'Você já pegou esse prêmio.',
  nada_para_coletar: 'Não há prêmios para pegar agora. Jogue mais um pouco!',
};
const falha = (codigo: string, status: number, cors: Cors) => resp({ erro: MSGS[codigo] ?? codigo, codigo }, status, cors);

const PRODUTO_RE = /^[\w.\-]{1,100}$/;
const TOKEN_RE = /^[\w.\-]{10,1000}$/;
const ID_ITEM_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const CLAIM_TTL_S = 400 * 86_400;

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const doConta = async (env: Env, id: string, rota: string, body: unknown) => {
  const r = await contaStub(env, id).fetch(`https://conta/eco/${rota}`, post(body));
  return { status: r.status, j: (await r.json()) as any };
};

/** O que o DO precisa saber do dia: datas e as missões que valem hoje. */
export function ctxMissoes(eco: Economia, now: number) {
  const m = missoesDeHoje(eco, now);
  return { dia: diaBR(now), semana: semanaBR(now), diarias: m.diarias, semanais: m.semanais, limites: eco.limites, nivel: eco.nivel, copias: eco.copias };
}
const eventoPublico = (eco: Economia, now: number) => {
  const e = eventoAtivo(eco, now);
  return e ? { nome: e.nome, multiplicador: e.multiplicador, ate: e.ate } : null;
};

/** Carteira completa de uma conta (também usada pelo ADM). */
export async function montarCarteira(env: Env, id: string, now: number, eco?: Economia, paraJogador = true) {
  const e = eco ?? (await carregarEconomia(env));
  const r = await doConta(env, id, 'carteira', ctxMissoes(e, now));
  const d = r.j;
  return {
    moedas: d.moedas as number,
    inventario: d.inventario as string[],
    vinculados: (d.vinculados ?? []) as string[],
    copias: (d.copias ?? {}) as Record<string, number>,
    xp: d.xp as number,
    nivel: nivelPorXp(d.xp, e.nivel),
    /** Trilha da semana e baús por nível (economia/passe.ts). */
    passe: d.passe,
    permissoes: permissoesEfetivas(d.permissoes, now),
    missoes: { dia: diaBR(now), semana: semanaBR(now), diarias: d.missoes.diarias, semanais: d.missoes.semanais },
    evento: eventoPublico(e, now),
    // o jogador não vê o detalhe dos ajustes do ADM (fica na auditoria)
    baus: d.baus as Record<TipoBau, number> & { semEpico: number; vitorias: number; gratisHoje: number },
    moedasGanhas: d.moedasGanhas as number,
    /** Coleções com bônus: marcos já resgatados por coleção. */
    conjuntos: (d.conjuntos ?? {}) as Record<string, number>,
    bau: { abertoHoje: d.bauAberto === true, proximoEm: proximoDiaBR(now) },
    historicoMoedas: paraJogador ? (d.historicoMoedas as { motivo: string }[]).map((h) => (h.motivo.startsWith('adm:') ? { ...h, motivo: 'Ajuste da administração' } : h)) : d.historicoMoedas,
  };
}

async function idadeDe(env: Env, id: string): Promise<boolean | null> {
  try {
    const r = await contaStub(env, id).fetch('https://conta/soc/get', post({}));
    return ((await r.json()) as { maior13?: boolean | null }).maior13 ?? null;
  } catch {
    return null;
  }
}

/** Mensagem dos códigos do mercado (alguns citam a regra atual). */
function msgMercado(codigo: string, d: MercadoDef, extra: Record<string, any> = {}): string {
  switch (codigo) {
    case 'mercado_fechado': return 'O Leilão está fechado agora.';
    case 'menor_de_13': return 'O Leilão é só para quem tem 13 anos ou mais.';
    case 'idade_nao_informada': return 'Informe sua idade no perfil para usar o Leilão.';
    case 'sem_email': return 'Cadastre um e-mail na sua conta para usar o Leilão.';
    case 'nivel_baixo': return `O Leilão abre no nível ${d.nivelMin}.`;
    case 'conta_nova': return `O Leilão abre quando sua conta tiver ${d.diasMin} dias.`;
    case 'poucas_partidas': return `Jogue ${d.partidasMin} partidas online para usar o Leilão.`;
    case 'conta_suspensa': return 'Sua conta está suspensa.';
    case 'so_moedas_ganhas': return 'No Leilão só vale Gold, a moeda ganha jogando.';
    case 'saldo_insuficiente': return 'Você não tem Gold suficiente. No Leilão só vale Gold, a moeda ganha jogando.';
    case 'item_em_espera': return `Item comprado no Leilão pode ser anunciado de novo ${d.esperaH} horas depois da compra.`;
    case 'item_preso': return 'Esse item está preso à sua conta e não pode ir ao Leilão.';
    case 'preco_invalido': return `O preço precisa ser um número inteiro de Gold, de 1 a ${(extra.max ?? PRECO_MAX_LEILAO).toLocaleString('pt-BR')}.`;
    case 'limite_anuncios': return `Você já tem ${d.maxAtivos} anúncios no ar.`;
    case 'limite_compras': return `Você já fez ${d.comprasDia} compras no Leilão hoje. Volte amanhã!`;
    case 'mercado_cheio': return 'O Leilão está lotado agora. Tente mais tarde.';
    case 'anuncio_indisponivel': return 'Esse anúncio não está mais disponível.';
    case 'anuncio_inexistente': return 'Anúncio não encontrado.';
    case 'proprio_anuncio': return 'Esse anúncio é seu.';
    case 'mesmo_preco': return 'O anúncio já está com esse preço.';
    case 'preco_mudou': return typeof extra.anuncio?.preco === 'number'
      ? `O vendedor mudou o preço para ${extra.anuncio.preco.toLocaleString('pt-BR')} Gold. Confira antes de comprar.`
      : 'O vendedor mudou o preço. Confira antes de comprar.';
    case 'ja_tem': return 'Esse item já é seu.';
    case 'tente_de_novo': return 'O Leilão demorou para responder. Confira em alguns minutos se deu certo.';
    case 'limite_pedidos': return `Você já tem ${d.maxAtivos} pedidos de compra abertos.`;
    case 'pedido_repetido': return 'Você já tem um pedido aberto para esse item.';
    case 'pedido_indisponivel': return 'Esse pedido não está mais aberto.';
    case 'pedido_inexistente': return 'Pedido não encontrado.';
    case 'proprio_pedido': return 'Esse pedido é seu.';
    case 'ja_a_venda': return typeof extra.anuncio?.preco === 'number'
      ? `Esse item já está à venda por ${extra.anuncio.preco.toLocaleString('pt-BR')} Gold. Compre o anúncio em vez de pedir.`
      : 'Esse item já está à venda no Leilão. Compre o anúncio em vez de pedir.';
    case 'nao_tem': return 'Você não tem uma cópia livre desse item.';
    case 'limite_lotes': return `Você já tem ${extra.max ?? 3} leilões abertos.`;
    case 'lote_indisponivel': return 'Esse leilão já terminou.';
    case 'lote_inexistente': return 'Leilão não encontrado.';
    case 'proprio_lote': return 'Esse leilão é seu.';
    case 'lance_em_andamento': return 'Outra pessoa está dando um lance agora. Tente de novo em instantes.';
    case 'ja_ganhando': return 'Seu lance já é o maior.';
    case 'lance_baixo': return typeof extra.minimo === 'number' ? `O lance precisa ser de pelo menos ${extra.minimo.toLocaleString('pt-BR')} Gold.` : 'Esse lance é menor que o mínimo.';
    case 'lote_com_lance': return 'Esse leilão já tem lance e não pode ser cancelado.';
    default: return MSGS[codigo] ?? codigo;
  }
}
const falhaMercado = (codigo: string, status: number, d: MercadoDef, cors: Cors, extra: Record<string, any> = {}) =>
  resp({ erro: msgMercado(codigo, d, extra), codigo, ...(extra.max ? { max: extra.max } : {}), ...(extra.anuncio ? { anuncio: extra.anuncio } : {}), ...(typeof extra.minimo === 'number' ? { minimo: extra.minimo } : {}), ...(extra.lote ? { lote: extra.lote } : {}) }, status, cors);

/** Regras do mercado que o app mostra. */
const regrasMercado = (d: MercadoDef) => ({
  taxaPct: d.taxaPct, taxaAnuncio: d.taxaAnuncio, duracaoH: d.duracaoH, maxAtivos: d.maxAtivos, comprasDia: d.comprasDia, esperaH: d.esperaH,
  faixas: d.faixas, nivelMin: d.nivelMin, diasMin: d.diasMin, partidasMin: d.partidasMin, exigeEmail: d.exigeEmail,
});
const ID_ANUNCIO_RE = /^[a-z0-9]{6,32}$/;

async function mercadoDo(env: Env, rota: string, body: unknown) {
  const r = await mercadoStub(env).fetch(`https://mercado/${rota}`, post(body));
  return { status: r.status, j: (await r.json()) as any };
}

/** Requisitos que trocas e envio dividem com o mercado (mensagens citam a regra atual). */
function msgRequisito(codigo: string, d: TrocasDef | EnvioDef, oque: string): string | null {
  switch (codigo) {
    case 'menor_de_13': return `${oque} é só para quem tem 13 anos ou mais.`;
    case 'idade_nao_informada': return `Informe sua idade no perfil para usar ${oque.toLowerCase()}.`;
    case 'sem_email': return `Cadastre um e-mail na sua conta para usar ${oque.toLowerCase()}.`;
    case 'nivel_baixo': return `${oque} abre no nível ${d.nivelMin}.`;
    case 'conta_nova': return `${oque} abre quando sua conta tiver ${d.diasMin} dias.`;
    case 'poucas_partidas': return `Jogue ${d.partidasMin} partidas online para usar ${oque.toLowerCase()}.`;
    case 'conta_suspensa': return 'Sua conta está suspensa.';
    case 'tente_de_novo': return 'O servidor demorou para responder. Confira em alguns minutos se deu certo.';
    default: return null;
  }
}

function msgTrocas(codigo: string, d: TrocasDef): string {
  switch (codigo) {
    case 'trocas_fechadas': return 'As trocas estão fechadas agora.';
    case 'trocas_bloqueadas': return 'As trocas estão bloqueadas na sua conta. Fale com o suporte.';
    case 'nao_amigos': return 'Você só pode trocar com amigos.';
    case 'amizade_recente': return `Vocês podem trocar ${d.amizadeDias} dias depois de virarem amigos.`;
    case 'sem_fichas': return 'Você está sem fichas de troca. Ganhe mais nas missões da semana e na Liga.';
    case 'nao_tem': return 'Você não tem mais esse item.';
    case 'item_preso': return 'Esse item está preso à sua conta e não pode ser trocado.';
    case 'item_em_espera': return `Item recebido em troca ou comprado no Leilão pode ser trocado ${d.esperaH} horas depois.`;
    case 'troca_desequilibrada': return `Os dois lados precisam valer o mesmo (${d.proporcao} Comuns valem 1 Raro).`;
    case 'proposta_aberta': return 'Você já tem uma proposta aberta com esse amigo.';
    case 'limite_propostas': return `Você já tem ${d.maxAbertas} propostas abertas.`;
    case 'trocas_cheias': return 'As trocas estão lotadas agora. Tente mais tarde.';
    case 'proprio_usuario': return 'Você não pode trocar com você mesmo.';
    case 'proposta_indisponivel': return 'Essa proposta não está mais aberta.';
    case 'proposta_inexistente': return 'Proposta não encontrada.';
    case 'amigo_sem_fichas': return 'Seu amigo está sem fichas de troca agora.';
    case 'amigo_sem_item': return 'Seu amigo não pode trocar esse item agora.';
    case 'amigo_nao_pode': return 'Esse amigo ainda não pode trocar.';
    case 'copias_cheias': return 'Você já tem o máximo de cópias de um desses itens.';
    default: return msgRequisito(codigo, d, 'A troca') ?? MSGS[codigo] ?? codigo;
  }
}

function msgEnvio(codigo: string, d: EnvioDef): string {
  switch (codigo) {
    case 'envio_fechado': return 'O envio de Gold está fechado agora.';
    case 'envio_bloqueado': return 'O envio de Gold está bloqueado na sua conta. Fale com o suporte.';
    case 'valor_minimo': return `O menor envio é de ${d.minimo} Gold.`;
    case 'limite_envio_dia': return `Você pode enviar até ${d.porDia} Gold por dia.`;
    case 'limite_envio_semana': return `Você pode enviar até ${d.porSemana} Gold por semana.`;
    case 'limite_recebimento': return 'Essa pessoa já recebeu o máximo de Gold por hoje. O Gold voltou para você.';
    case 'moedas_travadas': return `Gold recebido só pode ser enviado de novo ${d.travaH} horas depois.`;
    case 'so_moedas_ganhas': return 'Só dá para enviar Gold. Fragmentos ficam na sua conta.';
    case 'saldo_insuficiente': return 'Você não tem Gold suficiente para esse envio.';
    case 'destino_indisponivel': return 'Essa pessoa não pode receber Gold agora. O Gold voltou para você.';
    case 'destino_nao_pode': return 'Essa pessoa não pode receber Gold agora.';
    case 'destino_inexistente': return 'Jogador não encontrado.';
    case 'proprio_usuario': return 'Você não pode enviar Gold para você mesmo.';
    case 'em_andamento': return 'O envio ainda está sendo concluído. Confira o comprovante em alguns minutos.';
    case 'trocas_cheias': return 'O envio está lotado agora. Tente mais tarde.';
    case 'operacao_encerrada': return 'Esse envio já foi usado. Tente de novo.';
    default: return msgRequisito(codigo, d, 'O envio de Gold') ?? MSGS[codigo] ?? codigo;
  }
}

const regrasTrocas = (d: TrocasDef) => ({
  amizadeDias: d.amizadeDias, proporcao: d.proporcao, maxItens: d.maxItens, maxAbertas: d.maxAbertas, duracaoH: d.duracaoH, esperaH: d.esperaH,
  nivelMin: d.nivelMin, diasMin: d.diasMin, partidasMin: d.partidasMin, exigeEmail: d.exigeEmail,
});
const regrasEnvio = (d: EnvioDef) => ({
  minimo: d.minimo, porDia: d.porDia, porSemana: d.porSemana, recebeDia: d.recebeDia, taxaPct: d.taxaPct, travaH: d.travaH,
  nivelMin: d.nivelMin, diasMin: d.diasMin, partidasMin: d.partidasMin, exigeEmail: d.exigeEmail,
});
const ID_CONTA_RE = /^[\w-]{1,100}$/;
const ID_PROPOSTA_RE = /^[a-z0-9]{6,32}$/;
const ID_ENVIO_RE = /^[a-z0-9]{12,32}$/;
const APELIDO_RE = /^.{1,40}$/u;
const DIA_MS = 86_400_000;

async function trocasDo(env: Env, rota: string, body: unknown) {
  try {
    const r = await trocasStub(env).fetch(`https://trocas/${rota}`, post(body));
    return { status: r.status, j: (await r.json()) as any };
  } catch {
    return { status: 503, j: { codigo: 'tente_de_novo' } };
  }
}
async function socDe(env: Env, id: string): Promise<SocRec | null> {
  try {
    const r = await contaStub(env, id).fetch('https://conta/soc/get', post({}));
    return r.status === 200 ? ((await r.json()) as SocRec) : null;
  } catch {
    return null;
  }
}

/** Devolve a resposta se a rota for da economia; null se não for. `corpo` lê o JSON do pedido (null = inválido). */
export async function handleEconomia(
  request: Request, env: Env, deps: Deps, cors: Cors, eu: ContaInfo, now: number,
  corpo: (r: Request) => Promise<Record<string, any> | null>,
): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const metodo = request.method;
  if (!/^\/online\/(carteira|loja|missoes|moedas|bau|baus|vitrine|colecao|bots|mercado|trocas|envio|passe)(\/|$)/.test(path)) return null;

  if (path === '/online/carteira' && metodo === 'GET') return resp(await montarCarteira(env, eu.id, now), 200, cors);

  if (path === '/online/loja' && metodo === 'GET') {
    const eco = await carregarEconomia(env);
    return resp({ itens: eco.itens.filter((i) => i.ativo), pacotes: eco.pacotes.filter((p) => p.ativo).map(({ productId, nome, moedas }) => ({ productId, nome, moedas })), evento: eventoPublico(eco, now) }, 200, cors);
  }

  if (path === '/online/loja/comprar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.itemId !== 'string' || !ID_ITEM_RE.test(b.itemId)) return falha('corpo_invalido', 400, cors);
    const eco = await carregarEconomia(env);
    const item = eco.itens.find((i) => i.id === b.itemId);
    // quem já tem o item recebe "jaTinha" mesmo que ele tenha saído da loja; item novo só se estiver à venda
    if (!item || (!item.ativo && !eu.inventario?.includes(item.id))) return falha('item_inexistente', 404, cors);
    const r = await doConta(env, eu.id, 'comprar', { itemId: item.id, preco: item.preco });
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    return resp({ ok: true, itemId: item.id, preco: item.preco, saldo: r.j.saldo, moedasGanhas: r.j.moedasGanhas, jaTinha: r.j.jaTinha, inventario: r.j.inventario }, 200, cors);
  }

  if (path === '/online/vitrine' && metodo === 'GET') {
    const eco = await carregarEconomia(env);
    if (!eco.vitrine.ativa) return falha('vitrine_fechada', 404, cors);
    const r = rodadaDe(now);
    const rel = ofertaRelampago(now, eco.vitrine.precos);
    const relampago = rel ? { vaga: rel.vaga, itemId: rel.itemId, raridade: rel.raridade, preco: rel.preco, precoCheio: rel.precoCheio, presente: false, fimEm: new Date(rel.fim).toISOString() } : null;
    return resp({ rodada: r.n, inicio: new Date(r.inicio).toISOString(), proximaEm: new Date(r.fim).toISOString(), ofertas: ofertasDaRodada(r.n, eco.vitrine.precos), relampago }, 200, cors);
  }

  if (path === '/online/vitrine/comprar' && metodo === 'POST') {
    // {vaga, itemId}: o app diz O QUE quer; preço e oferta saem da rodada atual, no servidor
    const b = await corpo(request);
    if (!b || !Number.isInteger(b.vaga) || typeof b.itemId !== 'string' || !ID_ITEM_RE.test(b.itemId)) return falha('corpo_invalido', 400, cors);
    const eco = await carregarEconomia(env);
    if (!eco.vitrine.ativa) return falha('vitrine_fechada', 404, cors);
    const r = rodadaDe(now);
    const rel = b.vaga === VAGA_RELAMPAGO ? ofertaRelampago(now, eco.vitrine.precos) : null;
    const o = b.vaga === VAGA_RELAMPAGO ? rel : ofertasDaRodada(r.n, eco.vitrine.precos).find((x) => x.vaga === b.vaga);
    if (!o || o.itemId !== b.itemId) return resp({ erro: MSGS.vitrine_mudou, codigo: 'vitrine_mudou', proximaEm: new Date(rel ? rel.fim : r.fim).toISOString() }, 409, cors);
    const d = await doConta(env, eu.id, 'vitrine/comprar', { itemId: o.itemId, preco: o.preco, presente: o.presente });
    if (d.status !== 200) return falha(d.j.codigo, d.status, cors);
    return resp({ ok: true, itemId: o.itemId, preco: o.preco, preso: d.j.preso, saldo: d.j.saldo, moedasGanhas: d.j.moedasGanhas, inventario: d.j.inventario, vinculados: d.j.vinculados, copias: d.j.copias ?? {} }, 200, cors);
  }

  if (path === '/online/colecao/desmanchar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.itemId !== 'string' || !ID_ITEM_RE.test(b.itemId)) return falha('corpo_invalido', 400, cors);
    // `qtd` (opcional): quantas cópias desmanchar de uma vez (as extras saem primeiro)
    if (b.qtd !== undefined && (typeof b.qtd !== 'number' || !Number.isInteger(b.qtd) || b.qtd < 1 || b.qtd > 100)) return falha('quantia_invalida', 400, cors);
    const eco = await carregarEconomia(env);
    // item que também é vendido na Loja (pode ter sido pago com dinheiro) nunca vira moeda ganha
    if (eco.itens.some((i) => i.id === b.itemId)) return falha('item_preso', 409, cors);
    const d = await doConta(env, eu.id, 'desmanchar', { itemId: b.itemId, qtd: b.qtd ?? 1 });
    if (d.status !== 200) return falha(d.j.codigo, d.status, cors);
    return resp({ ok: true, itemId: b.itemId, qtd: d.j.qtd, moedas: d.j.moedas, saldo: d.j.saldo, moedasGanhas: d.j.moedasGanhas, inventario: d.j.inventario, vinculados: d.j.vinculados, copias: d.j.copias ?? {} }, 200, cors);
  }

  if (path === '/online/colecao/conjunto' && metodo === 'POST') {
    // {col, marco}: o servidor confere a coleção e entrega Gold (e a Moldura de Mestre no último marco)
    const b = await corpo(request);
    if (!b || typeof b.col !== 'string' || !/^[a-z]{2,12}$/.test(b.col) || !Number.isInteger(b.marco)) return falha('corpo_invalido', 400, cors);
    const d = await doConta(env, eu.id, 'conjunto', { col: b.col, marco: b.marco });
    if (d.status !== 200) return falha(d.j.codigo, d.status, cors);
    return resp({ ok: true, col: b.col, marco: b.marco, gold: d.j.gold, item: d.j.item, saldo: d.j.saldo, moedasGanhas: d.j.moedasGanhas, conjuntos: d.j.conjuntos, inventario: d.j.inventario, vinculados: d.j.vinculados, copias: d.j.copias ?? {} }, 200, cors);
  }

  if (path === '/online/colecao/forjar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.itemId !== 'string' || !ID_ITEM_RE.test(b.itemId)) return falha('corpo_invalido', 400, cors);
    const eco = await carregarEconomia(env);
    // item que também é vendido na Loja (pode ter sido pago com dinheiro) não vai para a forja
    if (eco.itens.some((i) => i.id === b.itemId)) return falha('item_preso', 409, cors);
    const d = await doConta(env, eu.id, 'forjar', { itemId: b.itemId });
    if (d.status !== 200) return falha(d.j.codigo, d.status, cors);
    return resp({ ok: true, de: d.j.de, item: d.j.item, raridade: d.j.raridade, novo: d.j.novo, inventario: d.j.inventario, vinculados: d.j.vinculados, copias: d.j.copias ?? {} }, 200, cors);
  }

  if (path === '/online/missoes/progresso' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.tipo !== 'string' || !(TIPOS_EVENTO as readonly string[]).includes(b.tipo) || typeof b.n !== 'number' || !Number.isInteger(b.n)) return falha('corpo_invalido', 400, cors);
    if ((EVENTOS_SERVIDOR as readonly string[]).includes(b.tipo)) return falha('tipo_somente_servidor', 400, cors); // partida/vitória: o servidor conta no fim da partida
    const eco = await carregarEconomia(env);
    const tipo = b.tipo as TipoEvento;
    const r = await doConta(env, eu.id, 'progresso', { ...ctxMissoes(eco, now), tipo, n: b.n, limite: eco.limites[tipo] });
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    return resp({ ok: true, aplicado: r.j.aplicado, limiteDia: r.j.limiteDia, xp: r.j.xp, ganhouXp: r.j.ganhouXp ?? 0, bausNivel: r.j.bausNivel ?? [], missoes: { diarias: r.j.missoes.diarias, semanais: r.j.missoes.semanais } }, 200, cors);
  }

  if (path === '/online/missoes/resgatar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.missaoId !== 'string' || !ID_ITEM_RE.test(b.missaoId)) return falha('corpo_invalido', 400, cors);
    const eco = await carregarEconomia(env);
    const r = await doConta(env, eu.id, 'resgatar', { ...ctxMissoes(eco, now), missaoId: b.missaoId, mult: multiplicadorMoedas(eco, now), teto: eco.tetoMoedasDia });
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    return resp({ ok: true, limitadoPeloTeto: r.j.limitadoPeloTeto, ganhou: r.j.ganhou, saldo: r.j.saldo, moedasGanhas: r.j.moedasGanhas, xp: r.j.xp, nivel: nivelPorXp(r.j.xp, eco.nivel), bausNivel: r.j.bausNivel ?? [], multiplicador: multiplicadorMoedas(eco, now), missoes: { diarias: r.j.missoes.diarias, semanais: r.j.missoes.semanais } }, 200, cors);
  }

  if (path === '/online/bau' && metodo === 'POST') {
    const eco = await carregarEconomia(env);
    const rnd = deps.random ?? (() => crypto.getRandomValues(new Uint32Array(1))[0] / 4_294_967_296);
    const g = sortearBau(eco.bau, rnd(), rnd());
    const r = await doConta(env, eu.id, 'bau', { dia: diaBR(now), moedas: g.moedas, xp: g.xp, nivel: eco.nivel });
    const proximoEm = proximoDiaBR(now);
    if (r.status === 409) return resp({ erro: MSGS.ja_aberto, codigo: 'ja_aberto', proximoEm }, 409, cors);
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    return resp({ ok: true, ganhou: { moedas: g.moedas, xp: g.xp, raridade: g.raridade }, saldo: r.j.saldo, moedasGanhas: r.j.moedasGanhas, xp: r.j.xp, nivel: nivelPorXp(r.j.xp, eco.nivel), bausNivel: r.j.bausNivel ?? [], proximoEm }, 200, cors);
  }

  if (path === '/online/passe/coletar' && metodo === 'POST') {
    // {degrau}: pega o prêmio de um degrau da trilha da semana já alcançado (0 = todos os que faltam)
    const b = await corpo(request);
    if (!b || typeof b.degrau !== 'number' || !Number.isInteger(b.degrau) || b.degrau < 0 || b.degrau > 100) return falha('degrau_invalido', 400, cors);
    if (!(await counterOp(env, `passe:${eu.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 60, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
    const eco = await carregarEconomia(env);
    const r = await doConta(env, eu.id, 'passe/coletar', { degrau: b.degrau, copias: eco.copias, nivel: eco.nivel, dia: diaBR(now) });
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    return resp({ ok: true, ...r.j }, 200, cors);
  }

  if (path === '/online/mercado' || path.startsWith('/online/mercado/')) {
    const eco = await carregarEconomia(env);
    const d = eco.mercado;
    if (!env.MERCADO) return falhaMercado('mercado_fechado', 503, d, cors);
    if (path === '/online/mercado' && metodo === 'GET') {
      const maior13 = await idadeDe(env, eu.id);
      const [e, l] = await Promise.all([
        doConta(env, eu.id, 'mercado/estado', { mercado: d, maior13, nivel: eco.nivel, dia: diaBR(now) }),
        mercadoDo(env, 'listar', { eu: eu.id }),
      ]);
      if (e.status !== 200 || l.status !== 200) return falha('erro_interno', 502, cors);
      const motivo = e.j.motivo as string | null;
      return resp({
        aberto: d.ativa, regras: regrasMercado(d), podeUsar: motivo === null, motivo, mensagem: motivo ? msgMercado(motivo, d) : null,
        comprasHoje: e.j.comprasHoje, vendiveis: e.j.vendiveis, saldo: e.j.saldo, moedasGanhas: e.j.moedasGanhas,
        anuncios: l.j.anuncios, meus: l.j.meus, medias: l.j.medias, pedidos: l.j.pedidos ?? [], meusPedidos: l.j.meusPedidos ?? [],
        lotes: l.j.lotes ?? [], meusLotes: l.j.meusLotes ?? [], lancesFechados: l.j.lancesFechados ?? [],
      }, 200, cors);
    }
    if (metodo !== 'POST') return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
    const b = await corpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    if (!(await counterOp(env, `mercado:${eu.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 60, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
    let r: { status: number; j: any };
    if (path === '/online/mercado/anunciar') {
      if (typeof b.itemId !== 'string' || !ID_ITEM_RE.test(b.itemId)) return falha('corpo_invalido', 400, cors);
      if (!precoLeilaoValido(b.preco)) return falhaMercado('preco_invalido', 400, d, cors, { max: PRECO_MAX_LEILAO });
      r = await mercadoDo(env, 'anunciar', { vendedor: eu.id, apelido: eu.apelido, itemId: b.itemId, preco: b.preco, mercado: d, maior13: await idadeDe(env, eu.id), nivel: eco.nivel });
    } else if (path === '/online/mercado/comprar') {
      if (typeof b.anuncioId !== 'string' || !ID_ANUNCIO_RE.test(b.anuncioId)) return falha('corpo_invalido', 400, cors);
      if (b.preco !== undefined && !precoLeilaoValido(b.preco)) return falha('corpo_invalido', 400, cors);
      r = await mercadoDo(env, 'comprar', { comprador: eu.id, anuncioId: b.anuncioId, preco: b.preco, mercado: d, maior13: await idadeDe(env, eu.id), nivel: eco.nivel, dia: diaBR(now), copias: eco.copias });
    } else if (path === '/online/mercado/cancelar') {
      if (typeof b.anuncioId !== 'string' || !ID_ANUNCIO_RE.test(b.anuncioId)) return falha('corpo_invalido', 400, cors);
      r = await mercadoDo(env, 'cancelar', { vendedor: eu.id, anuncioId: b.anuncioId });
    } else if (path === '/online/mercado/mudar-preco') {
      if (typeof b.anuncioId !== 'string' || !ID_ANUNCIO_RE.test(b.anuncioId)) return falha('corpo_invalido', 400, cors);
      if (!precoLeilaoValido(b.preco)) return falhaMercado('preco_invalido', 400, d, cors, { max: PRECO_MAX_LEILAO });
      r = await mercadoDo(env, 'mudar-preco', { vendedor: eu.id, anuncioId: b.anuncioId, preco: b.preco });
    } else if (path === '/online/mercado/pedir') {
      if (typeof b.itemId !== 'string' || !ID_ITEM_RE.test(b.itemId)) return falha('corpo_invalido', 400, cors);
      if (!precoLeilaoValido(b.preco)) return falhaMercado('preco_invalido', 400, d, cors, { max: PRECO_MAX_LEILAO });
      r = await mercadoDo(env, 'pedir', { comprador: eu.id, apelido: eu.apelido, itemId: b.itemId, preco: b.preco, mercado: d, maior13: await idadeDe(env, eu.id), nivel: eco.nivel, dia: diaBR(now), copias: eco.copias });
    } else if (path === '/online/mercado/atender') {
      if (typeof b.pedidoId !== 'string' || !ID_ANUNCIO_RE.test(b.pedidoId)) return falha('corpo_invalido', 400, cors);
      r = await mercadoDo(env, 'atender', { vendedor: eu.id, pedidoId: b.pedidoId, mercado: d, maior13: await idadeDe(env, eu.id), nivel: eco.nivel });
    } else if (path === '/online/mercado/cancelar-pedido') {
      if (typeof b.pedidoId !== 'string' || !ID_ANUNCIO_RE.test(b.pedidoId)) return falha('corpo_invalido', 400, cors);
      r = await mercadoDo(env, 'cancelar-pedido', { comprador: eu.id, pedidoId: b.pedidoId });
    } else if (path === '/online/mercado/leiloar') {
      if (typeof b.itemId !== 'string' || !ID_ITEM_RE.test(b.itemId)) return falha('corpo_invalido', 400, cors);
      if (!precoLeilaoValido(b.inicial)) return falhaMercado('preco_invalido', 400, d, cors, { max: PRECO_MAX_LEILAO });
      r = await mercadoDo(env, 'leiloar', { vendedor: eu.id, apelido: eu.apelido, itemId: b.itemId, inicial: b.inicial, mercado: d, maior13: await idadeDe(env, eu.id), nivel: eco.nivel });
    } else if (path === '/online/mercado/lance') {
      if (typeof b.loteId !== 'string' || !ID_ANUNCIO_RE.test(b.loteId)) return falha('corpo_invalido', 400, cors);
      if (!precoLeilaoValido(b.valor)) return falhaMercado('preco_invalido', 400, d, cors, { max: PRECO_MAX_LEILAO });
      r = await mercadoDo(env, 'lance', { quem: eu.id, apelido: eu.apelido, loteId: b.loteId, valor: b.valor, mercado: d, maior13: await idadeDe(env, eu.id), nivel: eco.nivel, copias: eco.copias });
    } else if (path === '/online/mercado/cancelar-lote') {
      if (typeof b.loteId !== 'string' || !ID_ANUNCIO_RE.test(b.loteId)) return falha('corpo_invalido', 400, cors);
      r = await mercadoDo(env, 'cancelar-lote', { vendedor: eu.id, loteId: b.loteId });
    } else return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
    if (r.status !== 200) return falhaMercado(r.j?.codigo ?? 'erro_interno', r.status || 502, d, cors, r.j ?? {});
    const { repetida: _r, ...resto } = r.j;
    return resp({ ok: true, ...resto }, 200, cors);
  }

  if (path === '/online/trocas' || path.startsWith('/online/trocas/')) {
    const eco = await carregarEconomia(env);
    const d = eco.trocas;
    const falhaT = (codigo: string, status: number) => resp({ erro: msgTrocas(codigo, d), codigo }, status, cors);
    if (!env.TROCAS) return falhaT('trocas_fechadas', 503);
    if (path === '/online/trocas' && metodo === 'GET') {
      const [e, soc, l] = await Promise.all([
        doConta(env, eu.id, 'troca/estado', { trocas: d, nivel: eco.nivel }),
        socDe(env, eu.id),
        trocasDo(env, 'listar', { eu: eu.id }),
      ]);
      if (e.status !== 200 || l.status !== 200) return falha('erro_interno', 502, cors);
      const motivo = e.j.motivo as string | null;
      const amigos = (soc?.amigos ?? []).map((a) => ({ id: a.id, apelido: a.apelido, liberadoEm: a.desde + d.amizadeDias * DIA_MS }));
      return resp({
        aberto: d.ativa, regras: regrasTrocas(d), podeUsar: motivo === null, motivo, mensagem: motivo ? msgTrocas(motivo, d) : null,
        fichas: e.j.fichas ?? 0, trocaveis: e.j.trocaveis, amigos, propostas: l.j.propostas,
      }, 200, cors);
    }
    if (path === '/online/trocas/amigo' && metodo === 'GET') {
      const id = new URL(request.url).searchParams.get('id') ?? '';
      if (!ID_CONTA_RE.test(id)) return falha('corpo_invalido', 400, cors);
      const soc = await socDe(env, eu.id);
      const a = soc?.amigos.find((x) => x.id === id);
      if (!a) return falhaT('nao_amigos', 403);
      const r = await doConta(env, id, 'troca/pode', { trocas: d, nivel: eco.nivel, outro: eu.id });
      if (r.status !== 200) return falha('erro_interno', 502, cors);
      // o motivo do amigo não aparece (idade, conta...): só se ele pode trocar e, se faltar ficha, isso
      const motivo = r.j.motivo as string | null;
      const codigo = motivo === null ? null : motivo === 'sem_fichas' ? 'amigo_sem_fichas' : 'amigo_nao_pode';
      return resp({ id, apelido: a.apelido, podeTrocar: codigo === null, mensagem: codigo ? msgTrocas(codigo, d) : null, trocaveis: codigo === 'amigo_nao_pode' ? {} : r.j.trocaveis }, 200, cors);
    }
    if (metodo !== 'POST') return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
    const b = await corpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    if (!(await counterOp(env, `trocas:${eu.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 60, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
    let r: { status: number; j: any };
    if (path === '/online/trocas/propor') {
      if (typeof b.para !== 'string' || !ID_CONTA_RE.test(b.para) || !Array.isArray(b.da) || !Array.isArray(b.pede)) return falha('corpo_invalido', 400, cors);
      if (b.para === eu.id) return falhaT('proprio_usuario', 400);
      const soc = await socDe(env, eu.id);
      const a = soc?.amigos.find((x) => x.id === b.para);
      if (!a) return falhaT('nao_amigos', 403);
      if (now - a.desde < d.amizadeDias * DIA_MS) return falhaT('amizade_recente', 403);
      // o amigo precisa poder trocar e ter o que foi pedido (e uma ficha para aceitar)
      const p = await doConta(env, b.para, 'troca/pode', { trocas: d, nivel: eco.nivel, outro: eu.id, itens: b.pede });
      if (p.status === 400) return falha('corpo_invalido', 400, cors);
      if (p.status !== 200) return falha('erro_interno', 502, cors);
      const m = p.j.motivo as string | null;
      if (m) return falhaT(m === 'sem_fichas' ? 'amigo_sem_fichas' : ['nao_tem', 'item_preso', 'item_em_espera'].includes(m) ? 'amigo_sem_item' : 'amigo_nao_pode', 409);
      r = await trocasDo(env, 'propor', { de: eu.id, deApelido: eu.apelido, para: b.para, paraApelido: a.apelido, da: b.da, pede: b.pede, trocas: d, nivel: eco.nivel });
    } else if (path === '/online/trocas/aceitar') {
      if (typeof b.id !== 'string' || !ID_PROPOSTA_RE.test(b.id)) return falha('corpo_invalido', 400, cors);
      r = await trocasDo(env, 'aceitar', { eu: eu.id, id: b.id, trocas: d, nivel: eco.nivel, copias: eco.copias });
    } else if (path === '/online/trocas/recusar' || path === '/online/trocas/cancelar') {
      if (typeof b.id !== 'string' || !ID_PROPOSTA_RE.test(b.id)) return falha('corpo_invalido', 400, cors);
      r = await trocasDo(env, path.slice('/online/trocas/'.length), { eu: eu.id, id: b.id });
    } else return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
    if (r.status !== 200) return falhaT(r.j?.codigo ?? 'erro_interno', r.status || 502);
    const { repetida: _r, ...resto } = r.j;
    return resp({ ok: true, ...resto }, 200, cors);
  }

  if (path === '/online/envio' || path.startsWith('/online/envio/')) {
    const eco = await carregarEconomia(env);
    const d = eco.envio;
    const falhaE = (codigo: string, status: number) => resp({ erro: msgEnvio(codigo, d), codigo }, status, cors);
    if (!env.TROCAS) return falhaE('envio_fechado', 503);
    const ctx = { envio: d, nivel: eco.nivel, dia: diaBR(now), semana: semanaBR(now) };
    if (path === '/online/envio' && metodo === 'GET') {
      const [e, l] = await Promise.all([doConta(env, eu.id, 'envio/estado', ctx), trocasDo(env, 'listar', { eu: eu.id })]);
      if (e.status !== 200 || l.status !== 200) return falha('erro_interno', 502, cors);
      const motivo = e.j.motivo as string | null;
      return resp({
        aberto: d.ativa, regras: regrasEnvio(d), podeUsar: motivo === null, motivo, mensagem: motivo ? msgEnvio(motivo, d) : null,
        disponivel: e.j.disponivel, travadas: e.j.travadas, enviadoHoje: e.j.enviadoHoje, enviadoSemana: e.j.enviadoSemana, recebidoHoje: e.j.recebidoHoje,
        saldo: e.j.saldo, moedasGanhas: e.j.moedasGanhas, frases: FRASES_ENVIO, envios: l.j.envios,
      }, 200, cors);
    }
    if (path === '/online/envio/alvo' && metodo === 'GET') {
      const apelido = (new URL(request.url).searchParams.get('apelido') ?? '').trim();
      if (!APELIDO_RE.test(apelido)) return falha('corpo_invalido', 400, cors);
      if (!(await counterOp(env, `envioalvo:${eu.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 60, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
      const alvo = await contaPorApelido(env, apelido);
      if (!alvo) return falhaE('destino_inexistente', 404);
      if (alvo.id === eu.id) return falhaE('proprio_usuario', 400);
      const [soc, est] = await Promise.all([socDe(env, eu.id), doConta(env, alvo.id, 'envio/estado', ctx)]);
      // quem recebe também precisa poder usar; o motivo dele não aparece
      const pode = est.status === 200 && est.j.motivo === null;
      return resp({
        apelido: alvo.apelido, avatar: avatarPublico(alvo.avatar), nivel: nivelPorXp(alvo.xp ?? 0, eco.nivel).nivel,
        amigo: !!soc?.amigos.some((a) => a.id === alvo.id), pode, mensagem: pode ? null : msgEnvio('destino_nao_pode', d),
      }, 200, cors);
    }
    if (path === '/online/envio' && metodo === 'POST') {
      const b = await corpo(request);
      if (!b || typeof b.apelido !== 'string' || !APELIDO_RE.test(b.apelido.trim()) || typeof b.id !== 'string' || !ID_ENVIO_RE.test(b.id)) return falha('corpo_invalido', 400, cors);
      if (typeof b.valor !== 'number' || !Number.isInteger(b.valor) || b.valor < 1 || b.valor > 1_000_000 || typeof b.msg !== 'string' || !(b.msg in FRASES_ENVIO)) return falha('corpo_invalido', 400, cors);
      if (!(await counterOp(env, `envio:${eu.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 30, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
      const alvo = await contaPorApelido(env, b.apelido.trim());
      if (!alvo) return falhaE('destino_inexistente', 404);
      if (alvo.id === eu.id) return falhaE('proprio_usuario', 400);
      const r = await trocasDo(env, 'enviar', { id: b.id, de: eu.id, deApelido: eu.apelido, para: alvo.id, paraApelido: alvo.apelido, valor: b.valor, msg: b.msg, ...ctx });
      if (r.status === 202) return resp({ ok: false, pendente: true, codigo: 'em_andamento', erro: msgEnvio('em_andamento', d), envio: r.j.envio }, 202, cors);
      if (r.status !== 200) return falhaE(r.j?.codigo ?? 'erro_interno', r.status || 502);
      return resp({ ok: true, ...r.j, taxa: taxaEnvio(b.valor, d.taxaPct), liquido: liquidoEnvio(b.valor, d.taxaPct) }, 200, cors);
    }
    return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
  }

  if (path === '/online/bots/vitoria' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.rating !== 'number') return falha('corpo_invalido', 400, cors);
    const eco = await carregarEconomia(env);
    const r = await doConta(env, eu.id, 'bots/vitoria', { rating: b.rating, dia: diaBR(now), bots: eco.bots });
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    const j = r.j;
    return resp({ ok: true, faixa: j.faixa, moedas: j.moedas, bau: j.bau, vitoriasHoje: j.vitoriasHoje, porDia: j.porDia, limiteDia: j.limiteDia, saldo: j.saldo, moedasGanhas: j.moedasGanhas, baus: j.baus }, 200, cors);
  }

  if ((path === '/online/baus/abrir' || path === '/online/baus/comprar') && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || !ehTipoBau(b.bau)) return falha('corpo_invalido', 400, cors);
    const abrir = path === '/online/baus/abrir';
    // qtd: abrir vários de uma vez (1 a 99); sem qtd = um só, como nos apps antigos
    if (abrir && b.qtd !== undefined && !(typeof b.qtd === 'number' && Number.isInteger(b.qtd) && b.qtd >= 1 && b.qtd <= MAX_ABRIR_VEZ)) return falha('corpo_invalido', 400, cors);
    const eco = abrir ? await carregarEconomia(env) : null;
    const r = await doConta(env, eu.id, path.slice('/online/'.length), { bau: b.bau, dia: diaBR(now), ...(abrir && b.qtd !== undefined ? { qtd: b.qtd } : {}), ...(eco ? { copias: eco.copias } : {}) });
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    return resp(r.j, 200, cors);
  }

  if (path === '/online/moedas/compra' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.productId !== 'string' || !PRODUTO_RE.test(b.productId) || typeof b.purchaseToken !== 'string' || !TOKEN_RE.test(b.purchaseToken)) return falha('corpo_invalido', 400, cors);
    if (!(await counterOp(env, `moedacompra:${eu.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 20, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
    // menor de 13 (ou idade não informada) não compra moedas
    const maior13 = await idadeDe(env, eu.id);
    if (maior13 !== true) return falha(maior13 === false ? 'menor_de_13' : 'idade_nao_informada', 403, cors);
    const eco = await carregarEconomia(env);
    const pacote = eco.pacotes.find((p) => p.productId === b.productId); // pacote tirado da loja ainda credita quem já pagou
    if (!pacote) return falha('produto_invalido', 400, cors);
    const hash = (await sha256Hex(b.purchaseToken)).slice(0, 32);
    const tem = async () => (await doConta(env, eu.id, 'compra-moedas/tem', { hash })).j.tem === true;
    const confirmar = async () => {
      const c = await confirmarConsumivel(env, deps, b.purchaseToken, pacote.productId);
      const marca = `consume:falha:${hash}`;
      if (c) await env.KV.delete(marca);
      else {
        console.error('consume da Play falhou', pacote.productId, hash);
        await env.KV.put(marca, JSON.stringify({ productId: pacote.productId, em: now }), { expirationTtl: 7 * 86_400 });
      }
    };
    const jaCreditado = async () => { await confirmar(); const cart = await montarCarteira(env, eu.id, now, eco); return resp({ ok: true, creditado: false, jaCreditado: true, saldo: cart.moedas, moedasGanhas: cart.moedasGanhas }, 200, cors); };
    if (await tem()) return jaCreditado();
    const v = await verifyConsumable(env, deps, b.purchaseToken, pacote.productId);
    if (!v.ok) return falha(v.erro, v.status, cors);
    // trava global: o mesmo purchaseToken nunca credita em duas contas (nem em dois pedidos ao mesmo tempo)
    const claim = `coin:${hash}`;
    if (!(await counterOp(env, claim, { op: 'incr', limit: 1, ttl: CLAIM_TTL_S })).ok) return (await tem()) ? jaCreditado() : falha('compra_ja_usada', 409, cors);
    let r: { status: number; j: any };
    try {
      r = await doConta(env, eu.id, 'compra-moedas', { hash, qtd: pacote.moedas, productId: pacote.productId });
    } catch {
      r = { status: 502, j: null };
    }
    if (r.status !== 200) {
      await counterOp(env, claim, { op: 'decr' }); // não creditou: libera o token para tentar de novo
      return falha(r.j?.codigo ?? 'erro_interno', r.status >= 400 ? r.status : 502, cors);
    }
    // guarda de quem é a compra, para o estorno (economia/estorno.ts)
    await env.KV.put(donoDaCompra(hash), JSON.stringify({ conta: eu.id, qtd: pacote.moedas }));
    // confirma a compra na Play (sem isso a Google estorna em 3 dias e as moedas ficariam); falha aqui não desfaz o crédito
    await confirmar();
    return resp({ ok: true, creditado: r.j.creditado, moedas: pacote.moedas, saldo: r.j.saldo, moedasGanhas: r.j.moedasGanhas }, 200, cors);
  }

  return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
}
