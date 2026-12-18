import { Chess } from 'chess.js';
import {
  ABANDONO_MS, CONECTAR_MS, DIA_MS, FRASES, INATIVIDADE_MS, MAX_OFERTAS_EMPATE, TEMPO,
} from './config';
import { previsao, RD_PROVISORIO } from './glicko';
import { MAX_TEXTO, REACAO_INTERVALO_MS, REACOES, type Estado, type Fim, type LanceMsg, type MsgServidor, type Ritmo } from './protocol';
import { limparTexto } from '../social/filtro';
import { base64Bytes, figurinhaValida } from '../social/midia';

/** Crédito máximo de latência (ms) devolvido ao jogador no relógio de partidas ao vivo (metade do RTT que o app informa). */
export const LAG_MAX_MS = 300;
/** Custo máximo de um pré-lance que chegou dentro de uma ida e volta da rede (ver docs/PREMOVE.md). */
export const PRELANCE_MS = 100;

export type Cor = 'b' | 'p'; // b = brancas, p = pretas
export const outra = (c: Cor): Cor => (c === 'b' ? 'p' : 'b');
const corDe = (turn: 'w' | 'b'): Cor => (turn === 'w' ? 'b' : 'p');

export interface JogadorInfo {
  id: string;
  apelido: string;
  rating: number;
  rd: number;
  vol: number;
  /** Título equipado (id). */
  titulo?: string;
  /** Avatar: 'p:<preset>' ou 'f:<versão>' (a foto em si vem de GET /online/avatar/:id). */
  avatar?: string;
}
export interface GameInit {
  id: string;
  ritmo: Ritmo;
  valendo: boolean;
  brancas: JogadorInfo;
  pretas: JogadorInfo;
  criadoEm: number;
  /** Chat livre liberado: os dois jogadores são amigos aceitos e têm 13+ (calculado ao criar o jogo). */
  textoLivre?: boolean;
  /** Amigos aceitos (com textoLivre, libera figurinhas). */
  amigos?: boolean;
  /** Partida combinada (desafio por código, desafio a amigo ou revanche): limite por par/dia e regra da partida curta (par.ts). */
  desafio?: boolean;
  /** Pediram valendo rating, mas o par já jogou o limite do dia: virou amistosa. */
  limiteRating?: boolean;
}
export interface LanceReg {
  uci: string;
  san: string;
  ms: number; // tempo gasto no lance
  legais: number; // nº de lances legais na posição
}
export interface GameState extends GameInit {
  lances: LanceReg[];
  relogio: { b: number; p: number };
  /** Instante em que o relógio do lado da vez começou a correr; null = ainda não começou (ou terminou). */
  relogioTs: number | null;
  fim?: Fim;
  /** Desconectado desde (ms); null = conectado. */
  desde: { b: number | null; p: number | null };
  visto: { b: boolean; p: boolean };
  ofertaEmpate: Cor | null;
  ofertas: { b: number; p: number };
  revanche: { b: boolean; p: boolean };
  novaId?: string;
  frases: { b: number; p: number };
  textos?: { b: number; p: number };
  figurinhas?: { b: number; p: number };
  /** Partida diária: prazo (ms epoch) do lance de quem está na vez. Ausente nas partidas ao vivo. */
  prazo?: number | null;
}

export interface Hooks {
  /** `legado`: o que mandar a quem não entende `m` (clientes sem `v=2` recebem o Estado completo no lugar do lance compacto). */
  send(cor: Cor, m: MsgServidor, legado?: () => MsgServidor): void;
  /** Partida diária: depois de cada lance (ou fim) atualiza a lista dos jogadores e avisa quem está na vez. Melhor esforço. */
  aoLanceDiaria?(s: GameState): Promise<void>;
  salvar(s: GameState): Promise<void>;
  /** Agenda o próximo alarme (ms absolutos) ou cancela (null). */
  agendar(quando: number | null): Promise<void>;
  /** Fim da partida: aplica rating/histórico/fair play. Devolve a variação de rating (só valendo). */
  aoTerminar(s: GameState): Promise<Fim['rating'] | undefined>;
  criarRevanche(s: GameState): Promise<string>;
  /** `receptor` bloqueou `emissor`? */
  bloqueou(receptor: Cor, emissor: Cor): Promise<boolean>;
  /** Relê a idade/amizade dos dois (texto livre e figurinhas). */
  chatLivre?(): Promise<{ textoLivre: boolean; amigos: boolean }>;
}

