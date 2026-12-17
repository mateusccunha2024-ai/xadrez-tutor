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
import { ofertasDaRodada, rodadaDe } from './vitrine';
import { ehTipoBau, type TipoBau } from './skins';
import { mercadoStub } from './mercado-do';
import type { MercadoDef } from './mercado';

type Cors = Record<string, string>;
const resp = (data: unknown, status: number, cors: Cors) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });

const MSGS: Record<string, string> = {
  corpo_invalido: 'Pedido inválido.',
  item_inexistente: 'Esse item não está à venda.',
  saldo_insuficiente: 'Você não tem moedas suficientes.',
  inventario_cheio: 'Seu inventário está cheio.',
  n_invalido: 'Quantidade inválida.',
  tipo_somente_servidor: 'Esse tipo de evento é contado pelo servidor.',
  muito_rapido: 'Devagar! Espere alguns segundos entre um evento e outro.',
  compra_de_teste: 'Compra de teste não é aceita.',
  missao_inexistente: 'Missão não encontrada para hoje.',
  ja_resgatada: 'Essa missão já foi resgatada.',
  missao_incompleta: 'A missão ainda não foi concluída.',
  produto_invalido: 'Pacote de moedas inválido.',
  compra_invalida: 'Compra não encontrada na Google Play.',
  compra_nao_concluida: 'A compra ainda não foi concluída na Google Play.',
  compra_ja_usada: 'Essa compra já foi usada.',
  verificacao_indisponivel: 'Não foi possível verificar a compra agora. Tente de novo mais tarde.',
  google_indisponivel: 'A Google Play não respondeu. Tente de novo mais tarde.',
  menor_de_13: 'Menores de 13 anos não podem comprar moedas. Você pode ganhar moedas jogando!',
  idade_nao_informada: 'Informe sua idade no perfil para comprar moedas.',
  ja_aberto: 'O baú de hoje já foi aberto. Volte amanhã!',
  sem_bau: 'Você não tem esse baú.',
  so_moedas_ganhas: 'Baús só podem ser comprados com moedas ganhas jogando.',
  estoque_cheio: 'Abra alguns baús antes de comprar mais.',
  muitas_requisicoes: 'Calma! Muitas tentativas, espere um pouco.',
  vitrine_fechada: 'A vitrine está fechada agora.',
  vitrine_mudou: 'A vitrine acabou de mudar. Veja as ofertas novas.',
  ja_tem: 'Esse item já é seu.',
  nao_tem: 'Esse item não está na sua coleção.',
  copias_cheias: 'Você já tem o máximo de cópias deste item.',
  item_preso: 'Esse item está preso à sua conta e não pode ser desmanchado.',
  quantia_invalida: 'Quantidade inválida.',
  rating_invalido: 'Bot inválido.',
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
  return { dia: diaBR(now), semana: semanaBR(now), diarias: m.diarias, semanais: m.semanais, limites: eco.limites };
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
    permissoes: permissoesEfetivas(d.permissoes, now),
    missoes: { dia: diaBR(now), semana: semanaBR(now), diarias: d.missoes.diarias, semanais: d.missoes.semanais },
    evento: eventoPublico(e, now),
    // o jogador não vê o detalhe dos ajustes do ADM (fica na auditoria)
    baus: d.baus as Record<TipoBau, number> & { semEpico: number; vitorias: number; gratisHoje: number },
    moedasGanhas: d.moedasGanhas as number,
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
    case 'mercado_fechado': return 'O mercado está fechado agora.';
    case 'menor_de_13': return 'O mercado é só para quem tem 13 anos ou mais.';
    case 'idade_nao_informada': return 'Informe sua idade no perfil para usar o mercado.';
    case 'sem_email': return 'Cadastre um e-mail na sua conta para usar o mercado.';
    case 'nivel_baixo': return `O mercado abre no nível ${d.nivelMin}.`;
    case 'conta_nova': return `O mercado abre quando sua conta tiver ${d.diasMin} dias.`;
    case 'poucas_partidas': return `Jogue ${d.partidasMin} partidas online para usar o mercado.`;
    case 'conta_suspensa': return 'Sua conta está suspensa.';
    case 'so_moedas_ganhas': return 'No mercado só valem moedas ganhas jogando.';
    case 'item_em_espera': return `Item comprado no mercado pode ser anunciado de novo ${d.esperaH} horas depois da compra.`;
    case 'item_preso': return 'Esse item está preso à sua conta e não pode ir ao mercado.';
    case 'preco_fora_da_faixa': return `O preço precisa ficar entre ${extra.faixa?.min ?? '?'} e ${extra.faixa?.max ?? '?'} moedas.`;
    case 'limite_anuncios': return `Você já tem ${d.maxAtivos} anúncios no ar.`;
    case 'limite_compras': return `Você já fez ${d.comprasDia} compras no mercado hoje. Volte amanhã!`;
    case 'mercado_cheio': return 'O mercado está lotado agora. Tente mais tarde.';
    case 'anuncio_indisponivel': return 'Esse anúncio não está mais disponível.';
    case 'anuncio_inexistente': return 'Anúncio não encontrado.';
    case 'proprio_anuncio': return 'Esse anúncio é seu.';
    case 'ja_tem': return 'Esse item já é seu.';
    case 'tente_de_novo': return 'O mercado demorou para responder. Confira em alguns minutos se deu certo.';
    default: return MSGS[codigo] ?? codigo;
  }
}
const falhaMercado = (codigo: string, status: number, d: MercadoDef, cors: Cors, extra: Record<string, any> = {}) =>
  resp({ erro: msgMercado(codigo, d, extra), codigo, ...(extra.faixa ? { faixa: extra.faixa } : {}) }, status, cors);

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

