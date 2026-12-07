import { handleBackup } from './backup';
import { lerConfig, notificarConta } from '../push';
import { counterOp, ipRateLimit } from '../limits';
import type { Deps, Env } from '../types';
import { intVar, safeEqual } from '../util';
import { emailValido, MAX_DIARIAS, ratingDoPool, senhaValida, type ContaInfo } from './conta';
import { ehDiaria, POOLS } from './protocol';
import { contaPorApelido, contaStub, criarJogo, JOGO_ID_RE, jogadorDe } from './jogos';
import { DESAFIO_INTERVALO_MS, isRitmo } from './config';
import { idDaConta, validarApelido } from './nick';
import { handleAdminSocial } from '../social/admin';
import { adminExterno, handleGitHub } from './gh';
import { avisosDuelos } from '../social/duelo';
import { handleSocial, limparRelacao, soc, suspensa } from '../social/routes';
import { detectarMime } from '../social/midia';

const RENOMEAR_MS = 7 * 86_400_000;
const MAX_AVATAR_BYTES = 150_000;
const AVATAR_PRESET_RE = /^[a-z]{2,10}-[a-z]{2,10}$/;

type Cors = Record<string, string>;

function resp(data: unknown, status: number, cors: Cors): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors },
  });
}
/** `erro` = texto para mostrar ao usuário (o app exibe este campo); `codigo` = identificador estável. */
const MSGS: Record<string, string> = {
  online_desativado: 'O jogo online ainda não foi ativado neste servidor.',
  nao_autorizado: 'Sessão inválida. Crie sua conta de novo.',
  corpo_invalido: 'Pedido inválido.',
  apelido_invalido: 'Apelido inválido: use 3 a 16 letras, números, _ . ou -.',
  apelido_ofensivo: 'Esse apelido não é permitido. Escolha outro.',
  apelido_em_uso: 'Esse apelido já está em uso.',
  ritmo_invalido: 'Ritmo inválido.',
  diarias_demais: 'Você já tem partidas diárias demais em andamento. Termine alguma antes de começar outra.',
  muitas_requisicoes: 'Calma! Muitas tentativas, espere um pouco.',
  muitas_contas: 'Muitas contas criadas deste lugar. Tente mais tarde.',
  desafio_inexistente: 'Desafio não encontrado ou expirado.',
  desafio_usado: 'Esse desafio já foi aceito.',
  desafio_espere: 'Espere 5 segundos para mandar outro desafio.',
  em_partida: 'Quem te desafiou já está em outra partida agora.',
  voce_em_partida: 'Você já está em uma partida. Termine-a antes de aceitar outro desafio.',
  proprio_desafio: 'Você não pode aceitar o próprio desafio.',
  partida_inexistente: 'Partida não encontrada.',
  usuario_inexistente: 'Jogador não encontrado.',
  motivo_invalido: 'Motivo inválido.',
  nao_encontrado: 'Não encontrado.',
  senha_invalida: 'A senha precisa ter de 6 a 100 caracteres e o e-mail precisa ser válido.',
  senha_atual: 'A senha atual não confere.',
  login_invalido: 'Usuário ou senha incorretos.',
  conta_suspensa: 'Sua conta está suspensa pela moderação.',
  ja_em_partida: 'Você já está em uma partida.',
  renomear_cedo: 'Você trocou de apelido há pouco. Dá para trocar de novo 7 dias depois da última troca.',
  foto_menor: 'Para menores de 13 anos, só os avatares prontos.',
  foto_invalida: 'Foto inválida (use JPG, PNG ou WebP de até 150 KB).',
  sem_permissao: 'Sem permissão.',
};
const falha = (codigo: string, status: number, cors: Cors) => resp({ erro: MSGS[codigo] ?? codigo, codigo }, status, cors);

const CODIGO_RE = /^[A-Z2-9]{6}$/;
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MOTIVOS = ['trapaca', 'ofensivo', 'apelido', 'abandono', 'outro'];

function codigoAleatorio(): string {
  let s = '';
  for (const b of crypto.getRandomValues(new Uint8Array(6))) s += ALFABETO[b % ALFABETO.length];
  return s;
}

