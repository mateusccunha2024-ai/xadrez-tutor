import { rotaBackupDO } from './backup';
import { CATEGORIAS_PUSH } from '../push';
import type { Env } from '../types';
import { b64urlEncode, safeEqual, sha256Hex } from '../util';
import { agora } from './config';
import { jsonRes, lerJson, type DOState2 } from './do';
import { atualizar, INICIAL } from './glicko';
import { ehDiaria, poolDoRitmo, type DiariaRef, type HistoricoItem, type PoolRating, type Ritmo } from './protocol';
import { socFetch } from '../social/soc';

export interface Bloqueado {
  id: string;
  apelido: string;
}
export interface Marca {
  jogoId: string;
  sinais: string[];
  data: number;
}
export interface ContaRec {
  id: string;
  apelido: string;
  tokenHash: string;
  rating: number;
  rd: number;
  vol: number;
  partidas: number;
  historico: HistoricoItem[];
  bloqueados: Bloqueado[];
  ativo?: { jogoId: string; ate: number };
  /** Atividade na Escola (sinal com TTL) e opção "mostrar para amigos" (ausente = ligada). */
  atividade?: { nivel: number; licao: string; ate: number };
  mostrarAtividade?: boolean;
  /** K3: rating por pool (bullet/blitz/rapida/diaria). Pool ausente = começa do rating antigo (campos rating/rd/vol, que passam a valer como "blitz"). */
  pools?: Partial<Record<PoolRating, { rating: number; rd: number; vol: number; partidas: number }>>;
  /** K3: partidas diárias em andamento (sem limite de 2 h como `ativo`). */
  diarias?: DiariaRef[];
  denuncias: number;
  denunciantes: string[];
  marcas: Marca[];
  criadoEm: number;
  /** Fase J: suspensão pela moderação (ate = null: permanente). */
  suspensao?: { ate: number | null; em: number; motivo?: string };
  /** Fase J: última vez que a conta apareceu (presença online). */
  visto?: number;
  /** Apelido trocado: id do Durable Object que reserva o apelido novo (o id da conta não muda). */
  alias?: string;
  renomeadoEm?: number;
  /** Foto/avatar: 'p:<preset>' ou 'f:<versão>' (a foto fica no storage 'av'). */
  avatar?: string;
  /** Título equipado (id da lista de títulos do app), mostrado aos adversários. */
  titulo?: string;
  /** Tokens FCM (até 3, o mais novo primeiro). */
  push?: { token: string; plataforma: string; em: number }[];
  /** Categorias de push desligadas pela pessoa (Perfil → Notificações). */
  pushOff?: string[];
  /** Login com senha: "sal$hash" (PBKDF2-SHA256). Nunca sai do Durable Object. */
  senha?: string;
  /** E-mail (só a própria pessoa e a administração veem). */
  email?: string;
  /** Tokens extras de outros aparelhos (login com senha), só o hash; até 5. */
  tokens2?: string[];
  /** Administração: 'dono' (entrou com o código) ou 'extra' (escolhido pelo dono, só 1). */
  admin?: 'dono' | 'extra';
  /** Títulos (t:id) e conquistas (m:id) dados pela administração. */
  dados?: string[];
  /** Quando o progresso do app foi guardado na conta. */
  progEm?: number;
}
/** O que sai da conta para o resto do servidor (nunca o hash do token). */
export type ContaInfo = Omit<ContaRec, 'tokenHash' | 'denunciantes' | 'push' | 'senha' | 'email' | 'tokens2'> & { temSenha?: boolean };

const MAX_HISTORICO = 30;
const MAX_BLOQUEADOS = 100;
const ATIVO_MS = 2 * 3600_000;
export const MAX_DIARIAS = 10;

/** Rating de uma conta num pool; sem registro, cai no rating antigo (nada se perde). */
export function ratingDoPool(c: Pick<ContaRec, 'rating' | 'rd' | 'vol' | 'pools'>, pool: PoolRating): { rating: number; rd: number; vol: number } {
  const p = c.pools?.[pool];
  return p ? { rating: p.rating, rd: p.rd, vol: p.vol } : { rating: c.rating, rd: c.rd, vol: c.vol };
}

