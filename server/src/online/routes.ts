import { handleBackup } from './backup';
import { lerConfig, notificarConta } from '../push';
import { counterOp, ipRateLimit } from '../limits';
import type { Deps, Env } from '../types';
import { intVar, sha256Hex } from '../util';
import { emailValido, MAX_DIARIAS, ratingDoPool, senhaValida, type ContaInfo } from './conta';
import { ehDiaria, POOLS } from './protocol';
import { contaPorApelido, contaStub, criarJogoDesafio, JOGO_ID_RE, jogadorDe } from './jogos';
import { DESAFIO_INTERVALO_MS, isRitmo } from './config';
import { idDaConta, validarApelido } from './nick';
import { handleEconomia } from '../economia/rotas';
import { handleRanking } from '../ranking/rotas';
import { lerAviso } from '../economia/aviso';
import { textoBanimento } from '../social/banimento';
import { renomearConta } from './renomear';
import { conferirCodigo, enviarCodigo, verificacaoLigada } from './emailcod';
import { avisosDuelos } from '../social/duelo';
import { handleSocial, limparRelacao, socDaAuth, suspensa } from '../social/routes';
import type { SocRec } from '../social/soc';
import { detectarMime } from '../social/midia';
import { excluirConta } from '../admin/excluir';
import { auditar } from '../admin/auditoria';
import { readTextLimited } from '../body';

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
  recuperacao_invalida: 'Não foi possível validar os dados. Confira usuário, e-mail e código.',
  recuperacao_indisponivel: 'A recuperação por e-mail está temporariamente indisponível. Tente mais tarde.',
  confirmar_apelido: 'Para excluir, digite o seu apelido exatamente como aparece.',
  senha_errada: 'Senha incorreta.',
  conta_suspensa: 'Sua conta está suspensa pela moderação.',
  ja_em_partida: 'Você já está em uma partida.',
  renomear_cedo: 'Você trocou de apelido há pouco. Dá para trocar de novo 7 dias depois da última troca.',
  foto_menor: 'Para menores de 13 anos, só os avatares prontos.',
  foto_invalida: 'Foto inválida (use JPG, PNG ou WebP de até 150 KB).',
  sem_permissao: 'Sem permissão.',
  codigo_invalido: 'Código inválido ou vencido. Confira o e-mail ou peça um novo.',
  email_falhou: 'Não consegui enviar o e-mail agora. Confira o endereço e tente de novo.',
  email_invalido: 'E-mail inválido.',
  desafio_falhou: 'Não consegui começar a partida agora. Tente aceitar de novo.',
  progresso_desatualizado: 'A conta tem progresso mais novo, guardado em outro aparelho.',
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

