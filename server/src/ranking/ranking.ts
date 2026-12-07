/**
 * Durable Object `Ranking` (uma instância: "global"). Guarda uma entrada por conta que aceitou aparecer
 * (chave `e:<id da conta>`) e responde o top + a sua vizinhança. A semana vira sozinha: entrada de semana antiga
 * conta como zero no ranking semanal (sem alarme, sem apagar nada).
 */
import type { Env } from '../types';
import { agora } from '../online/config';
import { jsonRes, lerJson, type DOState2 } from '../online/do';
import { semanaBR } from '../economia/catalogo';
import { CATEGORIAS, PERIODOS, idDaFoto, visao, type Categoria, type Entrada, type Periodo } from './pontos';
import { DIVISOES, fecharSemana, ligaNova, pontosLiga, posicaoNoGrupo, SOBEM, DESCEM, MIN_PARA_DESCER, TAM_GRUPO, type LigaRec } from './liga';

interface LigaDO extends LigaRec { aberta?: string; grupo?: string; voltou?: string }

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

  /** Fecha a semana em aberto (se já acabou): posição final no grupo → sobe/desce/fica. */
  async fechar(id: string, atual: string): Promise<LigaDO> {
    const l: LigaDO = (await this.state.storage.get<LigaDO>(`l:${id}`)) ?? ligaNova();
    if (!l.aberta || l.aberta >= atual || !l.grupo) return l;
    const sem = l.aberta;
    const ids = (await this.state.storage.get<string[]>(`gm:${sem}:${l.grupo}`)) ?? [id];
    const m = await this.todas();
    const pts = new Map<string, number>();
    let dias = 0;
    for (const x of ids) {
      const e = m.get(x);
      const arq = e && e.semana === sem ? { p: pontosLiga(e.s), d: e.dias ?? 0 } : await this.state.storage.get<{ p: number; d: number }>(`lp:${sem}:${x}`);
      pts.set(x, arq?.p ?? 0);
      if (x === id) dias = arq?.d ?? 0;
    }
    const { pos, total } = posicaoNoGrupo(pts, id);
    const novo: LigaDO = fecharSemana(l, sem, pos, total, pts.get(id) ?? 0, dias);
    delete novo.aberta;
    delete novo.grupo;
    await this.state.storage.put(`l:${id}`, novo);
    return novo;
  }

  /** Põe a conta num grupo da sua divisão nesta semana (o primeiro com vaga). */
  async entrarNaLiga(id: string, semana: string): Promise<void> {
    const l = await this.fechar(id, semana);
    if (l.aberta === semana) return;
    // voltou depois de 2+ semanas sem pontuar: escudo de boas-vindas (volta sem medo de cair)
    if (l.fechada && Date.parse(semana) - Date.parse(l.fechada) >= 14 * 86_400_000 && l.escudos < 2) { l.escudos += 1; l.voltou = semana; }
    const n = (await this.state.storage.get<number>(`gc:${semana}:${l.div}`)) ?? 0;
    let idx = Math.max(0, n - 1);
    let membros = n ? (await this.state.storage.get<string[]>(`gm:${semana}:${l.div}:${idx}`)) ?? [] : [];
    if (!n || membros.length >= TAM_GRUPO) { idx = n; membros = []; await this.state.storage.put(`gc:${semana}:${l.div}`, n + 1); }
    membros = [...membros, id];
    await this.state.storage.put(`gm:${semana}:${l.div}:${idx}`, membros);
    await this.state.storage.put(`l:${id}`, { ...l, aberta: semana, grupo: `${l.div}:${idx}` });
  }

  /** O que a tela mostra da liga: divisão, grupo desta semana (só quem aparece), zonas e o resultado da semana passada. */
  async verLiga(id: string): Promise<unknown> {
    const semana = semanaBR(agora(this.env));
    const l = await this.fechar(id, semana);
    const base = { voltou: l.voltou === semana, div: l.div, nome: DIVISOES[l.div], melhor: DIVISOES[l.melhor], escudos: l.escudos, ultimo: l.ultimo ?? null, semana, sobem: SOBEM, descem: DESCEM };
    if (l.aberta !== semana || !l.grupo) return { ...base, grupo: null };
    const m = await this.todas();
    const ids = (await this.state.storage.get<string[]>(`gm:${semana}:${l.grupo}`)) ?? [];
    const lista = ids.map((x) => m.get(x)).filter((e): e is Entrada => !!e && e.semana === semana)
      .map((e) => ({ apelido: e.apelido, avatar: e.avatar, ...idDaFoto(e), titulo: e.titulo, valor: pontosLiga(e.s), eu: e.id === id || undefined }))
      .sort((a, b) => b.valor - a.valor || a.apelido.localeCompare(b.apelido));
    let pos = 0;
    const linhas = lista.map((x, i) => { if (i === 0 || x.valor !== lista[i - 1].valor) pos = i + 1; return { pos, ...x }; });
    const eu = linhas.find((x) => x.eu) ?? null;
    const corte = linhas[SOBEM - 1];
    const faltaSubir = eu && eu.pos > SOBEM && corte ? corte.valor - eu.valor + 1 : 0;
    const desce = l.div > 0 && linhas.length >= MIN_PARA_DESCER;
    return { ...base, grupo: { linhas, total: linhas.length, pos: eu?.pos ?? null, valor: eu?.valor ?? 0, faltaSubir, zonaQueda: desce ? linhas.length - DESCEM : null } };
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
          ...(typeof e.avatar === 'string' && /^[pf]:[\w-]{1,40}$/.test(e.avatar) ? { avatar: e.avatar } : {}),
          ...(typeof e.titulo === 'string' ? { titulo: e.titulo.slice(0, 32) } : {}),
          ...(typeof e.dias === 'number' ? { dias: Math.max(0, Math.min(7, Math.round(e.dias))) } : {}),
        };
        const antiga = m.get(e.id);
        // semana virou: guarda os pontos de liga da semana que acabou (para fechar o grupo depois)
        if (antiga && antiga.semana !== limpa.semana && pontosLiga(antiga.s) > 0) await this.state.storage.put(`lp:${antiga.semana}:${e.id}`, { p: pontosLiga(antiga.s), d: antiga.dias ?? 0 });
        m.set(e.id, limpa);
        await this.state.storage.put(`e:${e.id}`, limpa);
        if (limpa.semana === semanaBR(agora(this.env)) && pontosLiga(limpa.s) > 0) await this.entrarNaLiga(e.id, limpa.semana);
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
      case '/liga': {
        if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        return jsonRes(await this.verLiga(b.id));
      }
      case '/liga/bau': {
        // marca o baú da semana como pego (1 vez); o Worker credita as moedas
        if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const l = await this.fechar(b.id, semanaBR(agora(this.env)));
        if (!l.ultimo?.bau || l.ultimo.bauPego) return jsonRes({ codigo: 'sem_bau' }, 409);
        l.ultimo = { ...l.ultimo, bauPego: true };
        await this.state.storage.put(`l:${b.id}`, l);
        return jsonRes({ ok: true, semana: l.ultimo.semana, pos: l.ultimo.pos, div: l.ultimo.de });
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