function publico(c: ContaRec): ContaInfo {
  const { tokenHash: _t, denunciantes: _d, push: _p, senha, email: _e, tokens2: _x, ...resto } = c;
  void _t;
  void _d;
  void _p;
  void _e;
  void _x;
  return { ...resto, temSenha: !!senha };
}

/** PBKDF2-SHA256 (100 mil voltas, o máximo do Workers). Devolve "sal$hash". */
export async function hashSenha(senha: string, sal?: string): Promise<string> {
  const s = sal ?? b64urlEncode(crypto.getRandomValues(new Uint8Array(16)));
  const te = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', te.encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(s), iterations: 100_000 }, k, 256);
  return `${s}$${b64urlEncode(new Uint8Array(bits))}`;
}
async function confereSenha(senha: unknown, guardada: string | undefined): Promise<boolean> {
  if (typeof senha !== 'string' || !guardada) return false;
  return safeEqual(await hashSenha(senha, guardada.split('$')[0]), guardada);
}
export const senhaValida = (s: unknown): s is string => typeof s === 'string' && s.length >= 6 && s.length <= 100;
export const emailValido = (s: unknown): s is string => typeof s === 'string' && s.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const PROG_PEDACO = 100_000;
const PROG_MAX = 1_500_000;

/** Durable Object: uma conta por apelido (id derivado do apelido => unicidade garantida e rating sem corrida). */
export class Conta {
  constructor(private state: DOState2, private env: Env) {}

  private async ler(): Promise<ContaRec | undefined> {
    return this.state.storage.get<ContaRec>('c');
  }
  private async gravar(c: ContaRec) {
    await this.state.storage.put('c', c);
  }

  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const bk = await rotaBackupDO(request, this.state.storage, this.env);
    if (bk) return bk;
    // progresso do app (grande: vai em pedaços, cada valor do storage tem limite de 128 KiB)
    if (path === '/prog/set') {
      const c0 = await this.ler();
      if (!c0) return jsonRes({ codigo: 'conta_inexistente' }, 404);
      const t = await request.text();
      if (t.length > PROG_MAX) return jsonRes({ codigo: 'progresso_grande' }, 413);
      const n = Math.ceil(t.length / PROG_PEDACO);
      for (let i = 0; i < n; i++) await this.state.storage.put(`prog:${i}`, t.slice(i * PROG_PEDACO, (i + 1) * PROG_PEDACO));
      await this.state.storage.put('prog:n', String(n));
      c0.progEm = agora(this.env);
      await this.gravar(c0);
      return jsonRes({ ok: true, em: c0.progEm });
    }
    const b = request.method === 'POST' ? await lerJson(request) : {};
    if (b === null) return jsonRes({ codigo: 'corpo_invalido' }, 400);
    const c = await this.ler();

