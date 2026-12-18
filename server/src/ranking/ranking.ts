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
import { MAX_MS, MIN_MS_POR_LANCE, diaValido, visaoProblema, type TempoRec } from '../problema/problema';
import { novoRec, faseDo, partidaConta, posicoes, premioDa, somarPartida, torneioAnterior, torneioAtual, torneioDoDia, visaoTorneio, type Torneio, type TorneioRec } from '../torneio/torneio';
import { DIVISOES, fecharSemana, ligaNova, pontosLiga, posicaoNoGrupo, SOBEM, DESCEM, MIN_PARA_DESCER, TAM_GRUPO, MAX_ESCUDOS, type LigaRec } from './liga';

/** `fora`: semana em que o ADM tirou a conta do grupo (não entra em outro até a semana virar). */
interface LigaDO extends LigaRec { aberta?: string; grupo?: string; voltou?: string; fora?: string }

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
    if (l.aberta === semana || l.fora === semana) return;
    // voltou depois de 2+ semanas sem pontuar: escudo de boas-vindas (volta sem medo de cair)
    // (quem foi tirado do grupo pelo ADM não ganha esse escudo)
    if (!l.fora && l.fechada && Date.parse(semana) - Date.parse(l.fechada) >= 14 * 86_400_000 && l.escudos < 2) { l.escudos += 1; l.voltou = semana; }
    delete l.fora;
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

  /** ADM: resumo das divisões da semana e, se pedir `div`, os grupos dela com membros (inclui id e quem está oculto). */
  async admLigas(div: number | null): Promise<unknown> {
    const semana = semanaBR(agora(this.env));
    const m = await this.todas();
    const divisoes = await Promise.all(DIVISOES.map(async (nome, d) => {
      const n = (await this.state.storage.get<number>(`gc:${semana}:${d}`)) ?? 0;
      let jogadores = 0;
      for (let i = 0; i < n; i++) jogadores += ((await this.state.storage.get<string[]>(`gm:${semana}:${d}:${i}`)) ?? []).length;
      return { div: d, nome, grupos: n, jogadores };
    }));
    if (div === null) return { semana, sobem: SOBEM, descem: DESCEM, minParaDescer: MIN_PARA_DESCER, divisoes, grupos: [] };
    const n = (await this.state.storage.get<number>(`gc:${semana}:${div}`)) ?? 0;
    const grupos = [];
    for (let i = 0; i < n; i++) {
      const ids = (await this.state.storage.get<string[]>(`gm:${semana}:${div}:${i}`)) ?? [];
      const lista = ids.map((id) => {
        const e = m.get(id);
        const naSemana = !!e && e.semana === semana;
        return { id, apelido: e?.apelido ?? null, pontos: naSemana ? pontosLiga(e.s) : 0, dias: naSemana ? (e.dias ?? 0) : 0, aparece: !!e };
      }).sort((a, b) => b.pontos - a.pontos || String(a.apelido).localeCompare(String(b.apelido)));
      let pos = 0;
      const linhas = lista.map((x, j) => { if (j === 0 || x.pontos !== lista[j - 1].pontos) pos = j + 1; return { pos, ...x }; });
      const desce = div > 0 && linhas.length >= MIN_PARA_DESCER;
      grupos.push({ grupo: i, total: linhas.length, zonaQueda: desce ? linhas.length - DESCEM : null, linhas });
    }
    return { semana, sobem: SOBEM, descem: DESCEM, minParaDescer: MIN_PARA_DESCER, divisoes, div, grupos };
  }

  /** ADM: estado da liga de uma conta (fecha a semana passada se precisar). */
  async admConta(id: string): Promise<unknown> {
    const semana = semanaBR(agora(this.env));
    const l = await this.fechar(id, semana);
    return { semana, div: l.div, nome: DIVISOES[l.div], melhor: l.melhor, escudos: l.escudos, maxEscudos: MAX_ESCUDOS, grupo: l.aberta === semana ? l.grupo ?? null : null, ultimo: l.ultimo ?? null, divisoes: DIVISOES };
  }

  /** ADM: muda divisão/escudos e/ou tira a conta do grupo desta semana (ex.: trapaça). Devolve antes e depois. */
  async admAjustar(id: string, b: Record<string, unknown>): Promise<{ status: number; corpo: unknown }> {
    const semana = semanaBR(agora(this.env));
    const l: LigaDO = await this.fechar(id, semana);
    const antes = { div: l.div, escudos: l.escudos, grupo: l.aberta === semana ? l.grupo ?? null : null };
    const novo: LigaDO = { ...l };
    if (b.div !== undefined) {
      if (typeof b.div !== 'number' || !Number.isInteger(b.div) || b.div < 0 || b.div >= DIVISOES.length) return { status: 400, corpo: { codigo: 'div_invalida' } };
      if (b.div !== l.div && antes.grupo) return { status: 409, corpo: { codigo: 'em_grupo', erro: 'Tire do grupo desta semana antes de mudar a divisão.' } };
      novo.div = b.div;
      novo.melhor = Math.max(novo.melhor, b.div);
    }
    if (b.escudos !== undefined) {
      if (typeof b.escudos !== 'number' || !Number.isInteger(b.escudos) || b.escudos < 0 || b.escudos > MAX_ESCUDOS) return { status: 400, corpo: { codigo: 'escudos_invalidos' } };
      novo.escudos = b.escudos;
    }
    if (b.tirarDoGrupo === true) {
      if (!antes.grupo) return { status: 409, corpo: { codigo: 'sem_grupo', erro: 'A conta não está em grupo nesta semana.' } };
      const chave = `gm:${semana}:${antes.grupo}`;
      const membros = (await this.state.storage.get<string[]>(chave)) ?? [];
      await this.state.storage.put(chave, membros.filter((x) => x !== id));
      delete novo.aberta;
      delete novo.grupo;
      // não volta sozinho nesta semana: só entra de novo na próxima
      novo.fora = semana;
    }
    await this.state.storage.put(`l:${id}`, novo);
    return { status: 200, corpo: { antes, depois: { div: novo.div, escudos: novo.escudos, grupo: novo.aberta === semana ? novo.grupo ?? null : null } } };
  }

  /** Uma vez por dia: apaga os tempos do problema de 3+ dias atrás. */
  private async limparProblemas(dia: string): Promise<void> {
    if ((await this.state.storage.get<string>('pdl')) === dia) return;
    const corte = new Date(Date.parse(`${dia}T12:00:00Z`) - 2 * 86_400_000).toISOString().slice(0, 10);
    const l = await this.state.storage.list?.({ prefix: 'pd:' });
    for (const k of l?.keys() ?? []) if (k.slice(3, 13) < corte) await this.state.storage.delete(k);
    await this.state.storage.put('pdl', dia);
  }

  /** Torneios com mais de 14 dias somem (uma vez por dia). */
  private async limparTorneios(now: number): Promise<void> {
    const dia = new Date(now - 3 * 3600_000).toISOString().slice(0, 10);
    if ((await this.state.storage.get<string>('tzl')) === dia) return;
    const corte = new Date(now - 3 * 3600_000 - 14 * 86_400_000).toISOString().slice(0, 10);
    for (const pre of ['tz:', 'tzj:']) {
      const l = await this.state.storage.list?.({ prefix: pre });
      for (const k of l?.keys() ?? []) if (k.slice(pre.length, pre.length + 10) < corte) await this.state.storage.delete(k);
    }
    await this.state.storage.put('tzl', dia);
  }

  private async recsTorneio(tid: string): Promise<TorneioRec[]> {
    const l = (await this.state.storage.list?.<TorneioRec>({ prefix: `tz:${tid}:` })) ?? new Map();
    return [...l.values()];
  }

  private async visaoDe(t: Torneio, euId: string | null, now: number) {
    const recs = await this.recsTorneio(t.id);
    const m = await this.todas();
    const perfis = new Map<string, { apelido: string; avatar?: string; titulo?: string; fotoId?: string }>();
    for (const r of recs) {
      const e = m.get(r.id);
      if (e) perfis.set(r.id, { apelido: e.apelido, avatar: e.avatar, titulo: e.titulo, fotoId: idDaFoto(e).id });
      else if (r.ap) perfis.set(r.id, { apelido: r.ap, avatar: r.av, titulo: r.ti });
    }
    return visaoTorneio(t, now, recs, perfis, euId);
  }

  /** O torneio de agora (ou o próximo) e o último que já acabou. */
  private async verTorneios(euId: string | null, now: number) {
    const ant = torneioAnterior(now);
    return { atual: await this.visaoDe(torneioAtual(now), euId, now), anterior: ant ? await this.visaoDe(ant, euId, now) : null };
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
        // some também do ranking do problema do dia (fica só o tempo, sem nome)
        const pds = (await this.state.storage.list?.<TempoRec>({ prefix: 'pd:' })) ?? new Map();
        for (const [k, r] of pds) if (k.endsWith(`:${b.id}`) && r.ap) { const { ap: _a, av: _v, ti: _t, ...resto } = r; await this.state.storage.put(k, resto); }
        const tzs = (await this.state.storage.list?.<TorneioRec>({ prefix: 'tz:' })) ?? new Map();
        for (const [k, r] of tzs) if (k.endsWith(`:${b.id}`) && r.ap) { const { ap: _a, av: _v, ti: _t, ...resto } = r; await this.state.storage.put(k, resto); }
        m.delete(b.id);
        await this.state.storage.delete(`e:${b.id}`);
        return jsonRes({ ok: true });
      }
      case '/apagar': {
        // conta excluída: some dos rankings, da liga e do grupo da semana
        if (typeof b.id !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const l = await this.state.storage.get<LigaDO>(`l:${b.id}`);
        if (l?.aberta && l.grupo) {
          const chave = `gm:${l.aberta}:${l.grupo}`;
          await this.state.storage.put(chave, ((await this.state.storage.get<string[]>(chave)) ?? []).filter((x) => x !== b.id));
        }
        const antigas = await this.state.storage.list?.({ prefix: 'lp:' });
        for (const k of antigas?.keys() ?? []) if (k.endsWith(`:${b.id}`)) await this.state.storage.delete(k);
        const pds = await this.state.storage.list?.({ prefix: 'pd:' });
        for (const k of pds?.keys() ?? []) if (k.endsWith(`:${b.id}`)) await this.state.storage.delete(k);
        const tzs = await this.state.storage.list?.({ prefix: 'tz:' });
        for (const k of tzs?.keys() ?? []) if (k.endsWith(`:${b.id}`)) await this.state.storage.delete(k);
        m.delete(b.id);
        await this.state.storage.delete(`e:${b.id}`);
        await this.state.storage.delete(`l:${b.id}`);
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
      case '/adm/ligas': {
        const div = b.div === undefined || b.div === null ? null : Number(b.div);
        if (div !== null && (!Number.isInteger(div) || div < 0 || div >= DIVISOES.length)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        return jsonRes(await this.admLigas(div));
      }
      case '/adm/conta': {
        if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        return jsonRes(await this.admConta(b.id));
      }
      case '/adm/ajustar': {
        if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = await this.admAjustar(b.id, b as Record<string, unknown>);
        return jsonRes(r.corpo, r.status);
      }
      case '/problema/comecar': {
        // marca a hora em que a conta abriu o problema do dia (só a 1ª vez conta)
        if (typeof b.id !== 'string' || !ID_RE.test(b.id) || !diaValido(b.dia)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        await this.limparProblemas(b.dia);
        const k = `pd:${b.dia}:${b.id}`;
        let r = await this.state.storage.get<TempoRec>(k);
        if (!r) {
          r = { id: b.id, i: agora(this.env), ...(typeof b.ap === 'string' ? { ap: b.ap.slice(0, 40) } : {}), ...(typeof b.av === 'string' && /^p:[\w-]{1,40}$/.test(b.av) ? { av: b.av } : {}), ...(typeof b.ti === 'string' ? { ti: b.ti.slice(0, 32) } : {}) };
          await this.state.storage.put(k, r);
        }
        return jsonRes({ i: r.i, ms: r.ms ?? null });
      }
      case '/problema/terminar': {
        // o Worker já conferiu a solução; aqui só o tempo (servidor) e o "1ª vez"
        if (typeof b.id !== 'string' || !ID_RE.test(b.id) || !diaValido(b.dia) || typeof b.n !== 'number') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const k = `pd:${b.dia}:${b.id}`;
        const r = await this.state.storage.get<TempoRec>(k);
        if (!r) return jsonRes({ codigo: 'nao_comecou' }, 409);
        if (typeof r.ms === 'number') return jsonRes({ ms: r.ms, novo: false });
        const now = agora(this.env);
        const ms = Math.min(MAX_MS, now - r.i);
        if (ms < Math.max(1, b.n) * MIN_MS_POR_LANCE) return jsonRes({ codigo: 'rapido_demais' }, 409);
        await this.state.storage.put(k, { ...r, ms, q: now });
        return jsonRes({ ms, novo: true });
      }
      case '/problema/ver': {
        if (!diaValido(b.dia)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const l = (await this.state.storage.list?.<TempoRec>({ prefix: `pd:${b.dia}:` })) ?? new Map();
        const perfis = new Map<string, { apelido: string; avatar?: string; titulo?: string; fotoId?: string }>();
        for (const r of l.values()) {
          const e = m.get(r.id);
          if (e) perfis.set(r.id, { apelido: e.apelido, avatar: e.avatar, titulo: e.titulo, fotoId: idDaFoto(e).id });
          else if (r.ap) perfis.set(r.id, { apelido: r.ap, avatar: r.av, titulo: r.ti });
        }
        return jsonRes(visaoProblema(b.dia, [...l.values()], perfis, typeof b.id === 'string' ? b.id : null));
      }
      case '/torneio/entrar': {
        // entra no torneio de agora ou no próximo (antes de acabar a hora)
        if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const now = agora(this.env);
        await this.limparTorneios(now);
        const t = torneioAtual(now);
        const fase = faseDo(t, now);
        if (fase !== 'antes' && fase !== 'aberto') return jsonRes({ codigo: 'torneio_fechado' }, 409);
        const k = `tz:${t.id}:${b.id}`;
        if (!(await this.state.storage.get<TorneioRec>(k))) {
          const perfil = { ...(typeof b.ap === 'string' ? { ap: b.ap.slice(0, 40) } : {}), ...(typeof b.av === 'string' && /^p:[\w-]{1,40}$/.test(b.av) ? { av: b.av } : {}), ...(typeof b.ti === 'string' ? { ti: b.ti.slice(0, 32) } : {}) };
          await this.state.storage.put(k, novoRec(b.id, now, perfil));
        }
        return jsonRes(await this.verTorneios(b.id, now));
      }
      case '/torneio/partida': {
        // a partida terminou (o Game já conferiu valendo/abortada); conta para quem entrou no torneio
        const { jogoId, criadoEm, ritmo, bId, pId, scoreB } = b as Record<string, unknown>;
        if (typeof jogoId !== 'string' || typeof criadoEm !== 'number' || typeof ritmo !== 'string' || typeof bId !== 'string' || typeof pId !== 'string' || ![0, 0.5, 1].includes(scoreB as number)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const now = agora(this.env);
        const t = torneioDoDia(new Date(criadoEm - 3 * 3600_000).toISOString().slice(0, 10));
        if (!partidaConta(t, criadoEm, ritmo, true, false) || now >= t.final) return jsonRes({ conta: false });
        const kj = `tzj:${t.id}:${jogoId}`;
        if (await this.state.storage.get(kj)) return jsonRes({ conta: false });
        await this.state.storage.put(kj, 1);
        let conta = false;
        for (const [id, op, score] of [[bId, pId, scoreB as number], [pId, bId, 1 - (scoreB as number)]] as const) {
          const k = `tz:${t.id}:${id}`;
          const r = await this.state.storage.get<TorneioRec>(k);
          if (!r || r.em > criadoEm) continue; // só conta para quem entrou antes da partida começar
          if (somarPartida(r, op, score, now)) { conta = true; await this.state.storage.put(k, r); }
        }
        return jsonRes({ conta });
      }
      case '/torneio/ver': {
        if (b.id !== undefined && (typeof b.id !== 'string' || !ID_RE.test(b.id))) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        return jsonRes(await this.verTorneios(typeof b.id === 'string' ? b.id : null, agora(this.env)));
      }
      case '/torneio/bau': {
        // marca o baú do último torneio como pego (1 vez); o Worker põe o baú na conta
        if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const t = torneioAnterior(agora(this.env));
        if (!t) return jsonRes({ codigo: 'sem_bau' }, 409);
        const recs = await this.recsTorneio(t.id);
        const r = recs.find((x) => x.id === b.id);
        const pos = r ? posicoes(recs).findIndex((x) => x.id === b.id) + 1 : 0;
        const bau = r && pos ? premioDa(pos, r) : null;
        if (!r || !bau || r.pego) return jsonRes({ codigo: 'sem_bau' }, 409);
        await this.state.storage.put(`tz:${t.id}:${b.id}`, { ...r, pego: true });
        return jsonRes({ ok: true, bau, pos, torneio: t.id });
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
