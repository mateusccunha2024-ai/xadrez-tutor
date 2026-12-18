import type { Env } from '../types';
import { agora, CONECTAR_MS, LIMPEZA_MS, REENVIO_MAX, REENVIO_MS, TEMPO } from './config';
import { jsonRes, lerJson, type DOState2, type WsLike } from './do';
import { analisarCor } from './fair';
import { GameCore, novoEstado, type Cor, type GameInit, type GameState, type Hooks } from './game-core';
import { contaStub, criarJogoDesafio, podeTextoLivre } from './jogos';
import { curtaSemRating, devolverValendo, valeRating } from './par';
import { notificarConta } from '../push';
import type { DiariaRef, Fim } from './protocol';
import { rotuloRitmo } from './protocol';
import { rankingStub } from '../ranking/ranking';
import { partidaConta, torneioDoDia } from '../torneio/torneio';

/** Durable Object: uma partida. Estado todo no storage; WebSockets com hibernação (não paga enquanto ninguém joga). */
export class Game {
  constructor(private state: DOState2, private env: Env) {}

  private core: GameCore | null = null;

  /** Uma instância por vida do objeto (guarda os limites de taxa na memória); o estado vem do storage. */
  private async carregar(): Promise<GameCore | null> {
    if (this.core) return this.core;
    const s = await this.state.storage.get<GameState>('s');
    this.core = s ? new GameCore(s, this.hooks()) : null;
    return this.core;
  }

  private hooks(): Hooks {
    const env = this.env;
    return {
      send: (cor, m, legado) => {
        let txt: string | null = null;
        let txtLegado: string | null = null;
        for (const ws of this.state.getWebSockets(cor)) {
          try {
            // v=2 entende o lance compacto; clientes antigos recebem o estado completo no lugar
            const v = ((ws.deserializeAttachment?.() as { v?: number } | undefined)?.v) ?? 1;
            if (m.t === 'lance' && v < 2 && legado) ws.send((txtLegado ??= JSON.stringify(legado())));
            else ws.send((txt ??= JSON.stringify(m)));
          } catch {
            // socket morrendo: o evento de fechamento cuida
          }
        }
      },
      salvar: (s) => this.state.storage.put('s', s),
      agendar: async (quando) => {
        // sem prazo = partida terminada: o alarme vira a limpeza final (30 dias)
        if (quando === null) {
          // resultado que não chegou a alguma conta: tenta de novo em 1 min (alarm); senão, limpeza final
          const pend = await this.state.storage.get<Cor[]>('pend');
          await this.state.storage.setAlarm(agora(env) + (pend?.length ? REENVIO_MS : LIMPEZA_MS));
        }
        else await this.state.storage.setAlarm(Math.max(quando, agora(env) + 1));
      },
      aoTerminar: (s) => this.aoTerminar(s),
      aoLanceDiaria: (s) => this.aoLanceDiaria(s),
      // revanche é partida combinada: entra no limite por par/dia (quem virou amistosa pelo limite pede valendo de novo)
      criarRevanche: async (s) => (await criarJogoDesafio(env, s.pretas, s.brancas, s.ritmo, s.valendo || !!s.limiteRating, true)).jogoId,
      bloqueou: async (receptor, emissor) => {
        const s = await this.state.storage.get<GameState>('s');
        if (!s || !env.CONTAS) return false;
        const rec = receptor === 'b' ? s.brancas : s.pretas;
        const em = emissor === 'b' ? s.brancas : s.pretas;
        const r = await contaStub(env, rec.id).fetch('https://conta/bloqueou', { method: 'POST', body: JSON.stringify({ id: em.id }) });
        return ((await r.json()) as { bloqueou: boolean }).bloqueou;
      },
      chatLivre: async () => {
        const s = await this.state.storage.get<GameState>('s');
        if (!s || !env.CONTAS) return { textoLivre: false, amigos: false };
        return podeTextoLivre(env, s.brancas.id, s.pretas.id);
      },
    };
  }

  /** Diária: atualiza "minhas partidas diárias" dos dois e manda o push "Sua vez" a quem deve jogar. Nunca lança. */
  private async aoLanceDiaria(s: GameState): Promise<void> {
    try {
      if (s.fim) return; // /resultado já tira a partida da lista
      const vez: Cor = s.lances.length % 2 === 0 ? 'b' : 'p';
      for (const cor of ['b', 'p'] as Cor[]) {
        const eu = cor === 'b' ? s.brancas : s.pretas;
        const op = cor === 'b' ? s.pretas : s.brancas;
        const ref: DiariaRef = { jogoId: s.id, adversario: op.apelido, ritmo: s.ritmo, cor, vez, prazo: s.prazo ?? 0, lances: s.lances.length, valendo: s.valendo };
        await contaStub(this.env, eu.id).fetch('https://conta/diaria/set', { method: 'POST', body: JSON.stringify(ref) });
      }
      const dest = vez === 'b' ? s.brancas : s.pretas;
      const de = vez === 'b' ? s.pretas : s.brancas;
      await notificarConta(this.env, dest.id, 'vez', de.id, {
        titulo: `Sua vez em ${de.apelido}`,
        corpo: `Partida diária (${rotuloRitmo(s.ritmo)} por lance). Faça seu lance!`,
        dados: { tipo: 'vez', jogoId: s.id, ritmo: s.ritmo },
      });
    } catch {
      // melhor esforço
    }
  }