    // ---- reserva de apelido trocado (este Durable Object não é conta: guarda só {dono}) ----
    if (path === '/reservar' || path === '/liberar' || path === '/alias') {
      const a = await this.state.storage.get<{ dono: string }>('alias');
      if (path === '/alias') return a ? jsonRes({ dono: a.dono }) : jsonRes({ codigo: 'conta_inexistente' }, 404);
      if (typeof b.dono !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
      if (path === '/liberar') {
        if (a?.dono === b.dono) await this.state.storage.delete('alias');
        return jsonRes({ ok: true });
      }
      if (c || (a && a.dono !== b.dono)) return jsonRes({ codigo: 'apelido_em_uso' }, 409);
      await this.state.storage.put('alias', { dono: b.dono });
      return jsonRes({ ok: true });
    }

    if (path === '/criar') {
      if (c || (await this.state.storage.get('alias'))) return jsonRes({ codigo: 'apelido_em_uso' }, 409);
      if (typeof b.id !== 'string' || typeof b.apelido !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
      const segredo = b64urlEncode(crypto.getRandomValues(new Uint8Array(32)));
      const rec: ContaRec = {
        id: b.id,
        apelido: b.apelido,
        tokenHash: await sha256Hex(segredo),
        ...INICIAL,
        partidas: 0,
        historico: [],
        bloqueados: [],
        denuncias: 0,
        denunciantes: [],
        marcas: [],
        criadoEm: agora(this.env),
      };
      await this.gravar(rec);
      return jsonRes({ id: rec.id, token: `${rec.id}.${segredo}`, apelido: rec.apelido, rating: Math.round(rec.rating) }, 201);
    }
    if (!c) return jsonRes({ codigo: 'conta_inexistente' }, 404);

    if (path.startsWith('/soc/')) return socFetch(this.state, path.slice(5), b, c.bloqueados.map((x) => x.id), agora(this.env));
    switch (path) {
      case '/suspender': {
        // moderação: {ate:number|null, motivo?} suspende; {remover:true} tira a suspensão
        if (b.remover === true) delete c.suspensao;
        else c.suspensao = { ate: typeof b.ate === 'number' ? b.ate : null, em: agora(this.env), motivo: typeof b.motivo === 'string' ? b.motivo.slice(0, 200) : undefined };
        await this.gravar(c);
        return jsonRes({ suspensao: c.suspensao ?? null });
      }
      case '/auth': {
        if (typeof b.segredo !== 'string') return jsonRes({ codigo: 'nao_autorizado' }, 401);
        const h = await sha256Hex(b.segredo);
        let okTok = await safeEqual(h, c.tokenHash);
        for (const x of c.tokens2 ?? []) if (!okTok && (await safeEqual(h, x))) okTok = true;
        if (!okTok) return jsonRes({ codigo: 'nao_autorizado' }, 401);
        const t = agora(this.env);
        let mudou = false;
        if (c.ativo && c.ativo.ate < t) {
          delete c.ativo;
          mudou = true;
        }
        if (!c.visto || t - c.visto > 30_000) {
          c.visto = t;
          mudou = true;
        }
        if (mudou) await this.gravar(c);
        return jsonRes(publico(c));
      }
      case '/dados':
        return jsonRes(publico(c));
      case '/senha': {
        // {senha, email, atual?}: cria ou troca a senha (trocar exige a atual); admin: {senha, forcar:true}
        if (!senhaValida(b.senha) || (b.email !== undefined && !emailValido(b.email))) return jsonRes({ codigo: 'senha_invalida' }, 400);
        if (c.senha && b.forcar !== true && !(await confereSenha(b.atual, c.senha))) return jsonRes({ codigo: 'senha_atual' }, 403);
        c.senha = await hashSenha(b.senha);
        if (typeof b.email === 'string') c.email = b.email.trim().toLowerCase();
        await this.gravar(c);
        return jsonRes({ ok: true });
      }
      case '/login': {
        if (!(await confereSenha(b.senha, c.senha))) return jsonRes({ codigo: 'login_invalido' }, 401);
        const segredo = b64urlEncode(crypto.getRandomValues(new Uint8Array(32)));
        c.tokens2 = [await sha256Hex(segredo), ...(c.tokens2 ?? [])].slice(0, 5);
        await this.gravar(c);
        return jsonRes({ id: c.id, token: `${c.id}.${segredo}`, apelido: c.apelido, rating: Math.round(c.rating) });
      }
      case '/prog': {
        const n = Number((await this.state.storage.get<string>('prog:n')) ?? 0);
        if (!n) return jsonRes({ dados: null });
        let t = '';
        for (let i = 0; i < n; i++) t += (await this.state.storage.get<string>(`prog:${i}`)) ?? '';
        return jsonRes({ dados: t, em: c.progEm ?? null });
      }
      case '/admin': {
        if (b.nivel === 'dono' || b.nivel === 'extra') c.admin = b.nivel; else delete c.admin;
        await this.gravar(c);
        return jsonRes({ admin: c.admin ?? null });
      }
      case '/dar': {
        if (typeof b.item !== 'string' || !/^[tm]:[a-z0-9_-]{1,40}$/i.test(b.item)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const l = (c.dados ?? []).filter((x) => x !== b.item);
        c.dados = b.dar === false ? l : [...l, b.item].slice(-300);
        await this.gravar(c);
        return jsonRes({ dados: c.dados });
      }
      case '/email':
        return jsonRes({ email: c.email ?? null });
      case '/renomear': {
        if (typeof b.apelido !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        c.apelido = b.apelido;
        if (typeof b.alias === 'string') c.alias = b.alias; else delete c.alias;
        c.renomeadoEm = agora(this.env);
        await this.gravar(c);
        return jsonRes(publico(c));
      }
      case '/titulo': {
        if (b.id === null) delete c.titulo;
        else if (typeof b.id === 'string' && /^[a-z0-9-]{2,32}$/.test(b.id)) c.titulo = b.id;
        else return jsonRes({ codigo: 'corpo_invalido' }, 400);
        await this.gravar(c);
        return jsonRes({ titulo: c.titulo ?? null });
      }
      case '/avatar': {
        // {preset} | {foto: base64, mime} | {remover:true}
        if (b.remover === true) { delete c.avatar; await this.state.storage.delete('av'); }
        else if (typeof b.preset === 'string') { c.avatar = `p:${b.preset}`; await this.state.storage.delete('av'); }
        else if (typeof b.foto === 'string' && typeof b.mime === 'string') {
          await this.state.storage.put('av', { foto: b.foto, mime: b.mime });
          c.avatar = `f:${agora(this.env).toString(36)}`;
        } else return jsonRes({ codigo: 'corpo_invalido' }, 400);
        await this.gravar(c);
        return jsonRes({ avatar: c.avatar ?? null });
      }
      case '/avatar/foto': {
        const f = await this.state.storage.get<{ foto: string; mime: string }>('av');
        return f ? jsonRes(f) : jsonRes({ codigo: 'midia_inexistente' }, 404);
      }
      case '/push/add': {
        if (typeof b.token !== 'string' || b.token.length < 20 || b.token.length > 4096) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const lista = (c.push ?? []).filter((x) => x.token !== b.token);
        c.push = [{ token: b.token, plataforma: 'android', em: agora(this.env) }, ...lista].slice(0, 3);
        await this.gravar(c);
        return jsonRes({ ok: true, total: c.push.length });
      }
      case '/push/del': {
        c.push = (c.push ?? []).filter((x) => x.token !== b.token);
        await this.gravar(c);
        return jsonRes({ ok: true });
      }
      case '/push/alvo': {
        // quem manda push consulta: tokens, se esta conta bloqueou o remetente e a faixa de idade
        const s = await this.state.storage.get<{ maior13: boolean | null }>('soc');
        return jsonRes({ tokens: (c.push ?? []).map((x) => x.token), bloqueou: c.bloqueados.some((x) => x.id === b.de), maior13: s?.maior13 ?? null, off: c.pushOff ?? [] });
      }
      case '/push/prefs': {
        const off = Array.isArray(b.off) ? [...new Set(b.off.filter((x: unknown) => typeof x === 'string' && (CATEGORIAS_PUSH as string[]).includes(x)))] as string[] : [];
        if (off.length) c.pushOff = off; else delete c.pushOff;
        await this.gravar(c);
        return jsonRes({ off, tokens: (c.push ?? []).length });
      }
      case '/atividade': {
        // {mostrar:boolean} liga/desliga a opção; {nivel, licao, ate} grava o sinal (ignorado com a opção desligada: o servidor não guarda)
        if (typeof b.mostrar === 'boolean') {
          if (b.mostrar) delete c.mostrarAtividade; else { c.mostrarAtividade = false; delete c.atividade; }
          await this.gravar(c);
          return jsonRes({ mostrar: c.mostrarAtividade !== false });
        }
        if (c.mostrarAtividade === false) return jsonRes({ ok: true, guardado: false });
        c.atividade = { nivel: Number(b.nivel), licao: String(b.licao), ate: Number(b.ate) };
        await this.gravar(c);
        return jsonRes({ ok: true, guardado: true });
      }
      case '/ativo': {
        // partida nova começou (`ttl`: diária fica "ativa" só por um instante, para quem espera na fila achar a partida)
        const ttl = typeof b.ttl === 'number' && b.ttl > 0 && b.ttl <= ATIVO_MS ? b.ttl : ATIVO_MS;
        c.ativo = { jogoId: String(b.jogoId), ate: agora(this.env) + ttl };
        await this.gravar(c);
        return jsonRes({ ok: true });
      }
      case '/diaria/set': {
        // {jogoId, adversario, ritmo, cor, vez, prazo, lances}: cria ou atualiza
        if (typeof b.jogoId !== 'string' || !ehDiaria(String(b.ritmo))) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const ref: DiariaRef = {
          jogoId: b.jogoId, adversario: String(b.adversario), ritmo: b.ritmo as Ritmo, cor: b.cor === 'p' ? 'p' : 'b',
          vez: b.vez === 'p' ? 'p' : 'b', prazo: Number(b.prazo) || 0, lances: Number(b.lances) || 0, valendo: b.valendo === true,
        };
        c.diarias = [ref, ...(c.diarias ?? []).filter((x) => x.jogoId !== ref.jogoId)].slice(0, MAX_DIARIAS * 2);
        await this.gravar(c);
        return jsonRes({ ok: true, total: c.diarias.length });
      }
      case '/diaria/del': {
        c.diarias = (c.diarias ?? []).filter((x) => x.jogoId !== b.jogoId);
        await this.gravar(c);
        return jsonRes({ ok: true });
      }
      case '/resultado': {
        const agoraMs = agora(this.env);
        if (c.ativo?.jogoId === b.jogoId) delete c.ativo;
        if (c.diarias?.some((x) => x.jogoId === b.jogoId)) c.diarias = c.diarias.filter((x) => x.jogoId !== b.jogoId);
        const pool = poolDoRitmo(String(b.ritmo));
        let delta = 0;
        // idempotente: a partida pode reenviar o resultado se a primeira resposta se perdeu
        const ja = c.historico.find((h) => h.jogoId === String(b.jogoId));
        if (ja) {
          await this.gravar(c);
          return jsonRes({ rating: Math.round(ratingDoPool(c, pool).rating), delta: ja.delta });
        }
        if (b.abortada !== true) {
          const score = b.score === 1 || b.score === 0.5 || b.score === 0 ? (b.score as number) : 0.5;
          if (b.valendo === true) {
            const atual = ratingDoPool(c, pool);
            const novo = atualizar(atual, [{ rating: Number(b.opRating), rd: Number(b.opRd), score }]);
            c.pools = { ...c.pools, [pool]: { rating: novo.rating, rd: novo.rd, vol: novo.vol, partidas: (c.pools?.[pool]?.partidas ?? 0) + 1 } };
            if (pool === 'blitz') {
              // o rating antigo (campos rating/rd/vol) segue valendo como o de blitz: apps e dados antigos continuam corretos
              c.rating = novo.rating;
              c.rd = novo.rd;
              c.vol = novo.vol;
            }
            delta = Math.round(novo.rating) - Math.round(atual.rating);
          }
          c.partidas++;
          const item: HistoricoItem = {
            jogoId: String(b.jogoId),
            oponente: String(b.oponente),
            cor: b.cor === 'p' ? 'p' : 'b',
            resultado: b.resultado === '1-0' || b.resultado === '0-1' ? b.resultado : '1/2-1/2',
            motivo: String(b.motivo),
            ritmo: b.ritmo as Ritmo,
            valendo: b.valendo === true,
            delta,
            data: agoraMs,
          };
          c.historico = [item, ...c.historico].slice(0, MAX_HISTORICO);
        }
        await this.gravar(c);
        return jsonRes({ rating: Math.round(ratingDoPool(c, pool).rating), delta });
      }
      case '/bloquear': {
        // {id, apelido, bloquear:boolean}
        const id = String(b.id);
        c.bloqueados = c.bloqueados.filter((x) => x.id !== id);
        if (b.bloquear !== false && id !== c.id) {
          if (c.bloqueados.length >= MAX_BLOQUEADOS) return jsonRes({ codigo: 'bloqueios_demais' }, 400);
          c.bloqueados.push({ id, apelido: String(b.apelido) });
        }
        await this.gravar(c);
        return jsonRes({ ok: true, bloqueados: c.bloqueados.map((x) => x.apelido) });
      }
      case '/bloqueou': {
        return jsonRes({ bloqueou: c.bloqueados.some((x) => x.id === b.id) });
      }
      case '/denuncia': {
        // denúncia recebida contra esta conta; cada denunciante conta uma vez
        const de = String(b.de);
        if (!c.denunciantes.includes(de)) {
          c.denunciantes = [...c.denunciantes, de].slice(-50);
          c.denuncias++;
          await this.gravar(c);
        }
        return jsonRes({ denuncias: c.denuncias });
      }
      case '/marca': {
        c.marcas = [{ jogoId: String(b.jogoId), sinais: (b.sinais as string[]) ?? [], data: agora(this.env) }, ...c.marcas].slice(0, 20);
        await this.gravar(c);
        return jsonRes({ marcas: c.marcas.length });
      }
    }
    return jsonRes({ codigo: 'nao_encontrado' }, 404);
  }
}
