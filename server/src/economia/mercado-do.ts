/**
 * Durable Object `Mercado` (um só, "global"): guarda os anúncios entre jogadores e conduz cada venda.
 *
 * Cada passo que mexe numa conta (tirar o item, cobrar o comprador, pagar o vendedor, devolver o item) vai ao
 * Durable Object daquela conta com um id de passo, e lá roda sem `await` no meio (economia/mercado.ts).
 * O anúncio muda de estado aqui ANTES de chamar a conta, sem `await` entre a checagem e a mudança, então
 * duas compras ao mesmo tempo nunca levam o mesmo anúncio. Se uma chamada cair no meio, o alarme pergunta
 * à conta se o passo aconteceu (`resolver`) e termina ou desfaz o anúncio; também expira anúncios vencidos
 * (o item volta) e tenta de novo pagamentos e devoluções que falharam.
 *
 * Pedidos de compra seguem o mesmo jeito: quem pede guarda o Gold (`g:`), quem atende entrega o item e recebe
 * no mesmo passo (`e:`), quem pediu recebe o item (`c:`) e, se o pedido for cancelado ou vencer, o Gold volta (`b:`).
 */
import type { Env } from '../types';
import { resumoPrecos, type Venda } from './precos';
import { agora } from '../online/config';
import { jsonRes, lerJson, type DOState2 } from '../online/do';
import { contaStub } from '../online/jogos';
import { liquidoDe, mercadoDoCorpo, precoLeilaoValido, PRECO_MAX_LEILAO } from './mercado';
import { skinPorId, type RaridadeSkin } from './skins';
import { DURACAO_LOTE_MS, MAX_LOTES_VENDEDOR, loteTerminou, minimoLance, novoFim, topoDe, visaoLote, type LanceRec, type Lote } from './lances';
import { notificarConta } from '../push';

export type EstadoAnuncio = 'pendente' | 'ativo' | 'vendendo' | 'vendido' | 'expirado' | 'cancelado';
export interface Anuncio {
  id: string;
  vendedor: string;
  apelido: string;
  itemId: string;
  raridade: RaridadeSkin;
  preco: number;
  /** Taxa da venda no momento do anúncio (o vendedor recebe o que viu ao anunciar). */
  taxaPct: number;
  criado: number;
  expira: number;
  estado: EstadoAnuncio;
  comprador?: string;
  /** Tentativas de compra (cada uma tem seu id de passo na conta do comprador). */
  tentativa: number;
  travaEm?: number;
  fimEm?: number;
  pagoVendedor?: boolean;
  devolvido?: boolean;
  /** Quando o vendedor mudou o preço pela última vez (uma compra de app antigo que não manda o preço é recusada logo depois). */
  precoEm?: number;
}

/** Depois de mudar o preço, compra sem o preço esperado (app antigo) é recusada por este tempo. */
export const PRECO_NOVO_MS = 10 * 60_000;

export type EstadoPedido = 'pendente' | 'ativo' | 'entregando' | 'atendido' | 'expirado' | 'cancelado';
export interface Pedido {
  id: string;
  comprador: string;
  apelido: string;
  itemId: string;
  raridade: RaridadeSkin;
  /** Gold oferecido (fica guardado); quem atende recebe isso menos a taxa. */
  preco: number;
  taxaPct: number;
  /** Horas de espera para revender o item recebido (a regra de quando o pedido foi feito). */
  esperaH: number;
  criado: number;
  expira: number;
  estado: EstadoPedido;
  vendedor?: string;
  tentativa: number;
  travaEm?: number;
  fimEm?: number;
  /** O item já chegou na conta de quem pediu. */
  entregue?: boolean;
  /** O Gold já voltou (pedido cancelado ou vencido). */
  reembolsado?: boolean;
}
/** O que outros jogadores veem de um pedido (com o que receberiam ao atender). */
export interface PedidoPublico { id: string; apelido: string; itemId: string; raridade: RaridadeSkin; preco: number; liquido: number; expira: number }
/** O que quem pediu vê. */
export interface MeuPedido extends PedidoPublico { estado: EstadoPedido; fimEm?: number }

/** O que outros jogadores veem de um anúncio. */
export interface AnuncioPublico { id: string; apelido: string; itemId: string; raridade: RaridadeSkin; preco: number; expira: number }
/** O que o próprio vendedor vê. */
export interface MeuAnuncio extends AnuncioPublico { estado: EstadoAnuncio; liquido: number; fimEm?: number }

/** Depois disso um passo parado (pendente ou vendendo) é conferido com a conta. */
export const TRAVA_MS = 2 * 60_000;
/** Anúncios encerrados ficam este tempo (médias de preço e "meus anúncios") e depois somem. */
export const GUARDAR_MS = 7 * 86_400_000;
/** Teto de anúncios no ar no jogo todo. */
export const MAX_ANUNCIOS = 5000;
const LISTA_MAX = 200;

const FINAIS: readonly EstadoAnuncio[] = ['vendido', 'expirado', 'cancelado'];
const NO_AR: readonly EstadoAnuncio[] = ['pendente', 'ativo', 'vendendo'];
const ID_ANUNCIO = /^[a-z0-9]{6,32}$/;