  private async aoTerminar(s: GameState): Promise<Fim['rating'] | undefined> {
    const env = this.env;
    const fim = s.fim as Fim;
    const abortada = fim.motivo === 'abortada';
    const out: Partial<Record<Cor, { rating: number; delta: number }>> = {};
    const pend: Cor[] = [];
    const curta = curtaSemRating(s);
    if (curta && s.valendo) fim.semRating = 'curta';
    // vaga do limite por par/dia volta se a partida não valeu
    if (s.desafio && s.valendo && (abortada || !valeRating(s))) {
      try { await devolverValendo(env, s.brancas.id, s.pretas.id, s.criadoEm); } catch { /* melhor esforço */ }
    }
    for (const cor of ['b', 'p'] as Cor[]) {
      try { out[cor] = await this.enviarResultado(s, cor); } catch { pend.push(cor); }
    }
    if (pend.length) await this.state.storage.put('pend', pend);
    // Torneio relâmpago de fim de semana: partida curta valendo, começada na hora do torneio
    const tor = torneioDoDia(new Date(s.criadoEm - 3 * 3600_000).toISOString().slice(0, 10));
    const st = rankingStub(env);
    if (st && partidaConta(tor, s.criadoEm, s.ritmo, valeRating(s), abortada)) {
      const scoreB = fim.resultado === '1-0' ? 1 : fim.resultado === '0-1' ? 0 : 0.5;
      try {
        await st.fetch('https://ranking/torneio/partida', { method: 'POST', body: JSON.stringify({ jogoId: s.id, criadoEm: s.criadoEm, ritmo: s.ritmo, bId: s.brancas.id, pId: s.pretas.id, scoreB }) });
      } catch { /* torneio fora do ar não atrapalha a partida */ }
    }
    // Fair Play: só marca para revisão
    if (!abortada && !(TEMPO[s.ritmo]?.dias)) {
      const tempos = s.lances.map((l, i) => ({ cor: (i % 2 === 0 ? 'b' : 'p') as Cor, ms: l.ms, legais: l.legais }));
      for (const cor of ['b', 'p'] as Cor[]) {
        const a = analisarCor(tempos, cor);
        if (!a.sinais.length) continue;
        const eu = cor === 'b' ? s.brancas : s.pretas;
        await contaStub(env, eu.id).fetch('https://conta/marca', { method: 'POST', body: JSON.stringify({ jogoId: s.id, sinais: a.sinais }) });
        await env.KV.put(`fp:${agora(env)}:${s.id}:${cor}`, JSON.stringify({ jogoId: s.id, apelido: eu.apelido, cor, ...a, precisao: null }), { expirationTtl: 180 * 86400 });
      }
    }
    return valeRating(s) && !abortada && out.b && out.p ? { b: out.b, p: out.p } : undefined;
  }

  /** Manda o resultado à conta de uma cor (a conta ignora repetição do mesmo jogo). Lança se falhar. */
  private async enviarResultado(s: GameState, cor: Cor): Promise<{ rating: number; delta: number }> {
    const fim = s.fim as Fim;
    const abortada = fim.motivo === 'abortada';
    const score = fim.resultado === '1/2-1/2' ? 0.5 : (fim.resultado === '1-0') === (cor === 'b') ? 1 : 0;
    const eu = cor === 'b' ? s.brancas : s.pretas;
    const op = cor === 'b' ? s.pretas : s.brancas;
    const r = await contaStub(this.env, eu.id).fetch('https://conta/resultado', {
      method: 'POST',
      body: JSON.stringify({
        jogoId: s.id, abortada, valendo: valeRating(s), score, cor, oponente: op.apelido,
        opRating: op.rating, opRd: op.rd, resultado: fim.resultado, motivo: fim.motivo, ritmo: s.ritmo,
      }),
    });
    if (r.status !== 200) throw new Error(`resultado ${r.status}`);
    return (await r.json()) as { rating: number; delta: number };
  }