export function novoEstado(init: GameInit): GameState {
  const t = TEMPO[init.ritmo];
  return {
    ...init,
    ...(t.dias ? { prazo: init.criadoEm + t.base } : {}),
    lances: [],
    relogio: { b: t.base, p: t.base },
    relogioTs: null,
    desde: { b: init.criadoEm, p: init.criadoEm },
    visto: { b: false, p: false },
    ofertaEmpate: null,
    ofertas: { b: 0, p: 0 },
    revanche: { b: false, p: false },
    frases: { b: 0, p: 0 },
  };
}

export class GameCore {
  private chess: Chess;
  private recentes: Record<Cor, number[]> = { b: [], p: [] };
  /** Crédito de latência por jogador (ms), vindo dos pings do app. Só na memória. */
  private lag: Record<Cor, number> = { b: 0, p: 0 };
  /** Última reação aceita de cada cor (só na memória: anti-enxurrada, não precisa sobreviver a reinício). */
  private ultimaReacao: Record<Cor, number> = { b: -Infinity, p: -Infinity };
  /** Dias por lance (0 = partida ao vivo). */
  readonly dias: number;

  constructor(public s: GameState, private h: Hooks) {
    this.dias = TEMPO[s.ritmo]?.dias ?? 0;
    this.chess = new Chess();
    for (const l of s.lances) this.chess.move({ from: l.uci.slice(0, 2), to: l.uci.slice(2, 4), promotion: l.uci[4] });
  }

  get vez(): Cor {
    return corDe(this.chess.turn());
  }

  private restante(cor: Cor, now: number): number {
    if (this.dias) {
      if (!this.s.fim && this.s.prazo != null && this.vez === cor) return Math.max(0, this.s.prazo - now);
      return this.dias * DIA_MS;
    }
    if (!this.s.fim && this.s.relogioTs !== null && this.vez === cor) return Math.max(0, this.s.relogio[cor] - (now - this.s.relogioTs));
    return this.s.relogio[cor];
  }

  estado(now: number): Estado {
    const e: Estado = {
      t: 'estado',
      fen: this.chess.fen(),
      pgn: this.chess.pgn(),
      brancas: this.s.brancas.apelido,
      pretas: this.s.pretas.apelido,
      ids: { b: this.s.brancas.id, p: this.s.pretas.id },
      ratings: { b: Math.round(this.s.brancas.rating), p: Math.round(this.s.pretas.rating) },
      relogio: { b: Math.round(this.restante('b', now)), p: Math.round(this.restante('p', now)) },
      vez: this.vez,
      ply: this.s.lances.length,
      ts: now,
    };
    if (this.s.valendo && !this.s.fim && this.s.lances.length < 2) {
      const b = this.s.brancas;
      const p = this.s.pretas;
      e.previsao = { b: previsao(b, p), p: previsao(p, b) };
      if (b.rd > RD_PROVISORIO || p.rd > RD_PROVISORIO) e.provisorio = { b: b.rd > RD_PROVISORIO || undefined, p: p.rd > RD_PROVISORIO || undefined };
    }
    if (this.dias && !this.s.fim && this.s.prazo != null) e.prazo = this.s.prazo;
    if (!this.dias && !this.s.fim && this.s.relogioTs !== null) e.inativoMs = Math.max(0, this.s.relogioTs + INATIVIDADE_MS - now);
    if (this.s.fim) e.fim = this.s.fim;
    if (this.s.textoLivre) e.textoLivre = true;
    if (this.s.brancas.titulo || this.s.pretas.titulo) e.titulos = { b: this.s.brancas.titulo, p: this.s.pretas.titulo };
    if (this.s.brancas.avatar || this.s.pretas.avatar) e.avatares = { b: this.s.brancas.avatar, p: this.s.pretas.avatar };
    if (this.s.amigos && this.s.textoLivre) e.amigos = true;
    e.valendo = this.s.valendo;
    if (this.s.limiteRating) e.limiteRating = true;
    if (this.s.ofertaEmpate && !this.s.fim) e.empate = this.s.ofertaEmpate;
    if (this.s.fim) {
      const r = (['b', 'p'] as Cor[]).filter((c) => this.s.revanche[c]);
      if (r.length) e.revanche = r;
    }
    return e;
  }

