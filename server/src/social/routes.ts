import { counterOp } from '../limits';
import type { Deps, Env } from '../types';
import { sha256Hex } from '../util';
import { DESAFIO_INTERVALO_MS, isRitmo } from '../online/config';
import { MAX_DIARIAS, type ContaInfo } from '../online/conta';
import { contaPorApelido, contaStub, novoId } from '../online/jogos';
import { ehDiaria } from '../online/protocol';
import { nomeGrupoValido } from './filtro';
import {
  MAX_AMIGOS, MAX_GRUPO, MAX_MIDIA_BYTES, MAX_NOME_GRUPO, MOTIVOS_SOCIAL, PRESENCA_MS, TEMPORARIAS_MS,
  type AmigoInfo, type CodigoErroSocial, type Mensagem, type ResumoConversa,
} from './protocol';
import type { SocRec } from './soc';
import { notificarConta } from '../push';
import { handleDuelo } from './duelo';
import { escolaVigente, estadoEspectador, validarAtividade, ATIVIDADE_TTL_MS, type EspectadorEntrada } from './assistir';
import { JOGO_ID_RE } from '../online/jogos';

type Cors = Record<string, string>;

type EspectadorRaw = EspectadorEntrada & { ids: { b: string; p: string } };
async function lerJogo(env: Env, jogoId: string): Promise<EspectadorRaw | null> {
  if (!env.GAMES || !JOGO_ID_RE.test(jogoId)) return null;
  try {
    const r = await env.GAMES.get(env.GAMES.idFromName(jogoId)).fetch('https://game/espectador');
    return r.status === 200 ? ((await r.json()) as EspectadorRaw) : null;
  } catch {
    return null;
  }
}

/** O que o amigo `c` faz agora, só para quem é amigo aceito de `c` e não foi bloqueado por ele. */
export async function atividadeDoAmigo(env: Env, eu: string, c: ContaInfo, now: number): Promise<AmigoInfo['atividade']> {
  if (c.mostrarAtividade === false || c.bloqueados.some((x) => x.id === eu)) return undefined;
  if (c.ativo && c.ativo.ate > now) {
    const j = await lerJogo(env, c.ativo.jogoId);
    if (j && !j.fim) {
      const oponente = j.ids.b === c.id ? j.pretas : j.brancas;
      const aoVivo = !ehDiaria(j.ritmo);
      return { tipo: 'jogando', contra: oponente, ritmo: j.ritmo, ao_vivo: aoVivo, jogoId: aoVivo ? j.id : undefined };
    }
  }
  const d = c.diarias?.find((x) => x.prazo > now && x.vez === x.cor);
  if (d) return { tipo: 'jogando', contra: d.adversario, ritmo: d.ritmo, ao_vivo: false };
  return escolaVigente(c, now);
}
const MSGS: Partial<Record<CodigoErroSocial, string>> = {
  nao_autorizado: 'Sessão inválida. Crie sua conta de novo.',
  corpo_invalido: 'Pedido inválido.',
  muitas_requisicoes: 'Calma! Muitas tentativas, espere um pouco.',
  nao_encontrado: 'Não encontrado.',
  usuario_inexistente: 'Jogador não encontrado.',
  conta_suspensa: 'Sua conta está suspensa.',
  idade_nao_informada: 'Responda primeiro: você tem 13 anos ou mais?',
  idade_travada: 'Para mudar a idade para 13 anos ou mais, peça a um responsável para falar com o suporte do Metchess.',
  menor_restrito: 'Para menores de 13 anos só há frases prontas e desafios entre amigos.',
  so_amigos: 'Isso só é possível entre amigos.',
  desafio_espere: 'Espere 5 segundos para mandar outro desafio.',
  em_partida: 'Essa pessoa já está em uma partida agora. Você pode assistir.',
  ja_amigos: 'Vocês já são amigos.',
  proprio_usuario: 'Você não pode fazer isso com você mesmo.',
  bloqueado: 'Você bloqueou este jogador. Desbloqueie antes.',
  limite_amigos: 'Limite de amigos atingido.',
  limite_pedidos: 'Muitos pedidos pendentes.',
  pedido_inexistente: 'Pedido não encontrado.',
  conversa_inexistente: 'Conversa não encontrada.',
  nao_membro: 'Você não faz parte desta conversa.',
  conversa_fechada: 'Esta conversa foi encerrada.',
  grupo_cheio: `O grupo já tem ${MAX_GRUPO} membros.`,
  nome_invalido: 'Nome de grupo inválido.',
  membro_invalido: 'Membro inválido.',
  menor_em_grupo: 'Menores de 13 anos não participam de grupos.',
  temporarias_invalido: 'Opção inválida.',
  motivo_invalido: 'Motivo inválido.',
  midia_grande: 'Arquivo grande demais (máximo 1 MB).',
  midia_invalida: 'Arquivo inválido.',
  midia_inexistente: 'Mídia não encontrada.',
  social_desativado: 'O social ainda não foi ativado neste servidor.',
};
function resp(data: unknown, status: number, cors: Cors): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors },
  });
}
const falha = (codigo: string, status: number, cors: Cors, extra: object = {}) => resp({ erro: (MSGS as Record<string, string>)[codigo] ?? codigo, codigo, ...extra }, status, cors);

