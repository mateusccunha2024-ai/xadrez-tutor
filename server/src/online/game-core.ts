import { Chess } from 'chess.js';
import {
  ABANDONO_MS, CONECTAR_MS, FRASES, FRASE_INTERVALO_MS, MAX_FRASES, MAX_OFERTAS_EMPATE, TEMPO,
} from './config';
import type { Estado, Fim, MsgServidor, Ritmo } from './protocol';

export type Cor = 'b' | 'p'; // b = brancas, p = pretas
export const outra = (c: Cor): Cor => (c === 'b' ? 'p' : 'b');
const corDe = (turn: 'w' | 'b'): Cor => (turn === 'w' ? 'b' : 'p');

export interface JogadorInfo {
  id: string;
  apelido: string;
  rating: number;
  rd: number;
  vol: number;
}
export interface GameInit {
  id: string;
  ritmo: Ritmo;
  valendo: boolean;
  brancas: JogadorInfo;
  pretas: JogadorInfo;
  criadoEm: number;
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
}

export interface Hooks {
  send(cor: Cor, m: MsgServidor): void;
  salvar(s: GameState): Promise<void>;
  /** Agenda o próximo alarme (ms absolutos) ou cancela (null). */
  agendar(quando: number | null): Promise<void>;
  /** Fim da partida: aplica rating/histórico/fair play. Devolve a variação de rating (só valendo). */
  aoTerminar(s: GameState): Promise<Fim['rating'] | undefined>;
  criarRevanche(s: GameState): Promise<string>;
  /** `receptor` bloqueou `emissor`? */
  bloqueou(receptor: Cor, emissor: Cor): Promise<boolean>;
}