async function corpo(request: Request, max = 4096): Promise<Record<string, any> | null> {
  try {
    const t = await readTextLimited(request, max);
    if (t === null) return null;
    const v = t ? JSON.parse(t) : {};
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

/** Autentica um token de conta "<id>.<segredo>" (formato dos dois jeitos de entrar). */
export async function autenticarToken(env: Env, token: string, comSoc = false): Promise<ContaInfo | null> {
  const ponto = token.indexOf('.');
  if (ponto < 8 || ponto > 40 || token.length > 100) return null;
  const id = token.slice(0, ponto);
  if (!/^[a-f0-9]{16}$/.test(id)) return null;
  if (!env.CONTAS) return null;
  const r = await contaStub(env, id).fetch('https://conta/auth', { method: 'POST', body: JSON.stringify({ segredo: token.slice(ponto + 1), ...(comSoc ? { soc: true } : {}) }) });
  if (r.status !== 200) return null;
  const info = (await r.json()) as ContaInfo & { __soc?: SocRec | null };
  if (comSoc && '__soc' in info) {
    if (info.__soc) socDaAuth.set(info, info.__soc);
    delete info.__soc;
  }
  return info;
}

async function autenticar(request: Request, url: URL, env: Env): Promise<ContaInfo | null> {
  let token = '';
  const m = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '');
  if (m) token = m[1];
  else if (url.pathname.startsWith('/online/jogo/') || /^\/online\/social\/conversa\/[a-f0-9]{24}\/(ws|midia)/.test(url.pathname)) token = url.searchParams.get('token') ?? '';
  return autenticarToken(env, token, url.pathname.startsWith('/online/social/') || url.pathname === '/online/avisos');
}

const minuto = (now: number) => Math.floor(now / 60_000);

/** Rotas /online/*. Devolve sempre uma Response. */
export async function handleOnline(request: Request, env: Env, deps: Deps, cors: Cors, ip: string): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const metodo = request.method;
  if (!env.CONTAS || !env.GAMES || !env.FILA) return falha('online_desativado', 503, cors);
  const now = deps.now();

  // mensagens do chat não contam no limite geral; têm só um teto alto contra enxurrada (por IP e por conta)
  const ehMensagem = metodo === 'POST' && /^\/online\/social\/conversa\/[^/]+\/(mensagem|midia)$/.test(path);
  if (!ehMensagem && !(await ipRateLimit(env, ip, 'online', intVar(env.ONLINE_IP_PER_MINUTE, 120, 10, 10_000), now))) {
    return resp({ erro: MSGS.muitas_requisicoes, codigo: 'muitas_requisicoes' }, 429, { ...cors, 'retry-after': '60' });
  }
  // sem limite para quem conversa normalmente; só barra robô/enxurrada (300 por minuto por IP)
  if (ehMensagem && !(await ipRateLimit(env, ip, 'msg', 300, now))) {
    return resp({ erro: MSGS.muitas_requisicoes, codigo: 'muitas_requisicoes' }, 429, { ...cors, 'retry-after': '60' });
  }

  // ---- backup/restauração (só ADMIN_SECRET, usado pelo CI) ----
  const bkp = await handleBackup(request, env, cors);
  if (bkp) return bkp;
  // ADM antigo (pela conta ou pelo segredo) acabou: a administração é /admin/v2/* (login com GitHub)
  if (path.startsWith('/online/admin/')) return falha('nao_encontrado', 404, cors);

  // aviso global (texto + validade) definido pelo ADM: público, o app mostra ao abrir
  if (path === '/online/aviso' && metodo === 'GET') return resp({ aviso: await lerAviso(env, now) }, 200, cors);

  // ---- verificação de e-mail: manda um código de 6 dígitos (antes de criar a conta ou de trocar o e-mail) ----
  if (path === '/online/email/codigo' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || !emailValido(b.email) || (b.finalidade !== undefined && !['cadastro', 'recuperacao'].includes(b.finalidade))) return falha('email_invalido', 400, cors);
    if (!verificacaoLigada(env)) return resp({ exige: false }, 200, cors);
    const finalidade = b.finalidade === 'recuperacao' ? 'recuperacao' : 'cadastro';
    const erro = await enviarCodigo(env, b.email, ip, now, deps.fetch, finalidade);
    return erro ? falha(erro, erro === 'muitas_requisicoes' ? 429 : 502, cors) : resp({ exige: true, ok: true }, 200, cors);
  }

  // ---- criar conta (sem token) ----
  if (path === '/online/conta' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    const v = validarApelido(b.apelido);
    if (!v.ok) return falha(v.codigo, 400, cors);
    if ((b.senha !== undefined && !senhaValida(b.senha)) || (b.email !== undefined && !emailValido(b.email))) return falha('senha_invalida', 400, cors);
    if (typeof b.email === 'string' && verificacaoLigada(env) && !(await conferirCodigo(env, b.email, b.codigo))) return falha('codigo_invalido', 400, cors);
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
    // limite por conta (além do por IP): 10 tentativas/hora, contra quem tenta senhas de vários IPs
    if (!(await counterOp(env, `login:conta:${info.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 10, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
    const r = await contaStub(env, info.id).fetch('https://conta/login', { method: 'POST', body: JSON.stringify({ senha: b.senha }) });
    if (r.status !== 200) return falha('login_invalido', 401, cors);
    return resp(await r.json(), 200, cors);
  }

  // ---- recuperar senha sem sessão: usuário + e-mail cadastrado + código de uso único ----
  if (path === '/online/senha/recuperar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.apelido !== 'string' || b.apelido.trim().length < 3 || b.apelido.trim().length > 40 ||
        !emailValido(b.email) || !senhaValida(b.senha) || typeof b.codigo !== 'string') {
      return falha('recuperacao_invalida', 400, cors);
    }
    if (!verificacaoLigada(env)) return falha('recuperacao_indisponivel', 503, cors);
    if (!(await counterOp(env, `recuperacao:ip:${ip}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 10, ttl: 7200 })).ok) {
      return falha('muitas_requisicoes', 429, cors);
    }
    const info = await contaPorApelido(env, b.apelido.trim());
    if (!info) return falha('recuperacao_invalida', 400, cors);
    if (!(await counterOp(env, `recuperacao:conta:${info.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 5, ttl: 7200 })).ok) {
      return falha('muitas_requisicoes', 429, cors);
    }
    const atual = ((await (await contaStub(env, info.id).fetch('https://conta/email', { method: 'POST', body: '{}' })).json()) as { email: string | null }).email;
    if (atual !== b.email.trim().toLowerCase() || !(await conferirCodigo(env, b.email, b.codigo, 'recuperacao'))) {
      return falha('recuperacao_invalida', 400, cors);
    }
    const r = await contaStub(env, info.id).fetch('https://conta/senha/recuperar', {
      method: 'POST', body: JSON.stringify({ senha: b.senha, email: b.email }),
    });
    return r.status === 200 ? resp({ ok: true }, 200, cors) : falha('recuperacao_invalida', 400, cors);
  }

  // ---- tudo abaixo exige token ----
  const eu = await autenticar(request, url, env);
  if (!eu) return falha('nao_autorizado', 401, cors);
  // O limitador nativo é a barreira rápida; o DO mantém o teto exato por conta mesmo quando o binding existe.
  if (!ehMensagem) {
    const nativo = !env.RATE_LIMITER || (await env.RATE_LIMITER.limit({ key: `acc:${eu.id}` })).success;
    const exato = (await counterOp(env, `online:acc:${eu.id}:${minuto(now)}`, { op: 'incr', limit: 90, ttl: 180 })).ok;
    if (!nativo || !exato) return resp({ erro: MSGS.muitas_requisicoes, codigo: 'muitas_requisicoes' }, 429, { ...cors, 'retry-after': '60' });
  }

  // Mensagens têm teto próprio por conta, somando todas as conversas e redes utilizadas.
  if (ehMensagem) {
    const nativo = !env.RATE_LIMITER || (await env.RATE_LIMITER.limit({ key: `msg:${eu.id}` })).success;
    const exato = (await counterOp(env, `online:msg:${eu.id}:${minuto(now)}`, { op: 'incr', limit: 120, ttl: 180 })).ok;
    if (!nativo || !exato) return resp({ erro: MSGS.muitas_requisicoes, codigo: 'muitas_requisicoes' }, 429, { ...cors, 'retry-after': '60' });
  }

  // ---- excluir a própria conta (LGPD art. 18 e regra da Play): vale até para conta suspensa ----
  if (path === '/online/conta/excluir' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.confirmar !== 'string' || b.confirmar !== eu.apelido) return falha('confirmar_apelido', 400, cors);
    if (!(await counterOp(env, `autoexcl:${eu.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 5, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
    if (eu.temSenha) {
      // quem tem senha confirma com ela (um token roubado sozinho não apaga a conta)
      if (typeof b.senha !== 'string' || b.senha.length > 100) return falha('senha_errada', 403, cors);
      if (!(await counterOp(env, `login:conta:${eu.id}:${Math.floor(now / 3_600_000)}`, { op: 'incr', limit: 10, ttl: 7200 })).ok) return falha('muitas_requisicoes', 429, cors);
      const r = await contaStub(env, eu.id).fetch('https://conta/login', { method: 'POST', body: JSON.stringify({ senha: b.senha }) });
      if (r.status !== 200) return falha('senha_errada', 403, cors);
    }
    await excluirConta(env, eu, now);
    await auditar(env, 'proprio-usuario', eu.id, 'autoexclusao', { apelido: eu.apelido }, null, now);
    return resp({ ok: true }, 200, cors);
  }

  // conta suspensa: só consegue ver o próprio perfil (não entra na fila, no chat nem em ligação)
  if (suspensa(eu, now) && !(path === '/online/me' && metodo === 'GET')) {
    return resp({ erro: textoBanimento(eu.suspensao!), codigo: 'conta_suspensa', ate: eu.suspensao!.ate, motivo: eu.suspensao!.motivo }, 403, cors);
  }
  if (path.startsWith('/online/social/')) return handleSocial(request, env, deps, cors, eu);

  // ---- senha e e-mail da conta; progresso do app guardado na conta ----
  if (path === '/online/senha' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    if (typeof b.email === 'string' && emailValido(b.email) && verificacaoLigada(env)) {
      const atual = ((await (await contaStub(env, eu.id).fetch('https://conta/email', { method: 'POST', body: '{}' })).json()) as { email: string | null }).email;
      if (atual !== b.email.trim().toLowerCase() && !(await conferirCodigo(env, b.email, b.codigo))) return falha('codigo_invalido', 400, cors);
    }
    // a sessão de quem troca continua valendo; as dos outros aparelhos caem (a conta só guarda o hash do segredo)
    const tok = /^Bearer (\S+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
    const segredo = tok.startsWith(`${eu.id}.`) ? tok.slice(eu.id.length + 1) : undefined;
    const r = await contaStub(env, eu.id).fetch('https://conta/senha', { method: 'POST', body: JSON.stringify({ senha: b.senha, email: b.email, atual: b.atual, segredo }) });
    return r.status === 200 ? resp({ ok: true }, 200, cors) : falha(r.status === 403 ? 'senha_atual' : 'senha_invalida', r.status, cors);
  }
  if (path === '/online/progresso') {
    if (metodo === 'GET') return resp(await (await contaStub(env, eu.id).fetch('https://conta/prog', { method: 'POST', body: '{}' })).json(), 200, cors);
    if (metodo === 'POST') {
      // ?base=<em> = versão do progresso que o aparelho conhece; a conta recusa (409) se a dela for mais nova
      const base = url.searchParams.get('base');
      const alvo = base !== null && /^\d{1,15}$/.test(base) ? `https://conta/prog/set?base=${base}` : 'https://conta/prog/set';
      const progresso = await readTextLimited(request, 1_600_000);
      if (progresso === null) return falha('corpo_invalido', 413, cors);
      const r = await contaStub(env, eu.id).fetch(alvo, { method: 'POST', body: progresso });
      const j = (await r.json()) as Record<string, unknown>;
      return r.status === 409 ? resp({ erro: MSGS.progresso_desatualizado, ...j }, 409, cors) : resp(j, r.status, cors);
    }
  }

  // ---- economia (Fase M): carteira, loja, missões, compra de moedas ----
  const eco = await handleEconomia(request, env, deps, cors, eu, now, corpo);
  if (eco) return eco;

  // ---- rankings (aba Rankings) ----
  const rk = await handleRanking(request, env, cors, eu);
  if (rk) return rk;

  if (path === '/online/push' && (metodo === 'POST' || metodo === 'DELETE')) {
    const b = await corpo(request);
    if (!b || typeof b.token !== 'string' || b.token.length < 20 || b.token.length > 4096) return falha('corpo_invalido', 400, cors);
    // índice token → conta (KV): o mesmo aparelho não fica recebendo avisos de duas contas
    const chave = `pushtok:${await sha256Hex(b.token)}`;
    const dono = await env.KV.get(chave);
    if (metodo === 'POST' && dono && dono !== eu.id) {
      await contaStub(env, dono).fetch('https://conta/push/del', { method: 'POST', body: JSON.stringify({ token: b.token }) }).catch(() => undefined);
    }
    const r = await contaStub(env, eu.id).fetch(metodo === 'POST' ? 'https://conta/push/add' : 'https://conta/push/del', { method: 'POST', body: JSON.stringify({ token: b.token }) });
    if (r.status === 200) {
      if (metodo === 'POST') await env.KV.put(chave, eu.id);
      else if (dono === eu.id) await env.KV.delete(chave);
    }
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
    const r = await renomearConta(env, eu, b?.apelido, now);
    return r.ok ? resp(r.conta, 200, cors) : falha(r.codigo, r.status, cors);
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
    // a foto vem em base64 (até ~200 mil caracteres): o limite padrão de 4 KB recusava toda foto real
    const b = await corpo(request, Math.ceil(MAX_AVATAR_BYTES / 3) * 4 + 1024);
    if (!b) return falha('corpo_invalido', 400, cors);
    if (typeof b.preset === 'string') {
      if (!AVATAR_PRESET_RE.test(b.preset)) return falha('corpo_invalido', 400, cors);
      return resp(await (await contaStub(env, eu.id).fetch('https://conta/avatar', { method: 'POST', body: JSON.stringify({ preset: b.preset }) })).json(), 200, cors);
    }
    if (typeof b.foto !== 'string' || b.foto.length > Math.ceil(MAX_AVATAR_BYTES / 3) * 4 + 8) return falha('foto_invalida', 400, cors);
    // quem pôs foto quer mostrar (decisão do dono do app, 08/12/2026): sem trava de idade
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(b.foto), (ch) => ch.charCodeAt(0)); } catch { return falha('foto_invalida', 400, cors); }
    const mime = detectarMime(bytes, 'imagem');
    if (!mime || bytes.byteLength > MAX_AVATAR_BYTES) return falha('foto_invalida', 400, cors);
    if (!(await counterOp(env, `avatar:${eu.id}:${Math.floor(now / 86_400_000)}`, { op: 'incr', limit: 10, ttl: 172_800 })).ok) return falha('muitas_requisicoes', 429, cors);
    // repassa o status da conta: antes um erro lá dentro voltava como 200 e o app achava que a foto tinha subido
    const rc = await contaStub(env, eu.id).fetch('https://conta/avatar', { method: 'POST', body: JSON.stringify({ foto: b.foto, mime }) });
    return resp(await rc.json(), rc.status, cors);
  }
  const av = /^\/online\/avatar\/([a-f0-9]{16})$/.exec(path);
  if (av && metodo === 'GET') {
    // foto visível para qualquer jogador logado (amigos, partidas e ranking)
    const alvo = av[1];
    const r = await contaStub(env, alvo).fetch('https://conta/avatar/foto', { method: 'POST', body: '{}' });
    if (r.status !== 200) return falha('nao_encontrado', 404, cors);
    const f = (await r.json()) as { foto: string; mime: string };
    return resp(f, 200, { ...cors, 'cache-control': 'private, max-age=86400' });
  }

  // um pedido só para o serviço de avisos do Android (conversas + amizades + partidas diárias), a cada 5 min.
  // O serviço só lê id e apelido de amigos/pedidos: `estado` vai na versão leve (sem abrir o objeto de cada amigo).
  if (path === '/online/avisos' && metodo === 'GET') {
    const sub = async (p: string): Promise<unknown> => {
      try {
        const r = await handleSocial(new Request(new URL(p, url).toString(), { headers: request.headers }), env, deps, cors, eu);
        return r.status === 200 ? await r.json() : null;
      } catch { return null; }
    };
    const [conversas, estado] = await Promise.all([sub('/online/social/conversas'), sub('/online/social/estado?leve=1')]);
    // campo opcional novo (compatível): duelos de puzzle pendentes/resultados
    const duelos = env.CHATS ? await avisosDuelos(env, eu.id, now) : undefined;
    return resp({ conversas, estado, me: { id: eu.id, diarias: eu.diarias ?? [] }, ...(duelos ? { duelos } : {}) }, 200, cors);
  }

  if (path === '/online/me' && metodo === 'GET') {
    if ((await env.KV.get(`ativ:${eu.id}`)) !== eu.apelido) await env.KV.put(`ativ:${eu.id}`, eu.apelido); // índice do painel ADM
    // quem espera na fila só consulta /me até aparecer jogoId: isto mantém a entrada viva na fila
    // `?fila=0` (app novo, fora da fila): pula a fila e poupa uma chamada de Durable Object. Sem o parâmetro (app antigo), igual a antes.
    // O ping também pareia (a faixa de rating alarga com a espera) e então devolve o jogoId da partida nova.
    let jogoNovo: string | undefined;
    if (!eu.ativo && url.searchParams.get('fila') !== '0') {
      const r = await env.FILA.get(env.FILA.idFromName('fila')).fetch('https://fila/ping', { method: 'POST', body: JSON.stringify({ id: eu.id }) });
      jogoNovo = ((await r.json().catch(() => null)) as { jogoId?: string } | null)?.jogoId;
    }
    return resp(
      {
        id: eu.id, apelido: eu.apelido, rating: Math.round(eu.rating), rd: Math.round(eu.rd), partidas: eu.partidas,
        historico: eu.historico, bloqueados: eu.bloqueados.map((x) => x.apelido), jogoId: eu.ativo?.jogoId ?? jogoNovo,
        suspensao: suspensa(eu, now) ? eu.suspensao : undefined,
        ratings: Object.fromEntries(POOLS.map((p) => [p, Math.round(ratingDoPool(eu, p).rating)])),
        partidasPool: Object.fromEntries(POOLS.map((p) => [p, eu.pools?.[p]?.partidas ?? 0])),
        // Glicko (campos novos, opcionais: APKs antigos ignoram): RD atual (com o tempo sem jogar), melhor e série por ritmo
        rds: Object.fromEntries(POOLS.map((p) => [p, Math.round(ratingDoPool(eu, p, now).rd)])),
        melhores: Object.fromEntries(POOLS.flatMap((p) => { const x = eu.pools?.[p]; return x ? [[p, Math.round(Math.max(x.melhor ?? 0, x.rating))]] : []; })),
        series: Object.fromEntries(POOLS.flatMap((p) => (eu.pools?.[p]?.serie?.length ? [[p, eu.pools[p]!.serie]] : []))),
        diarias: eu.diarias ?? [],
        avatar: eu.avatar, renomeadoEm: eu.renomeadoEm,
        temSenha: !!eu.temSenha, admin: null, dados: eu.dados ?? [], progEm: eu.progEm ?? null,
        moedas: eu.moedas ?? 0, xp: eu.xp ?? 0, presente: eu.presente,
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
        body: JSON.stringify({ jogador: jogadorDe(eu, b.ritmo, now), bloqueados: eu.bloqueados.map((x) => x.id), ritmo: b.ritmo, valendo: b.valendo }),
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
    await env.KV.put(`des:${codigo}`, JSON.stringify({ conta: eu.id, apelido: eu.apelido, ritmo: b.ritmo, valendo: b.valendo === true }), { expirationTtl: 3600 });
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
    const d = raw ? (JSON.parse(raw) as { conta: string; apelido?: string; ritmo: any; valendo: boolean; jogoId?: string; limiteRating?: boolean }) : null;
    if (!d) return falha('desafio_inexistente', 404, cors);
    if (metodo === 'GET' && d.conta !== eu.id) {
      // quem recebeu o link: vê quem desafiou, o ritmo e se vale rating (bloqueio em qualquer lado = não existe)
      if (eu.bloqueados.some((x) => x.id === d.conta)) return falha('desafio_inexistente', 404, cors);
      const rc = await contaStub(env, d.conta).fetch('https://conta/dados', { method: 'POST', body: '{}' });
      if (rc.status !== 200) return falha('desafio_inexistente', 404, cors);
      const criador = (await rc.json()) as ContaInfo;
      if (criador.bloqueados.some((x) => x.id === eu.id)) return falha('desafio_inexistente', 404, cors);
      return resp({ pronto: false, convite: { apelido: criador.apelido ?? d.apelido ?? 'Um jogador', ritmo: d.ritmo, valendo: d.valendo, aceito: !!d.jogoId } }, 200, cors);
    }
    if (metodo === 'GET') {
      return resp(d.jogoId ? { pronto: true, jogoId: d.jogoId, valendo: d.valendo, ...(d.limiteRating ? { limiteRating: true } : {}) } : { pronto: false }, 200, cors);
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
      let r: Awaited<ReturnType<typeof criarJogoDesafio>>;
      try {
        r = await criarJogoDesafio(env, jogadorDe(eu, d.ritmo, now), jogadorDe(criador, d.ritmo, now), d.ritmo, d.valendo);
      } catch {
        // a partida não foi criada: libera o desafio para outra tentativa (senão ficaria "já aceito" sem jogo)
        await counterOp(env, `desafio:uso:${codigo}`, { op: 'decr' }).catch(() => undefined);
        return falha('desafio_falhou', 503, cors);
      }
      await env.KV.put(`des:${codigo}`, JSON.stringify({ ...d, jogoId: r.jogoId, valendo: r.valendo, ...(r.limiteRating ? { limiteRating: true } : {}) }), { expirationTtl: 3600 });
      return resp(r, 200, cors);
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