async function corpo(request: Request): Promise<Record<string, any> | null> {
  try {
    const t = await request.text();
    if (t.length > 4096) return null;
    const v = t ? JSON.parse(t) : {};
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

async function autenticar(request: Request, url: URL, env: Env): Promise<ContaInfo | null> {
  let token = '';
  const m = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (m) token = m[1];
  else if (url.pathname.startsWith('/online/jogo/') || /^\/online\/social\/conversa\/[a-f0-9]{24}\/(ws|midia)/.test(url.pathname)) token = url.searchParams.get('token') ?? '';
  const ponto = token.indexOf('.');
  if (ponto < 8 || ponto > 40 || token.length > 100) return null;
  const id = token.slice(0, ponto);
  if (!/^[a-f0-9]{16}$/.test(id)) return null;
  const r = await contaStub(env, id).fetch('https://conta/auth', { method: 'POST', body: JSON.stringify({ segredo: token.slice(ponto + 1) }) });
  return r.status === 200 ? ((await r.json()) as ContaInfo) : null;
}

const minuto = (now: number) => Math.floor(now / 60_000);

/** Rotas /online/admin/* (usuários, dar, e-mail, senha, promover). `eu` = conta ADM, ou o painel web (id vazio, nível dono). */
async function rotasAdmin(request: Request, url: URL, env: Env, cors: Cors, now: number, eu: { id: string; admin?: string | null }): Promise<Response> {
  const path = url.pathname;
  const metodo = request.method;
  if (path === '/online/admin/usuarios' && metodo === 'GET') {
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    const l = (await env.KV.list?.({ prefix: 'ativ:', limit: 1000 })) ?? { keys: [] };
    const ids = l.keys.map((k) => k.name.slice(5)).slice(0, 300);
    const todos = await Promise.all(ids.map(async (id) => {
      const r = await contaStub(env, id).fetch('https://conta/dados', { method: 'POST', body: '{}' });
      return r.status === 200 ? ((await r.json()) as ContaInfo) : null;
    }));
    const lista = todos.filter((c): c is ContaInfo => !!c && (!q || c.apelido.toLowerCase().includes(q)))
      .sort((a, b2) => (b2.visto ?? 0) - (a.visto ?? 0)).slice(0, 150)
      .map((c) => ({ id: c.id, apelido: c.apelido, visto: c.visto ?? null, jogoId: c.ativo && c.ativo.ate > now ? c.ativo.jogoId : null,
        atividade: c.atividade && c.atividade.ate > now ? c.atividade : null, rating: Math.round(c.rating), partidas: c.partidas,
        suspensao: suspensa(c, now) ? c.suspensao : null, titulo: c.titulo ?? null, dados: c.dados ?? [], admin: c.admin ?? null,
        criadoEm: c.criadoEm, temSenha: !!c.temSenha, progEm: c.progEm ?? null, denuncias: c.denuncias }));
    return resp({ total: ids.length, usuarios: lista }, 200, cors);
  }
  const b = metodo === 'POST' ? await corpo(request) : null;
  const alvo = b && typeof b.apelido === 'string' && b.apelido.length >= 3 && b.apelido.length <= 40 ? await contaPorApelido(env, b.apelido) : null;
  if (metodo === 'POST' && !alvo) return falha('usuario_inexistente', 404, cors);
  if (alvo && path === '/online/admin/dar') {
    const r = await contaStub(env, alvo.id).fetch('https://conta/dar', { method: 'POST', body: JSON.stringify({ item: b!.item, dar: b!.dar !== false }) });
    return resp(await r.json(), r.status, cors);
  }
  if (alvo && path === '/online/admin/email') return resp(await (await contaStub(env, alvo.id).fetch('https://conta/email', { method: 'POST', body: '{}' })).json(), 200, cors);
  if (alvo && path === '/online/admin/senha') {
    const r = await contaStub(env, alvo.id).fetch('https://conta/senha', { method: 'POST', body: JSON.stringify({ senha: b!.senha, forcar: true }) });
    return r.status === 200 ? resp({ ok: true }, 200, cors) : falha('senha_invalida', 400, cors);
  }
  if (alvo && path === '/online/admin/promover') {
    if (eu.admin !== 'dono' || alvo.id === eu.id) return falha('nao_autorizado', 403, cors);
    const ant = await env.KV.get('admin:extra');
    if (ant && ant !== alvo.id) await contaStub(env, ant).fetch('https://conta/admin', { method: 'POST', body: JSON.stringify({ nivel: null }) });
    const tirar = b!.tirar === true;
    await contaStub(env, alvo.id).fetch('https://conta/admin', { method: 'POST', body: JSON.stringify({ nivel: tirar ? null : 'extra' }) });
    if (tirar) await env.KV.delete('admin:extra'); else await env.KV.put('admin:extra', alvo.id);
    return resp({ ok: true }, 200, cors);
  }
  return falha('nao_encontrado', 404, cors);
}

/** Rotas /online/*. Devolve sempre uma Response. */
export async function handleOnline(request: Request, env: Env, deps: Deps, cors: Cors, ip: string): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const metodo = request.method;
  if (!env.CONTAS || !env.GAMES || !env.FILA) return falha('online_desativado', 503, cors);
  const now = deps.now();

  // mensagens do chat (texto, frase, áudio, foto, figurinha) não têm limite de quantidade
  const ehMensagem = metodo === 'POST' && /^\/online\/social\/conversa\/[^/]+\/(mensagem|midia)$/.test(path);
  if (!ehMensagem && !(await ipRateLimit(env, ip, 'online', intVar(env.ONLINE_IP_PER_MINUTE, 120, 10, 10_000), now))) {
    return resp({ erro: MSGS.muitas_requisicoes, codigo: 'muitas_requisicoes' }, 429, { ...cors, 'retry-after': '60' });
  }
  // sem limite para quem conversa normalmente; só barra robô/enxurrada (300 por minuto por IP)
  if (ehMensagem && !(await ipRateLimit(env, ip, 'msg', 300, now))) {
    return resp({ erro: MSGS.muitas_requisicoes, codigo: 'muitas_requisicoes' }, 429, { ...cors, 'retry-after': '60' });
  }

  // ---- admin: lista marcações de fair play e denúncias (precisa do segredo) ----
  if (path === '/online/admin/revisao' && metodo === 'GET') {
    if (!(await adminExterno(request, env, now)) && !(await autenticar(request, url, env))?.admin) return falha('nao_encontrado', 404, cors);
    const listar = async (prefix: string) => {
      const l = (await env.KV.list?.({ prefix, limit: 100 })) ?? { keys: [] };
      return Promise.all(l.keys.map(async (k) => JSON.parse((await env.KV.get(k.name)) ?? 'null')));
    };
    return resp({ marcacoes: await listar('fp:'), denuncias: await listar('rep:') }, 200, cors);
  }

  // ---- moderação social (Fase J): denúncias, suspensão ----
  const bkp = await handleBackup(request, env, cors);
  if (bkp) return bkp;
  const adm = await handleAdminSocial(request, env, cors, now, async () => (await adminExterno(request, env, now)) || !!(await autenticar(request, url, env))?.admin);
  if (adm) return adm;

  // ---- painel web /admin: login GitHub e rotas de admin com a sessão dele (ou ADMIN_SECRET) ----
  const gh = await handleGitHub(request, env, deps);
  if (gh) return gh;
  if (path.startsWith('/online/admin/') && path !== '/online/admin/virar' && (await adminExterno(request, env, now))) {
    return rotasAdmin(request, url, env, cors, now, { id: '', admin: 'dono' });
  }

  // ---- criar conta (sem token) ----
  if (path === '/online/conta' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    const v = validarApelido(b.apelido);
    if (!v.ok) return falha(v.codigo, 400, cors);
    if ((b.senha !== undefined && !senhaValida(b.senha)) || (b.email !== undefined && !emailValido(b.email))) return falha('senha_invalida', 400, cors);
    const lim = intVar(env.ONLINE_CONTAS_POR_HORA, 5, 1, 1000);
    const r = await counterOp(env, `conta:ip:${ip}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: lim, ttl: 7200 });
    if (!r.ok) return falha('muitas_contas', 429, cors);
    const id = await idDaConta(v.apelido);
    const res = await contaStub(env, id).fetch('https://conta/criar', { method: 'POST', body: JSON.stringify({ id, apelido: v.apelido }) });
    if (res.status === 409) {
      await counterOp(env, `conta:ip:${ip}:${Math.floor(now / 3_600_000)}`, { op: 'decr' });
      return falha('apelido_em_uso', 409, cors);
    }
    if (typeof b.senha === 'string') await contaStub(env, id).fetch('https://conta/senha', { method: 'POST', body: JSON.stringify({ senha: b.senha, email: b.email }) });
    await env.KV.put(`ativ:${id}`, v.apelido);
    return resp(await res.json(), 201, cors);
  }

  // ---- entrar com usuário e senha (outro aparelho ou depois de reinstalar) ----
  if (path === '/online/login' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.apelido !== 'string' || typeof b.senha !== 'string' || b.senha.length > 100) return falha('corpo_invalido', 400, cors);
    if (!(await counterOp(env, `login:ip:${ip}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 20, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
    const info = b.apelido.length >= 3 && b.apelido.length <= 40 ? await contaPorApelido(env, b.apelido) : null;
    if (!info) return falha('login_invalido', 401, cors);
    const r = await contaStub(env, info.id).fetch('https://conta/login', { method: 'POST', body: JSON.stringify({ senha: b.senha }) });
    if (r.status !== 200) return falha('login_invalido', 401, cors);
    return resp(await r.json(), 200, cors);
  }

  // ---- tudo abaixo exige token ----
  const eu = await autenticar(request, url, env);
  if (!eu) return falha('nao_autorizado', 401, cors);
  // limite por conta: 90 pedidos/min (a fila pergunta a cada ~3 s)
  if (!ehMensagem && !(env.RATE_LIMITER ? (await env.RATE_LIMITER.limit({ key: `acc:${eu.id}` })).success : (await counterOp(env, `online:acc:${eu.id}:${minuto(now)}`, { op: 'incr', limit: 90, ttl: 180 })).ok)) {
    return resp({ erro: MSGS.muitas_requisicoes, codigo: 'muitas_requisicoes' }, 429, { ...cors, 'retry-after': '60' });
  }

  // conta suspensa: só consegue ver o próprio perfil (não entra na fila, no chat nem em ligação)
  if (suspensa(eu, now) && !(path === '/online/me' && metodo === 'GET')) {
    return resp({ erro: MSGS.conta_suspensa, codigo: 'conta_suspensa', ate: eu.suspensao!.ate }, 403, cors);
  }
  if (path.startsWith('/online/social/')) return handleSocial(request, env, deps, cors, eu);

  // ---- senha e e-mail da conta; progresso do app guardado na conta ----
  if (path === '/online/senha' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    const r = await contaStub(env, eu.id).fetch('https://conta/senha', { method: 'POST', body: JSON.stringify({ senha: b.senha, email: b.email, atual: b.atual }) });
    return r.status === 200 ? resp({ ok: true }, 200, cors) : falha(r.status === 403 ? 'senha_atual' : 'senha_invalida', r.status, cors);
  }
  if (path === '/online/progresso') {
    if (metodo === 'GET') return resp(await (await contaStub(env, eu.id).fetch('https://conta/prog', { method: 'POST', body: '{}' })).json(), 200, cors);
    if (metodo === 'POST') {
      const r = await contaStub(env, eu.id).fetch('https://conta/prog/set', { method: 'POST', body: await request.text() });
      return resp(await r.json(), r.status, cors);
    }
  }

  // ---- administração pela própria conta (dono entra com o código ADMIN_SECRET uma vez) ----
  if (path === '/online/admin/virar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!(await counterOp(env, `admvirar:${ip}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 5, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
    if (!env.ADMIN_SECRET || typeof b?.codigo !== 'string' || !(await safeEqual(b.codigo, env.ADMIN_SECRET))) return falha('nao_encontrado', 404, cors);
    await contaStub(env, eu.id).fetch('https://conta/admin', { method: 'POST', body: JSON.stringify({ nivel: 'dono' }) });
    return resp({ admin: 'dono' }, 200, cors);
  }
  if (path.startsWith('/online/admin/')) {
    if (!eu.admin) return falha('nao_encontrado', 404, cors);
    return rotasAdmin(request, url, env, cors, now, eu);
  }

  if (path === '/online/push' && (metodo === 'POST' || metodo === 'DELETE')) {
    const b = await corpo(request);
    if (!b || typeof b.token !== 'string' || b.token.length < 20 || b.token.length > 4096) return falha('corpo_invalido', 400, cors);
    const r = await contaStub(env, eu.id).fetch(metodo === 'POST' ? 'https://conta/push/add' : 'https://conta/push/del', { method: 'POST', body: JSON.stringify({ token: b.token }) });
    return resp(await r.json(), r.status, cors);
  }

  // Perfil → Notificações: categorias desligadas e "Testar notificação" (manda um push para os aparelhos desta conta)
  if (path === '/online/push/prefs' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || !Array.isArray(b.off)) return falha('corpo_invalido', 400, cors);
    const r = await contaStub(env, eu.id).fetch('https://conta/push/prefs', { method: 'POST', body: JSON.stringify({ off: b.off }) });
    return resp(await r.json(), r.status, cors);
  }
  if (path === '/online/push/teste' && metodo === 'POST') {
    if (!lerConfig(env)) return resp({ enviado: false, motivo: 'sem_firebase' }, 200, cors);
    if (!(await counterOp(env, `pushteste:${eu.id}:${Math.floor(now / 30_000)}`, { op: 'incr', limit: 1, ttl: 90 })).ok) return resp({ enviado: false, motivo: 'espere' }, 200, cors);
    const alvo = (await (await contaStub(env, eu.id).fetch('https://conta/push/alvo', { method: 'POST', body: JSON.stringify({ de: '' }) })).json()) as { tokens: string[] };
    const n = alvo.tokens.length;
    if (!n) return resp({ enviado: false, motivo: 'sem_aparelho' }, 200, cors);
    await notificarConta(env, eu.id, 'teste', eu.id, { titulo: 'Metchess', corpo: 'Notificação de teste: está tudo funcionando! ♞', dados: { tipo: 'teste' } });
    return resp({ enviado: true, aparelhos: n }, 200, cors);
  }

  // ---- trocar o apelido (o id da conta não muda; o apelido novo fica reservado para esta conta) ----
  if (path === '/online/apelido' && metodo === 'POST') {
    const b = await corpo(request);
    const v = validarApelido(b?.apelido);
    if (!v.ok) return falha(v.codigo, 400, cors);
    if (v.apelido === eu.apelido) return resp(eu, 200, cors);
    if (eu.renomeadoEm && now - eu.renomeadoEm < RENOMEAR_MS) return falha('renomear_cedo', 429, cors);
    const novoId = await idDaConta(v.apelido);
    let alias: string | undefined;
    if (novoId !== eu.id) {
      const r = await contaStub(env, novoId).fetch('https://conta/reservar', { method: 'POST', body: JSON.stringify({ dono: eu.id }) });
      if (r.status !== 200) return falha('apelido_em_uso', 409, cors);
      alias = novoId;
    }
    if (eu.alias && eu.alias !== alias) await contaStub(env, eu.alias).fetch('https://conta/liberar', { method: 'POST', body: JSON.stringify({ dono: eu.id }) });
    const r = await contaStub(env, eu.id).fetch('https://conta/renomear', { method: 'POST', body: JSON.stringify({ apelido: v.apelido, alias }) });
    // conversas: o nome novo aparece para os amigos (mensagens antigas guardam o nome da época)
    if (env.CHATS) {
      try {
        const s = await soc(env, eu.id);
        await Promise.all(s.conversas.map((cv) => env.CHATS!.get(env.CHATS!.idFromName(cv.id)).fetch('https://chat/renomear', { method: 'POST', body: JSON.stringify({ id: eu.id, apelido: v.apelido }) })));
      } catch { /* melhor esforço */ }
    }
    return resp(await r.json(), 200, cors);
  }

  // ---- foto de perfil / avatar pronto ----
  // título equipado (o app calcula quais a pessoa ganhou; aqui só guarda o id para mostrar ao adversário)
  if (path === '/online/titulo' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || (b.id !== null && (typeof b.id !== 'string' || !/^[a-z0-9-]{2,32}$/.test(b.id)))) return falha('corpo_invalido', 400, cors);
    const r = await contaStub(env, eu.id).fetch('https://conta/titulo', { method: 'POST', body: JSON.stringify({ id: b.id }) });
    return resp(await r.json(), r.status, cors);
  }
  if (path === '/online/avatar' && (metodo === 'POST' || metodo === 'DELETE')) {
    if (metodo === 'DELETE') return resp(await (await contaStub(env, eu.id).fetch('https://conta/avatar', { method: 'POST', body: JSON.stringify({ remover: true }) })).json(), 200, cors);
    const b = await corpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    if (typeof b.preset === 'string') {
      if (!AVATAR_PRESET_RE.test(b.preset)) return falha('corpo_invalido', 400, cors);
      return resp(await (await contaStub(env, eu.id).fetch('https://conta/avatar', { method: 'POST', body: JSON.stringify({ preset: b.preset }) })).json(), 200, cors);
    }
    if (typeof b.foto !== 'string' || b.foto.length > Math.ceil(MAX_AVATAR_BYTES / 3) * 4 + 8) return falha('foto_invalida', 400, cors);
    if (!env.CHATS || (await soc(env, eu.id)).maior13 !== true) return falha('foto_menor', 403, cors);
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(b.foto), (ch) => ch.charCodeAt(0)); } catch { return falha('foto_invalida', 400, cors); }
    const mime = detectarMime(bytes, 'imagem');
    if (!mime || bytes.byteLength > MAX_AVATAR_BYTES) return falha('foto_invalida', 400, cors);
    if (!(await counterOp(env, `avatar:${eu.id}:${Math.floor(now / 86_400_000)}`, { op: 'incr', limit: 10, ttl: 172_800 })).ok) return falha('muitas_requisicoes', 429, cors);
    return resp(await (await contaStub(env, eu.id).fetch('https://conta/avatar', { method: 'POST', body: JSON.stringify({ foto: b.foto, mime }) })).json(), 200, cors);
  }
  const av = /^\/online\/avatar\/([a-f0-9]{16})$/.exec(path);
  if (av && metodo === 'GET') {
    // foto só para a própria conta e para amigos
    const alvo = av[1];
    if (alvo !== eu.id && (!env.CHATS || !(await soc(env, eu.id)).amigos.some((x) => x.id === alvo))) return falha('sem_permissao', 403, cors);
    const r = await contaStub(env, alvo).fetch('https://conta/avatar/foto', { method: 'POST', body: '{}' });
    if (r.status !== 200) return falha('nao_encontrado', 404, cors);
    const f = (await r.json()) as { foto: string; mime: string };
    return resp(f, 200, { ...cors, 'cache-control': 'private, max-age=86400' });
  }

  // um pedido só para o serviço de avisos do Android (conversas + amizades + partidas diárias), a cada 30 s
  if (path === '/online/avisos' && metodo === 'GET') {
    const sub = async (p: string): Promise<unknown> => {
      try {
        const r = await handleSocial(new Request(new URL(p, url).toString(), { headers: request.headers }), env, deps, cors, eu);
        return r.status === 200 ? await r.json() : null;
      } catch { return null; }
    };
    const [conversas, estado] = await Promise.all([sub('/online/social/conversas'), sub('/online/social/estado')]);
    // campo opcional novo (compatível): duelos de puzzle pendentes/resultados
    const duelos = env.CHATS ? await avisosDuelos(env, eu.id, now) : undefined;
    return resp({ conversas, estado, me: { id: eu.id, diarias: eu.diarias ?? [] }, ...(duelos ? { duelos } : {}) }, 200, cors);
  }

  if (path === '/online/me' && metodo === 'GET') {
    if ((await env.KV.get(`ativ:${eu.id}`)) !== eu.apelido) await env.KV.put(`ativ:${eu.id}`, eu.apelido); // índice do painel ADM
    // quem espera na fila só consulta /me até aparecer jogoId: isto mantém a entrada viva na fila
    if (!eu.ativo) await env.FILA.get(env.FILA.idFromName('fila')).fetch('https://fila/ping', { method: 'POST', body: JSON.stringify({ id: eu.id }) });
    return resp(
      {
        id: eu.id, apelido: eu.apelido, rating: Math.round(eu.rating), rd: Math.round(eu.rd), partidas: eu.partidas,
        historico: eu.historico, bloqueados: eu.bloqueados.map((x) => x.apelido), jogoId: eu.ativo?.jogoId,
        suspensao: suspensa(eu, now) ? eu.suspensao : undefined,
        ratings: Object.fromEntries(POOLS.map((p) => [p, Math.round(ratingDoPool(eu, p).rating)])),
        diarias: eu.diarias ?? [],
        avatar: eu.avatar, renomeadoEm: eu.renomeadoEm,
        temSenha: !!eu.temSenha, admin: eu.admin ?? null, dados: eu.dados ?? [], progEm: eu.progEm ?? null,
      },
      200,
      cors,
    );
  }

  if (path === '/online/fila') {
    const fila = env.FILA.get(env.FILA.idFromName('fila'));
    if (metodo === 'DELETE') {
      const r = await fila.fetch('https://fila/sair', { method: 'POST', body: JSON.stringify({ id: eu.id }) });
      // cancela também o desafio pendente (ainda não aceito) deste jogador
      const ptr = await env.KV.get(`descr:${eu.id}`);
      if (ptr) {
        const d = JSON.parse((await env.KV.get(`des:${ptr}`)) ?? 'null');
        if (d && !d.jogoId) await env.KV.delete(`des:${ptr}`);
        await env.KV.delete(`descr:${eu.id}`);
      }
      return resp(await r.json(), 200, cors);
    }
    if (metodo === 'POST') {
      const b = await corpo(request);
      if (!b || !isRitmo(b.ritmo) || typeof b.valendo !== 'boolean') return falha(b && !isRitmo(b.ritmo) ? 'ritmo_invalido' : 'corpo_invalido', 400, cors);
      if (ehDiaria(b.ritmo) && (eu.diarias?.length ?? 0) >= MAX_DIARIAS) return falha('diarias_demais', 400, cors);
      // já tem partida ao vivo: não entra na fila de novo, volta para ela (quem acabou de ser pareado também recebe o jogoId assim)
      if (!ehDiaria(b.ritmo) && eu.ativo && eu.ativo.ate > now) return resp({ jogoId: eu.ativo.jogoId, jaEmPartida: true }, 200, cors);
      const r = await fila.fetch('https://fila/entrar', {
        method: 'POST',
        body: JSON.stringify({ jogador: jogadorDe(eu, b.ritmo), bloqueados: eu.bloqueados.map((x) => x.id), ritmo: b.ritmo, valendo: b.valendo }),
      });
      return resp(await r.json(), 200, cors);
    }
  }

  if (path === '/online/desafio' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || !isRitmo(b.ritmo)) return falha('ritmo_invalido', 400, cors);
    if (ehDiaria(b.ritmo) && (eu.diarias?.length ?? 0) >= MAX_DIARIAS) return falha('diarias_demais', 400, cors);
    if (!(await counterOp(env, `desafio:cd:${eu.id}:${Math.floor(now / DESAFIO_INTERVALO_MS)}`, { op: 'incr', limit: 1, ttl: 60 })).ok) return falha('desafio_espere', 429, cors);
    const codigo = codigoAleatorio();
    await env.KV.put(`des:${codigo}`, JSON.stringify({ conta: eu.id, ritmo: b.ritmo, valendo: b.valendo === true }), { expirationTtl: 3600 });
    const antigo = await env.KV.get(`descr:${eu.id}`);
    if (antigo) await env.KV.delete(`des:${antigo}`); // um desafio pendente por jogador
    await env.KV.put(`descr:${eu.id}`, codigo, { expirationTtl: 3600 });
    return resp({ codigo }, 201, cors);
  }
  const des = /^\/online\/desafio\/([^/]+)$/.exec(path);
  if (des) {
    const codigo = decodeURIComponent(des[1]).toUpperCase();
    if (!CODIGO_RE.test(codigo)) return falha('desafio_inexistente', 404, cors);
    const raw = await env.KV.get(`des:${codigo}`);
    const d = raw ? (JSON.parse(raw) as { conta: string; ritmo: any; valendo: boolean; jogoId?: string }) : null;
    if (!d) return falha('desafio_inexistente', 404, cors);
    if (metodo === 'GET') {
      if (d.conta !== eu.id) return falha('desafio_inexistente', 404, cors);
      return resp({ pronto: !!d.jogoId, jogoId: d.jogoId }, 200, cors);
    }
    if (metodo === 'POST') {
      if (d.conta === eu.id) return falha('proprio_desafio', 400, cors);
      if (ehDiaria(d.ritmo) && (eu.diarias?.length ?? 0) >= MAX_DIARIAS) return falha('diarias_demais', 400, cors);
      if (eu.bloqueados.some((x) => x.id === d.conta)) return falha('desafio_inexistente', 404, cors);
      const rc = await contaStub(env, d.conta).fetch('https://conta/dados', { method: 'POST', body: '{}' });
      if (rc.status !== 200) return falha('desafio_inexistente', 404, cors);
      const criador = (await rc.json()) as ContaInfo;
      if (criador.bloqueados.some((x) => x.id === eu.id)) return falha('desafio_inexistente', 404, cors);
      if (criador.ativo && criador.ativo.ate > now) return falha('em_partida', 409, cors);
      if (eu.ativo && eu.ativo.ate > now) return falha('voce_em_partida', 409, cors);
      // só um aceita: contador atômico
      if (!(await counterOp(env, `desafio:uso:${codigo}`, { op: 'incr', limit: 1, ttl: 7200 })).ok) return falha('desafio_usado', 409, cors);
      const jogoId = await criarJogo(env, jogadorDe(eu, d.ritmo), jogadorDe(criador, d.ritmo), d.ritmo, d.valendo);
      await env.KV.put(`des:${codigo}`, JSON.stringify({ ...d, jogoId }), { expirationTtl: 3600 });
      return resp({ jogoId }, 200, cors);
    }
  }

  // ---- bloquear / desbloquear / denunciar ----
  if (metodo === 'POST' && (path === '/online/bloquear' || path === '/online/desbloquear' || path === '/online/denuncia' || path === '/online/denunciar')) {
    const b = await corpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    const alvo = await resolverAlvo(env, eu, b);
    if (!alvo) return falha(typeof b.jogoId === 'string' ? 'partida_inexistente' : 'usuario_inexistente', 404, cors);
    if (path.endsWith('bloquear')) {
      const r = await contaStub(env, eu.id).fetch('https://conta/bloquear', {
        method: 'POST',
        body: JSON.stringify({ id: alvo.id, apelido: alvo.apelido, bloquear: path === '/online/bloquear' }),
      });
      if (path === '/online/bloquear') await limparRelacao(env, eu.id, alvo.id); // bloqueado não é mais amigo
      return resp(await r.json(), r.status, cors);
    }
    if (typeof b.motivo !== 'string' || !MOTIVOS.includes(b.motivo)) return falha('motivo_invalido', 400, cors);
    if (!(await counterOp(env, `rep:acc:${eu.id}:${Math.floor(now / 86_400_000)}`, { op: 'incr', limit: 10, ttl: 172_800 })).ok) return falha('muitas_requisicoes', 429, cors);
    await contaStub(env, alvo.id).fetch('https://conta/denuncia', { method: 'POST', body: JSON.stringify({ de: eu.id }) });
    await env.KV.put(
      `rep:${now}:${eu.id}:${alvo.id}`,
      JSON.stringify({ de: eu.apelido, contra: alvo.apelido, jogoId: typeof b.jogoId === 'string' ? b.jogoId : null, motivo: b.motivo, data: now }),
      { expirationTtl: 90 * 86_400 },
    );
    return resp({ ok: true }, 200, cors);
  }

  // ---- WebSocket da partida ----
  const jg = /^\/online\/jogo\/([^/]+)$/.exec(path);
  if (jg && metodo === 'GET') {
    const id = jg[1];
    if (!JOGO_ID_RE.test(id)) return falha('partida_inexistente', 404, cors);
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return resp({ erro: 'Use WebSocket.', codigo: 'precisa_websocket' }, 426, cors);
    const g = env.GAMES.get(env.GAMES.idFromName(id));
    return g.fetch(new Request('https://game/ws', { headers: { upgrade: 'websocket', 'x-conta': eu.id, 'x-v': url.searchParams.get('v') === '2' ? '2' : '1' } }));
  }

  return falha('nao_encontrado', 404, cors);
}

/** O alvo de bloqueio/denúncia vem de `jogoId` (o adversário daquela partida) ou de `apelido`. */
async function resolverAlvo(env: Env, eu: ContaInfo, b: Record<string, any>): Promise<{ id: string; apelido: string } | null> {
  if (typeof b.jogoId === 'string') {
    if (!JOGO_ID_RE.test(b.jogoId)) return null;
    const r = await env.GAMES!.get(env.GAMES!.idFromName(b.jogoId)).fetch('https://game/dados', { headers: { 'x-conta': eu.id } });
    if (r.status !== 200) return null;
    const d = (await r.json()) as { brancas: { id: string; apelido: string }; pretas: { id: string; apelido: string } };
    const op = d.brancas.id === eu.id ? d.pretas : d.brancas;
    return op.id === eu.id ? null : { id: op.id, apelido: op.apelido };
  }
  if (typeof b.apelido === 'string') {
    const v = validarApelido(b.apelido);
    const c = await contaPorApelido(env, v.ok ? v.apelido : b.apelido.slice(0, 40));
    if (!c || c.id === eu.id) return null;
    return { id: c.id, apelido: c.apelido };
  }
  return null;
}