export function novoEstado(init: GameInit): GameState {
  const t = TEMPO[init.ritmo];
  return {
    ...init,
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

/** Quem tem material para dar mate (aproximação da regra FIDE de "tempo esgotado contra material insuficiente"). */
function podeDarMate(chess: Chess, cor: Cor): boolean {
  const letra = cor === 'b' ? 'w' : 'b';
  let menores = 0;
  for (const linha of chess.board()) {
    for (const p of linha) {
      if (!p || p.color !== letra) continue;
      if (p.type === 'p' || p.type === 'r' || p.type === 'q') return true;
      if (p.type === 'n' || p.type === 'b') menores++;
    }
  }
  return menores >= 2;
}

export class GameCore {
  private chess: Chess;
  private recentes: Record<Cor, number[]> = { b: [], p: [] };
  private ultimaFrase: Record<Cor, number> = { b: 0, p: 0 };

  constructor(public s: GameState, private h: Hooks) {
    this.chess = new Chess();
    for (const l of s.lances) this.chess.move({ from: l.uci.slice(0, 2), to: l.uci.slice(2, 4), promotion: l.uci[4] });
  }

  get vez(): Cor {
    return corDe(this.chess.turn());
  }

  private restante(cor: Cor, now: number): number {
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
      relogio: { b: Math.round(this.restante('b', now)), p: Math.round(this.restante('p', now)) },
      vez: this.vez,
    };
    if (this.s.fim) e.fim = this.s.fim;
    if (this.s.ofertaEmpate && !this.s.fim) e.empate = this.s.ofertaEmpate;
    if (this.s.fim) {
      const r = (['b', 'p'] as Cor[]).filter((c) => this.s.revanche[c]);
      if (r.length) e.revanche = r;
    }
    return e;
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
    const c: number[] = [];
    if (s.relogioTs !== null) c.push(s.relogioTs + s.relogio[this.vez]);
    for (const cor of ['b', 'p'] as Cor[]) {
      if (!s.visto[cor]) c.push(s.criadoEm + CONECTAR_MS);
      else if (s.desde[cor] !== null) c.push((s.desde[cor] as number) + ABANDONO_MS);
    }
    return c.length ? Math.min(...c) : null;
  }

  private async commit() {
    await this.h.salvar(this.s);
    await this.h.agendar(this.proximoPrazo());
  }

  private async terminar(resultado: Fim['resultado'], motivo: string, now: number) {
    const s = this.s;
    if (s.fim) return;
    // congela o relógio
    s.relogio = { b: Math.round(this.restante('b', now)), p: Math.round(this.restante('p', now)) };
    s.relogioTs = null;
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
      const res = podeDarMate(this.chess, ganhador) ? (ganhador === 'b' ? '1-0' : '0-1') : '1/2-1/2';
      await this.terminar(res, 'tempo', now);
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
    return false;
  }

  /** Alarme do Durable Object. */
  async alarme(now: number) {
    if (await this.tick(now)) this.transmitir(now);
    await this.commit();
  }

  async conectar(cor: Cor, now: number) {
    const s = this.s;
    await this.tick(now);
    if (!s.fim) {
      s.desde[cor] = null;
      s.visto[cor] = true;
      if (s.relogioTs === null && s.visto.b && s.visto.p) s.relogioTs = now; // o relógio só corre depois que os dois entraram
    }
    this.h.send(cor, this.estado(now));
    if (!s.fim && s.visto.b && s.visto.p) this.h.send(outra(cor), this.estado(now));
    await this.commit();
  }

  async desconectar(cor: Cor, now: number) {
    const s = this.s;
    if (s.fim || s.desde[cor] !== null) return;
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

  async mensagem(cor: Cor, raw: string, now: number) {
    if (raw.length > 512) return this.erro(cor, 'mensagem_grande');
    if (this.limite(cor, now)) return this.erro(cor, 'devagar');
    let m: any;
    try {
      m = JSON.parse(raw);
    } catch {
      return this.erro(cor, 'mensagem_invalida');
    }
    if (!m || typeof m.t !== 'string') return this.erro(cor, 'mensagem_invalida');
    const s = this.s;
    if (await this.tick(now)) {
      this.transmitir(now);
      return this.commit();
    }

    switch (m.t) {
      case 'lance': {
        if (s.fim) return this.erro(cor, 'partida_terminada');
        if (s.relogioTs === null) return this.erro(cor, 'aguarde_adversario');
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
        const gasto = now - (s.relogioTs as number);
        s.relogio[cor] = Math.max(0, s.relogio[cor] - gasto) + TEMPO[s.ritmo].inc;
        s.relogioTs = now;
        s.ofertaEmpate = null;
        s.lances.push({ uci: m.uci, san: mv.san, ms: gasto, legais });
        const ch = this.chess;
        if (ch.isCheckmate()) await this.terminar(cor === 'b' ? '1-0' : '0-1', 'xeque-mate', now);
        else if (ch.isStalemate()) await this.terminar('1/2-1/2', 'afogamento', now);
        else if (ch.isInsufficientMaterial()) await this.terminar('1/2-1/2', 'material', now);
        else if (ch.isThreefoldRepetition()) await this.terminar('1/2-1/2', 'repeticao', now);
        else if (ch.isDrawByFiftyMoves()) await this.terminar('1/2-1/2', '50-lances', now);
        break;
      }
      case 'empate': {
        if (s.fim) return this.erro(cor, 'partida_terminada');
        if (s.relogioTs === null) return this.erro(cor, 'aguarde_adversario');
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
        if (s.frases[cor] >= MAX_FRASES || now - this.ultimaFrase[cor] < FRASE_INTERVALO_MS) return this.erro(cor, 'devagar');
        s.frases[cor]++;
        this.ultimaFrase[cor] = now;
        if (!(await this.h.bloqueou(outra(cor), cor))) this.h.send(outra(cor), { t: 'msg', de: cor, id: m.id });
        await this.commit();
        return;
      }
      default:
        return this.erro(cor, 'mensagem_invalida');
    }
    this.transmitir(now);
    await this.commit();
  }
}