async function corpo(request: Request): Promise<Record<string, any> | null> {
  try {
    const t = await request.text();
    if (t.length > 8192) return null;
    const v = t ? JSON.parse(t) : {};
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

const post = (body: unknown = {}): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const dia = (now: number) => Math.floor(now / 86_400_000);

export const suspensa = (c: Pick<ContaInfo, 'suspensao'>, now: number) => !!c.suspensao && (c.suspensao.ate === null || c.suspensao.ate > now);

/** Parte social que veio junto com a autenticação (mesmo Durable Object): evita reler a conta. Vale só para aquele pedido. */
export const socDaAuth = new WeakMap<ContaInfo, SocRec>();

export async function soc(env: Env, id: string): Promise<SocRec> {
  return (await (await contaStub(env, id).fetch('https://conta/soc/get', post())).json()) as SocRec;
}
async function dados(env: Env, id: string): Promise<ContaInfo | null> {
  const r = await contaStub(env, id).fetch('https://conta/dados', post());
  return r.status === 200 ? ((await r.json()) as ContaInfo) : null;
}
const chat = (env: Env, id: string) => env.CHATS!.get(env.CHATS!.idFromName(id));
export async function idDm(a: string, b: string): Promise<string> {
  return (await sha256Hex(`dm|${[a, b].sort().join('|')}`)).slice(0, 24);
}
const CONV_RE = /^[a-f0-9]{24}$/;
/** id de conta: 16 hex. Valida antes de criar/consultar Durable Objects por nome (evita criar objetos de lixo). */
const ID_RE = /^[a-f0-9]{16}$/;

/** Passa a resposta do Durable Object adiante (acrescentando o texto amigável quando só veio o código). */
async function repassar(r: Response, cors: Cors): Promise<Response> {
  if (r.status === 101) return r;
  const ct = r.headers.get('content-type') ?? '';
  if (!ct.includes('json')) {
    const h = new Headers(r.headers);
    for (const [k, v] of Object.entries(cors)) h.set(k, v);
    return new Response(r.body, { status: r.status, headers: h });
  }
  const j = (await r.json()) as any;
  if (j && j.codigo && !j.erro) j.erro = (MSGS as Record<string, string>)[j.codigo] ?? j.codigo;
  return resp(j, r.status, cors);
}

/** Desfaz amizade/pedidos e fecha a conversa 1:1 (usado em "remover amigo" e "bloquear"). */
export async function limparRelacao(env: Env, a: string, b: string): Promise<void> {
  await contaStub(env, a).fetch('https://conta/soc/remover', post({ id: b }));
  await contaStub(env, b).fetch('https://conta/soc/remover', post({ id: a }));
  if (env.CHATS) await chat(env, await idDm(a, b)).fetch('https://chat/fechar', post({ fechada: true }));
}

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function codigoAleatorio(): string {
  let s = '';
  for (const b of crypto.getRandomValues(new Uint8Array(6))) s += ALFABETO[b % ALFABETO.length];
  return s;
}

async function abrirDm(env: Env, eu: ContaInfo, meuSoc: SocRec, outro: ContaInfo, outroSoc: SocRec): Promise<Response> {
  const id = await idDm(eu.id, outro.id);
  const r = await chat(env, id).fetch('https://chat/init', {
    method: 'POST',
    headers: { 'x-conta': eu.id },
    body: JSON.stringify({
      id, tipo: 'dm', criador: eu.id,
      membros: [
        { id: eu.id, apelido: eu.apelido, admin: false, maior13: meuSoc.maior13 },
        { id: outro.id, apelido: outro.apelido, admin: false, maior13: outroSoc.maior13 },
      ],
    }),
  });
  await contaStub(env, eu.id).fetch('https://conta/soc/conversa', post({ conversa: id, add: true, tipo: 'dm' }));
  await contaStub(env, outro.id).fetch('https://conta/soc/conversa', post({ conversa: id, add: true, tipo: 'dm' }));
  return r;
}

async function resolverCodigo(env: Env, codigo: string): Promise<ContaInfo | null> {
  const c = codigo.trim();
  if (c.startsWith('#')) {
    const id = await env.KV.get(`acod:${c.slice(1).toUpperCase()}`);
    return id ? dados(env, id) : null;
  }
  if (c.length < 3 || c.length > 40) return null;
  return contaPorApelido(env, c);
}

/** Rotas /online/social/*. `eu` já foi autenticado e não está suspenso. */
export async function handleSocial(request: Request, env: Env, deps: Deps, cors: Cors, eu: ContaInfo): Promise<Response> {
  if (!env.CHATS) return falha('social_desativado', 503, cors);
  const url = new URL(request.url);
  const path = url.pathname.slice('/online/social'.length);
  const metodo = request.method;
  const now = deps.now();
  const limite = async (nome: string, max: number, ttl = 172_800) => (await counterOp(env, `social:${nome}:${eu.id}:${dia(now)}`, { op: 'incr', limit: max, ttl })).ok;

  const meuSoc = socDaAuth.get(eu) ?? (await soc(env, eu.id));

  // ---- idade ----
  if (path === '/idade' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.maior13 !== 'boolean') return falha('corpo_invalido', 400, cors);
    // só o campo da resposta segue para a conta (nada de `adm` vindo do app)
    const r = await contaStub(env, eu.id).fetch('https://conta/soc/idade', post({ maior13: b.maior13 }));
    if (r.status === 403) return falha('idade_travada', 403, cors);
    if (r.status !== 200) return falha('corpo_invalido', 400, cors);
    const j = (await r.json()) as { maior13: boolean };
    // o aviso de idade novo vale já nas conversas existentes
    if (j.maior13 && meuSoc.maior13 !== true) {
      for (const cv of meuSoc.conversas) await chat(env, cv.id).fetch('https://chat/flag', post({ id: eu.id, maior13: true }));
    }
    return resp(j, 200, cors);
  }

  // ---- estado (lista de amigos com presença) ----
  if (path === '/estado' && metodo === 'GET') {
    // `?leve=1`: só ids e apelidos (vigias de pedido/amizade e serviço de avisos). Não abre o objeto de cada amigo.
    if (url.searchParams.get('leve') === '1') {
      return resp({ maior13: meuSoc.maior13, amigos: meuSoc.amigos.map((a) => ({ id: a.id, apelido: a.apelido })), recebidos: meuSoc.recebidos, enviados: meuSoc.enviados, leve: true }, 200, cors);
    }
    const amigos = (
      await Promise.all(
        meuSoc.amigos.map(async (a): Promise<AmigoInfo | null> => {
          const c = await dados(env, a.id);
          if (!c) return null;
          const atividade = await atividadeDoAmigo(env, eu.id, c, now);
          const info: AmigoInfo = { id: c.id, apelido: c.apelido, avatar: c.avatar, online: now - (c.visto ?? 0) < PRESENCA_MS, jogoId: c.mostrarAtividade !== false && c.ativo && c.ativo.ate > now ? c.ativo.jogoId : undefined, rating: Math.round(c.rating) };
          if (atividade) info.atividade = atividade;
          if (c.ativo && c.ativo.ate > now) info.emPartida = true;
          return info;
        }),
      )
    ).filter((x): x is AmigoInfo => !!x);
    amigos.sort((a, b) => Number(b.online) - Number(a.online) || a.apelido.localeCompare(b.apelido));
    const cod = meuSoc.codigo && meuSoc.codigo.ate > now ? `#${meuSoc.codigo.c}` : undefined;
    return resp({ maior13: meuSoc.maior13, amigos, recebidos: meuSoc.recebidos, enviados: meuSoc.enviados, codigo: cod, mostrarAtividade: eu.mostrarAtividade !== false }, 200, cors);
  }

  // tudo abaixo exige a resposta da idade
  if (meuSoc.maior13 === null) return falha('idade_nao_informada', 403, cors);

  // ---- atividade (Escola) e opção de privacidade ----
  if (path === '/atividade/opcao' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.mostrar !== 'boolean') return falha('corpo_invalido', 400, cors);
    return resp(await (await contaStub(env, eu.id).fetch('https://conta/atividade', post({ mostrar: b.mostrar }))).json(), 200, cors);
  }
  if (path === '/atividade' && metodo === 'POST') {
    const b = await corpo(request);
    const v = b && validarAtividade(b);
    if (!v) return falha('corpo_invalido', 400, cors);
    if (!(await limite('atividade', 600))) return falha('muitas_requisicoes', 429, cors);
    const r = await contaStub(env, eu.id).fetch('https://conta/atividade', post({ ...v, ate: now + ATIVIDADE_TTL_MS }));
    return resp(await r.json(), 200, cors);
  }

  // ---- assistir partida de amigo (fair play: atraso de 2 meios-lances, sem chat) ----
  const mAss = path.match(/^\/assistir\/([a-f0-9]{24})$/);
  if (mAss && metodo === 'GET') {
    const naoAchou = () => falha('nao_encontrado', 404, cors);
    const j = await lerJogo(env, mAss[1]);
    if (!j || ehDiaria(j.ritmo) || j.ids.b === eu.id || j.ids.p === eu.id) return naoAchou();
    // só quem é amigo aceito de um dos jogadores, que não bloqueou o espectador e não desligou a opção
    let permitido = false;
    for (const jid of [j.ids.b, j.ids.p]) {
      if (!meuSoc.amigos.some((x) => x.id === jid)) continue;
      const c = await dados(env, jid);
      if (c && c.mostrarAtividade !== false && !c.bloqueados.some((x) => x.id === eu.id)) { permitido = true; break; }
    }
    if (!permitido) return naoAchou();
    return resp(estadoEspectador(j), 200, cors);
  }

  // ---- duelos de puzzle (L10) e lance da turma (L16) ----
  if (path.startsWith('/duelos') || path.startsWith('/turma')) {
    const rd = await handleDuelo(request, path, env, deps, cors, eu, meuSoc);
    if (rd) return rd;
  }

  // ---- código de convite ----
  if (path === '/codigo' && metodo === 'POST') {
    if (!(await limite('codigo', 10))) return falha('muitas_requisicoes', 429, cors);
    if (meuSoc.codigo) await env.KV.delete(`acod:${meuSoc.codigo.c}`);
    const c = codigoAleatorio();
    const ate = now + 7 * 86_400_000;
    await env.KV.put(`acod:${c}`, eu.id, { expirationTtl: 7 * 86_400 });
    await contaStub(env, eu.id).fetch('https://conta/soc/codigo', post({ c, ate }));
    return resp({ codigo: `#${c}`, apelido: eu.apelido, expiraEm: ate }, 201, cors);
  }

  // ---- amizade ----
  if (path === '/amigos/pedir' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.codigo !== 'string') return falha('corpo_invalido', 400, cors);
    if (!(await limite('pedir', 30))) return falha('muitas_requisicoes', 429, cors);
    const alvo = await resolverCodigo(env, b.codigo);
    if (!alvo) return falha('usuario_inexistente', 404, cors);
    if (alvo.id === eu.id) return falha('proprio_usuario', 400, cors);
    if (meuSoc.amigos.some((x) => x.id === alvo.id)) return falha('ja_amigos', 409, cors);
    if (eu.bloqueados.some((x) => x.id === alvo.id)) return falha('bloqueado', 403, cors);
    if (meuSoc.amigos.length >= MAX_AMIGOS) return falha('limite_amigos', 400, cors);
    if (meuSoc.enviados.some((x) => x.id === alvo.id)) return resp({ estado: 'enviado' }, 200, cors);
    if (meuSoc.recebidos.some((x) => x.id === alvo.id)) {
      // ele já tinha pedido: aceitar
      await contaStub(env, eu.id).fetch('https://conta/soc/aceitar', post({ id: alvo.id, apelido: alvo.apelido }));
      await contaStub(env, alvo.id).fetch('https://conta/soc/amigo-add', post({ id: eu.id, apelido: eu.apelido }));
      await notificarConta(env, alvo.id, 'amizade', eu.id, { titulo: 'Clever Hans', corpo: `${eu.apelido} aceitou seu pedido de amizade`, dados: { tipo: 'amizade' } });
      return resp({ estado: 'amigos' }, 200, cors);
    }
    const r = (await (await contaStub(env, alvo.id).fetch('https://conta/soc/recebido', post({ id: eu.id, apelido: eu.apelido }))).json()) as { estado: 'enviado' | 'amigos' };
    if (r.estado === 'amigos') await contaStub(env, eu.id).fetch('https://conta/soc/amigo-add', post({ id: alvo.id, apelido: alvo.apelido }));
    else {
      const e = await contaStub(env, eu.id).fetch('https://conta/soc/enviado', post({ id: alvo.id, apelido: alvo.apelido, add: true }));
      if (e.status !== 200) return falha('limite_pedidos', 400, cors);
      await notificarConta(env, alvo.id, 'pedido', eu.id, { titulo: 'Clever Hans', corpo: `${eu.apelido} quer ser seu amigo`, dados: { tipo: 'pedido' } });
    }
    return resp({ estado: r.estado }, 200, cors);
  }
  if (metodo === 'POST' && (path === '/amigos/aceitar' || path === '/amigos/recusar' || path === '/amigos/remover')) {
    const b = await corpo(request);
    if (!b || typeof b.id !== 'string' || !ID_RE.test(b.id)) return falha('corpo_invalido', 400, cors);
    const op = path.slice('/amigos/'.length);
    if (op === 'aceitar') {
      const ped = meuSoc.recebidos.find((x) => x.id === b.id);
      if (!ped) return falha('pedido_inexistente', 404, cors);
      const r = await contaStub(env, eu.id).fetch('https://conta/soc/aceitar', post({ id: ped.id, apelido: ped.apelido }));
      if (r.status !== 200) return resp(await r.json(), r.status, cors);
      await contaStub(env, ped.id).fetch('https://conta/soc/amigo-add', post({ id: eu.id, apelido: eu.apelido }));
      await notificarConta(env, ped.id, 'amizade', eu.id, { titulo: 'Clever Hans', corpo: `${eu.apelido} aceitou seu pedido de amizade`, dados: { tipo: 'amizade' } });
      return resp({ estado: 'amigos' }, 200, cors);
    }
    if (op === 'recusar') {
      await contaStub(env, eu.id).fetch('https://conta/soc/recusar', post({ id: b.id }));
      await contaStub(env, b.id).fetch('https://conta/soc/enviado', post({ id: eu.id, add: false }));
      return resp({ ok: true }, 200, cors);
    }
    await limparRelacao(env, eu.id, b.id);
    return resp({ ok: true }, 200, cors);
  }
  if (metodo === 'POST' && (path === '/bloquear' || path === '/desbloquear')) {
    const b = await corpo(request);
    if (!b || typeof b.id !== 'string' || !ID_RE.test(b.id)) return falha('corpo_invalido', 400, cors);
    const alvo = await dados(env, b.id);
    if (!alvo || alvo.id === eu.id) return falha('usuario_inexistente', 404, cors);
    const r = await contaStub(env, eu.id).fetch('https://conta/bloquear', post({ id: alvo.id, apelido: alvo.apelido, bloquear: path === '/bloquear' }));
    if (path === '/bloquear') await limparRelacao(env, eu.id, alvo.id);
    return resp(await r.json(), r.status, cors);
  }
  if (path === '/amigos/desafiar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.id !== 'string' || !isRitmo(b.ritmo)) return falha('corpo_invalido', 400, cors);
    if (!meuSoc.amigos.some((x) => x.id === b.id)) return falha('so_amigos', 403, cors);
    if (ehDiaria(b.ritmo) && (eu.diarias?.length ?? 0) >= MAX_DIARIAS) return falha('diarias_demais', 400, cors);
    const outro = await dados(env, b.id);
    if (!outro) return falha('usuario_inexistente', 404, cors);
    if (outro.ativo && outro.ativo.ate > now) return falha('em_partida', 409, cors);
    if (!(await counterOp(env, `desafio:cd:${eu.id}:${Math.floor(now / DESAFIO_INTERVALO_MS)}`, { op: 'incr', limit: 1, ttl: 60 })).ok) return falha('desafio_espere', 429, cors);
    const codigo = codigoAleatorio();
    const valendo = b.valendo === true;
    await env.KV.put(`des:${codigo}`, JSON.stringify({ conta: eu.id, ritmo: b.ritmo, valendo }), { expirationTtl: 3600 });
    await env.KV.put(`descr:${eu.id}`, codigo, { expirationTtl: 3600 });
    const outroSoc = await soc(env, outro.id);
    await abrirDm(env, eu, meuSoc, outro, outroSoc);
    const r = await chat(env, await idDm(eu.id, outro.id)).fetch('https://chat/sistema', post({ de: eu.id, desafio: { codigo, ritmo: b.ritmo, valendo } }));
    return resp({ codigo, mensagem: (await r.json()) as Mensagem }, 201, cors);
  }

  // ---- conversas ----
  if (path === '/conversas' && metodo === 'GET') {
    const lista = await Promise.all(
      meuSoc.conversas.map(async (cv) => {
        const r = await chat(env, cv.id).fetch('https://chat/resumo', { headers: { 'x-conta': eu.id } });
        return r.status === 200 ? ((await r.json()) as ResumoConversa) : null;
      }),
    );
    const conversas = lista.filter((x): x is ResumoConversa => !!x).sort((a, b) => (b.ultima?.em ?? 0) - (a.ultima?.em ?? 0));
    return resp({ conversas }, 200, cors);
  }
  if (path === '/conversas/dm' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.id !== 'string') return falha('corpo_invalido', 400, cors);
    if (!meuSoc.amigos.some((x) => x.id === b.id)) return falha('so_amigos', 403, cors);
    const outro = await dados(env, b.id);
    if (!outro) return falha('usuario_inexistente', 404, cors);
    const r = await abrirDm(env, eu, meuSoc, outro, await soc(env, outro.id));
    const j = (await r.json()) as { resumo: ResumoConversa };
    return resp({ conversa: j.resumo }, 200, cors);
  }
  if (path === '/grupos' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || !Array.isArray(b.membros)) return falha('corpo_invalido', 400, cors);
    if (meuSoc.maior13 !== true) return falha('menor_em_grupo', 403, cors);
    const nome = nomeGrupoValido(b.nome, MAX_NOME_GRUPO);
    if (!nome) return falha('nome_invalido', 400, cors);
    const ids = [...new Set(b.membros.filter((x: unknown): x is string => typeof x === 'string'))].filter((x) => x !== eu.id) as string[];
    if (ids.length + 1 > MAX_GRUPO) return falha('grupo_cheio', 400, cors);
    if (!(await limite('grupo', 10))) return falha('muitas_requisicoes', 429, cors);
    const membros = [{ id: eu.id, apelido: eu.apelido, admin: true, maior13: true as boolean | null }];
    for (const id of ids) {
      if (!meuSoc.amigos.some((x) => x.id === id)) return falha('so_amigos', 403, cors);
      const c = await dados(env, id);
      if (!c) return falha('usuario_inexistente', 404, cors);
      if ((await soc(env, id)).maior13 !== true) return falha('menor_em_grupo', 403, cors);
      membros.push({ id, apelido: c.apelido, admin: false, maior13: true });
    }
    const id = novoId();
    const r = await chat(env, id).fetch('https://chat/init', { method: 'POST', headers: { 'x-conta': eu.id }, body: JSON.stringify({ id, tipo: 'grupo', nome, criador: eu.id, membros }) });
    for (const m of membros) await contaStub(env, m.id).fetch('https://conta/soc/conversa', post({ conversa: id, add: true, tipo: 'grupo' }));
    const j = (await r.json()) as { resumo: ResumoConversa };
    return resp({ conversa: j.resumo }, 201, cors);
  }

  // ---- denúncia ----
  if (path === '/denunciar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.conversa !== 'string' || !CONV_RE.test(b.conversa)) return falha('corpo_invalido', 400, cors);
    if (typeof b.motivo !== 'string' || !(MOTIVOS_SOCIAL as string[]).includes(b.motivo)) return falha('motivo_invalido', 400, cors);
    if (!(await limite('denuncia', 10))) return falha('muitas_requisicoes', 429, cors);
    const rr = await chat(env, b.conversa).fetch('https://chat/resumo', { headers: { 'x-conta': eu.id } });
    if (rr.status !== 200) return falha(rr.status === 403 ? 'nao_membro' : 'conversa_inexistente', rr.status === 403 ? 403 : 404, cors);
    const resumo = (await rr.json()) as ResumoConversa;
    const id = `${now}-${[...crypto.getRandomValues(new Uint8Array(4))].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
    const cp = (await (await chat(env, b.conversa).fetch('https://chat/copia', { method: 'POST', headers: { 'x-conta': eu.id }, body: JSON.stringify({ rep: id }) })).json()) as { mensagens: Mensagem[] };
    const msgId = typeof b.msgId === 'number' ? b.msgId : undefined;
    const alvoMsg = msgId !== undefined ? cp.mensagens.find((x) => x.id === msgId) : undefined;
    const contraId = alvoMsg && alvoMsg.de && alvoMsg.de !== eu.id ? alvoMsg.de : resumo.tipo === 'dm' ? resumo.membros.find((x) => x.id !== eu.id)?.id : undefined;
    const contra = resumo.membros.find((x) => x.id === contraId);
    await env.KV.put(
      `repsoc:${id}`,
      JSON.stringify({
        id, em: now, de: eu.apelido, contra: contra?.apelido, conversa: b.conversa, conversaTipo: resumo.tipo, motivo: b.motivo, msgId,
        texto: typeof b.texto === 'string' ? b.texto.slice(0, 500) : undefined, resolvida: false, mensagens: cp.mensagens,
      }),
      { expirationTtl: 30 * 86_400 },
    );
    if (contraId) await contaStub(env, contraId).fetch('https://conta/denuncia', post({ de: eu.id }));
    return resp({ ok: true, id }, 200, cors);
  }

  // ---- uma conversa ----
  const cv = /^\/conversa\/([a-f0-9]{24})\/([a-z]+)(?:\/([a-f0-9]{24}))?$/.exec(path);
  if (cv) {
    const [, id, acao, mid] = cv;
    const h = { 'x-conta': eu.id, 'x-maior13': meuSoc.maior13 ? '1' : '0' };
    const stub = chat(env, id);
    const get = (p: string) => stub.fetch(`https://chat/${p}`, { headers: h });
    const enviar = (p: string, b: unknown) => stub.fetch(`https://chat/${p}`, { method: 'POST', headers: h, body: JSON.stringify(b) });

    if (acao === 'ws' && metodo === 'GET') {
      if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return resp({ erro: 'Use WebSocket.', codigo: 'precisa_websocket' }, 426, cors);
      return stub.fetch(new Request('https://chat/ws', { headers: { ...h, upgrade: 'websocket' } }));
    }
    if (acao === 'mensagens' && metodo === 'GET') return repassar(await get(`mensagens${url.search}`), cors);
    if (acao === 'resumo' && metodo === 'GET') return repassar(await get('resumo'), cors);
    if (acao === 'midia' && metodo === 'GET' && mid) return repassar(await get(`baixar?mid=${mid}`), cors);
    if (acao === 'midia' && metodo === 'POST') {
      const len = Number.parseInt(request.headers.get('content-length') ?? '0', 10);
      if (len > MAX_MIDIA_BYTES + 4096) return falha('midia_grande', 413, cors);
      const bytes = await request.arrayBuffer();
      if (bytes.byteLength > MAX_MIDIA_BYTES) return falha('midia_grande', 413, cors);
      const tipo = url.searchParams.get('tipo') ?? '';
      const r = await stub.fetch(`https://chat/midia`, { method: 'POST', headers: { ...h, 'x-tipo': tipo, 'x-dur': url.searchParams.get('dur') ?? '' }, body: bytes });
      return repassar(r, cors);
    }
    if (metodo === 'POST') {
      const b = await corpo(request);
      if (!b) return falha('corpo_invalido', 400, cors);
      switch (acao) {
        case 'mensagem':
          return repassar(await enviar('enviar', b), cors);
        case 'lido':
        case 'apagar':
        case 'limpar':
        case 'nome':
          return repassar(await enviar(acao, b), cors);
        case 'sair':
          return repassar(await enviar('sair', b), cors).then(async (r) => {
            if (r.status === 200) await contaStub(env, eu.id).fetch('https://conta/soc/conversa', post({ conversa: id, add: false }));
            return r;
          });
        case 'temporarias':
          return repassar(await enviar('temporarias', { opcao: b.opcao }), cors);
        case 'admin':
          return repassar(await enviar('admin', b), cors);
        case 'remover':
          return repassar(await enviar('membros/remover', b), cors).then(async (r) => {
            if (r.status === 200 && typeof b.id === 'string') await contaStub(env, b.id).fetch('https://conta/soc/conversa', post({ conversa: id, add: false }));
            return r;
          });
        case 'membros': {
          if (typeof b.id !== 'string') return falha('corpo_invalido', 400, cors);
          const rr = await get('resumo');
          if (rr.status !== 200) return repassar(rr, cors);
          const resumo = (await rr.json()) as ResumoConversa;
          if (resumo.tipo !== 'grupo') return falha('nao_e_grupo', 400, cors);
          if (!resumo.membros.find((x) => x.id === eu.id)?.admin) return falha('so_admin', 403, cors);
          // só amigos do criador entram
          const criadorSoc = resumo.criador === eu.id ? meuSoc : await soc(env, resumo.criador);
          if (!criadorSoc.amigos.some((x) => x.id === b.id)) return falha('so_amigos', 403, cors);
          if (eu.bloqueados.some((x) => x.id === b.id)) return falha('bloqueado', 403, cors);
          const novo = await dados(env, b.id);
          if (!novo) return falha('usuario_inexistente', 404, cors);
          if ((await soc(env, novo.id)).maior13 !== true) return falha('menor_em_grupo', 403, cors);
          const r = await enviar('membros/add', { id: novo.id, apelido: novo.apelido, maior13: true });
          if (r.status === 200) await contaStub(env, novo.id).fetch('https://conta/soc/conversa', post({ conversa: id, add: true, tipo: 'grupo' }));
          return repassar(r, cors);
        }
      }
    }
  }
  void TEMPORARIAS_MS;
  return falha('nao_encontrado', 404, cors);
}
