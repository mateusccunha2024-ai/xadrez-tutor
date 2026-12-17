/**
 * Durable Object `Trocas` (um só, "global"): guarda as propostas de troca entre amigos e os envios de moedas,
 * e conduz cada um de ponta a ponta.
 *
 * Mesmo desenho do Mercado (economia/mercado-do.ts): cada passo que mexe numa conta vai ao Durable Object daquela
 * conta com um id de passo e lá roda sem `await` no meio (economia/trocas.ts). O registro muda de estado aqui ANTES
 * de chamar a conta, então duas respostas ao mesmo tempo nunca fecham a mesma proposta duas vezes. Se uma chamada
 * cair no meio, o alarme pergunta à conta se o passo aconteceu (`resolver`) e termina ou desfaz; também vence
 * propostas sem resposta (os itens e a ficha voltam) e tenta de novo entregas, créditos e estornos que falharam.
 */
import type { Env } from '../types';
import { agora } from '../online/config';
import { jsonRes, lerJson, type DOState2 } from '../online/do';
import { contaStub } from '../online/jogos';
import { envioDoCorpo, equilibrada, ehFrase, itensDoCorpo, liquidoEnvio, trocasDoCorpo, type EnvioDef, type FraseEnvio } from './trocas';
import type { CurvaNivel } from './catalogo';

export type EstadoProposta = 'pendente' | 'aberta' | 'fechando' | 'feita' | 'recusada' | 'cancelada' | 'expirada';
export interface Proposta {
  id: string;
  de: string;
  deApelido: string;
  para: string;
  paraApelido: string;
  /** Itens que quem propõe entrega (já estão com o servidor enquanto a proposta está aberta). */
  da: string[];
  /** Itens que quem propõe quer receber. */
  pede: string[];
  criado: number;
  expira: number;
  estado: EstadoProposta;
  tentativa: number;
  travaEm?: number;
  fimEm?: number;
  /** Itens do outro lado entregues a quem propôs (troca feita). */
  entregue?: boolean;
  /** Itens e ficha devolvidos a quem propôs (troca não saiu). */
  devolvido?: boolean;
  esperaH: number;
}

export type EstadoEnvio = 'debitando' | 'creditando' | 'feito' | 'estornando' | 'estornado';
export interface Envio {
  id: string;
  de: string;
  deApelido: string;
  para: string;
  paraApelido: string;
  valor: number;
  liquido: number;
  msg: FraseEnvio;
  criado: number;
  estado: EstadoEnvio;
  travaEm: number;
  fimEm?: number;
  /** Por que não chegou (código), quando estornado. */
  erro?: string;
  dia: string;
  semana: string;
  /** Regras e curva de nível do momento do envio (para refazer o crédito no alarme). */
  envio: EnvioDef;
  nivel: CurvaNivel | null;
}

/** O que cada lado vê de uma proposta. */
export interface PropostaPublica {
  id: string; deApelido: string; paraApelido: string; da: string[]; pede: string[]; estado: EstadoProposta; criado: number; expira: number; fimEm?: number; minha: boolean;
}
/** O que cada lado vê de um envio (comprovante). */
export interface EnvioPublico { id: string; enviado: boolean; apelido: string; valor: number; liquido: number; msg: FraseEnvio; estado: EstadoEnvio; em: number; erro?: string }

/** Depois disso um passo parado é conferido com a conta. */
export const TRAVA_MS = 2 * 60_000;
/** Registros encerrados ficam este tempo (histórico e comprovantes) e depois somem. */
export const GUARDAR_MS = 7 * 86_400_000;
export const MAX_PROPOSTAS = 5000;
export const MAX_ENVIOS = 20_000;

const ID_RE = /^[a-z0-9]{6,32}$/;
const ID_CLIENTE_RE = /^[a-z0-9]{12,32}$/;
const ABERTA: readonly EstadoProposta[] = ['pendente', 'aberta', 'fechando'];
const NAO_SAIU: readonly EstadoProposta[] = ['recusada', 'cancelada', 'expirada'];

const terminouP = (p: Proposta) => (p.estado === 'feita' && p.entregue) || (NAO_SAIU.includes(p.estado) && p.devolvido);
const terminouE = (e: Envio) => e.estado === 'feito' || e.estado === 'estornado';

