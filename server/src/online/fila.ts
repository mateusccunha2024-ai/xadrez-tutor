import type { Env } from '../types';
import { agora } from './config';
import { jsonRes, lerJson, type DOState2 } from './do';
import type { JogadorInfo } from './game-core';
import { faixaFila } from './glicko';
import { criarJogo } from './jogos';
import type { Ritmo } from './protocol';

interface Entrada {
  jogador: JogadorInfo;
  bloqueados: string[];
  ritmo: Ritmo;
  valendo: boolean;
  desde: number;
  visto: number;
}
interface FilaState {
  entradas: Entrada[];
  pareados: Record<string, { jogoId: string; ts: number }>;
}

const VALIDADE_MS = 20_000; // quem não pergunta de novo em 20 s sai da fila (o app pergunta a cada ~3 s)
const PAREADO_MS = 5 * 60_000;

/** Durable Object único: a fila de pareamento por ritmo e faixa de rating. */
export class Fila {
  constructor(private state: DOState2, private env: Env) {}

  private async ler(now: number): Promise<FilaState> {
    const f = (await this.state.storage.get<FilaState>('f')) ?? { entradas: [], pareados: {} };
    f.entradas = f.entradas.filter((e) => now - e.visto < VALIDADE_MS);
    for (const [k, v] of Object.entries(f.pareados)) if (now - v.ts > PAREADO_MS) delete f.pareados[k];
    return f;
  }

  async fetch(request: Request): Promise<Response> {
    const now = agora(this.env);
    const path = new URL(request.url).pathname;
    const b = await lerJson(request);
    if (!b || (typeof b.id !== 'string' && !b.jogador)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
    const f = await this.ler(now);

    if (path === '/ping') {
      const id = String(b.id);
      const e = f.entradas.find((x) => x.jogador.id === id);
      const tinhaAviso = id in f.pareados;
      delete f.pareados[id]; // quem já foi avisado pelo /me não precisa do aviso da fila
      if (e) {
        e.visto = now;
        // a faixa de rating alarga com a espera: quem só pinga (o app não repete o /entrar) também tem de ser pareado
        const jogoId = await this.parear(f, e, now);
        if (jogoId) return jsonRes({ jogoId });
      }
      if (e || tinhaAviso) await this.state.storage.put('f', f); // quem não está na fila: nada a gravar (escrita custa)
      return jsonRes({ ok: true });
    }
    if (path === '/sair') {
      const id = String(b.id);
      f.entradas = f.entradas.filter((e) => e.jogador.id !== id);
      const p = f.pareados[id];
      delete f.pareados[id];
      await this.state.storage.put('f', f);
      return jsonRes(p ? { jogoId: p.jogoId } : { ok: true });
    }

    // /entrar: {jogador, bloqueados, ritmo, valendo}
    const jogador = b.jogador as JogadorInfo;
    // Aviso de pareado que sobrou: quem chega aqui não tem partida ao vivo (a rota já devolve a que está ativa),
    // então a partida do aviso já acabou. Antes ele era devolvido e o jogador voltava para a partida velha.
    delete f.pareados[jogador.id];
    let eu = f.entradas.find((e) => e.jogador.id === jogador.id);
    if (!eu || eu.ritmo !== b.ritmo || eu.valendo !== b.valendo) {
      f.entradas = f.entradas.filter((e) => e.jogador.id !== jogador.id);
      eu = { jogador, bloqueados: (b.bloqueados as string[]) ?? [], ritmo: b.ritmo as Ritmo, valendo: b.valendo === true, desde: now, visto: now };
      f.entradas.push(eu);
    }
    eu.visto = now;
    eu.jogador = jogador;
    eu.bloqueados = (b.bloqueados as string[]) ?? [];
    const jogoId = await this.parear(f, eu, now);
    if (jogoId) return jsonRes({ jogoId });
    await this.state.storage.put('f', f);
    return jsonRes({ esperando: true });
  }

  /** Procura o adversário mais próximo de `eu` dentro da faixa; se achar, cria a partida, grava e devolve o jogoId. */
  private async parear(f: FilaState, eu: Entrada, now: number): Promise<string | null> {
    let melhor: Entrada | null = null;
    let melhorDist = Infinity;
    for (const o of f.entradas) {
      if (o === eu || o.ritmo !== eu.ritmo || o.valendo !== eu.valendo) continue;
      if (eu.bloqueados.includes(o.jogador.id) || o.bloqueados.includes(eu.jogador.id)) continue;
      const dist = Math.abs(o.jogador.rating - eu.jogador.rating);
      if (dist > faixaFila(Math.max(now - o.desde, now - eu.desde))) continue;
      if (dist < melhorDist) {
        melhor = o;
        melhorDist = dist;
      }
    }
    if (!melhor) return null;
    const outro = melhor;
    f.entradas = f.entradas.filter((e) => e !== eu && e !== outro);
    const jogoId = await criarJogo(this.env, eu.jogador, outro.jogador, eu.ritmo, eu.valendo);
    f.pareados[outro.jogador.id] = { jogoId, ts: now };
    await this.state.storage.put('f', f);
    return jogoId;
  }
}
