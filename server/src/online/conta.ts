import { rotaBackupDO } from './backup';
import { CATEGORIAS_PUSH } from '../push';
import type { Env } from '../types';
import { b64urlEncode, safeEqual, sha256Hex } from '../util';
import { agora } from './config';
import { jsonRes, lerJson, type DOState2 } from './do';
import { atualizar, INICIAL } from './glicko';
import { migrarRating, ratingDoPool } from './migrar-rating';
import { ehDiaria, poolDoRitmo, POOLS, type DiariaRef, type HistoricoItem, type PoolRating, type Ritmo } from './protocol';
import { socFetch } from '../social/soc';
import { darPremio, abrirBauSkin, abrirVariosBaus, comprarBau, moedasGanhas, premiarLiga, bausDe } from '../economia/baus';
import { MAX_PRESENTE, TIPOS_BAU, type TipoBau } from '../economia/skins';
import { botsDoCorpo, vitoriaBot } from '../economia/bots';
import { abrirBau, absorverPendentes, aplicarProgresso, contarPartida, ajustar, comprarItem, creditar, creditarCompra, debitar, estornarCompra, inventarioAjustar, mesclarPermissoes, resgatarMissao, somarXp, visaoMissoes, saldoDe, type EcoCampos, type MissoesDoDia } from '../economia/carteira';
import { EVENTOS_SERVIDOR, PADRAO, TIPOS_EVENTO, diaBR, nivelPorXp, semanaBR, type CurvaNivel } from '../economia/catalogo';
import { comprarOferta, desmancharItem, vinculadosDe } from '../economia/vitrine';
import { forjarItem } from '../economia/forja';
import { conjuntosDe, resgatarMarco } from '../economia/conjuntos';
import { copiasDe, copiasDoCorpo, repararCopias } from '../economia/copias';
import {
  bloquearTrocas, contadoresEnvio, creditarEnvio, debitarEnvio, devolverTroca, disponivelEnvio, ehFrase, envioDoCorpo, estornarEnvio, fecharTroca, itensDoCorpo,
  motivoAmizade, motivoNaoPodeDar, OP_TROCA_RE, receberTroca, reservarTroca, resolverTroca, travadasDe, trocasDoCorpo, trocaveisDe,
} from '../economia/trocas';
import { fichasDe } from '../economia/carteira';
import { devolver, entregar, guardarLance, guardarOferta, mercadoDoCorpo, motivoInelegivel, OP_RE, pagar, receber, receberPedido, reembolsar, reservar, resolver, vendiveisDe, type Perfil } from '../economia/mercado';
import { avatarPublico, melhorRating, PESO_ESCOLA, pontuar, type Categoria, type Entrada, type RankRec } from '../ranking/pontos';
import { rankingStub } from '../ranking/ranking';
import type { SocRec } from '../social/soc';
import { readTextLimited } from '../body';
import { coletarPasse, prepararPasse, visaoPasse, xpDeEvento } from '../economia/passe';

export interface Bloqueado {
  id: string;
  apelido: string;
}
export interface Marca {
  jogoId: string;
  sinais: string[];
  data: number;
}
export interface ContaRec extends EcoCampos {
  id: string;
  apelido: string;
  tokenHash: string;
  rating: number;
  rd: number;
  vol: number;
  /** 1 = já no modelo "um rating por ritmo" (migrar-rating.ts). */
  ratingV?: number;
  /** Cópia do rating único de antes da migração (nada se perde). */
  ratingAntigo?: { rating: number; rd: number; vol: number };
  /** Cópias de segurança feitas pelo "Reiniciar ratings" do ADM (as 3 mais novas), para desfazer. */
  ratingResets?: { lote: string; em: number; rating: number; rd: number; vol: number; pools?: Partial<Record<PoolRating, PoolRec>> }[];
  partidas: number;
  historico: HistoricoItem[];
  bloqueados: Bloqueado[];
  ativo?: { jogoId: string; ate: number };
  /** Atividade na Escola (sinal com TTL) e opção "mostrar para amigos" (ausente = ligada). */
  atividade?: { nivel: number; licao: string; ate: number };
  mostrarAtividade?: boolean;
  /** K3: rating por pool (bullet/blitz/rapida/diaria). Pool ausente = começa do rating antigo (campos rating/rd/vol, que passam a valer como "blitz"). */
  pools?: Partial<Record<PoolRating, PoolRec>>;
  /** K3: partidas diárias em andamento (sem limite de 2 h como `ativo`). */
  diarias?: DiariaRef[];
  denuncias: number;
  denunciantes: string[];
  marcas: Marca[];
  criadoEm: number;
  /** Fase J: suspensão pela moderação (ate = null: permanente). */
  suspensao?: { ate: number | null; em: number; motivo?: string };
  /** Último presente de baús dado pela administração (o app mostra no sino). */
  presente?: { em: number; bau: TipoBau; qtd: number };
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
  /** Títulos (t:id) e conquistas (m:id) dados pela administração. */
  dados?: string[];
  /** Quando o progresso do app foi guardado na conta. */
  progEm?: number;
  /** Rankings: pontos validados pelo servidor (semana + geral). */
  rank?: RankRec;
  /** Rankings: escolha da pessoa. Ausente = aparece só se disse ter 13+ (menor ou sem idade: fica de fora). */
  rankAparecer?: boolean;
  /** Rankings: ocultada pela administração. */
  rankOcultoAdm?: boolean;
  /** Parabéns recebidos de amigos (mais novos primeiro, até 20). */
  parabens?: { de: string; em: number }[];
  /** Lotes de ações em massa do ADM já aplicados (os 20 mais novos): repetir um lote não credita de novo. */
  lotesAdm?: string[];
}
/** Rating de um ritmo. `em`: última partida valendo (o RD sobe com o tempo desde então); `melhor`: maior rating já tido; `serie`: rating depois de cada partida (as últimas). */
export interface PoolRec { rating: number; rd: number; vol: number; partidas: number; em?: number; melhor?: number; serie?: number[] }
export const MAX_SERIE = 60;

/** O que sai da conta para o resto do servidor (nunca o hash do token). */
export type ContaInfo = Omit<ContaRec, 'tokenHash' | 'denunciantes' | 'push' | 'senha' | 'email' | 'tokens2' | 'compras'> & { temSenha?: boolean };

const MAX_HISTORICO = 30;
const MAX_BLOQUEADOS = 100;
const ATIVO_MS = 2 * 3600_000;
export const MAX_DIARIAS = 10;