const publicaP = (p: Proposta, eu: string): PropostaPublica => ({
  id: p.id, deApelido: p.deApelido, paraApelido: p.paraApelido, da: p.da, pede: p.pede, estado: p.estado, criado: p.criado, expira: p.expira,
  ...(p.fimEm ? { fimEm: p.fimEm } : {}), minha: p.de === eu,
});
const publicoE = (e: Envio, eu: string): EnvioPublico => ({
  id: e.id, enviado: e.de === eu, apelido: e.de === eu ? e.paraApelido : e.deApelido, valor: e.valor, liquido: e.liquido, msg: e.msg,
  estado: e.estado, em: e.criado, ...(e.erro ? { erro: e.erro } : {}),
});

function novoId(): string {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function trocasStub(env: Env) {
  return env.TROCAS!.get(env.TROCAS!.idFromName('global'));
}

type RespConta = { status: number; j: any };
const definitivo = (r: RespConta) => r.status >= 400 && r.status < 500;

export class Trocas {
  private props: Map<string, Proposta> | null = null;
  private envios: Map<string, Envio> | null = null;

  constructor(private state: DOState2, private env: Env) {}

  private async carregar() {
    if (this.props && this.envios) return;
    const [lp, le] = await Promise.all([
      this.state.storage.list?.<Proposta>({ prefix: 'p:' }) ?? new Map<string, Proposta>(),
      this.state.storage.list?.<Envio>({ prefix: 'e:' }) ?? new Map<string, Envio>(),
    ]);
    // outro pedido pode ter carregado enquanto este esperava: fica o primeiro (é ele que os outros já mudaram)
    if (!this.props) this.props = new Map([...lp.values()].map((p) => [p.id, p]));
    if (!this.envios) this.envios = new Map([...le.values()].map((e) => [e.id, e]));
  }

  private async salvarP(p: Proposta) { this.props!.set(p.id, p); await this.state.storage.put(`p:${p.id}`, p); }
  private async apagarP(id: string) { this.props!.delete(id); await this.state.storage.delete(`p:${id}`); }
  private async salvarE(e: Envio) { this.envios!.set(e.id, e); await this.state.storage.put(`e:${e.id}`, e); }
  private async apagarE(id: string) { this.envios!.delete(id); await this.state.storage.delete(`e:${id}`); }

  private async conta(id: string, rota: string, body: unknown): Promise<RespConta> {
    try {
      const r = await contaStub(this.env, id).fetch(`https://conta/eco/${rota}`, { method: 'POST', body: JSON.stringify(body) });
      return { status: r.status, j: await r.json() };
    } catch {
      return { status: 0, j: null };
    }
  }

  // ---------------------------------------------------------------- passos das trocas

  private async entregar(p: Proposta) {
    const r = await this.conta(p.de, 'troca/receber', { op: `tv:${p.id}`, itens: p.pede, esperaH: p.esperaH });
    if (r.status === 200) { p.entregue = true; await this.salvarP(p); }
    return r;
  }

  private async devolver(p: Proposta) {
    const r = await this.conta(p.de, 'troca/devolver', { op: `td:${p.id}`, itens: p.da });
    if (r.status === 200) { p.devolvido = true; await this.salvarP(p); }
    return r;
  }

  // ---------------------------------------------------------------- passos dos envios

  /** Credita quem recebe. Recusa definitiva: fecha o passo na conta dele e devolve as moedas a quem enviou. */
  private async creditar(e: Envio): Promise<RespConta> {
    e.travaEm = agora(this.env);
    await this.salvarE(e);
    const r = await this.conta(e.para, 'envio/creditar', { op: `ec:${e.id}`, liquido: e.liquido, envio: e.envio, nivel: e.nivel, dia: e.dia, de: e.deApelido, msg: e.msg });
    if (r.status === 200) {
      e.estado = 'feito';
      e.fimEm = agora(this.env);
      await this.salvarE(e);
    } else if (definitivo(r)) {
      // um crédito atrasado com o mesmo id passa a ser recusado; se já tinha entrado, o envio está feito
      const x = await this.conta(e.para, 'troca/resolver', { op: `ec:${e.id}` });
      if (x.status !== 200) return r;
      if (x.j?.estado === 'ec') { e.estado = 'feito'; e.fimEm = agora(this.env); await this.salvarE(e); return { status: 200, j: {} }; }
      e.estado = 'estornando';
      e.erro = String(r.j?.codigo ?? 'destino_indisponivel');
      await this.salvarE(e);
      await this.estornar(e);
    }
    return r;
  }

  private async estornar(e: Envio) {
    const r = await this.conta(e.de, 'envio/estornar', { op: `ee:${e.id}`, valor: e.valor, dia: e.dia, semana: e.semana, para: e.paraApelido });
    if (r.status === 200) { e.estado = 'estornado'; e.fimEm = agora(this.env); await this.salvarE(e); }
    return r;
  }

  /** Próximo alarme: a primeira proposta a vencer, um passo parado ou uma entrega/crédito/estorno a refazer. */
  private async agendar() {
    const now = agora(this.env);
    let prox = Infinity;
    for (const p of this.props!.values()) {
      if (p.estado === 'aberta') prox = Math.min(prox, p.expira);
      else if (p.estado === 'pendente') prox = Math.min(prox, p.criado + TRAVA_MS + 1000);
      else if (p.estado === 'fechando') prox = Math.min(prox, (p.travaEm ?? now) + TRAVA_MS + 1000);
      else if (!terminouP(p)) prox = Math.min(prox, now + 60_000);
      else prox = Math.min(prox, (p.fimEm ?? now) + GUARDAR_MS);
    }
    for (const e of this.envios!.values()) {
      if (e.estado === 'debitando' || e.estado === 'creditando') prox = Math.min(prox, e.travaEm + TRAVA_MS + 1000);
      else if (e.estado === 'estornando') prox = Math.min(prox, now + 60_000);
      else prox = Math.min(prox, (e.fimEm ?? now) + GUARDAR_MS);
    }
    if (prox < Infinity) await this.state.storage.setAlarm(Math.max(prox, now + 1000));
    else await this.state.storage.deleteAlarm();
  }

  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const b = await lerJson<Record<string, any>>(request);
    if (!b) return jsonRes({ codigo: 'corpo_invalido' }, 400);
    await this.carregar();
    const props = this.props!;
    const envios = this.envios!;
    const now = agora(this.env);

    switch (path) {
      case '/listar': {
        const eu = String(b.eu ?? '');
        const propostas = [...props.values()]
          .filter((p) => (p.de === eu || p.para === eu) && p.estado !== 'pendente')
          .sort((x, y) => y.criado - x.criado).slice(0, 30).map((p) => publicaP(p, eu));
        const meusEnvios = [...envios.values()]
          .filter((e) => e.de === eu || (e.para === eu && e.estado === 'feito'))
          .sort((x, y) => y.criado - x.criado).slice(0, 30).map((e) => publicoE(e, eu));
        return jsonRes({ propostas, envios: meusEnvios });
      }

      case '/propor': {
        const def = trocasDoCorpo(b.trocas);
        if (!def.ativa) return jsonRes({ codigo: 'trocas_fechadas' }, 403);
        const de = String(b.de ?? '');
        const para = String(b.para ?? '');
        const da = itensDoCorpo(b.da, def.maxItens);
        const pede = itensDoCorpo(b.pede, def.maxItens);
        if (!de || !para || !da || !pede) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        if (de === para) return jsonRes({ codigo: 'proprio_usuario' }, 400);
        if (!equilibrada(da, pede, def.proporcao)) return jsonRes({ codigo: 'troca_desequilibrada' }, 400);
        const abertas = [...props.values()].filter((p) => ABERTA.includes(p.estado));
        if (abertas.some((p) => p.de === de && p.para === para)) return jsonRes({ codigo: 'proposta_aberta' }, 409);
        if (abertas.filter((p) => p.de === de).length >= def.maxAbertas) return jsonRes({ codigo: 'limite_propostas', max: def.maxAbertas }, 429);
        if (abertas.length >= MAX_PROPOSTAS) return jsonRes({ codigo: 'trocas_cheias' }, 503);
        const p: Proposta = {
          id: novoId(), de, deApelido: String(b.deApelido ?? '').slice(0, 40), para, paraApelido: String(b.paraApelido ?? '').slice(0, 40), da, pede,
          criado: now, expira: now + def.duracaoH * 3_600_000, estado: 'pendente', tentativa: 0, esperaH: def.esperaH,
        };
        await this.salvarP(p);
        const r = await this.conta(de, 'troca/reservar', { op: `tr:${p.id}`, itens: da, outro: para, trocas: b.trocas, nivel: b.nivel });
        if (r.status === 200) {
          p.estado = 'aberta';
          await this.salvarP(p);
          await this.agendar();
          return jsonRes({ proposta: publicaP(p, de), ...r.j });
        }
        if (definitivo(r)) {
          await this.apagarP(p.id);
          return jsonRes({ codigo: r.j?.codigo ?? 'erro' }, r.status);
        }
        await this.agendar(); // caiu no meio: o alarme confere com a conta e termina ou desfaz
        return jsonRes({ codigo: 'tente_de_novo' }, 503);
      }

      case '/aceitar': {
        const def = trocasDoCorpo(b.trocas);
        if (!def.ativa) return jsonRes({ codigo: 'trocas_fechadas' }, 403);
        const eu = String(b.eu ?? '');
        const p = typeof b.id === 'string' && ID_RE.test(b.id) ? props.get(b.id) : undefined;
        if (!p || p.para !== eu || p.estado !== 'aberta' || p.expira <= now) return jsonRes({ codigo: 'proposta_indisponivel' }, 409);
        // trava antes de qualquer await: uma segunda resposta ao mesmo tempo já vê "fechando"
        p.estado = 'fechando';
        p.tentativa++;
        p.travaEm = now;
        await this.salvarP(p);
        const r = await this.conta(eu, 'troca/fechar', {
          op: `tp:${p.id}:${p.tentativa}`, dar: p.pede, receber: p.da, outro: p.de, trocas: b.trocas, nivel: b.nivel, copias: b.copias,
        });
        if (r.status === 200) {
          p.estado = 'feita';
          p.fimEm = now;
          await this.salvarP(p);
          await this.entregar(p);
          await this.agendar();
          return jsonRes({ proposta: publicaP(p, eu), ...r.j });
        }
        if (definitivo(r)) {
          p.estado = 'aberta';
          delete p.travaEm;
          await this.salvarP(p);
          return jsonRes({ codigo: r.j?.codigo ?? 'erro' }, r.status);
        }
        await this.agendar();
        return jsonRes({ codigo: 'tente_de_novo' }, 503);
      }

      case '/recusar':
      case '/cancelar': {
        const eu = String(b.eu ?? '');
        const p = typeof b.id === 'string' && ID_RE.test(b.id) ? props.get(b.id) : undefined;
        const lado = path === '/recusar' ? p?.para : p?.de;
        if (!p || lado !== eu) return jsonRes({ codigo: 'proposta_inexistente' }, 404);
        if (p.estado !== 'aberta') return jsonRes({ codigo: 'proposta_indisponivel' }, 409);
        p.estado = path === '/recusar' ? 'recusada' : 'cancelada';
        p.fimEm = now;
        await this.salvarP(p);
        const r = await this.devolver(p);
        await this.agendar();
        return jsonRes({ proposta: publicaP(p, eu), devolvido: !!p.devolvido, ...(r.status === 200 && p.de === eu ? r.j : {}) });
      }

      case '/enviar': {
        const def = envioDoCorpo(b.envio);
        const de = String(b.de ?? '');
        const para = String(b.para ?? '');
        if (typeof b.id !== 'string' || !ID_CLIENTE_RE.test(b.id) || !de || !para || !ehFrase(b.msg) || typeof b.valor !== 'number' || !Number.isInteger(b.valor)) {
          return jsonRes({ codigo: 'corpo_invalido' }, 400);
        }
        // o app manda um código único por envio: repetir o pedido devolve o mesmo envio e nunca paga duas vezes
        const ja = envios.get(b.id);
        if (ja) {
          if (ja.de !== de) return jsonRes({ codigo: 'operacao_encerrada' }, 409);
          if (ja.estado === 'feito') return jsonRes({ envio: publicoE(ja, de), repetido: true });
          if (ja.estado === 'estornado') return jsonRes({ codigo: ja.erro ?? 'destino_indisponivel' }, 409);
          return jsonRes({ codigo: 'em_andamento', envio: publicoE(ja, de) }, 202);
        }
        if (!def.ativa) return jsonRes({ codigo: 'envio_fechado' }, 403);
        if (de === para) return jsonRes({ codigo: 'proprio_usuario' }, 400);
        if (b.valor < def.minimo) return jsonRes({ codigo: 'valor_minimo' }, 400);
        const liquido = liquidoEnvio(b.valor, def.taxaPct);
        if (liquido < 1) return jsonRes({ codigo: 'valor_minimo' }, 400);
        if (envios.size >= MAX_ENVIOS) return jsonRes({ codigo: 'trocas_cheias' }, 503);
        const e: Envio = {
          id: b.id, de, deApelido: String(b.deApelido ?? '').slice(0, 40), para, paraApelido: String(b.paraApelido ?? '').slice(0, 40), valor: b.valor, liquido,
          msg: b.msg, criado: now, estado: 'debitando', travaEm: now, dia: String(b.dia ?? ''), semana: String(b.semana ?? ''), envio: def, nivel: b.nivel ?? null,
        };
        await this.salvarE(e);
        const r = await this.conta(de, 'envio/debitar', { op: `ed:${e.id}`, valor: e.valor, envio: def, nivel: e.nivel, dia: e.dia, semana: e.semana, para: e.paraApelido });
        if (definitivo(r)) {
          await this.apagarE(e.id);
          return jsonRes({ codigo: r.j?.codigo ?? 'erro' }, r.status);
        }
        if (r.status !== 200) {
          await this.agendar();
          return jsonRes({ codigo: 'tente_de_novo' }, 503);
        }
        e.estado = 'creditando';
        await this.creditar(e);
        await this.agendar();
        const fim = e.estado as EstadoEnvio; // `creditar` muda o estado
        if (fim === 'feito') {
          const s = await this.conta(de, 'envio/estado', { envio: def, nivel: e.nivel, dia: e.dia, semana: e.semana });
          return jsonRes({ envio: publicoE(e, de), ...(s.status === 200 ? { saldo: s.j.saldo, moedasGanhas: s.j.moedasGanhas, disponivel: s.j.disponivel } : {}) });
        }
        if (fim === 'estornado' || fim === 'estornando') return jsonRes({ codigo: e.erro ?? 'destino_indisponivel', estornado: fim === 'estornado' }, 409);
        return jsonRes({ codigo: 'em_andamento', envio: publicoE(e, de) }, 202);
      }

      default:
        return jsonRes({ codigo: 'nao_encontrado' }, 404);
    }
  }

  async alarm() {
    await this.carregar();
    const now = agora(this.env);
    for (const p of [...this.props!.values()]) {
      if (p.estado === 'pendente' && now - p.criado >= TRAVA_MS) {
        const r = await this.conta(p.de, 'troca/resolver', { op: `tr:${p.id}` });
        if (r.status === 200) {
          if (r.j?.estado === 'tr') { p.estado = 'aberta'; await this.salvarP(p); }
          else await this.apagarP(p.id);
        }
        continue;
      }
      if (p.estado === 'fechando' && now - (p.travaEm ?? 0) >= TRAVA_MS) {
        const r = await this.conta(p.para, 'troca/resolver', { op: `tp:${p.id}:${p.tentativa}` });
        if (r.status !== 200) continue;
        if (r.j?.estado === 'tp') { p.estado = 'feita'; p.fimEm = now; }
        else { p.estado = 'aberta'; delete p.travaEm; }
        await this.salvarP(p);
      }
      if (p.estado === 'aberta' && p.expira <= now) {
        p.estado = 'expirada';
        p.fimEm = now;
        await this.salvarP(p);
      }
      if (p.estado === 'feita' && !p.entregue) await this.entregar(p);
      else if (NAO_SAIU.includes(p.estado) && !p.devolvido) await this.devolver(p);
      else if (terminouP(p) && now - (p.fimEm ?? now) > GUARDAR_MS) await this.apagarP(p.id);
    }
    for (const e of [...this.envios!.values()]) {
      if (e.estado === 'debitando' && now - e.travaEm >= TRAVA_MS) {
        const r = await this.conta(e.de, 'troca/resolver', { op: `ed:${e.id}` });
        if (r.status !== 200) continue;
        if (r.j?.estado !== 'ed') { await this.apagarE(e.id); continue; }
        e.estado = 'creditando';
        await this.creditar(e);
      } else if (e.estado === 'creditando' && now - e.travaEm >= TRAVA_MS) await this.creditar(e);
      else if (e.estado === 'estornando') await this.estornar(e);
      else if (terminouE(e) && now - (e.fimEm ?? now) > GUARDAR_MS) await this.apagarE(e.id);
    }
    await this.agendar();
  }
}