/** Devolve a resposta se a rota for da economia; null se não for. `corpo` lê o JSON do pedido (null = inválido). */
export async function handleEconomia(
  request: Request, env: Env, deps: Deps, cors: Cors, eu: ContaInfo, now: number,
  corpo: (r: Request) => Promise<Record<string, any> | null>,
): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const metodo = request.method;
  if (!/^\/online\/(carteira|loja|missoes|moedas|bau|baus|vitrine|colecao|bots|mercado)(\/|$)/.test(path)) return null;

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
    return resp({ ok: true, itemId: item.id, preco: item.preco, saldo: r.j.saldo, jaTinha: r.j.jaTinha, inventario: r.j.inventario }, 200, cors);
  }

  if (path === '/online/vitrine' && metodo === 'GET') {
    const eco = await carregarEconomia(env);
    if (!eco.vitrine.ativa) return falha('vitrine_fechada', 404, cors);
    const r = rodadaDe(now);
    return resp({ rodada: r.n, inicio: new Date(r.inicio).toISOString(), proximaEm: new Date(r.fim).toISOString(), ofertas: ofertasDaRodada(r.n, eco.vitrine.precos) }, 200, cors);
  }

  if (path === '/online/vitrine/comprar' && metodo === 'POST') {
    // {vaga, itemId}: o app diz O QUE quer; preço e oferta saem da rodada atual, no servidor
    const b = await corpo(request);
    if (!b || !Number.isInteger(b.vaga) || typeof b.itemId !== 'string' || !ID_ITEM_RE.test(b.itemId)) return falha('corpo_invalido', 400, cors);
    const eco = await carregarEconomia(env);
    if (!eco.vitrine.ativa) return falha('vitrine_fechada', 404, cors);
    const r = rodadaDe(now);
    const o = ofertasDaRodada(r.n, eco.vitrine.precos).find((x) => x.vaga === b.vaga);
    if (!o || o.itemId !== b.itemId) return resp({ erro: MSGS.vitrine_mudou, codigo: 'vitrine_mudou', proximaEm: new Date(r.fim).toISOString() }, 409, cors);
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

  if (path === '/online/missoes/progresso' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.tipo !== 'string' || !(TIPOS_EVENTO as readonly string[]).includes(b.tipo) || typeof b.n !== 'number' || !Number.isInteger(b.n)) return falha('corpo_invalido', 400, cors);
    if ((EVENTOS_SERVIDOR as readonly string[]).includes(b.tipo)) return falha('tipo_somente_servidor', 400, cors); // partida/vitória: o servidor conta no fim da partida
    const eco = await carregarEconomia(env);
    const tipo = b.tipo as TipoEvento;
    const r = await doConta(env, eu.id, 'progresso', { ...ctxMissoes(eco, now), tipo, n: b.n, limite: eco.limites[tipo] });
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    return resp({ ok: true, aplicado: r.j.aplicado, limiteDia: r.j.limiteDia, missoes: { diarias: r.j.missoes.diarias, semanais: r.j.missoes.semanais } }, 200, cors);
  }

  if (path === '/online/missoes/resgatar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.missaoId !== 'string' || !ID_ITEM_RE.test(b.missaoId)) return falha('corpo_invalido', 400, cors);
    const eco = await carregarEconomia(env);
    const r = await doConta(env, eu.id, 'resgatar', { ...ctxMissoes(eco, now), missaoId: b.missaoId, mult: multiplicadorMoedas(eco, now), teto: eco.tetoMoedasDia });
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    return resp({ ok: true, limitadoPeloTeto: r.j.limitadoPeloTeto, ganhou: r.j.ganhou, saldo: r.j.saldo, xp: r.j.xp, nivel: nivelPorXp(r.j.xp, eco.nivel), multiplicador: multiplicadorMoedas(eco, now), missoes: { diarias: r.j.missoes.diarias, semanais: r.j.missoes.semanais } }, 200, cors);
  }

  if (path === '/online/bau' && metodo === 'POST') {
    const eco = await carregarEconomia(env);
    const rnd = deps.random ?? (() => crypto.getRandomValues(new Uint32Array(1))[0] / 4_294_967_296);
    const g = sortearBau(eco.bau, rnd(), rnd());
    const r = await doConta(env, eu.id, 'bau', { dia: diaBR(now), moedas: g.moedas, xp: g.xp });
    const proximoEm = proximoDiaBR(now);
    if (r.status === 409) return resp({ erro: MSGS.ja_aberto, codigo: 'ja_aberto', proximoEm }, 409, cors);
    if (r.status !== 200) return falha(r.j.codigo, r.status, cors);
    return resp({ ok: true, ganhou: { moedas: g.moedas, xp: g.xp, raridade: g.raridade }, saldo: r.j.saldo, xp: r.j.xp, nivel: nivelPorXp(r.j.xp, eco.nivel), proximoEm }, 200, cors);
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
        anuncios: l.j.anuncios, meus: l.j.meus, medias: l.j.medias,
      }, 200, cors);
    }
    if (metodo !== 'POST') return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
    const b = await corpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    if (!(await counterOp(env, `mercado:${eu.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 60, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
    let r: { status: number; j: any };
    if (path === '/online/mercado/anunciar') {
      if (typeof b.itemId !== 'string' || !ID_ITEM_RE.test(b.itemId) || typeof b.preco !== 'number' || !Number.isInteger(b.preco)) return falha('corpo_invalido', 400, cors);
      r = await mercadoDo(env, 'anunciar', { vendedor: eu.id, apelido: eu.apelido, itemId: b.itemId, preco: b.preco, mercado: d, maior13: await idadeDe(env, eu.id), nivel: eco.nivel });
    } else if (path === '/online/mercado/comprar') {
      if (typeof b.anuncioId !== 'string' || !ID_ANUNCIO_RE.test(b.anuncioId)) return falha('corpo_invalido', 400, cors);
      r = await mercadoDo(env, 'comprar', { comprador: eu.id, anuncioId: b.anuncioId, mercado: d, maior13: await idadeDe(env, eu.id), nivel: eco.nivel, dia: diaBR(now), copias: eco.copias });
    } else if (path === '/online/mercado/cancelar') {
      if (typeof b.anuncioId !== 'string' || !ID_ANUNCIO_RE.test(b.anuncioId)) return falha('corpo_invalido', 400, cors);
      r = await mercadoDo(env, 'cancelar', { vendedor: eu.id, anuncioId: b.anuncioId });
    } else return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
    if (r.status !== 200) return falhaMercado(r.j?.codigo ?? 'erro_interno', r.status || 502, d, cors, r.j ?? {});
    const { repetida: _r, ...resto } = r.j;
    return resp({ ok: true, ...resto }, 200, cors);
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
    const eco = path === '/online/baus/abrir' ? await carregarEconomia(env) : null;
    const r = await doConta(env, eu.id, path.slice('/online/'.length), { bau: b.bau, dia: diaBR(now), ...(eco ? { copias: eco.copias } : {}) });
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
    const jaCreditado = async () => { await confirmar(); return resp({ ok: true, creditado: false, jaCreditado: true, saldo: (await montarCarteira(env, eu.id, now, eco)).moedas }, 200, cors); };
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
    return resp({ ok: true, creditado: r.j.creditado, moedas: pacote.moedas, saldo: r.j.saldo }, 200, cors);
  }

  return resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
}