const publico = (a: Anuncio): AnuncioPublico => ({ id: a.id, apelido: a.apelido, itemId: a.itemId, raridade: a.raridade, preco: a.preco, expira: a.expira });
const meu = (a: Anuncio): MeuAnuncio => ({ ...publico(a), estado: a.estado, liquido: liquidoDe(a.preco, a.taxaPct), ...(a.fimEm ? { fimEm: a.fimEm } : {}) });
const pedPublico = (p: Pedido): PedidoPublico => ({ id: p.id, apelido: p.apelido, itemId: p.itemId, raridade: p.raridade, preco: p.preco, liquido: liquidoDe(p.preco, p.taxaPct), expira: p.expira });
const meuPedido = (p: Pedido): MeuPedido => ({ ...pedPublico(p), estado: p.estado, ...(p.fimEm ? { fimEm: p.fimEm } : {}) });
const PED_NO_AR: readonly EstadoPedido[] = ['pendente', 'ativo', 'entregando'];
const PED_FINAIS: readonly EstadoPedido[] = ['atendido', 'expirado', 'cancelado'];
const pedTerminou = (p: Pedido) => (p.estado === 'atendido' && p.entregue) || ((p.estado === 'expirado' || p.estado === 'cancelado') && p.reembolsado);
const terminou = (a: Anuncio) => (a.estado === 'vendido' && a.pagoVendedor) || ((a.estado === 'expirado' || a.estado === 'cancelado') && a.devolvido);