  /** Lance compacto (uci + relógios + ply) para quem conectou com v=2; os demais recebem o Estado completo. */
  private enviarLance(uci: string, now: number) {
    const s = this.s;
    const msg: LanceMsg = {
      t: 'lance', uci, ply: s.lances.length, vez: this.vez,
      relogio: { b: Math.round(this.restante('b', now)), p: Math.round(this.restante('p', now)) }, ts: now,
    };
    if (this.dias && s.prazo != null) msg.prazo = s.prazo;
    let full: Estado | null = null;
    const legado = () => (full ??= this.estado(now));
    this.h.send('b', msg, legado);
    this.h.send('p', msg, legado);
  }

  private transmitir(now: number) {
    const e = this.estado(now);
    this.h.send('b', e);
    this.h.send('p', e);
  }

  /** Próximo instante em que algo muda sozinho (tempo, abandono, falta de conexão). */
  proximoPrazo(): number | null {
    const s = this.s;
    if (s.fim) return null;
    if (this.dias) return s.prazo ?? null; // diária: só o prazo do lance (sem abandono nem "esperar o adversário")
    const c: number[] = [];
    if (s.relogioTs !== null) c.push(s.relogioTs + Math.min(s.relogio[this.vez], INATIVIDADE_MS)); // um alarme só: tempo ou inatividade
    for (const cor of ['b', 'p'] as Cor[]) {
      if (!s.visto[cor]) c.push(s.criadoEm + CONECTAR_MS);
      else if (s.desde[cor] !== null) c.push((s.desde[cor] as number) + ABANDONO_MS);
    }
    return c.length ? Math.min(...c) : null;
  }

  /** Grava e agenda o alarme em paralelo (uma ida ao storage, não duas em fila). */
  private async commit() {
    await Promise.all([this.h.salvar(this.s), this.h.agendar(this.proximoPrazo())]);
  }

  private async terminar(resultado: Fim['resultado'], motivo: string, now: number) {
    const s = this.s;
    if (s.fim) return;
    // congela o relógio
    if (!this.dias) s.relogio = { b: Math.round(this.restante('b', now)), p: Math.round(this.restante('p', now)) };
    s.relogioTs = null;
    s.prazo = null;
    s.ofertaEmpate = null;
    // partida que nem começou de verdade (menos de 2 lances) por tempo/abandono/desistência não vale
    const semJogo = s.lances.length < 2 && ['tempo', 'abandono', 'desistencia'].includes(motivo);
    s.fim = semJogo || motivo === 'abortada' ? { resultado: '1/2-1/2', motivo: 'abortada' } : { resultado, motivo };
    const rating = await this.h.aoTerminar(s);
    if (rating) s.fim.rating = rating;
  }

