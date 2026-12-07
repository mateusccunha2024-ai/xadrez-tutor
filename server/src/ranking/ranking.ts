/**
 * Durable Object `Ranking` (uma instância: "global"). Guarda uma entrada por conta que aceitou aparecer
 * (chave `e:<id da conta>`) e responde o top + a sua vizinhança. A semana vira sozinha: entrada de semana antiga
 * conta como zero no ranking semanal (sem alarme, sem apagar nada).
 */
import type { Env } from '../types';
import { agora } from '../online/config';
import { jsonRes, lerJson, type DOState2 } from '../online/do';
import { semanaBR } from '../economia/catalogo';
import { CATEGORIAS, PERIODOS, visao, type Categoria, type Entrada, type Periodo } from './pontos';

const ID_RE = /^[a-f0-9]{16}$/;

export class Ranking {
  private cache: Map<string, Entrada> | null = null;
  constructor(private state: DOState2, private env: Env) {}

  private async todas(): Promise<Map<string, Entrada>> {
    if (this.cache) return this.cache;
    const m = new Map<string, Entrada>();
    const l = (await this.state.storage.list?.<Entrada>({ prefix: 'e:' })) ?? new Map();
    for (const e of l.values()) m.set(e.id, e);
    this.cache = m;
    return m;
  }

  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const b = request.method === 'POST' ? await lerJson(request) : {};
    if (b === null) return jsonRes({ codigo: 'corpo_invalido' }, 400);
    const m = await this.todas();
    switch (path) {
      case '/upsert': {
        const e = b as Entrada;
        if (typeof e.id !== 'string' || !ID_RE.test(e.id) || typeof e.apelido !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const limpa: Entrada = {
          id: e.id, apelido: e.apelido.slice(0, 40), semana: String(e.semana ?? ''),
          s: numeros(e.s), g: numeros(e.g),
          ...(typeof e.avatar === 'string' && e.avatar.startsWith('p:') ? { avatar: e.avatar.slice(0, 40) } : {}),
          ...(typeof e.titulo === 'string' ? { titulo: e.titulo.slice(0, 32) } : {}),
        };
        m.set(e.id, limpa);
        await this.state.storage.put(`e:${e.id}`, limpa);
        return jsonRes({ ok: true });
      }
      case '/remover': {
        if (typeof b.id !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        m.delete(b.id);
        await this.state.storage.delete(`e:${b.id}`);
        return jsonRes({ ok: true });
      }
      case '/ver': {
        // {cat, periodo, eu?, ids?: (amigos + eu)}
        const cat = String(b.cat) as Categoria;
        const periodo = String(b.periodo) as Periodo;
        if (!CATEGORIAS.includes(cat) || !PERIODOS.includes(periodo)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const ids = Array.isArray(b.ids) ? new Set((b.ids as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 600)) : null;
        const lista = ids ? [...ids].map((id) => m.get(id)).filter((e): e is Entrada => !!e) : [...m.values()];
        const eu = typeof b.eu === 'string' ? b.eu : null;
        return jsonRes({ ...visao(lista, cat, periodo, semanaBR(agora(this.env)), eu, ids ? 50 : 10), semana: semanaBR(agora(this.env)) });
      }
      case '/tem':
        return jsonRes({ aparece: typeof b.id === 'string' && m.has(b.id) });
    }
    return jsonRes({ codigo: 'nao_encontrado' }, 404);
  }
}

function numeros(o: unknown): Partial<Record<Categoria, number>> {
  const out: Partial<Record<Categoria, number>> = {};
  if (!o || typeof o !== 'object') return out;
  for (const c of CATEGORIAS) {
    const v = (o as Record<string, unknown>)[c];
    if (typeof v === 'number' && Number.isFinite(v)) out[c] = Math.round(v);
  }
  return out;
}

export function rankingStub(env: Env) {
  return env.RANKING ? env.RANKING.get(env.RANKING.idFromName('global')) : null;
}