export { ratingDoPool };

function publico(c: ContaRec): ContaInfo {
  const { tokenHash: _t, denunciantes: _d, push: _p, senha, email: _e, tokens2: _x, compras: _c, ...resto } = c;
  void _t;
  void _d;
  void _p;
  void _e;
  void _x;
  void _c;
  // contas antigas podem ter o campo `admin` (ADM pela conta foi removido: não dá mais poder nenhum)
  delete (resto as { admin?: unknown }).admin;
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
/** Missões do dia que o Worker manda junto (o DO não conhece o catálogo): só id/meta/evento/recompensa. */
function limitesDe(b: Record<string, any>): Record<string, { porChamada: number; porDia: number }> {
  const l = b.limites && typeof b.limites === 'object' ? b.limites : {};
  return Object.fromEntries(Object.entries(l).filter(([, v]: [string, any]) => v && Number.isFinite(v.porDia)).map(([k, v]: [string, any]) => [k, { porChamada: Number(v.porChamada) || 1, porDia: Number(v.porDia) }]));
}
/** O que o app vê do estoque de baús (o registro fica só no servidor). */
function resumoBaus(c: ContaRec, dia: string) {
  const b = c.baus ?? bausDe({});
  const qtd = (t: TipoBau) => (Number.isInteger(b[t]) && b[t] > 0 ? b[t] : 0); // conta antiga: tipo novo ainda sem campo
  return { madeira: qtd('madeira'), prata: qtd('prata'), real: qtd('real'), mestre: qtd('mestre'), semEpico: b.semEpico, vitorias: b.vitorias, gratisHoje: b.dia === dia ? b.gratisDia : 0 };
}

function defsDe(b: Record<string, any>): MissoesDoDia {
  const ler = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, 20).filter((d) => d && typeof d.id === 'string' && Number.isInteger(d.meta) && typeof d.evento === 'string')
    .map((d) => ({ id: String(d.id), texto: String(d.texto ?? ''), meta: Number(d.meta), evento: d.evento, moedas: Number(d.moedas) || 0, xp: Number(d.xp) || 0 }));
  return { diarias: ler(b.diarias), semanais: ler(b.semanais) };
}
const PROG_PEDACO = 100_000;
/** Rotas que podem mudar o que a conta mostra nos rankings (pontos, apelido, avatar, título, opção, suspensão). */
const ROTAS_RANK = new Set(['/resultado', '/eco/progresso', '/eco/resgatar', '/eco/bau', '/renomear', '/titulo', '/avatar', '/avatar/foto', '/suspender', '/marca', '/rank/aparecer', '/rank/adm', '/soc/idade']);
const MARCAS_JANELA_MS = 14 * 24 * 3600_000;

/** A conta aparece nos rankings? (opção da pessoa; padrão: só quem disse ter 13+; nunca suspensa/oculta/com marcas recentes de fair play) */
/** Curva de nível que o Worker manda no corpo (estranha = a padrão). */
function curvaDoCorpo(v: unknown): CurvaNivel {
  const o = v as CurvaNivel | null;
  return o && typeof o === 'object' && Number.isInteger(o.base) && o.base >= 1 && Number.isInteger(o.passo) && o.passo >= 0 ? { base: o.base, passo: o.passo } : PADRAO.nivel;
}

/** Dados da conta que decidem se ela pode usar o mercado. `maior13` vem do Worker (lido do perfil social). */
function perfilMercado(c: ContaRec, b: Record<string, unknown>, now: number): Perfil {
  return {
    suspenso: !!c.suspensao && (c.suspensao.ate === null || c.suspensao.ate > now),
    maior13: typeof b.maior13 === 'boolean' ? b.maior13 : null,
    temEmail: typeof c.email === 'string' && c.email.length > 0,
    nivel: nivelPorXp(c.xp ?? 0, curvaDoCorpo(b.nivel)).nivel,
    criadoEm: c.criadoEm,
    partidas: c.partidas ?? 0,
  };
}

/** Perfil para trocas e envios: a idade vem do perfil social guardado nesta mesma conta. */
const perfilComSoc = (c: ContaRec, soc: SocRec | undefined, b: Record<string, unknown>, now: number): Perfil => perfilMercado(c, { ...b, maior13: soc?.maior13 ?? null }, now);

/** O que o app precisa ver depois de um passo do mercado. */
const posseMercado = (c: ContaRec) => ({ saldo: saldoDe(c), moedasGanhas: moedasGanhas(c), inventario: c.inventario ?? [], vinculados: vinculadosDe(c), copias: copiasDe(c), fichas: fichasDe(c) });

export function apareceNoRanking(c: ContaRec, maior13: boolean | null, now: number): boolean {
  if (c.rankOcultoAdm) return false;
  if (c.suspensao && (c.suspensao.ate === null || c.suspensao.ate > now)) return false;
  if (c.marcas.filter((m) => now - m.data < MARCAS_JANELA_MS).length >= 2) return false;
  void maior13; // todo mundo aparece (decisão do dono do app); a idade só decide se a foto vai junto
  return true;
}
/** Entrada pública do ranking: só apelido, avatar de catálogo e título (nada pessoal). */
export function entradaDe(c: ContaRec, semana: string, comFoto = false): Entrada {
  const r = c.rank && c.rank.semana === semana ? c.rank : { semana, s: {}, g: { ...(c.rank?.g ?? {}) } };
  const jog = melhorRating(c.pools);
  const g = { ...r.g };
  if (jog !== null) g.jogador = jog; else delete g.jogador;
  const av = avatarPublico(c.avatar, comFoto);
  return { id: c.id, apelido: c.apelido, semana, s: { ...r.s }, g, ...(r.dias?.length ? { dias: r.dias.length } : {}), ...(av ? { avatar: av } : {}), ...(c.titulo ? { titulo: c.titulo } : {}) };
}
const PROG_MAX = 1_500_000;

/** Durable Object: uma conta por apelido (id derivado do apelido => unicidade garantida e rating sem corrida). */
export class Conta {
  constructor(private state: DOState2, private env: Env) {}

  private async ler(): Promise<ContaRec | undefined> {
    const c = await this.state.storage.get<ContaRec>('c');
    return c && migrarRating(c); // vai para o disco junto com a próxima gravação da conta
  }
  private async gravar(c: ContaRec) {
    await this.state.storage.put('c', c);
  }