  /** Aplica tempo esgotado, abandono e partida abortada. Devolve true se algo mudou. */
  async tick(now: number): Promise<boolean> {
    const s = this.s;
    if (s.fim) return false;
    if (this.dias) {
      // diária: só o prazo do lance conta (o prazo guardado vale mesmo se o app estiver fechado)
      if (s.prazo != null && now >= s.prazo) {
        const ganhador = outra(this.vez);
        await this.terminar(ganhador === 'b' ? '1-0' : '0-1', 'tempo', now);
        return true;
      }
      return false;
    }
    // alguém não chegou
    for (const cor of ['b', 'p'] as Cor[]) {
      if (!s.visto[cor] && now - s.criadoEm >= CONECTAR_MS) {
        await this.terminar('1/2-1/2', 'abortada', now);
        return true;
      }
    }
    if (s.relogioTs !== null && this.restante(this.vez, now) <= 0) {
      const perdedor = this.vez;
      const ganhador = outra(perdedor);
      // tempo esgotado = derrota de quem deixou acabar (sempre; sem exceção de material)
      await this.terminar(ganhador === 'b' ? '1-0' : '0-1', 'tempo', now);
      return true;
    }
    const sumidos = (['b', 'p'] as Cor[]).filter((c) => s.desde[c] !== null && now - (s.desde[c] as number) >= ABANDONO_MS);
    if (sumidos.length === 2) {
      await this.terminar('1/2-1/2', 'abortada', now);
      return true;
    }
    if (sumidos.length === 1) {
      await this.terminar(sumidos[0] === 'b' ? '0-1' : '1-0', 'abandono', now);
      return true;
    }
    if (s.relogioTs !== null && now - s.relogioTs >= INATIVIDADE_MS) {
      // sem lance de resposta (o segundo nunca jogou): empate; senão ganha quem esperava
      const res = s.lances.length < 2 ? '1/2-1/2' : this.vez === 'b' ? '0-1' : '1-0';
      await this.terminar(res, 'inatividade', now);
      return true;
    }
    return false;
  }

  /** Alarme do Durable Object. */
  async alarme(now: number) {
    if (await this.tick(now)) {
      this.transmitir(now);
      if (this.dias) await this.h.aoLanceDiaria?.(this.s);
    }
    await this.commit();
  }

  async conectar(cor: Cor, now: number) {
    const s = this.s;
    await this.tick(now);
    if (!s.fim) {
      s.desde[cor] = null;
      s.visto[cor] = true;
      if (!this.dias && s.relogioTs === null && s.visto.b && s.visto.p) s.relogioTs = now; // o relógio só corre depois que os dois entraram
    }
    this.h.send(cor, this.estado(now));
    if (!this.dias && !s.fim && s.visto.b && s.visto.p) this.h.send(outra(cor), this.estado(now));
    await this.commit();
  }

  async desconectar(cor: Cor, now: number) {
    const s = this.s;
    if (this.dias || s.fim || s.desde[cor] !== null) return;
    s.desde[cor] = now;
    await this.commit();
  }

  private erro(cor: Cor, msg: string) {
    this.h.send(cor, { t: 'erro', msg });
  }

  private limite(cor: Cor, now: number): boolean {
    const r = this.recentes[cor].filter((t) => now - t < 10_000);
    r.push(now);
    this.recentes[cor] = r;
    return r.length > 40;
  }

  /** Alguém confirmou 13+ durante a partida: libera o texto livre e avisa os dois. */
  private async atualizarChat(now: number): Promise<void> {
    const s = this.s;
    if ((s.textoLivre && s.amigos) || !this.h.chatLivre) return;
    const r = await this.h.chatLivre();
    // só libera (idade "13+" nunca volta atrás); não muda nada no meio da partida para menos
    const livre = r.textoLivre && !s.textoLivre;
    const amigos = r.textoLivre && r.amigos && !s.amigos;
    if (!livre && !amigos) return;
    if (livre) s.textoLivre = true;
    if (amigos) s.amigos = true;
    await this.h.salvar(s);
    this.h.send('b', this.estado(now));
    this.h.send('p', this.estado(now));
  }