  /** Reenvia resultados pendentes; devolve quantos ainda faltam. */
  private async reenviarPendentes(s: GameState): Promise<number> {
    const pend = (await this.state.storage.get<Cor[]>('pend')) ?? [];
    const falta: Cor[] = [];
    for (const cor of pend) {
      try { await this.enviarResultado(s, cor); } catch { falta.push(cor); }
    }
    const n = ((await this.state.storage.get<number>('pendN')) ?? 0) + 1;
    if (falta.length && n < REENVIO_MAX) { await this.state.storage.put('pend', falta); await this.state.storage.put('pendN', n); }
    else { await this.state.storage.delete('pend'); await this.state.storage.delete('pendN'); }
    return falta.length && n < REENVIO_MAX ? falta.length : 0;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/init' && request.method === 'POST') {
      const init = await lerJson<GameInit>(request);
      if (!init || typeof init.id !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
      if (await this.state.storage.get('s')) return jsonRes({ codigo: 'ja_existe' }, 409);
      this.core = new GameCore(novoEstado(init), this.hooks());
      await this.state.storage.put('s', this.core.s);
      await this.state.storage.setAlarm(this.core.proximoPrazo() ?? init.criadoEm + CONECTAR_MS);
      return jsonRes({ ok: true });
    }
    const core = await this.carregar();
    if (!core) return jsonRes({ codigo: 'partida_inexistente' }, 404);
    const conta = request.headers.get('x-conta') ?? '';
    const cor: Cor | null = core.s.brancas.id === conta ? 'b' : core.s.pretas.id === conta ? 'p' : null;

    if (url.pathname === '/espectador') {
      // interno (a rota social já checou amizade): devolve só o necessário; o atraso de fair play é aplicado por estadoEspectador
      const e = core.estado(agora(this.env));
      return jsonRes({
        id: core.s.id, ritmo: core.s.ritmo, ids: { b: core.s.brancas.id, p: core.s.pretas.id },
        brancas: core.s.brancas.apelido, pretas: core.s.pretas.apelido,
        lances: core.s.lances.map((l) => ({ uci: l.uci, san: l.san })), relogio: e.relogio, fim: core.s.fim ?? null,
      });
    }
    if (url.pathname === '/dados') {
      // para denúncia/revisão: devolve quem jogou (só a quem participou ou ao admin)
      if (!cor && request.headers.get('x-admin') !== '1') return jsonRes({ codigo: 'nao_autorizado' }, 403);
      return jsonRes({
        id: core.s.id, brancas: core.s.brancas, pretas: core.s.pretas, cor, ritmo: core.s.ritmo, valendo: core.s.valendo,
        fim: core.s.fim ?? null, pgn: core.estado(agora(this.env)).pgn,
        lances: request.headers.get('x-admin') === '1' ? core.s.lances : undefined,
      });
    }
    if (url.pathname === '/ws') {
      if (!cor) return jsonRes({ codigo: 'nao_autorizado' }, 403);
      if (request.headers.get('upgrade') !== 'websocket') return jsonRes({ codigo: 'precisa_websocket' }, 426);
      const pair = new (globalThis as any).WebSocketPair() as Record<number, WsLike>;
      await this.ligar(pair[1], cor, request.headers.get('x-v') === '2' ? 2 : 1);
      return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
    }
    return jsonRes({ codigo: 'nao_encontrado' }, 404);
  }

  /** Liga um WebSocket do servidor a uma cor (separado de fetch() para ser testável). */
  async ligar(ws: WsLike, cor: Cor, v = 1): Promise<void> {
    const core = await this.carregar();
    if (!core) return;
    for (const velho of this.state.getWebSockets(cor)) {
      try {
        velho.close(4000, 'substituido');
      } catch {
        // já fechado
      }
    }
    this.state.acceptWebSocket(ws, [cor]);
    ws.serializeAttachment?.({ cor, v });
    await core.conectar(cor, agora(this.env));
  }

  private corDe(ws: WsLike): Cor | null {
    const a = ws.deserializeAttachment?.() as { cor?: Cor } | undefined;
    return a?.cor === 'b' || a?.cor === 'p' ? a.cor : null;
  }

  async webSocketMessage(ws: WsLike, msg: string | ArrayBuffer): Promise<void> {
    const cor = this.corDe(ws);
    const core = await this.carregar();
    if (!cor || !core) return;
    if (typeof msg !== 'string') return;
    await core.mensagem(cor, msg, agora(this.env));
  }

  async webSocketClose(ws: WsLike): Promise<void> {
    const cor = this.corDe(ws);
    if (!cor) return;
    const restam = this.state.getWebSockets(cor).filter((w) => w !== ws && (w.readyState === undefined || w.readyState === 1));
    if (restam.length) return;
    const core = await this.carregar();
    await core?.desconectar(cor, agora(this.env));
  }

  async webSocketError(ws: WsLike): Promise<void> {
    await this.webSocketClose(ws);
  }

  async alarm(): Promise<void> {
    const core = await this.carregar();
    if (!core) return;
    if (core.s.fim) {
      if ((await this.state.storage.get<Cor[]>('pend'))?.length) {
        const falta = await this.reenviarPendentes(core.s);
        await this.state.storage.setAlarm(agora(this.env) + (falta ? REENVIO_MS : LIMPEZA_MS));
        return;
      }
      // partida velha: apaga tudo
      if (agora(this.env) - (core.s.criadoEm) > LIMPEZA_MS - 1000) {
        await this.state.storage.deleteAll();
        this.core = null;
      }
      return;
    }
    await core.alarme(agora(this.env));
  }
}