function novoId(): string {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function mercadoStub(env: Env) {
  return env.MERCADO!.get(env.MERCADO!.idFromName('global'));
}

type RespConta = { status: number; j: any };

export class Mercado {
  private mapa: Map<string, Anuncio> | null = null;
  private pedidos: Map<string, Pedido> = new Map();
  private lotes: Map<string, Lote> = new Map();

  constructor(private state: DOState2, private env: Env) {}

  private async carregar(): Promise<Map<string, Anuncio>> {
    if (this.mapa) return this.mapa;
    const lidos = (await this.state.storage.list?.<Anuncio>({ prefix: 'a:' })) ?? new Map<string, Anuncio>();
    const peds = (await this.state.storage.list?.<Pedido>({ prefix: 'o:' })) ?? new Map<string, Pedido>();
    const lots = (await this.state.storage.list?.<Lote>({ prefix: 'l:' })) ?? new Map<string, Lote>();
    // outro pedido pode ter carregado enquanto este esperava: fica o primeiro (é ele que os outros já mudaram)
    if (!this.mapa) {
      this.mapa = new Map([...lidos.values()].map((a) => [a.id, a]));
      this.pedidos = new Map([...peds.values()].map((p) => [p.id, p]));
      this.lotes = new Map([...lots.values()].map((l) => [l.id, l]));
    }
    return this.mapa;
  }

  /** Muda na memória na hora (os outros pedidos já veem) e grava. */
  private async salvar(a: Anuncio) {
    this.mapa!.set(a.id, a);
    await this.state.storage.put(`a:${a.id}`, a);
  }

  private async apagar(id: string) {
    this.mapa!.delete(id);
    await this.state.storage.delete(`a:${id}`);
  }

  private async salvarPed(p: Pedido) {
    this.pedidos.set(p.id, p);
    await this.state.storage.put(`o:${p.id}`, p);
  }

  private async apagarPed(id: string) {
    this.pedidos.delete(id);
    await this.state.storage.delete(`o:${id}`);
  }

  private async salvarLote(l: Lote) {
    this.lotes.set(l.id, l);
    await this.state.storage.put(`l:${l.id}`, l);
  }

  private async apagarLote(id: string) {
    this.lotes.delete(id);
    await this.state.storage.delete(`l:${id}`);
  }

  /** Aviso no celular (melhor esforço; nunca atrasa nem derruba o leilão). */
  private async avisar(destino: string, corpo: string) {
    if (!this.env.CONTAS) return;
    await notificarConta(this.env, destino, 'lance', 'leilao', { titulo: 'Leilão', corpo, dados: { tipo: 'lance' } });
  }

  /** Devolve o Gold de um lance que foi coberto (ou de um leilão cancelado). */
  private async reembolsarLance(l: Lote, x: LanceRec) {
    const r = await this.conta(x.quem, 'reembolsar', { op: `b:${l.id}:${x.n}`, valor: x.valor, itemId: l.itemId });
    if (r.status === 200) { x.reembolsado = true; await this.salvarLote(l); }
    return r;
  }

  /** Lance aceito pela conta: vira o maior, o anterior recebe o Gold de volta e um aviso. */
  private async aceitarLance(l: Lote, t: NonNullable<Lote['trava']>, now: number) {
    const antes = topoDe(l);
    l.lances.push({ n: t.n, quem: t.quem, apelido: t.apelido, valor: t.valor, em: t.em });
    delete l.trava;
    l.fim = novoFim(l.fim, now);
    await this.salvarLote(l);
    if (antes && antes.quem !== t.quem) {
      await this.reembolsarLance(l, antes);
      const nome = skinPorId(l.itemId)?.nome ?? 'um item';
      await this.avisar(antes.quem, `Alguém cobriu seu lance em ${nome}. Seu Gold voltou; dá tempo de dar outro lance.`);
    } else if (antes) await this.reembolsarLance(l, antes);
  }

  /** Fim do leilão: o vencedor recebe o item e o vendedor o Gold; sem lances, o item volta. */
  private async fecharLote(l: Lote, now: number) {
    const topo = topoDe(l);
    l.estado = topo ? 'encerrado' : 'sem_lances';
    l.fimEm = now;
    await this.salvarLote(l);
    const nome = skinPorId(l.itemId)?.nome ?? 'o item';
    if (topo) {
      await this.entregarLote(l);
      await this.pagarLote(l);
      await this.avisar(topo.quem, `Você venceu o leilão de ${nome}! O item já está na sua Coleção.`);
      await this.avisar(l.vendedor, `Seu leilão de ${nome} terminou: vendido por ${topo.valor.toLocaleString('pt-BR')} Gold.`);
    } else {
      await this.devolverLote(l);
      await this.avisar(l.vendedor, `Seu leilão de ${nome} terminou sem lances. O item voltou para você.`);
    }
  }

  private async entregarLote(l: Lote) {
    const topo = topoDe(l)!;
    const r = await this.conta(topo.quem, 'coletar', { op: `c:${l.id}`, itemId: l.itemId, esperaH: l.esperaH });
    if (r.status === 200) { l.entregue = true; await this.salvarLote(l); }
  }

  private async pagarLote(l: Lote) {
    const topo = topoDe(l)!;
    const r = await this.conta(l.vendedor, 'receber', { op: `v:${l.id}`, valor: liquidoDe(topo.valor, l.taxaPct), itemId: l.itemId });
    if (r.status === 200) { l.pagoVendedor = true; await this.salvarLote(l); }
  }

  private async devolverLote(l: Lote) {
    const r = await this.conta(l.vendedor, 'devolver', { op: `d:${l.id}`, itemId: l.itemId });
    if (r.status === 200) { l.devolvido = true; await this.salvarLote(l); }
  }

  /** Leva o item a quem pediu (o vendedor já entregou e recebeu). */
  private async entregarComprador(p: Pedido) {
    const r = await this.conta(p.comprador, 'coletar', { op: `c:${p.id}`, itemId: p.itemId, esperaH: p.esperaH });
    if (r.status === 200) { p.entregue = true; await this.salvarPed(p); }
    return r;
  }

  private async reembolsarPedido(p: Pedido) {
    const r = await this.conta(p.comprador, 'reembolsar', { op: `b:${p.id}`, valor: p.preco, itemId: p.itemId });
    if (r.status === 200) { p.reembolsado = true; await this.salvarPed(p); }
    return r;
  }

  private async conta(id: string, rota: string, body: unknown): Promise<RespConta> {
    try {
      const r = await contaStub(this.env, id).fetch(`https://conta/eco/mercado/${rota}`, { method: 'POST', body: JSON.stringify(body) });
      return { status: r.status, j: await r.json() };
    } catch {
      return { status: 0, j: null };
    }
  }

  private async pagarVendedor(a: Anuncio) {
    const r = await this.conta(a.vendedor, 'receber', { op: `v:${a.id}`, valor: liquidoDe(a.preco, a.taxaPct), itemId: a.itemId });
    if (r.status === 200) { a.pagoVendedor = true; await this.salvar(a); }
    return r;
  }

  private async devolverItem(a: Anuncio) {
    const r = await this.conta(a.vendedor, 'devolver', { op: `d:${a.id}`, itemId: a.itemId });
    if (r.status === 200) { a.devolvido = true; await this.salvar(a); }
    return r;
  }

  /** Próximo alarme: o primeiro anúncio a vencer, um passo parado ou um pagamento/devolução a refazer. */
  private async agendar() {
    const now = agora(this.env);
    let prox = Infinity;
    for (const a of this.mapa!.values()) {
      if (a.estado === 'ativo') prox = Math.min(prox, a.expira);
      else if (a.estado === 'pendente') prox = Math.min(prox, a.criado + TRAVA_MS + 1000);
      else if (a.estado === 'vendendo') prox = Math.min(prox, (a.travaEm ?? now) + TRAVA_MS + 1000);
      else if (!terminou(a)) prox = Math.min(prox, now + 60_000);
      else prox = Math.min(prox, (a.fimEm ?? now) + GUARDAR_MS);
    }
    for (const p of this.pedidos.values()) {
      if (p.estado === 'ativo') prox = Math.min(prox, p.expira);
      else if (p.estado === 'pendente') prox = Math.min(prox, p.criado + TRAVA_MS + 1000);
      else if (p.estado === 'entregando') prox = Math.min(prox, (p.travaEm ?? now) + TRAVA_MS + 1000);
      else if (!pedTerminou(p)) prox = Math.min(prox, now + 60_000);
      else prox = Math.min(prox, (p.fimEm ?? now) + GUARDAR_MS);
    }
    for (const l of this.lotes.values()) {
      if (l.estado === 'pendente') prox = Math.min(prox, l.criado + TRAVA_MS + 1000);
      else if (l.trava) prox = Math.min(prox, l.trava.em + TRAVA_MS + 1000);
      else if (l.estado === 'ativo') prox = Math.min(prox, l.fim);
      else if (!loteTerminou(l)) prox = Math.min(prox, now + 60_000);
      else prox = Math.min(prox, (l.fimEm ?? now) + GUARDAR_MS);
    }
    if (prox < Infinity) await this.state.storage.setAlarm(Math.max(prox, now + 1000));
    else await this.state.storage.deleteAlarm();
  }

  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const b = await lerJson<Record<string, any>>(request);
    if (!b) return jsonRes({ codigo: 'corpo_invalido' }, 400);
    const mapa = await this.carregar();
    const now = agora(this.env);

    switch (path) {
      case '/listar': {
        const eu = String(b.eu ?? '');
        const ativos = [...mapa.values()].filter((a) => a.estado === 'ativo' && a.expira > now);
        const outros = ativos.filter((a) => a.vendedor !== eu).sort((x, y) => x.preco - y.preco || x.criado - y.criado).slice(0, LISTA_MAX).map(publico);
        const meus = [...mapa.values()].filter((a) => a.vendedor === eu && a.estado !== 'pendente').sort((x, y) => y.criado - x.criado).slice(0, 30).map(meu);
        const vendas: Venda[] = [];
        for (const a of mapa.values()) if (a.estado === 'vendido' && a.fimEm) vendas.push({ itemId: a.itemId, preco: a.preco, fim: a.fimEm });
        for (const p of this.pedidos.values()) if (p.estado === 'atendido' && p.fimEm) vendas.push({ itemId: p.itemId, preco: p.preco, fim: p.fimEm });
        for (const l of this.lotes.values()) { const t = topoDe(l); if (l.estado === 'encerrado' && l.fimEm && t) vendas.push({ itemId: l.itemId, preco: t.valor, fim: l.fimEm }); }
        const lotesAbertos = [...this.lotes.values()].filter((l) => l.estado === 'ativo' && l.fim > now && l.vendedor !== eu).sort((x, y) => x.fim - y.fim).slice(0, LISTA_MAX).map((l) => visaoLote(l, eu));
        const meusLotes = [...this.lotes.values()].filter((l) => l.vendedor === eu && l.estado !== 'pendente').sort((x, y) => y.criado - x.criado).slice(0, 30).map((l) => visaoLote(l, eu));
        const lancesFechados = [...this.lotes.values()].filter((l) => l.estado !== 'ativo' && l.estado !== 'pendente' && l.lances.some((x) => x.quem === eu))
          .sort((x, y) => (y.fimEm ?? 0) - (x.fimEm ?? 0)).slice(0, 30).map((l) => visaoLote(l, eu));
        const medias = resumoPrecos(vendas, now);
        const pedAtivos = [...this.pedidos.values()].filter((p) => p.estado === 'ativo' && p.expira > now);
        const pedidos = pedAtivos.filter((p) => p.comprador !== eu).sort((x, y) => y.preco - x.preco || x.criado - y.criado).slice(0, LISTA_MAX).map(pedPublico);
        const meusPedidos = [...this.pedidos.values()].filter((p) => p.comprador === eu && p.estado !== 'pendente').sort((x, y) => y.criado - x.criado).slice(0, 30).map(meuPedido);
        return jsonRes({ anuncios: outros, meus, medias, pedidos, meusPedidos, lotes: lotesAbertos, meusLotes, lancesFechados });
      }

      case '/anunciar': {
        const def = mercadoDoCorpo(b.mercado);
        if (!def.ativa) return jsonRes({ codigo: 'mercado_fechado' }, 403);
        const vendedor = String(b.vendedor ?? '');
        const s = typeof b.itemId === 'string' ? skinPorId(b.itemId) : undefined;
        if (!vendedor || !s) return jsonRes({ codigo: 'item_inexistente' }, 404);
        // o jogador escolhe o preço: só precisa ser Gold inteiro, de 1 ao limite técnico
        if (!precoLeilaoValido(b.preco)) return jsonRes({ codigo: 'preco_invalido', max: PRECO_MAX_LEILAO }, 400);
        const noAr = [...mapa.values()].filter((a) => NO_AR.includes(a.estado));
        if (noAr.filter((a) => a.vendedor === vendedor).length >= def.maxAtivos) return jsonRes({ codigo: 'limite_anuncios', max: def.maxAtivos }, 429);
        if (noAr.length >= MAX_ANUNCIOS) return jsonRes({ codigo: 'mercado_cheio' }, 503);
        const a: Anuncio = {
          id: novoId(), vendedor, apelido: String(b.apelido ?? '').slice(0, 40), itemId: s.id, raridade: s.r, preco: b.preco, taxaPct: def.taxaPct,
          criado: now, expira: now + def.duracaoH * 3_600_000, estado: 'pendente', tentativa: 0,
        };
        await this.salvar(a);
        const r = await this.conta(vendedor, 'reservar', { op: `r:${a.id}`, itemId: a.itemId, mercado: b.mercado, maior13: b.maior13, nivel: b.nivel });
        if (r.status === 200) {
          a.estado = 'ativo';
          await this.salvar(a);
          await this.agendar();
          return jsonRes({ anuncio: meu(a), ...r.j });
        }
        if (r.status >= 400 && r.status < 500) {
          await this.apagar(a.id);
          return jsonRes({ codigo: r.j?.codigo ?? 'erro' }, r.status);
        }
        await this.agendar(); // caiu no meio: o alarme confere com a conta e termina ou desfaz
        return jsonRes({ codigo: 'tente_de_novo' }, 503);
      }

      case '/comprar': {
        const def = mercadoDoCorpo(b.mercado);
        if (!def.ativa) return jsonRes({ codigo: 'mercado_fechado' }, 403);
        const comprador = String(b.comprador ?? '');
        const a = typeof b.anuncioId === 'string' && ID_ANUNCIO.test(b.anuncioId) ? mapa.get(b.anuncioId) : undefined;
        if (!comprador || !a || a.estado !== 'ativo' || a.expira <= now) return jsonRes({ codigo: 'anuncio_indisponivel' }, 409);
        if (a.vendedor === comprador) return jsonRes({ codigo: 'proprio_anuncio' }, 409);
        // o vendedor pode ter mudado o preço depois que o comprador abriu a tela: só cobra o preço que ele viu
        if (b.preco !== undefined ? b.preco !== a.preco : (a.precoEm ?? 0) > now - PRECO_NOVO_MS) {
          return jsonRes({ codigo: 'preco_mudou', anuncio: publico(a) }, 409);
        }
        // trava antes de qualquer await: uma segunda compra ao mesmo tempo já vê "vendendo"
        a.estado = 'vendendo';
        a.comprador = comprador;
        a.tentativa++;
        a.travaEm = now;
        await this.salvar(a);
        const r = await this.conta(comprador, 'pagar', {
          op: `p:${a.id}:${a.tentativa}`, itemId: a.itemId, preco: a.preco, mercado: b.mercado, maior13: b.maior13, nivel: b.nivel, dia: b.dia, copias: b.copias,
        });
        if (r.status === 200) {
          a.estado = 'vendido';
          a.fimEm = now;
          await this.salvar(a);
          await this.pagarVendedor(a);
          await this.agendar();
          return jsonRes({ anuncio: publico(a), ...r.j });
        }
        if (r.status >= 400 && r.status < 500) {
          a.estado = 'ativo';
          delete a.comprador;
          delete a.travaEm;
          await this.salvar(a);
          return jsonRes({ codigo: r.j?.codigo ?? 'erro' }, r.status);
        }
        await this.agendar();
        return jsonRes({ codigo: 'tente_de_novo' }, 503);
      }

      case '/cancelar': {
        const vendedor = String(b.vendedor ?? '');
        const a = typeof b.anuncioId === 'string' ? mapa.get(b.anuncioId) : undefined;
        if (!a || a.vendedor !== vendedor) return jsonRes({ codigo: 'anuncio_inexistente' }, 404);
        if (a.estado !== 'ativo') return jsonRes({ codigo: 'anuncio_indisponivel' }, 409);
        a.estado = 'cancelado';
        a.fimEm = now;
        await this.salvar(a);
        const r = await this.devolverItem(a);
        await this.agendar();
        return jsonRes({ anuncio: meu(a), devolvido: !!a.devolvido, ...(r.status === 200 ? r.j : {}) });
      }

      case '/mudar-preco': {
        const vendedor = String(b.vendedor ?? '');
        const a = typeof b.anuncioId === 'string' ? mapa.get(b.anuncioId) : undefined;
        if (!a || a.vendedor !== vendedor) return jsonRes({ codigo: 'anuncio_inexistente' }, 404);
        if (a.estado !== 'ativo' || a.expira <= now) return jsonRes({ codigo: 'anuncio_indisponivel' }, 409);
        if (!precoLeilaoValido(b.preco)) return jsonRes({ codigo: 'preco_invalido', max: PRECO_MAX_LEILAO }, 400);
        if (b.preco === a.preco) return jsonRes({ codigo: 'mesmo_preco' }, 409);
        // muda sem await antes: uma compra que chegue depois já vê o preço novo (e quem viu o antigo é recusado)
        a.preco = b.preco;
        a.precoEm = now;
        await this.salvar(a);
        return jsonRes({ anuncio: meu(a) });
      }

      case '/pedir': {
        const def = mercadoDoCorpo(b.mercado);
        if (!def.ativa) return jsonRes({ codigo: 'mercado_fechado' }, 403);
        const comprador = String(b.comprador ?? '');
        const s = typeof b.itemId === 'string' ? skinPorId(b.itemId) : undefined;
        if (!comprador || !s) return jsonRes({ codigo: 'item_inexistente' }, 404);
        // o jogador escolhe o preço: só precisa ser Gold inteiro, de 1 ao limite técnico
        if (!precoLeilaoValido(b.preco)) return jsonRes({ codigo: 'preco_invalido', max: PRECO_MAX_LEILAO }, 400);
        // já tem à venda pelo preço oferecido ou menos: melhor comprar o anúncio (quem pede nunca paga a mais)
        const barato = [...mapa.values()].filter((a) => a.estado === 'ativo' && a.expira > now && a.itemId === s.id && a.vendedor !== comprador && a.preco <= b.preco)
          .sort((x, y) => x.preco - y.preco || x.criado - y.criado)[0];
        if (barato) return jsonRes({ codigo: 'ja_a_venda', anuncio: publico(barato) }, 409);
        const noAr = [...this.pedidos.values()].filter((p) => PED_NO_AR.includes(p.estado));
        if (noAr.filter((p) => p.comprador === comprador).length >= def.maxAtivos) return jsonRes({ codigo: 'limite_pedidos', max: def.maxAtivos }, 429);
        if (noAr.some((p) => p.comprador === comprador && p.itemId === s.id)) return jsonRes({ codigo: 'pedido_repetido' }, 409);
        if (noAr.length >= MAX_ANUNCIOS) return jsonRes({ codigo: 'mercado_cheio' }, 503);
        const p: Pedido = {
          id: novoId(), comprador, apelido: String(b.apelido ?? '').slice(0, 40), itemId: s.id, raridade: s.r, preco: b.preco, taxaPct: def.taxaPct,
          esperaH: def.esperaH, criado: now, expira: now + def.duracaoH * 3_600_000, estado: 'pendente', tentativa: 0,
        };
        await this.salvarPed(p);
        const r = await this.conta(comprador, 'guardar', { op: `g:${p.id}`, itemId: p.itemId, preco: p.preco, mercado: b.mercado, maior13: b.maior13, nivel: b.nivel, dia: b.dia, copias: b.copias });
        if (r.status === 200) {
          p.estado = 'ativo';
          await this.salvarPed(p);
          await this.agendar();
          return jsonRes({ pedido: meuPedido(p), ...r.j });
        }
        if (r.status >= 400 && r.status < 500) {
          await this.apagarPed(p.id);
          return jsonRes({ codigo: r.j?.codigo ?? 'erro' }, r.status);
        }
        await this.agendar();
        return jsonRes({ codigo: 'tente_de_novo' }, 503);
      }

      case '/atender': {
        const def = mercadoDoCorpo(b.mercado);
        if (!def.ativa) return jsonRes({ codigo: 'mercado_fechado' }, 403);
        const vendedor = String(b.vendedor ?? '');
        const p = typeof b.pedidoId === 'string' && ID_ANUNCIO.test(b.pedidoId) ? this.pedidos.get(b.pedidoId) : undefined;
        if (!vendedor || !p || p.estado !== 'ativo' || p.expira <= now) return jsonRes({ codigo: 'pedido_indisponivel' }, 409);
        if (p.comprador === vendedor) return jsonRes({ codigo: 'proprio_pedido' }, 409);
        // trava antes de qualquer await: um segundo vendedor ao mesmo tempo já vê "entregando"
        p.estado = 'entregando';
        p.vendedor = vendedor;
        p.tentativa++;
        p.travaEm = now;
        await this.salvarPed(p);
        const r = await this.conta(vendedor, 'entregar', {
          op: `e:${p.id}:${p.tentativa}`, itemId: p.itemId, valor: liquidoDe(p.preco, p.taxaPct), mercado: b.mercado, maior13: b.maior13, nivel: b.nivel,
        });
        if (r.status === 200) {
          p.estado = 'atendido';
          p.fimEm = now;
          await this.salvarPed(p);
          await this.entregarComprador(p);
          await this.agendar();
          return jsonRes({ pedido: pedPublico(p), ...r.j });
        }
        if (r.status >= 400 && r.status < 500) {
          p.estado = 'ativo';
          delete p.vendedor;
          delete p.travaEm;
          await this.salvarPed(p);
          return jsonRes({ codigo: r.j?.codigo ?? 'erro' }, r.status);
        }
        await this.agendar();
        return jsonRes({ codigo: 'tente_de_novo' }, 503);
      }

      case '/cancelar-pedido': {
        const comprador = String(b.comprador ?? '');
        const p = typeof b.pedidoId === 'string' ? this.pedidos.get(b.pedidoId) : undefined;
        if (!p || p.comprador !== comprador) return jsonRes({ codigo: 'pedido_inexistente' }, 404);
        if (p.estado !== 'ativo') return jsonRes({ codigo: 'pedido_indisponivel' }, 409);
        p.estado = 'cancelado';
        p.fimEm = now;
        await this.salvarPed(p);
        const r = await this.reembolsarPedido(p);
        await this.agendar();
        return jsonRes({ pedido: meuPedido(p), reembolsado: !!p.reembolsado, ...(r.status === 200 ? r.j : {}) });
      }

      case '/leiloar': {
        const def = mercadoDoCorpo(b.mercado);
        if (!def.ativa) return jsonRes({ codigo: 'mercado_fechado' }, 403);
        const vendedor = String(b.vendedor ?? '');
        const s = typeof b.itemId === 'string' ? skinPorId(b.itemId) : undefined;
        if (!vendedor || !s) return jsonRes({ codigo: 'item_inexistente' }, 404);
        if (!precoLeilaoValido(b.inicial)) return jsonRes({ codigo: 'preco_invalido', max: PRECO_MAX_LEILAO }, 400);
        const noAr = [...this.lotes.values()].filter((l) => l.estado === 'pendente' || l.estado === 'ativo');
        if (noAr.filter((l) => l.vendedor === vendedor).length >= MAX_LOTES_VENDEDOR) return jsonRes({ codigo: 'limite_lotes', max: MAX_LOTES_VENDEDOR }, 429);
        if (noAr.length >= MAX_ANUNCIOS) return jsonRes({ codigo: 'mercado_cheio' }, 503);
        const l: Lote = {
          id: novoId(), vendedor, apelido: String(b.apelido ?? '').slice(0, 40), itemId: s.id, raridade: s.r, inicial: b.inicial, taxaPct: def.taxaPct,
          esperaH: def.esperaH, criado: now, fim: now + DURACAO_LOTE_MS, estado: 'pendente', lances: [], seq: 0,
        };
        await this.salvarLote(l);
        const r = await this.conta(vendedor, 'reservar', { op: `r:${l.id}`, itemId: l.itemId, mercado: b.mercado, maior13: b.maior13, nivel: b.nivel });
        if (r.status === 200) {
          l.estado = 'ativo';
          await this.salvarLote(l);
          await this.agendar();
          return jsonRes({ lote: visaoLote(l, vendedor), ...r.j });
        }
        if (r.status >= 400 && r.status < 500) {
          await this.apagarLote(l.id);
          return jsonRes({ codigo: r.j?.codigo ?? 'erro' }, r.status);
        }
        await this.agendar();
        return jsonRes({ codigo: 'tente_de_novo' }, 503);
      }

      case '/lance': {
        const def = mercadoDoCorpo(b.mercado);
        if (!def.ativa) return jsonRes({ codigo: 'mercado_fechado' }, 403);
        const quem = String(b.quem ?? '');
        const l = typeof b.loteId === 'string' && ID_ANUNCIO.test(b.loteId) ? this.lotes.get(b.loteId) : undefined;
        if (!quem || !l || l.estado !== 'ativo' || l.fim <= now) return jsonRes({ codigo: 'lote_indisponivel' }, 409);
        if (l.vendedor === quem) return jsonRes({ codigo: 'proprio_lote' }, 409);
        if (l.trava && now - l.trava.em < TRAVA_MS) return jsonRes({ codigo: 'lance_em_andamento' }, 409);
        const topo = topoDe(l);
        if (topo?.quem === quem) return jsonRes({ codigo: 'ja_ganhando', lote: visaoLote(l, quem) }, 409);
        const minimo = minimoLance(l.inicial, topo?.valor);
        if (!precoLeilaoValido(b.valor)) return jsonRes({ codigo: 'preco_invalido', max: PRECO_MAX_LEILAO }, 400);
        if (b.valor < minimo) return jsonRes({ codigo: 'lance_baixo', minimo, lote: visaoLote(l, quem) }, 409);
        // trava antes de qualquer await: um segundo lance ao mesmo tempo espera este terminar
        l.seq++;
        const t = { n: l.seq, quem, apelido: String(b.apelido ?? '').slice(0, 40), valor: b.valor as number, em: now };
        l.trava = t;
        await this.salvarLote(l);
        const r = await this.conta(quem, 'lance', { op: `g:${l.id}:${t.n}`, itemId: l.itemId, valor: t.valor, mercado: b.mercado, maior13: b.maior13, nivel: b.nivel, copias: b.copias });
        if (r.status === 200) {
          await this.aceitarLance(l, t, now);
          await this.agendar();
          return jsonRes({ lote: visaoLote(l, quem), ...r.j });
        }
        if (r.status >= 400 && r.status < 500) {
          delete l.trava;
          await this.salvarLote(l);
          return jsonRes({ codigo: r.j?.codigo ?? 'erro' }, r.status);
        }
        await this.agendar();
        return jsonRes({ codigo: 'tente_de_novo' }, 503);
      }

      case '/cancelar-lote': {
        const vendedor = String(b.vendedor ?? '');
        const l = typeof b.loteId === 'string' ? this.lotes.get(b.loteId) : undefined;
        if (!l || l.vendedor !== vendedor) return jsonRes({ codigo: 'lote_inexistente' }, 404);
        if (l.estado !== 'ativo') return jsonRes({ codigo: 'lote_indisponivel' }, 409);
        // com lance não dá para desistir: quem deu o lance está contando com o item
        if (l.lances.length || l.trava) return jsonRes({ codigo: 'lote_com_lance' }, 409);
        l.estado = 'cancelado';
        l.fimEm = now;
        await this.salvarLote(l);
        const r = await this.conta(l.vendedor, 'devolver', { op: `d:${l.id}`, itemId: l.itemId });
        if (r.status === 200) { l.devolvido = true; await this.salvarLote(l); }
        await this.agendar();
        return jsonRes({ lote: visaoLote(l, vendedor), devolvido: !!l.devolvido, ...(r.status === 200 ? r.j : {}) });
      }

      default:
        return jsonRes({ codigo: 'nao_encontrado' }, 404);
    }
  }

  async alarm() {
    const mapa = await this.carregar();
    const now = agora(this.env);
    for (const a of [...mapa.values()]) {
      if (a.estado === 'pendente' && now - a.criado >= TRAVA_MS) {
        const r = await this.conta(a.vendedor, 'resolver', { op: `r:${a.id}` });
        if (r.status === 200) {
          if (r.j?.estado === 'res') { a.estado = 'ativo'; await this.salvar(a); }
          else await this.apagar(a.id);
        }
        continue;
      }
      if (a.estado === 'vendendo' && now - (a.travaEm ?? 0) >= TRAVA_MS) {
        const r = await this.conta(a.comprador!, 'resolver', { op: `p:${a.id}:${a.tentativa}` });
        if (r.status !== 200) continue;
        if (r.j?.estado === 'pag') { a.estado = 'vendido'; a.fimEm = now; }
        else { a.estado = 'ativo'; delete a.comprador; delete a.travaEm; }
        await this.salvar(a);
      }
      if (a.estado === 'ativo' && a.expira <= now) {
        a.estado = 'expirado';
        a.fimEm = now;
        await this.salvar(a);
      }
      if (a.estado === 'vendido' && !a.pagoVendedor) await this.pagarVendedor(a);
      else if ((a.estado === 'expirado' || a.estado === 'cancelado') && !a.devolvido) await this.devolverItem(a);
      else if (FINAIS.includes(a.estado) && terminou(a) && now - (a.fimEm ?? now) > GUARDAR_MS) await this.apagar(a.id);
    }
    for (const p of [...this.pedidos.values()]) {
      if (p.estado === 'pendente' && now - p.criado >= TRAVA_MS) {
        const r = await this.conta(p.comprador, 'resolver', { op: `g:${p.id}` });
        if (r.status === 200) {
          if (r.j?.estado === 'gua') { p.estado = 'ativo'; await this.salvarPed(p); }
          else await this.apagarPed(p.id);
        }
        continue;
      }
      if (p.estado === 'entregando' && now - (p.travaEm ?? 0) >= TRAVA_MS) {
        const r = await this.conta(p.vendedor!, 'resolver', { op: `e:${p.id}:${p.tentativa}` });
        if (r.status !== 200) continue;
        if (r.j?.estado === 'ent') { p.estado = 'atendido'; p.fimEm = now; }
        else { p.estado = 'ativo'; delete p.vendedor; delete p.travaEm; }
        await this.salvarPed(p);
      }
      if (p.estado === 'ativo' && p.expira <= now) {
        p.estado = 'expirado';
        p.fimEm = now;
        await this.salvarPed(p);
      }
      if (p.estado === 'atendido' && !p.entregue) await this.entregarComprador(p);
      else if ((p.estado === 'expirado' || p.estado === 'cancelado') && !p.reembolsado) await this.reembolsarPedido(p);
      else if (PED_FINAIS.includes(p.estado) && pedTerminou(p) && now - (p.fimEm ?? now) > GUARDAR_MS) await this.apagarPed(p.id);
    }
    for (const l of [...this.lotes.values()]) {
      if (l.estado === 'pendente') {
        if (now - l.criado < TRAVA_MS) continue;
        const r = await this.conta(l.vendedor, 'resolver', { op: `r:${l.id}` });
        if (r.status === 200) {
          if (r.j?.estado === 'res') { l.estado = 'ativo'; await this.salvarLote(l); }
          else await this.apagarLote(l.id);
        }
        continue;
      }
      if (l.trava && now - l.trava.em >= TRAVA_MS) {
        const t = l.trava;
        const r = await this.conta(t.quem, 'resolver', { op: `g:${l.id}:${t.n}` });
        if (r.status !== 200) continue;
        if (r.j?.estado === 'gua') await this.aceitarLance(l, t, t.em);
        else { delete l.trava; await this.salvarLote(l); }
      }
      if (l.estado === 'ativo' && !l.trava && l.fim <= now) await this.fecharLote(l, now);
      // refaz o que falhou: Gold de lances cobertos, entrega, pagamento e devolução
      const topo = topoDe(l);
      for (const x of l.lances) if (!x.reembolsado && (x !== topo || l.estado === 'cancelado')) await this.reembolsarLance(l, x);
      if (l.estado === 'encerrado') {
        if (!l.entregue) await this.entregarLote(l);
        if (!l.pagoVendedor) await this.pagarLote(l);
      } else if ((l.estado === 'sem_lances' || l.estado === 'cancelado') && !l.devolvido) await this.devolverLote(l);
      if (loteTerminou(l) && now - (l.fimEm ?? now) > GUARDAR_MS) await this.apagarLote(l.id);
    }
    await this.agendar();
  }
}