  async mensagem(cor: Cor, raw: string, now: number) {
    if (raw.length > (raw.startsWith('{"t":"figurinha"') ? 290_000 : 512)) return this.erro(cor, 'mensagem_grande');
    // chat (frases, texto, figurinha) é ilimitado; o limite de ritmo vale só para lances e ações da partida
    const ehChat = /^\{"t":"(msg|texto|figurinha|reacao)"/.test(raw);
    if (!ehChat && this.limite(cor, now)) return this.erro(cor, 'devagar');
    let m: any;
    try {
      m = JSON.parse(raw);
    } catch {
      return this.erro(cor, 'mensagem_invalida');
    }
    if (!m || typeof m.t !== 'string') return this.erro(cor, 'mensagem_invalida');
    const s = this.s;
    if (m.t === 'ping') {
      // keepalive barato: sem storage. Guarda a latência informada pelo app para compensar o relógio.
      if (typeof m.rtt === 'number' && m.rtt >= 0 && m.rtt < 5000) this.lag[cor] = Math.min(LAG_MAX_MS, Math.round(m.rtt / 2));
      this.h.send(cor, { t: 'pong', c: typeof m.c === 'number' ? m.c : 0, ts: now });
      return;
    }
    if (m.t === 'sync') {
      if (m.ply !== s.lances.length || s.fim) this.h.send(cor, this.estado(now));
      return;
    }
    if (await this.tick(now)) {
      this.transmitir(now);
      return this.commit();
    }

    switch (m.t) {
      case 'lance': {
        if (s.fim) return this.erro(cor, 'partida_terminada');
        if (s.relogioTs === null && !this.dias) return this.erro(cor, 'aguarde_adversario');
        if (this.vez !== cor) return this.erro(cor, 'nao_e_sua_vez');
        if (typeof m.uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m.uci)) return this.erro(cor, 'lance_invalido');
        const legais = this.chess.moves().length;
        let mv;
        try {
          mv = this.chess.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] });
        } catch {
          this.erro(cor, 'lance_ilegal');
          this.h.send(cor, this.estado(now)); // reenvia a posição certa
          return;
        }
        let gasto: number;
        if (this.dias) {
          gasto = Math.max(0, now - ((s.prazo ?? now) - this.dias * DIA_MS));
          s.prazo = now + this.dias * DIA_MS;
        } else {
          const passou = now - (s.relogioTs as number);
          gasto = Math.max(0, passou - this.lag[cor]);
          // a marca `pre` vem do app: só vale se o lance chegou no tempo de uma ida e volta
          if (m.pre === true && passou <= 2 * this.lag[cor] + PRELANCE_MS) gasto = Math.min(gasto, PRELANCE_MS);
          s.relogio[cor] = Math.max(0, s.relogio[cor] - gasto) + TEMPO[s.ritmo].inc;
          s.relogioTs = now;
        }
        s.ofertaEmpate = null;
        s.lances.push({ uci: m.uci, san: mv.san, ms: gasto, legais });
        const ch = this.chess;
        let fim: [Fim['resultado'], string] | null = null;
        if (ch.isCheckmate()) fim = [cor === 'b' ? '1-0' : '0-1', 'xeque-mate'];
        else if (ch.isStalemate()) fim = ['1/2-1/2', 'afogamento'];
        else if (ch.isInsufficientMaterial()) fim = ['1/2-1/2', 'material'];
        else if (ch.isThreefoldRepetition()) fim = ['1/2-1/2', 'repeticao'];
        else if (ch.isDrawByFiftyMoves()) fim = ['1/2-1/2', '50-lances'];
        // 1) o lance sai para os dois ANTES de qualquer gravação ou cálculo de rating
        this.enviarLance(m.uci, now);
        // 2) fim de partida: rating etc., depois manda o estado completo com o resultado
        if (fim) {
          await this.terminar(fim[0], fim[1], now);
          this.transmitir(now);
        }
        // 3) grava (e agenda o alarme) por último; diária: atualiza as listas e avisa quem joga
        await this.commit();
        if (this.dias) await this.h.aoLanceDiaria?.(s);
        return;
      }
      case 'empate': {
        if (s.fim) return this.erro(cor, 'partida_terminada');
        if (s.relogioTs === null && !this.dias) return this.erro(cor, 'aguarde_adversario');
        if (s.ofertaEmpate === outra(cor)) {
          await this.terminar('1/2-1/2', 'empate-acordado', now);
          break;
        }
        if (s.ofertaEmpate === cor) return;
        if (s.ofertas[cor] >= MAX_OFERTAS_EMPATE) return this.erro(cor, 'ofertas_demais');
        s.ofertas[cor]++;
        s.ofertaEmpate = cor;
        this.h.send(outra(cor), { t: 'empate', de: cor });
        break;
      }
      case 'desistir': {
        if (s.fim) return this.erro(cor, 'partida_terminada');
        await this.terminar(cor === 'b' ? '0-1' : '1-0', 'desistencia', now);
        break;
      }
      case 'revanche': {
        if (!s.fim) return this.erro(cor, 'partida_em_andamento');
        if (s.novaId) {
          this.h.send(cor, { t: 'revanche', jogoId: s.novaId });
          return;
        }
        s.revanche[cor] = true;
        if (s.revanche.b && s.revanche.p) {
          s.novaId = await this.h.criarRevanche(s);
          this.h.send('b', { t: 'revanche', jogoId: s.novaId });
          this.h.send('p', { t: 'revanche', jogoId: s.novaId });
        }
        break;
      }
      case 'msg': {
        if (typeof m.id !== 'string' || !FRASES.some((f) => f.id === m.id)) return this.erro(cor, 'frase_invalida');
        if (!(await this.h.bloqueou(outra(cor), cor))) this.h.send(outra(cor), { t: 'msg', de: cor, id: m.id });
        return;
      }
      case 'reacao': {
        if (typeof m.id !== 'string' || !REACOES.some((r) => r.id === m.id)) return this.erro(cor, 'reacao_invalida');
        if (now - this.ultimaReacao[cor] < REACAO_INTERVALO_MS) return; // rápido demais: descarta sem erro
        this.ultimaReacao[cor] = now;
        if (!(await this.h.bloqueou(outra(cor), cor))) this.h.send(outra(cor), { t: 'reacao', de: cor, id: m.id });
        return;
      }
      case 'chat':
        return this.atualizarChat(now);
      case 'texto': {
        if (!s.textoLivre) await this.atualizarChat(now);
        if (!s.textoLivre) return this.erro(cor, 'so_frases');
        const texto = limparTexto(m.texto);
        if (texto === null || [...texto].length > MAX_TEXTO) return this.erro(cor, 'texto_invalido');
        if (!(await this.h.bloqueou(outra(cor), cor))) this.h.send(outra(cor), { t: 'texto', de: cor, texto });
        return;
      }
      case 'figurinha': {
        if (!s.textoLivre || !s.amigos) await this.atualizarChat(now);
        if (!s.textoLivre || !s.amigos) return this.erro(cor, 'so_amigos');
        const bytes = base64Bytes(m.img);
        if (!bytes || !figurinhaValida(bytes).ok) return this.erro(cor, 'figurinha_invalida');
        if (!(await this.h.bloqueou(outra(cor), cor))) this.h.send(outra(cor), { t: 'figurinha', de: cor, img: m.img });
        return;
      }
      default:
        return this.erro(cor, 'mensagem_invalida');
    }
    this.transmitir(now);
    await this.commit();
    if (this.dias && s.fim) await this.h.aoLanceDiaria?.(s);
  }
}