  async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    const res = await this.rotear(request, path);
    if (res.status === 200 && ROTAS_RANK.has(path) && this.env.RANKING) {
      try { await this.publicarRank(); } catch { /* ranking fora do ar não atrapalha a conta */ }
    }
    return res;
  }

  /** Baú da Liga: precisa olhar os pontos antes de a semana nova zerá-los. */
  private premiarSemanaPassada(c: ContaRec) {
    if (!c.rank) return;
    const pontos = Object.values(c.rank.s).reduce((t, x) => t + (x ?? 0), 0);
    premiarLiga(c, c.rank.semana, pontos, semanaBR(agora(this.env)));
  }

  private pontuar(c: ContaRec, cat: Categoria, n: number) {
    const now = agora(this.env);
    this.premiarSemanaPassada(c);
    c.rank = pontuar(c.rank, cat, n, semanaBR(now), diaBR(now));
  }

  /** Atualiza (ou tira) esta conta do Durable Object Ranking. */
  private async publicarRank() {
    const c = await this.ler();
    const st = rankingStub(this.env);
    if (!c || !st) return;
    const now = agora(this.env);
    const soc = await this.state.storage.get<SocRec>('soc');
    if (apareceNoRanking(c, soc?.maior13 ?? null, now)) await st.fetch('https://ranking/upsert', { method: 'POST', body: JSON.stringify(entradaDe(c, semanaBR(now), true)) });
    else await st.fetch('https://ranking/remover', { method: 'POST', body: JSON.stringify({ id: c.id }) });
  }

  private async rotear(request: Request, path: string): Promise<Response> {
    const bk = await rotaBackupDO(request, this.state.storage, this.env);
    if (bk) return bk;
    // progresso do app (grande: vai em pedaços, cada valor do storage tem limite de 128 KiB)
    if (path === '/prog/set') {
      const t = await readTextLimited(request, PROG_MAX); // limite aplicado em streaming antes de ler/gravar a conta
      if (t === null) return jsonRes({ codigo: 'progresso_grande' }, 413);
      const c0 = await this.ler();
      if (!c0) return jsonRes({ codigo: 'conta_inexistente' }, 404);
      // ?base=<em>: o aparelho só substitui o progresso que ele conhece; se outro aparelho guardou um mais novo, recusa
      const base = new URL(request.url).searchParams.get('base');
      if (base !== null && c0.progEm !== undefined && c0.progEm > Number(base)) return jsonRes({ codigo: 'progresso_desatualizado', em: c0.progEm }, 409);
      const n = Math.ceil(t.length / PROG_PEDACO);
      const antes = Number((await this.state.storage.get<string>('prog:n')) ?? 0);
      // só grava os pedaços que mudaram (ler custa bem menos que escrever; o salvamento automático manda a foto inteira)
      for (let i = 0; i < n; i++) {
        const p = t.slice(i * PROG_PEDACO, (i + 1) * PROG_PEDACO);
        if (i >= antes || (await this.state.storage.get<string>(`prog:${i}`)) !== p) await this.state.storage.put(`prog:${i}`, p);
      }
      if (antes !== n) await this.state.storage.put('prog:n', String(n));
      // progresso novo menor: apaga os pedaços que sobraram do antigo
      for (let i = n; i < antes; i++) await this.state.storage.delete(`prog:${i}`);
      const c1 = (await this.ler()) ?? c0;
      c1.progEm = agora(this.env);
      await this.gravar(c1);
      return jsonRes({ ok: true, em: c1.progEm });
    }
    // /avatar recebe a foto em base64 (a rota já limitou a 150 KB de imagem); o resto fica no limite pequeno
    const b = request.method === 'POST' ? await lerJson(request, path === '/avatar' ? 256_000 : 8192) : {};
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
        ratingV: 1,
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
      case '/excluir':
        await this.state.storage.deleteAll();
        return jsonRes({ ok: true });
      case '/rating/reiniciar': {
        // ADM: todos os ritmos voltam a 100 (RD 350). Guarda cópia antes; o mesmo `lote` não repete.
        const lote = String(b.lote ?? '');
        if (!/^[\w-]{8,40}$/.test(lote)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        if (c.ratingResets?.some((x) => x.lote === lote)) return jsonRes({ repetido: true });
        c.ratingResets = [{ lote, em: agora(this.env), rating: c.rating, rd: c.rd, vol: c.vol, pools: c.pools }, ...(c.ratingResets ?? [])].slice(0, 3);
        c.pools = Object.fromEntries(POOLS.map((p) => [p, { ...INICIAL, partidas: 0 }]));
        c.rating = INICIAL.rating;
        c.rd = INICIAL.rd;
        c.vol = INICIAL.vol;
        await this.gravar(c);
        return jsonRes({ ok: true });
      }
      case '/rating/desfazer': {
        const lote = String(b.lote ?? '');
        const k = c.ratingResets?.find((x) => x.lote === lote);
        if (!k) return jsonRes({ semCopia: true });
        c.pools = k.pools;
        c.rating = k.rating;
        c.rd = k.rd;
        c.vol = k.vol;
        c.ratingResets = c.ratingResets!.filter((x) => x !== k);
        await this.gravar(c);
        return jsonRes({ ok: true });
      }
      case '/eco/torneio/bau': {
        // baú do torneio relâmpago (o Ranking já marcou como pego): entra no estoque, fora do limite diário
        const tipo = b.bau as TipoBau;
        if (!TIPOS_BAU.includes(tipo)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        darPremio(c, tipo);
        await this.gravar(c);
        return jsonRes({ baus: resumoBaus(c, '') });
      }
      case '/eco/baus/dar': {
        // ADM: baús pendentes, fora do limite diário
        const tipo = b.bau as TipoBau;
        const qtd = b.qtd as number;
        if (!TIPOS_BAU.includes(tipo) || !Number.isInteger(qtd) || qtd < 1 || qtd > MAX_PRESENTE) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        for (let i = 0; i < qtd; i++) darPremio(c, tipo);
        c.presente = { em: agora(this.env), bau: tipo, qtd };
        await this.gravar(c);
        return jsonRes({ baus: resumoBaus(c, '') });
      }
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
        // os awaits acima não são de storage: reler antes de gravar, senão uma escrita feita nesse meio tempo se perderia
        const f = (await this.ler()) ?? c;
        const t = agora(this.env);
        let mudou = false;
        if (f.ativo && f.ativo.ate < t) {
          delete f.ativo;
          mudou = true;
        }
        if (!f.visto || t - f.visto > 30_000) {
          f.visto = t;
          mudou = true;
        }
        if (mudou) await this.gravar(f);
        // `soc: true` (rotas sociais): devolve junto a parte social, poupando uma 2ª chamada a este mesmo objeto
        if (b.soc === true) return jsonRes({ ...publico(f), __soc: (await this.state.storage.get<SocRec>('soc')) ?? null });
        return jsonRes(publico(f));
      }
      case '/dados':
        return jsonRes(publico(c));
      // ---- economia (Fase M): cada operação lê, muda e grava sem `await` no meio => atômica ----
      case '/eco/carteira': {
        const defs = defsDe(b);
        const antes = JSON.stringify(c);
        repararCopias(c);
        const m = absorverPendentes(c, defs, limitesDe(b), String(b.dia), String(b.semana));
        this.premiarSemanaPassada(c);
        const curva = curvaDoCorpo(b.nivel);
        prepararPasse(c, agora(this.env), curva, copiasDoCorpo(b.copias)); // virou a semana: entrega o que ficou da trilha
        if (JSON.stringify(c) !== antes) await this.gravar(c); // só consultar a carteira (o comum) não grava nada
        return jsonRes({ passe: visaoPasse(c, agora(this.env), curva), moedas: saldoDe(c), inventario: c.inventario ?? [], vinculados: vinculadosDe(c), copias: copiasDe(c), xp: c.xp ?? 0, permissoes: c.permissoes ?? {}, historicoMoedas: c.historicoMoedas ?? [], missoes: visaoMissoes(m, defs), bauAberto: c.bauDia === String(b.dia), baus: resumoBaus(c, String(b.dia)), moedasGanhas: moedasGanhas(c), conjuntos: conjuntosDe(c) });
      }
      case '/eco/ajustar': {
        // {delta, motivo}: crédito/débito (o débito nunca deixa o saldo negativo)
        if (typeof b.delta !== 'number' || typeof b.motivo !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        // `lote` (ações em massa): conferido e gravado junto com o crédito, no mesmo passo do objeto (atômico)
        const lote = typeof b.lote === 'string' ? b.lote.slice(0, 40) : null;
        if (lote && c.lotesAdm?.includes(lote)) return jsonRes({ saldo: saldoDe(c), repetido: true });
        const r = ajustar(c, b.delta, b.motivo, agora(this.env));
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        if (lote) c.lotesAdm = [lote, ...(c.lotesAdm ?? [])].slice(0, 20);
        await this.gravar(c);
        return jsonRes({ saldo: r.saldo, moedasGanhas: moedasGanhas(c) });
      }
      case '/eco/creditar':
      case '/eco/debitar': {
        if (typeof b.n !== 'number' || typeof b.motivo !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = (path === '/eco/creditar' ? creditar : debitar)(c, b.n, b.motivo, agora(this.env));
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        await this.gravar(c);
        return jsonRes({ saldo: r.saldo, moedasGanhas: moedasGanhas(c) });
      }
      case '/eco/comprar': {
        if (typeof b.itemId !== 'string' || typeof b.preco !== 'number' || !Number.isInteger(b.preco) || b.preco < 0) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = comprarItem(c, b.itemId, b.preco, agora(this.env));
        if (!r.ok) return jsonRes({ codigo: r.codigo, saldo: saldoDe(c) }, r.status);
        if (!r.jaTinha) await this.gravar(c);
        return jsonRes({ saldo: r.saldo, moedasGanhas: moedasGanhas(c), jaTinha: r.jaTinha, inventario: c.inventario ?? [] });
      }
      case '/eco/inventario': {
        if (typeof b.itemId !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(b.itemId)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const inv = inventarioAjustar(c, b.itemId, b.dar !== false);
        await this.gravar(c);
        return jsonRes({ inventario: inv, vinculados: vinculadosDe(c), copias: copiasDe(c) });
      }
      case '/eco/permissoes': {
        const p = mesclarPermissoes(c.permissoes, b.permissoes);
        if (!p) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        if (Object.keys(p).length) c.permissoes = p; else delete c.permissoes;
        await this.gravar(c);
        return jsonRes({ permissoes: c.permissoes ?? {} });
      }
      case '/eco/xp': {
        if (typeof b.n !== 'number') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = somarXp(c, b.n);
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        // XP dado pelo ADM não paga baús de nível depois: marca os níveis como já premiados
        c.nivelPremiado = Math.max(Number.isInteger(c.nivelPremiado) ? c.nivelPremiado! : 0, nivelPorXp(c.xp ?? 0, curvaDoCorpo(b.nivel)).nivel);
        await this.gravar(c);
        return jsonRes({ xp: r.xp });
      }
      case '/eco/progresso': {
        const tipo = String(b.tipo);
        const lim = b.limite as { porChamada?: unknown; porDia?: unknown } | undefined;
        if (!(TIPOS_EVENTO as readonly string[]).includes(tipo) || typeof b.n !== 'number' || typeof lim?.porChamada !== 'number' || typeof lim?.porDia !== 'number') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        // partida/vitória só o servidor conta (fim de partida online): o app não declara
        if ((EVENTOS_SERVIDOR as readonly string[]).includes(tipo)) return jsonRes({ codigo: 'tipo_somente_servidor' }, 400);
        const defs = defsDe(b);
        absorverPendentes(c, defs, limitesDe(b), String(b.dia), String(b.semana));
        const r = aplicarProgresso(c, tipo as (typeof TIPOS_EVENTO)[number], b.n, defs, { porChamada: lim.porChamada, porDia: lim.porDia, intervaloSeg: typeof (lim as any).intervaloSeg === 'number' ? (lim as any).intervaloSeg : 0 }, String(b.dia), String(b.semana), agora(this.env));
        if (!r.ok) { await this.gravar(c); return jsonRes({ codigo: r.codigo }, r.status); }
        let ganhouXp = 0;
        let bausNivel: unknown[] = [];
        if (r.aplicado > 0 && (tipo === 'bot' || tipo === 'botv')) {
          const x = xpDeEvento(c, tipo, r.aplicado, agora(this.env), curvaDoCorpo(b.nivel)); // partida contra bot rende XP (teto diário)
          ganhouXp = x.xp;
          bausNivel = x.bausNivel;
        }
        if (r.aplicado > 0) {
          if (PESO_ESCOLA[tipo]) this.pontuar(c, 'escola', r.aplicado * PESO_ESCOLA[tipo]);
          else if (tipo === 'bot') this.pontuar(c, 'partidas', r.aplicado);
          else if (tipo === 'botv') this.pontuar(c, 'bots', r.aplicado);
        }
        await this.gravar(c);
        return jsonRes({ aplicado: r.aplicado, limiteDia: r.limiteDia, missoes: visaoMissoes(c.missoes!, defs), xp: c.xp ?? 0, ganhouXp, bausNivel });
      }
      case '/eco/resgatar': {
        if (typeof b.missaoId !== 'string' || typeof b.mult !== 'number') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const defs = defsDe(b);
        absorverPendentes(c, defs, limitesDe(b), String(b.dia), String(b.semana));
        const r = resgatarMissao(c, b.missaoId, defs, b.mult, String(b.dia), String(b.semana), agora(this.env), typeof b.teto === 'number' ? b.teto : Infinity, curvaDoCorpo(b.nivel));
        if (!r.ok) { await this.gravar(c); return jsonRes({ codigo: r.codigo }, r.status); }
        if (r.moedas > 0) this.pontuar(c, 'moedas', r.moedas); // moedas GANHAS (compras e ADM não contam)
        await this.gravar(c);
        return jsonRes({ limitadoPeloTeto: r.limitado, ganhou: { moedas: r.moedas, xp: r.xp }, saldo: r.saldo, moedasGanhas: moedasGanhas(c), xp: r.xpTotal, bausNivel: r.bausNivel, missoes: visaoMissoes(c.missoes!, defs) });
      }
      case '/eco/bau': {
        // {dia, moedas, xp}: sorteio feito no Worker; aqui só a trava de 1/dia + crédito, sem await entre ler e gravar
        if (typeof b.dia !== 'string' || typeof b.moedas !== 'number' || typeof b.xp !== 'number') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = abrirBau(c, b.dia, b.moedas, b.xp, agora(this.env), curvaDoCorpo(b.nivel));
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        if (b.moedas > 0) this.pontuar(c, 'moedas', Math.round(b.moedas));
        await this.gravar(c);
        return jsonRes({ saldo: r.saldo, moedasGanhas: moedasGanhas(c), xp: r.xpTotal, bausNivel: r.bausNivel });
      }
      case '/eco/passe/coletar': {
        // {degrau (0 = todos), copias, nivel, dia}: entrega o que a trilha da semana já alcançou, sem await no meio
        if (typeof b.degrau !== 'number') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = coletarPasse(c, b.degrau, agora(this.env), copiasDoCorpo(b.copias));
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        const gold = r.entregas.reduce((t, e) => t + (e.premio.tipo === 'gold' ? e.premio.qtd : 0) + (e.moedas ?? 0), 0);
        if (gold > 0) this.pontuar(c, 'moedas', gold);
        await this.gravar(c);
        return jsonRes({ entregas: r.entregas, passe: visaoPasse(c, agora(this.env), curvaDoCorpo(b.nivel)), saldo: saldoDe(c), moedasGanhas: moedasGanhas(c), baus: resumoBaus(c, String(b.dia)), inventario: c.inventario ?? [], copias: copiasDe(c), fichas: fichasDe(c) });
      }
      case '/eco/baus/comprar':
      case '/eco/baus/abrir': {
        // {bau, dia}: sorteado e gravado aqui, sem await no meio; o app só mostra o resultado
        const tipo = b.bau as TipoBau;
        if (!TIPOS_BAU.includes(tipo)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4_294_967_296;
        // qtd (abrir 3, 10 ou todos): todos sorteados aqui de uma vez; a resposta traz a lista e, como antes, o primeiro
        const varios = path === '/eco/baus/abrir' && b.qtd !== undefined ? abrirVariosBaus(c, tipo, b.qtd, rnd, agora(this.env), copiasDoCorpo(b.copias)) : null;
        const r = varios
          ? (varios.ok ? { ok: true as const, aberturas: varios.aberturas, ...varios.aberturas[0] } : varios)
          : path === '/eco/baus/abrir' ? abrirBauSkin(c, tipo, rnd, agora(this.env), copiasDoCorpo(b.copias)) : comprarBau(c, tipo, agora(this.env));
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        await this.gravar(c);
        return jsonRes({ ...r, saldo: saldoDe(c), moedasGanhas: moedasGanhas(c), baus: resumoBaus(c, String(b.dia)), inventario: c.inventario ?? [], copias: copiasDe(c) });
      }
      case '/eco/bots/vitoria': {
        // {rating, dia, bots}: o app diz quem venceu; o servidor limita (teto do dia, intervalo, 1 baú por faixa)
        const r = vitoriaBot(c, b.rating, botsDoCorpo(b.bots), String(b.dia), agora(this.env));
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        await this.gravar(c);
        return jsonRes({ ...r, saldo: saldoDe(c), moedasGanhas: moedasGanhas(c), baus: resumoBaus(c, String(b.dia)) });
      }
      case '/eco/vitrine/comprar': {
        // {itemId, preco, presente}: a oferta vem do Worker (calculada pela rodada atual); débito e entrega sem await no meio
        if (typeof b.itemId !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(b.itemId) || typeof b.preco !== 'number' || typeof b.presente !== 'boolean') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = comprarOferta(c, { itemId: b.itemId, preco: b.preco, presente: b.presente }, agora(this.env));
        if (!r.ok) return jsonRes({ codigo: r.codigo, saldo: saldoDe(c) }, r.status);
        await this.gravar(c);
        return jsonRes({ saldo: r.saldo, preso: r.preso, moedasGanhas: moedasGanhas(c), inventario: c.inventario ?? [], vinculados: vinculadosDe(c), copias: copiasDe(c) });
      }
      case '/eco/desmanchar': {
        if (typeof b.itemId !== 'string' || (b.qtd !== undefined && (typeof b.qtd !== 'number' || !Number.isInteger(b.qtd)))) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = desmancharItem(c, b.itemId, agora(this.env), b.qtd ?? 1);
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        await this.gravar(c);
        return jsonRes({ saldo: r.saldo, moedas: r.moedas, qtd: r.qtd, moedasGanhas: r.moedasGanhas, inventario: c.inventario ?? [], vinculados: vinculadosDe(c), copias: copiasDe(c) });
      }
      case '/eco/conjunto': {
        // {col, marco}: prêmio de um marco da coleção (Gold e, no último, a moldura exclusiva), uma vez só e na ordem
        if (typeof b.col !== 'string' || typeof b.marco !== 'number') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = resgatarMarco(c, b.col, b.marco, agora(this.env));
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        await this.gravar(c);
        return jsonRes({ gold: r.gold, item: r.item, saldo: r.saldo, moedasGanhas: moedasGanhas(c), conjuntos: r.conjuntos, inventario: c.inventario ?? [], vinculados: vinculadosDe(c), copias: copiasDe(c) });
      }
      case '/eco/forjar': {
        // {itemId}: 3 cópias livres viram 1 item da raridade de cima, sorteado e gravado aqui sem await no meio
        if (typeof b.itemId !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4_294_967_296;
        const r = forjarItem(c, b.itemId, rnd, agora(this.env));
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        await this.gravar(c);
        return jsonRes({ de: r.de, item: r.item, raridade: r.raridade, novo: r.novo, inventario: c.inventario ?? [], vinculados: vinculadosDe(c), copias: copiasDe(c) });
      }
      case '/eco/mercado/estado': {
        // {mercado, maior13, nivel, dia}: quem pode usar, quantas compras hoje e o que dá para anunciar agora
        const def = mercadoDoCorpo(b.mercado);
        const now = agora(this.env);
        const m = c.mercado;
        const vendiveis = Object.fromEntries((c.inventario ?? []).map((id) => [id, vendiveisDe(c, id, now)]).filter(([, n]) => (n as number) > 0));
        return jsonRes({ motivo: motivoInelegivel(perfilMercado(c, b, now), def, now), comprasHoje: m?.dia === String(b.dia) ? (m.compras ?? 0) : 0, vendiveis, ...posseMercado(c) });
      }
      case '/eco/mercado/reservar':
      case '/eco/mercado/pagar':
      case '/eco/mercado/guardar':
      case '/eco/mercado/lance':
      case '/eco/mercado/entregar': {
        // passos de anunciar e comprar: só quem pode usar o mercado; id do passo deixa repetir sem cobrar duas vezes
        if (typeof b.op !== 'string' || !OP_RE.test(b.op) || typeof b.itemId !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const def = mercadoDoCorpo(b.mercado);
        const now = agora(this.env);
        const ja = c.mercado?.ops?.some((o) => o.id === b.op);
        const motivo = ja ? null : motivoInelegivel(perfilMercado(c, b, now), def, now);
        if (motivo) return jsonRes({ codigo: motivo }, 403);
        const r = path === '/eco/mercado/reservar' ? reservar(c, b.op, b.itemId, def.taxaAnuncio, now)
          : path === '/eco/mercado/guardar' ? guardarOferta(c, b.op, b.itemId, b.preco as number, def.taxaAnuncio, { comprasDia: def.comprasDia, maxPorItem: copiasDoCorpo(b.copias).maxPorItem, dia: String(b.dia) }, now)
          : path === '/eco/mercado/entregar' ? entregar(c, b.op, b.itemId, b.valor as number, now)
          : path === '/eco/mercado/lance' ? guardarLance(c, b.op, b.itemId, b.valor as number, { maxPorItem: copiasDoCorpo(b.copias).maxPorItem }, now)
          : pagar(c, b.op, b.itemId, b.preco as number, { comprasDia: def.comprasDia, esperaH: def.esperaH, maxPorItem: copiasDoCorpo(b.copias).maxPorItem, dia: String(b.dia) }, now);
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        if (!r.repetida) await this.gravar(c);
        return jsonRes({ repetida: r.repetida, ...posseMercado(c) });
      }
      case '/eco/mercado/receber':
      case '/eco/mercado/devolver':
      case '/eco/mercado/coletar':
      case '/eco/mercado/reembolsar': {
        // pagamento do vendedor e devolução do item: só o DO do mercado chama, sem checar quem pode usar (é dinheiro/item dele)
        if (typeof b.op !== 'string' || !OP_RE.test(b.op) || typeof b.itemId !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const now = agora(this.env);
        const r = path === '/eco/mercado/receber' ? receber(c, b.op, b.valor as number, b.itemId, now)
          : path === '/eco/mercado/coletar' ? receberPedido(c, b.op, b.itemId, b.esperaH as number, now)
          : path === '/eco/mercado/reembolsar' ? reembolsar(c, b.op, b.valor as number, b.itemId, now)
          : devolver(c, b.op, b.itemId, now);
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        if (!r.repetida) await this.gravar(c);
        return jsonRes({ repetida: r.repetida, ...posseMercado(c) });
      }
      case '/eco/mercado/resolver': {
        if (typeof b.op !== 'string' || !OP_RE.test(b.op)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const t = resolver(c, b.op, agora(this.env));
        if (t === 'x') await this.gravar(c);
        return jsonRes({ estado: t });
      }
      case '/eco/troca/estado':
      case '/eco/troca/pode': {
        // {trocas, nivel, outro?, itens?}: quem pode trocar, fichas e o que dá para trocar; "pode" confere também a amizade e os itens
        const def = trocasDoCorpo(b.trocas);
        const now = agora(this.env);
        const soc = await this.state.storage.get<SocRec>('soc');
        let motivo = c.trocas?.bloqueado ? 'trocas_bloqueadas' : motivoInelegivel(perfilComSoc(c, soc, b, now), def, now, 'trocas_fechadas');
        if (!motivo && typeof b.outro === 'string') motivo = motivoAmizade(soc?.amigos, b.outro, def.amizadeDias, now);
        if (path === '/eco/troca/pode') {
          const itens = b.itens === undefined ? [] : itensDoCorpo(b.itens, def.maxItens);
          if (!itens) return jsonRes({ codigo: 'corpo_invalido' }, 400);
          if (!motivo && fichasDe(c) < 1) motivo = 'sem_fichas';
          if (!motivo && itens.length) motivo = motivoNaoPodeDar(c, itens, now);
          return jsonRes({ motivo, trocaveis: trocaveisDe(c, now) });
        }
        return jsonRes({ motivo, trocaveis: trocaveisDe(c, now), ...posseMercado(c) });
      }
      case '/eco/troca/reservar':
      case '/eco/troca/fechar': {
        // passos de quem propõe (entrega e ficha) e de quem aceita (troca tudo de uma vez): conferem quem pode e a amizade
        if (typeof b.op !== 'string' || !OP_TROCA_RE.test(b.op) || typeof b.outro !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const def = trocasDoCorpo(b.trocas);
        const now = agora(this.env);
        const ja = c.trocas?.ops?.some((o) => o.id === b.op);
        if (!ja) {
          const soc = await this.state.storage.get<SocRec>('soc');
          const motivo = motivoInelegivel(perfilComSoc(c, soc, b, now), def, now, 'trocas_fechadas') ?? motivoAmizade(soc?.amigos, b.outro, def.amizadeDias, now);
          if (motivo) return jsonRes({ codigo: motivo }, 403);
        }
        let r;
        if (path === '/eco/troca/reservar') {
          const itens = itensDoCorpo(b.itens, def.maxItens);
          if (!itens) return jsonRes({ codigo: 'corpo_invalido' }, 400);
          r = reservarTroca(c, b.op, itens, now);
        } else {
          const dar = itensDoCorpo(b.dar, def.maxItens);
          const receber = itensDoCorpo(b.receber, def.maxItens);
          if (!dar || !receber) return jsonRes({ codigo: 'corpo_invalido' }, 400);
          r = fecharTroca(c, b.op, dar, receber, { maxPorItem: copiasDoCorpo(b.copias).maxPorItem, esperaH: def.esperaH }, now);
        }
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        if (!r.repetida) await this.gravar(c);
        return jsonRes({ repetida: r.repetida, ...posseMercado(c) });
      }
      case '/eco/troca/receber':
      case '/eco/troca/devolver': {
        // só o DO das trocas chama: a outra parte já entregou (ou a troca não saiu), então não confere quem pode
        if (typeof b.op !== 'string' || !OP_TROCA_RE.test(b.op)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const itens = itensDoCorpo(b.itens, 10);
        if (!itens) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const now = agora(this.env);
        const esperaH = typeof b.esperaH === 'number' && Number.isInteger(b.esperaH) && b.esperaH >= 0 && b.esperaH <= 720 ? b.esperaH : 0;
        const r = path === '/eco/troca/receber' ? receberTroca(c, b.op, itens, esperaH, now) : devolverTroca(c, b.op, itens, now);
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        if (!r.repetida) await this.gravar(c);
        return jsonRes({ repetida: r.repetida, moedas: r.moedas, ...posseMercado(c) });
      }
      case '/eco/troca/resolver': {
        if (typeof b.op !== 'string' || !OP_TROCA_RE.test(b.op)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const t = resolverTroca(c, b.op, agora(this.env));
        if (t === 'x') await this.gravar(c);
        return jsonRes({ estado: t });
      }
      case '/eco/trocas/bloquear': {
        // ADM: {bloquear}: sem trocas nem envio de moedas (fraude)
        if (typeof b.bloquear !== 'boolean') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        bloquearTrocas(c, b.bloquear);
        await this.gravar(c);
        return jsonRes({ bloqueado: b.bloquear });
      }
      case '/eco/envio/estado': {
        // {envio, nivel, dia, semana}: quem pode enviar, quanto dá para enviar agora e quanto já foi hoje/na semana
        const def = envioDoCorpo(b.envio);
        const now = agora(this.env);
        const soc = await this.state.storage.get<SocRec>('soc');
        const motivo = c.trocas?.bloqueado ? 'envio_bloqueado' : motivoInelegivel(perfilComSoc(c, soc, b, now), def, now, 'envio_fechado');
        return jsonRes({
          motivo, disponivel: disponivelEnvio(c, now), travadas: travadasDe(c, now), ...contadoresEnvio(c, String(b.dia), String(b.semana)),
          saldo: saldoDe(c), moedasGanhas: moedasGanhas(c),
        });
      }
      case '/eco/envio/debitar':
      case '/eco/envio/creditar':
      case '/eco/envio/estornar': {
        if (typeof b.op !== 'string' || !OP_TROCA_RE.test(b.op)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const def = envioDoCorpo(b.envio);
        const now = agora(this.env);
        const dia = String(b.dia ?? '');
        const semana = String(b.semana ?? '');
        const nome = (v: unknown) => String(v ?? '').replace(/[^\p{L}\p{N}_.-]/gu, '').slice(0, 40) || '?';
        const ja = c.trocas?.ops?.some((o) => o.id === b.op);
        let r;
        if (path === '/eco/envio/debitar') {
          if (!ja) {
            const soc = await this.state.storage.get<SocRec>('soc');
            const motivo = motivoInelegivel(perfilComSoc(c, soc, b, now), def, now, 'envio_fechado');
            if (motivo) return jsonRes({ codigo: motivo }, 403);
          }
          r = debitarEnvio(c, b.op, b.valor as number, def, { dia, semana, para: nome(b.para) }, now);
        } else if (path === '/eco/envio/creditar') {
          if (!ehFrase(b.msg)) return jsonRes({ codigo: 'corpo_invalido' }, 400);
          if (!ja) {
            // quem recebe também precisa poder usar (nunca menor de 13); o motivo não volta para quem envia
            const soc = await this.state.storage.get<SocRec>('soc');
            if (motivoInelegivel(perfilComSoc(c, soc, b, now), def, now, 'envio_fechado')) return jsonRes({ codigo: 'destino_indisponivel' }, 403);
          }
          r = creditarEnvio(c, b.op, b.liquido as number, def, { dia, de: nome(b.de), msg: b.msg }, now);
        } else {
          r = estornarEnvio(c, b.op, b.valor as number, { dia, semana, para: nome(b.para) }, now);
        }
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        if (!r.repetida) await this.gravar(c);
        return jsonRes({ repetida: r.repetida, saldo: saldoDe(c), moedasGanhas: moedasGanhas(c), disponivel: disponivelEnvio(c, now) });
      }
      case '/eco/bau/estado':
        return jsonRes({ aberto: c.bauDia === String(b.dia) });
      case '/eco/compra-moedas': {
        if (typeof b.hash !== 'string' || !/^[a-f0-9]{32}$/.test(b.hash) || typeof b.qtd !== 'number' || typeof b.productId !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = creditarCompra(c, b.hash, b.qtd, b.productId, agora(this.env));
        if (!r.ok) return jsonRes({ codigo: r.codigo }, r.status);
        if (r.creditado) await this.gravar(c);
        return jsonRes({ creditado: r.creditado, saldo: r.saldo, moedasGanhas: moedasGanhas(c) });
      }
      case '/eco/estorno': {
        if (typeof b.hash !== 'string' || typeof b.qtd !== 'number') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        const r = estornarCompra(c, b.hash, b.qtd, agora(this.env));
        if (r.estornado) await this.gravar(c);
        return jsonRes(r);
      }
      case '/eco/compra-moedas/tem':
        return jsonRes({ tem: typeof b.hash === 'string' && (c.compras ?? []).includes(b.hash) });
      case '/senha': {
        // {senha, email, atual?}: cria ou troca a senha (trocar exige a atual); admin: {senha, forcar:true}
        if (!senhaValida(b.senha) || (b.email !== undefined && !emailValido(b.email))) return jsonRes({ codigo: 'senha_invalida' }, 400);
        if (c.senha && b.forcar !== true && !(await confereSenha(b.atual, c.senha))) return jsonRes({ codigo: 'senha_atual' }, 403);
        const novaSenha = await hashSenha(b.senha);
        // `segredo` = sessão de quem trocou: ela fica; as dos outros aparelhos (tokenHash e tokens2) deixam de valer
        const manter = typeof b.segredo === 'string' ? await sha256Hex(b.segredo) : null;
        const f = (await this.ler()) ?? c; // reler depois dos awaits de hash
        f.senha = novaSenha;
        if (manter) {
          f.tokenHash = manter;
          delete f.tokens2;
        }
        if (typeof b.email === 'string') f.email = b.email.trim().toLowerCase();
        await this.gravar(f);
        return jsonRes({ ok: true });
      }
      case '/senha/recuperar': {
        // Recuperação já validada pelo Worker com código enviado ao e-mail cadastrado.
        if (!senhaValida(b.senha) || !emailValido(b.email) || c.email !== b.email.trim().toLowerCase()) return jsonRes({ codigo: 'recuperacao_invalida' }, 403);
        const novaSenha = await hashSenha(b.senha);
        const f = (await this.ler()) ?? c;
        if (f.email !== b.email.trim().toLowerCase()) return jsonRes({ codigo: 'recuperacao_invalida' }, 403);
        const segredo = b64urlEncode(crypto.getRandomValues(new Uint8Array(32)));
        f.senha = novaSenha;
        f.tokenHash = await sha256Hex(segredo);
        delete f.tokens2; // invalida todos os aparelhos; a pessoa entra novamente com a nova senha
        await this.gravar(f);
        return jsonRes({ ok: true });
      }
      case '/login': {
        if (!(await confereSenha(b.senha, c.senha))) return jsonRes({ codigo: 'login_invalido' }, 401);
        const segredo = b64urlEncode(crypto.getRandomValues(new Uint8Array(32)));
        const hs = await sha256Hex(segredo);
        const f = (await this.ler()) ?? c;
        f.tokens2 = [hs, ...(f.tokens2 ?? [])].slice(0, 5);
        await this.gravar(f);
        return jsonRes({ id: c.id, token: `${c.id}.${segredo}`, apelido: c.apelido, rating: Math.round(c.rating) });
      }
      case '/prog': {
        const n = Number((await this.state.storage.get<string>('prog:n')) ?? 0);
        if (!n) return jsonRes({ dados: null });
        let t = '';
        for (let i = 0; i < n; i++) t += (await this.state.storage.get<string>(`prog:${i}`)) ?? '';
        return jsonRes({ dados: t, em: c.progEm ?? null });
      }
      case '/prog/del': {
        // ADM: apaga o progresso da Escola guardado na conta
        const n = Number((await this.state.storage.get<string>('prog:n')) ?? 0);
        for (let i = 0; i < n; i++) await this.state.storage.delete(`prog:${i}`);
        await this.state.storage.delete('prog:n');
        delete c.progEm;
        await this.gravar(c);
        return jsonRes({ ok: true });
      }
      case '/email/set': {
        if (!emailValido(b.email)) return jsonRes({ codigo: 'senha_invalida' }, 400);
        c.email = b.email.trim().toLowerCase();
        await this.gravar(c);
        return jsonRes({ ok: true });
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
            const atual = ratingDoPool(c, pool, agoraMs);
            const opRd = Number(b.opRd);
            const novo = atualizar(atual, [{ rating: Number(b.opRating), rd: opRd > 0 ? opRd : 350, score }]);
            const ant = c.pools?.[pool];
            const serie = [...(ant?.serie ?? []), Math.round(novo.rating)].slice(-MAX_SERIE);
            const melhor = Math.max(ant?.melhor ?? atual.rating, novo.rating);
            c.pools = { ...c.pools, [pool]: { rating: novo.rating, rd: novo.rd, vol: novo.vol, partidas: (ant?.partidas ?? 0) + 1, em: agoraMs, melhor, serie } };
            if (pool === 'blitz') {
              // o rating antigo (campos rating/rd/vol) segue valendo como o de blitz: apps e dados antigos continuam corretos
              c.rating = novo.rating;
              c.rd = novo.rd;
              c.vol = novo.vol;
            }
            delta = Math.round(novo.rating) - Math.round(atual.rating);
          }
          c.partidas++;
          contarPartida(c, b.score === 1); // missões "jogue/vença uma partida": contadas aqui, pelo servidor
          xpDeEvento(c, 'partida', 1, agoraMs); // partida online rende XP (nível e trilha da semana), com teto diário
          if (b.score === 1) xpDeEvento(c, 'vitoria', 1, agoraMs);
          this.pontuar(c, 'partidas', 1);
          if (b.score === 1) this.pontuar(c, 'online', 1);
          if (delta) this.pontuar(c, 'jogador', delta); // semana: quanto o rating subiu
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
      case '/rank/aparecer': {
        if (typeof b.aparecer !== 'boolean') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        c.rankAparecer = b.aparecer;
        await this.gravar(c);
        return jsonRes({ aparecer: b.aparecer });
      }
      case '/rank/adm': {
        if (typeof b.oculto !== 'boolean') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        if (b.oculto) c.rankOcultoAdm = true; else delete c.rankOcultoAdm;
        await this.gravar(c);
        return jsonRes({ oculto: b.oculto });
      }
      case '/rank/parabens': {
        if (typeof b.de !== 'string') return jsonRes({ codigo: 'corpo_invalido' }, 400);
        c.parabens = [{ de: b.de.slice(0, 40), em: agora(this.env) }, ...(c.parabens ?? [])].slice(0, 20);
        await this.gravar(c);
        return jsonRes({ ok: true });
      }
      case '/rank/estado': {
        const soc = await this.state.storage.get<SocRec>('soc');
        const now = agora(this.env);
        return jsonRes({ aparece: apareceNoRanking(c, soc?.maior13 ?? null, now), escolha: c.rankAparecer ?? null, maior13: soc?.maior13 ?? null, ocultoAdm: !!c.rankOcultoAdm, parabens: (c.parabens ?? []).filter((p) => now - p.em < 7 * 86_400_000).map((p) => p.de) });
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
