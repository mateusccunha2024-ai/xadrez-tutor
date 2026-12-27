/**
 * ADM v2 (`/admin/v2/*`): exige o JWT de ADM (Bearer) emitido pelo login com GitHub. Sem token válido = 404 (não revela que existe).
 * Toda escrita grava auditoria no KV (quem, quando, alvo, ação, antes/depois resumidos).
 */
import { ratingDoPool } from '../online/migrar-rating';
import { POOLS, type PoolRating } from '../online/protocol';
import { CHAVE_AVISO } from '../economia/aviso';
import { permissoesEfetivas, type Permissoes } from '../economia/carteira';
import { CHAVE_ECONOMIA, carregarEconomia, nivelPorXp, PADRAO, validarEconomia, type Economia } from '../economia/catalogo';
import { montarCarteira } from '../economia/rotas';
import { lerLinhas, resumir } from '../metricas';
import { intVar, sha256Hex } from '../util';
import type { ContaInfo } from '../online/conta';
import { contaPorApelido, contaStub } from '../online/jogos';
import { chaveApelido } from '../online/nick';
import { renomearConta } from '../online/renomear';
import { handleAdminSocial } from '../social/admin';
import { rankingStub } from '../ranking/ranking';
import { idDm, suspensa } from '../social/routes';
import type { Deps, Env } from '../types';
import { admDoPedido } from './auth';
import { auditar, listarAuditoria, auditarLeitura } from './auditoria';
import { excluirConta } from './excluir';
import { MAX_PRESENTE, TIPOS_BAU, type TipoBau } from '../economia/skins';
import { readTextLimited } from '../body';

type Cors = Record<string, string>;
const resp = (data: unknown, status: number, cors: Cors) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });
const naoEncontrado = (cors: Cors) => resp({ erro: 'Não encontrado.', codigo: 'nao_encontrado' }, 404, cors);
const invalido = (cors: Cors, codigo = 'corpo_invalido', extra: object = {}) => resp({ erro: 'Pedido inválido.', codigo, ...extra }, 400, cors);

const ID_RE = /^[a-f0-9]{16}$/;
const MAX_CORPO = 64 * 1024;
const MAX_CORPO_PROGRESSO = 1_600_000;
const MOTIVO_MIN = 3;

async function corpo(request: Request, max = MAX_CORPO): Promise<Record<string, any> | null> {
  try {
    const t = await readTextLimited(request, max);
    if (t === null) return null;
    const v = t ? JSON.parse(t) : {};
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}
const post = (body: unknown = {}): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const dadosDe = async (env: Env, id: string): Promise<ContaInfo | null> => {
  const r = await contaStub(env, id).fetch('https://conta/dados', post());
  return r.status === 200 ? ((await r.json()) as ContaInfo) : null;
};
const motivoOk = (m: unknown): m is string => typeof m === 'string' && m.trim().length >= MOTIVO_MIN && m.length <= 200;
/** Ações em massa: contas por pedido (cerca de 4 subpedidos por conta; cabe no limite de 50 do plano grátis) e moedas por conta. */
export const MASSA_MAX = 10;
/** Contas por pedido em "dar baús" (limite de subpedidos do plano grátis). */
export const BAUS_MAX_CONTAS = 20;
export const MASSA_MAX_MOEDAS = 100_000;
const inteiro = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= max;

async function resumoEconomia(e: Economia, raw: string | null) {
  return { itens: e.itens.length, pacotes: e.pacotes.length, missoesDiarias: e.missoesDiarias.length, missoesSemanais: e.missoesSemanais.length, evento: e.evento?.nome ?? null, json: raw === null ? null : (await sha256Hex(raw)).slice(0, 12) };
}

function resumoUsuario(c: ContaInfo, now: number) {
  return {
    id: c.id, apelido: c.apelido, visto: c.visto ?? null, online: !!c.visto && now - c.visto < 120_000, jogoId: c.ativo && c.ativo.ate > now ? c.ativo.jogoId : null,
    atividade: c.atividade && c.atividade.ate > now ? c.atividade : null, rating: Math.round(c.rating), partidas: c.partidas,
    ratings: Object.fromEntries(POOLS.map((p) => [p, Math.round(ratingDoPool(c, p).rating)])) as Record<PoolRating, number>,
    suspensao: suspensa(c, now) ? c.suspensao : null, titulo: c.titulo ?? null, dados: c.dados ?? [], criadoEm: c.criadoEm, temSenha: !!c.temSenha,
    progEm: c.progEm ?? null, denuncias: c.denuncias, moedas: c.moedas ?? 0, xp: c.xp ?? 0, permissoes: permissoesEfetivas(c.permissoes, now),
  };
}

export async function handleAdminV2(request: Request, env: Env, deps: Deps, cors: Cors, path: string): Promise<Response> {
  const quem = await admDoPedido(env, request, deps.now());
  if (!quem) return naoEncontrado(cors);
  const now = deps.now();
  const metodo = request.method;
  const url = new URL(request.url);
  const sub = path.slice('/admin/v2'.length) || '/';
  const q = url.searchParams;
  const aud = (alvo: string, acao: string, antes: unknown, depois: unknown) => auditar(env, quem, alvo, acao, antes, depois, now);
  const audLer = (alvo: string, tipo: string) => auditarLeitura(env, quem, alvo, tipo, now);

  if (sub === '/eu' && metodo === 'GET') return resp({ login: quem }, 200, cors);

  // Limpa somente a conversa direta entre duas contas selecionadas; nunca afeta outros diálogos.
  if (sub === '/conversas/limpar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || typeof b.apelidoA !== 'string' || typeof b.apelidoB !== 'string' || b.apelidoA.trim().length < 3 || b.apelidoA.length > 40 || b.apelidoB.trim().length < 3 || b.apelidoB.length > 40) return invalido(cors, 'usuarios_invalidos');
    const [a, outro] = await Promise.all([contaPorApelido(env, b.apelidoA.trim()), contaPorApelido(env, b.apelidoB.trim())]);
    if (!a || !outro) return resp({ erro: 'Um dos jogadores não foi encontrado.', codigo: 'usuario_inexistente' }, 404, cors);
    if (a.id === outro.id) return invalido(cors, 'usuarios_invalidos');
    if (!env.CHATS) return resp({ erro: 'Chat indisponível no servidor.', codigo: 'social_desativado' }, 503, cors);
    const conversa = await idDm(a.id, outro.id);
    const r = await env.CHATS.get(env.CHATS.idFromName(conversa)).fetch('https://chat/adm/limpar', post({ a: a.id, b: outro.id }));
    const resultado = await r.json().catch(() => ({})) as Record<string, unknown>;
    if (!r.ok) return resp(resultado, r.status, cors);
    await aud(`${a.apelido} ↔ ${outro.apelido}`, 'conversa:limpar', { conversa, participantes: [a.id, outro.id] }, { mensagensRemovidas: resultado.mensagensRemovidas ?? 0 });
    return resp({ ok: true, a: a.apelido, b: outro.apelido, mensagensRemovidas: resultado.mensagensRemovidas ?? 0 }, 200, cors);
  }


  // ---------------- retenção (métricas anônimas) ----------------
  if (sub === '/metricas' && metodo === 'GET') {
    const semanas = intVar(q.get('semanas') ?? undefined, 8, 1, 26);
    const hoje = new Date(now).toISOString().slice(0, 10);
    return resp({ ...resumir(await lerLinhas(env, hoje, semanas), hoje, semanas), banco: !!env.DB }, 200, cors);
  }

  // ---------------- usuários ----------------
  if (sub === '/usuarios' && metodo === 'GET') {
    const limite = intVar(q.get('limite') ?? undefined, 50, 1, 50);
    const termo = (q.get('q') ?? '').trim();
    const cursor = q.get('cursor') || undefined;
    const l = (await env.KV.list?.({ prefix: 'ativ:', limit: limite, cursor })) ?? { keys: [] as { name: string }[] };
    let ids = l.keys.map((k) => k.name.slice(5));
    if (termo) {
      // busca por parte do apelido (índice ativ:<id> = apelido), uma página do índice por pedido; na 1ª página põe o apelido exato na frente
      const alvo = chaveApelido(termo);
      const aps = await Promise.all(ids.map(async (id) => [id, (await env.KV.get(`ativ:${id}`)) ?? ''] as const));
      ids = aps.filter(([, a]) => chaveApelido(a).includes(alvo)).map(([id]) => id);
      if (!cursor && termo.length >= 3 && termo.length <= 40) {
        const exato = await contaPorApelido(env, termo).catch(() => null);
        if (exato) ids = [exato.id, ...ids.filter((x) => x !== exato.id)];
      }
    }
    const contas = (await Promise.all(ids.map((id) => dadosDe(env, id)))).filter((c): c is ContaInfo => !!c);
    return resp({ usuarios: contas.map((c) => resumoUsuario(c, now)), proximo: l.list_complete === false ? (l.cursor ?? null) : null }, 200, cors);
  }

  const mu = /^\/usuarios\/([a-f0-9]{16})(?:\/([a-z]+))?$/.exec(sub);
  if (mu) {
    const id = mu[1];
    const acao = mu[2];
    if (!ID_RE.test(id)) return naoEncontrado(cors);
    const c = await dadosDe(env, id);
    if (!c) return resp({ erro: 'Jogador não encontrado.', codigo: 'usuario_inexistente' }, 404, cors);

    if (!acao && metodo === 'GET') {
      // ficha completa: tudo menos hash de senha e tokens (nem o e-mail sai dos outros endpoints; aqui é o ADM)
      // cada parte é opcional: se uma falhar, a ficha abre assim mesmo (com o campo vazio)
      const lerDo = async <T>(rota: string, corpoDo: unknown = {}): Promise<T | null> => {
        try { const r = await contaStub(env, id).fetch(`https://conta/${rota}`, post(corpoDo)); return r.ok ? ((await r.json()) as T) : null; } catch { return null; }
      };
      const [em, soc, alvo] = await Promise.all([
        lerDo<{ email?: string | null }>('email'), lerDo<{ maior13?: boolean | null }>('soc/get'), lerDo<{ tokens?: unknown[] }>('push/alvo', { de: '' }),
      ]);
      const email = em?.email ?? null;
      const idade = soc?.maior13 ?? null;
      const push = Array.isArray(alvo?.tokens) ? alvo.tokens.length : 0;
      const eco = await carregarEconomia(env);
      await audLer(c.apelido ?? id, 'ficha');
      return resp({ ...c, email, maior13: idade, aparelhosPush: push, nivel: nivelPorXp(c.xp ?? 0, eco.nivel), permissoesEfetivas: permissoesEfetivas(c.permissoes, now), suspensa: suspensa(c, now) }, 200, cors);
    }
    if (acao === 'liga' && metodo === 'GET') {
      const st = rankingStub(env);
      if (!st) return resp({ erro: 'Rankings desligados no servidor.', codigo: 'ranking_desativado' }, 503, cors);
      const r = await st.fetch('https://ranking/adm/conta', post({ id }));
      return resp(await r.json(), r.status, cors);
    }
    if (acao === 'carteira' && metodo === 'GET') { await audLer(c.apelido ?? id, 'carteira'); return resp(await montarCarteira(env, id, now, undefined, false), 200, cors); }
    if (acao === 'progresso' && metodo === 'GET') { await audLer(c.apelido ?? id, 'progresso'); return resp(await (await contaStub(env, id).fetch('https://conta/prog', post())).json(), 200, cors); }
    if (!acao || metodo !== 'POST') return naoEncontrado(cors);

    const b = await corpo(request, acao === 'progresso' ? MAX_CORPO_PROGRESSO : MAX_CORPO);
    if (!b) return invalido(cors);
    const alvo = `${c.apelido} (${c.id})`;
    const pedir = (rota: string, corpoDo: unknown) => contaStub(env, id).fetch(`https://conta/${rota}`, post(corpoDo));

    switch (acao) {
      case 'idade': {
        // a pedido do responsável: o jogador não muda de "menor de 13" para "13+" sozinho
        if (typeof b.maior13 !== 'boolean') return invalido(cors);
        const antes = ((await (await pedir('soc/get', {})).json()) as { maior13?: boolean | null; conversas?: { id: string }[] });
        const r = await pedir('soc/idade', { maior13: b.maior13, adm: true });
        if (r.status !== 200) return resp(await r.json().catch(() => ({})), r.status, cors);
        // a trava do chat (só frases prontas) acompanha a idade nas conversas que já existem
        if (env.CHATS) {
          for (const cv of antes.conversas ?? []) {
            await env.CHATS.get(env.CHATS.idFromName(cv.id)).fetch('https://chat/flag', post({ id, maior13: b.maior13 })).catch(() => undefined);
          }
        }
        await aud(alvo, `idade:${b.maior13 ? '13+' : 'menor'}`, { maior13: antes.maior13 ?? null }, { maior13: b.maior13 });
        return resp({ maior13: b.maior13 }, 200, cors);
      }
      case 'dados': {
        // títulos (t:id) e conquistas (m:id) dados pela administração
        if (typeof b.item !== 'string' || !/^[tm]:[a-z0-9_-]{1,40}$/i.test(b.item)) return invalido(cors);
        const r = await pedir('dar', { item: b.item, dar: b.dar !== false });
        if (r.status !== 200) return resp(await r.json(), r.status, cors);
        const j = (await r.json()) as { dados: string[] };
        await aud(alvo, `dados:${b.dar === false ? 'tirar' : 'dar'}:${b.item}`, c.dados ?? [], j.dados);
        return resp(j, 200, cors);
      }
      case 'moedas': {
        if (!inteiro(b.delta, 10_000_000) || b.delta === 0 || !motivoOk(b.motivo)) return invalido(cors, 'moedas_invalido');
        const r = await pedir('eco/ajustar', { delta: b.delta, motivo: `adm:${quem}: ${b.motivo.trim()}` });
        const j = (await r.json()) as { saldo?: number; codigo?: string };
        if (r.status !== 200) return resp({ erro: j.codigo === 'saldo_insuficiente' ? 'O saldo ficaria negativo.' : 'Falha.', codigo: j.codigo }, r.status === 402 ? 409 : r.status, cors);
        await aud(alvo, `moedas:${b.delta > 0 ? '+' : ''}${b.delta}`, { moedas: c.moedas ?? 0 }, { moedas: j.saldo, motivo: b.motivo.trim() });
        return resp({ saldo: j.saldo }, 200, cors);
      }
      case 'trocas': {
        // fraude: bloqueia (ou libera) trocas com amigos e envio de moedas desta conta
        if (typeof b.bloquear !== 'boolean' || !motivoOk(b.motivo)) return invalido(cors);
        const r = await pedir('eco/trocas/bloquear', { bloquear: b.bloquear });
        if (r.status !== 200) return resp(await r.json().catch(() => ({})), r.status, cors);
        const antes = !!(c as { trocas?: { bloqueado?: boolean } }).trocas?.bloqueado;
        await aud(alvo, `trocas:${b.bloquear ? 'bloquear' : 'liberar'}`, { bloqueado: antes }, { bloqueado: b.bloquear, motivo: b.motivo.trim() });
        return resp({ bloqueado: b.bloquear }, 200, cors);
      }
      case 'xp': {
        if (!inteiro(b.delta, 10_000_000) || b.delta === 0 || !motivoOk(b.motivo)) return invalido(cors, 'xp_invalido');
        const r = await pedir('eco/xp', { n: b.delta });
        if (r.status !== 200) return resp(await r.json().catch(() => ({})), r.status, cors);
        const j = (await r.json()) as { xp: number };
        await aud(alvo, `xp:${b.delta > 0 ? '+' : ''}${b.delta}`, { xp: c.xp ?? 0 }, { xp: j.xp, motivo: b.motivo.trim() });
        return resp(j, 200, cors);
      }
      case 'inventario': {
        if (typeof b.itemId !== 'string') return invalido(cors);
        const r = await pedir('eco/inventario', { itemId: b.itemId, dar: b.dar !== false });
        if (r.status !== 200) return resp(await r.json(), r.status, cors);
        const j = (await r.json()) as { inventario: string[] };
        await aud(alvo, `inventario:${b.dar === false ? 'tirar' : 'dar'}:${b.itemId}`, c.inventario ?? [], j.inventario);
        return resp(j, 200, cors);
      }
      case 'permissoes': {
        const r = await pedir('eco/permissoes', { permissoes: b.permissoes });
        if (r.status !== 200) return invalido(cors, 'permissoes_invalidas');
        const j = (await r.json()) as { permissoes: Permissoes };
        await aud(alvo, 'permissoes', c.permissoes ?? {}, j.permissoes);
        return resp({ ...j, efetivas: permissoesEfetivas(j.permissoes, now) }, 200, cors);
      }
      case 'suspensao': {
        const dur = b.duracao;
        const sr = dur === 'remover'
          ? await handleAdminSocial(new Request(request.url, { method: 'POST', body: JSON.stringify({ apelido: c.apelido }) }), env, cors, now, '/online/admin/suspensao/remover')
          : await handleAdminSocial(new Request(request.url, { method: 'POST', body: JSON.stringify({ apelido: c.apelido, duracao: dur, motivo: typeof b.motivo === 'string' ? b.motivo : undefined }) }), env, cors, now, '/online/admin/suspender');
        if (!sr || sr.status !== 200) return sr ?? invalido(cors);
        await aud(alvo, `suspensao:${String(dur)}`, c.suspensao ?? null, { duracao: dur, motivo: typeof b.motivo === 'string' ? b.motivo.slice(0, 200) : null });
        return sr;
      }
      case 'excluir': {
        // {confirmar: apelido exato, motivo}: apaga a conta de vez (LGPD)
        if (b.confirmar !== c.apelido) return invalido(cors, 'confirmacao_invalida');
        if (!motivoOk(b.motivo)) return invalido(cors, 'motivo_obrigatorio');
        await excluirConta(env, c, now);
        // o registro guarda só o id e o motivo: o apelido excluído não volta a ser gravado
        await aud(`conta excluída (${id})`, 'conta:excluir', null, { motivo: b.motivo.trim() });
        return resp({ ok: true }, 200, cors);
      }
      case 'liga': {
        // {div?, escudos?, tirarDoGrupo?}: ajusta a liga semanal (ex.: trapaceiro sai do grupo da semana)
        const st = rankingStub(env);
        if (!st) return resp({ erro: 'Rankings desligados no servidor.', codigo: 'ranking_desativado' }, 503, cors);
        if (b.div === undefined && b.escudos === undefined && b.tirarDoGrupo !== true) return invalido(cors);
        if (!motivoOk(b.motivo)) return invalido(cors, 'motivo_obrigatorio');
        const r = await st.fetch('https://ranking/adm/ajustar', post({ id, div: b.div, escudos: b.escudos, tirarDoGrupo: b.tirarDoGrupo === true }));
        const j = (await r.json()) as { antes?: unknown; depois?: unknown };
        if (r.status !== 200) return resp(j, r.status, cors);
        await aud(alvo, b.tirarDoGrupo === true ? 'liga:tirar-do-grupo' : 'liga:ajustar', j.antes, { ...(j.depois as object), motivo: b.motivo.trim() });
        return resp(j, 200, cors);
      }
      case 'ranking': {
        // {oculto:boolean}: tira (ou devolve) a conta dos rankings públicos
        if (typeof b.oculto !== 'boolean') return invalido(cors);
        const r = await pedir('rank/adm', { oculto: b.oculto });
        if (r.status !== 200) return resp(await r.json(), r.status, cors);
        await aud(alvo, `ranking:${b.oculto ? 'ocultar' : 'mostrar'}`, { oculto: !!c.rankOcultoAdm }, { oculto: b.oculto });
        return resp(await r.json(), 200, cors);
      }
      case 'senha': {
        const r = await pedir('senha', { senha: b.senha, forcar: true });
        if (r.status !== 200) return resp({ erro: 'A senha precisa ter de 6 a 100 caracteres.', codigo: 'senha_invalida' }, 400, cors);
        await aud(alvo, 'senha:redefinida', { temSenha: !!c.temSenha }, { temSenha: true }); // nunca registra a senha
        return resp({ ok: true }, 200, cors);
      }
      case 'email': {
        const antes = ((await (await pedir('email', {})).json()) as { email: string | null }).email;
        const r = await pedir('email/set', { email: b.email });
        if (r.status !== 200) return resp({ erro: 'E-mail inválido.', codigo: 'email_invalido' }, 400, cors);
        await aud(alvo, 'email', { email: mascarar(antes) }, { email: mascarar(String(b.email).trim().toLowerCase()) });
        return resp({ ok: true }, 200, cors);
      }
      case 'apelido': {
        const r = await renomearConta(env, c, b.apelido, now, true);
        if (!r.ok) return resp({ codigo: r.codigo }, r.status, cors);
        await aud(alvo, 'apelido', { apelido: c.apelido }, { apelido: r.conta.apelido });
        return resp({ apelido: r.conta.apelido }, 200, cors);
      }
      case 'titulo': {
        if (b.id !== null && (typeof b.id !== 'string' || !/^[a-z0-9-]{2,32}$/.test(b.id))) return invalido(cors);
        const r = await pedir('titulo', { id: b.id });
        if (r.status === 200) await aud(alvo, 'titulo', { titulo: c.titulo ?? null }, { titulo: b.id });
        return resp(await r.json(), r.status, cors);
      }
      case 'progresso': {
        // {dados: "<json do app>"} substitui o progresso guardado da Escola; {apagar:true} apaga
        if (b.apagar === true) {
          await pedir('prog/del', {});
          await aud(alvo, 'progresso:apagar', { progEm: c.progEm ?? null }, null);
          return resp({ ok: true }, 200, cors);
        }
        if (typeof b.dados !== 'string') return invalido(cors);
        try { JSON.parse(b.dados); } catch { return invalido(cors, 'progresso_invalido'); }
        const r = await contaStub(env, id).fetch('https://conta/prog/set', { method: 'POST', body: b.dados });
        if (r.status !== 200) return resp(await r.json(), r.status, cors);
        await aud(alvo, 'progresso:substituir', { progEm: c.progEm ?? null }, { bytes: b.dados.length });
        return resp(await r.json(), 200, cors);
      }
    }
    return naoEncontrado(cors);
  }

  // ---------------- economia ----------------
  if (sub === '/economia' && metodo === 'GET') {
    const raw = await env.KV.get(CHAVE_ECONOMIA);
    let valida = true;
    let erros: string[] = [];
    if (raw) {
      try { const r = validarEconomia(JSON.parse(raw)); if (!r.ok) { valida = false; erros = r.erros; } } catch { valida = false; erros = ['JSON ilegível']; }
    }
    return resp({ efetiva: await carregarEconomia(env), personalizada: raw ? safeParse(raw) : null, valida, erros, padrao: PADRAO }, 200, cors);
  }
  if (sub === '/economia' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b) return invalido(cors);
    const antesRaw = await env.KV.get(CHAVE_ECONOMIA);
    const antes = await resumoEconomia(await carregarEconomia(env), antesRaw);
    if (b.restaurar === true) {
      await env.KV.delete(CHAVE_ECONOMIA);
      await aud('economia', 'economia:restaurar-padrao', antes, await resumoEconomia(structuredClone(PADRAO), null));
      return resp({ ok: true, efetiva: structuredClone(PADRAO) }, 200, cors);
    }
    const v = validarEconomia(b.economia);
    if (!v.ok) return resp({ erro: 'Economia inválida.', codigo: 'economia_invalida', erros: v.erros }, 400, cors);
    const raw = JSON.stringify(b.economia);
    await env.KV.put(CHAVE_ECONOMIA, raw);
    await aud('economia', 'economia:gravar', antes, await resumoEconomia(v.economia, raw));
    return resp({ ok: true, efetiva: v.economia }, 200, cors);
  }

  // ---------------- aviso global ----------------
  if (sub === '/aviso' && metodo === 'GET') return resp({ aviso: safeParse((await env.KV.get(CHAVE_AVISO)) ?? 'null') }, 200, cors);
  if (sub === '/aviso' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b) return invalido(cors);
    const antes = safeParse((await env.KV.get(CHAVE_AVISO)) ?? 'null');
    if (b.remover === true) {
      await env.KV.delete(CHAVE_AVISO);
      await aud('aviso', 'aviso:remover', antes, null);
      return resp({ ok: true }, 200, cors);
    }
    if (typeof b.texto !== 'string' || b.texto.trim().length < 1 || b.texto.length > 300 || typeof b.ate !== 'number' || !Number.isFinite(b.ate) || b.ate <= now || b.ate > now + 90 * 86_400_000) {
      return invalido(cors, 'aviso_invalido');
    }
    const aviso = { texto: b.texto.trim(), ate: Math.floor(b.ate), em: now };
    await env.KV.put(CHAVE_AVISO, JSON.stringify(aviso), { expirationTtl: Math.max(60, Math.ceil((aviso.ate - now) / 1000)) });
    await aud('aviso', 'aviso:gravar', antes, { texto: aviso.texto.slice(0, 80), ate: aviso.ate });
    return resp({ ok: true, aviso: { texto: aviso.texto, ate: aviso.ate } }, 200, cors);
  }

  // ---------------- moderação (social/admin.ts) e revisão de fair play ----------------
  const mm = /^\/moderacao\/(.+)$/.exec(sub);
  if (mm) {
    const logico = `/online/admin/${mm[1]}`;
    const escreve = metodo !== 'GET';
    const resumo = escreve ? await resumoCorpoModeracao(request) : null;
    const r = await handleAdminSocial(request, env, cors, now, logico);
    if (!r) return naoEncontrado(cors);
    // leituras de conteúdo pessoal (conversa denunciada, mídia, consulta de conta) também ficam registradas
    if (!escreve && r.status < 400 && mm[1] !== 'denuncias') await audLer(String(q.get('apelido') ?? mm[1]).slice(0, 60), `moderacao:${mm[1].split('/')[0]}`);
    if (escreve && r.status < 400) await aud(String(resumo?.apelido ?? mm[1]), `moderacao:${mm[1].replace(/[a-f0-9]{24}/g, ':id').slice(0, 60)}`, null, { ...resumo, status: r.status });
    return r;
  }
  if (sub === '/revisao' && metodo === 'GET') {
    const listar = async (prefix: string) => {
      const l = (await env.KV.list?.({ prefix, limit: 100 })) ?? { keys: [] };
      return Promise.all(l.keys.map(async (k) => safeParse((await env.KV.get(k.name)) ?? 'null')));
    };
    return resp({ marcacoes: await listar('fp:'), denuncias: await listar('rep:') }, 200, cors);
  }

  // ---------------- ações em massa ----------------
  // POST /massa/moedas {apelidos[], delta, motivo, lote, simular?}: dá moedas a até MASSA_MAX contas por pedido (o site manda em lotes).
  // `lote` torna a ação idempotente: repetir o mesmo lote não credita duas vezes a mesma conta.
  if (sub === '/massa/moedas' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || !Array.isArray(b.apelidos) || b.apelidos.length === 0 || b.apelidos.length > MASSA_MAX) return invalido(cors, 'lista_invalida');
    const vistos = new Set<string>();
    const apelidos = (b.apelidos as unknown[]).map((x) => (typeof x === 'string' ? x.trim() : '')).filter((x) => {
      if (x.length < 2 || x.length > 40 || vistos.has(x.toLowerCase())) return false;
      vistos.add(x.toLowerCase());
      return true;
    });
    if (apelidos.length === 0) return invalido(cors, 'lista_invalida');
    const simular = b.simular === true;
    if (!simular && (!inteiro(b.delta, MASSA_MAX_MOEDAS) || b.delta <= 0 || !motivoOk(b.motivo) || typeof b.lote !== 'string' || !/^[\w-]{8,40}$/.test(b.lote))) return invalido(cors, 'massa_invalida');
    const resultados: { apelido: string; id?: string; estado: 'ok' | 'ja_feito' | 'nao_encontrado' | 'falhou' | 'encontrado'; saldo?: number }[] = [];
    for (const ap of apelidos) {
      const c = await contaPorApelido(env, ap);
      if (!c) { resultados.push({ apelido: ap, estado: 'nao_encontrado' }); continue; }
      if (simular) { resultados.push({ apelido: c.apelido, id: c.id, estado: 'encontrado' }); continue; }
      const r = await contaStub(env, c.id).fetch('https://conta/eco/ajustar', post({ delta: b.delta, motivo: `adm:${quem}: ${String(b.motivo).trim()}`, lote: b.lote }));
      if (r.status !== 200) { resultados.push({ apelido: c.apelido, id: c.id, estado: 'falhou' }); continue; }
      const j = (await r.json()) as { saldo?: number; repetido?: boolean };
      if (j.repetido) { resultados.push({ apelido: c.apelido, id: c.id, estado: 'ja_feito', saldo: j.saldo }); continue; }
      await aud(`${c.apelido} (${c.id})`, `moedas:+${b.delta}`, { moedas: c.moedas ?? 0 }, { moedas: j.saldo, motivo: String(b.motivo).trim(), lote: b.lote });
      resultados.push({ apelido: c.apelido, id: c.id, estado: 'ok', saldo: j.saldo });
    }
    return resp({ resultados }, 200, cors);
  }

  // ---------------- reiniciar ratings ----------------
  // POST /ratings/reiniciar {confirmacao:'REINICIAR RATINGS', lote, desfazer?, cursor?}: uma página (até 25 contas) do índice ativ:
  // por pedido; o site repete com `proximo` até acabar. Cada conta guarda cópia antes (desfazer com o mesmo lote).
  if (sub === '/ratings/reiniciar' && metodo === 'POST') {
    const b = await corpo(request);
    if (!b || b.confirmacao !== 'REINICIAR RATINGS' || typeof b.lote !== 'string' || !/^[\w-]{8,40}$/.test(b.lote)) return invalido(cors, 'confirmacao_invalida');
    const desfazer = b.desfazer === true;
    const l = (await env.KV.list?.({ prefix: 'ativ:', limit: 25, cursor: typeof b.cursor === 'string' && b.cursor ? b.cursor : undefined })) ?? { keys: [] as { name: string }[] };
    let feitas = 0, repetidas = 0, falhas = 0;
    for (const k of l.keys) {
      try {
        const r = await contaStub(env, k.name.slice(5)).fetch(`https://conta/rating/${desfazer ? 'desfazer' : 'reiniciar'}`, post({ lote: b.lote }));
        const j = r.ok ? ((await r.json()) as { ok?: boolean; repetido?: boolean; semCopia?: boolean }) : null;
        if (j?.ok) feitas++; else if (j?.repetido || j?.semCopia) repetidas++; else falhas++;
      } catch { falhas++; }
    }
    if (feitas) await aud('todas as contas', desfazer ? 'ratings:desfazer' : 'ratings:reiniciar', null, { lote: b.lote, contas: feitas });
    return resp({ feitas, repetidas, falhas, proximo: l.list_complete === false ? (l.cursor ?? null) : null }, 200, cors);
  }

  // ---------------- baús ----------------
  // POST /baus/dar {ids[], bau, qtd, motivo?}: baús pendentes para os jogadores selecionados (até BAUS_MAX_CONTAS por pedido)
  if (sub === '/baus/dar' && metodo === 'POST') {
    const b = await corpo(request);
    const ids = Array.isArray(b?.ids) ? [...new Set((b!.ids as unknown[]).filter((x): x is string => typeof x === 'string' && ID_RE.test(x)))] : [];
    const bau = b?.bau as TipoBau;
    if (!b || !ids.length || ids.length > BAUS_MAX_CONTAS || !TIPOS_BAU.includes(bau) || !inteiro(b.qtd, MAX_PRESENTE) || b.qtd < 1) return invalido(cors, 'baus_invalido');
    const motivo = typeof b.motivo === 'string' ? b.motivo.trim().slice(0, 200) : '';
    const resultados: { id: string; apelido?: string; estado: 'ok' | 'nao_encontrado' | 'falhou' }[] = [];
    for (const id of ids) {
      const c = await dadosDe(env, id);
      if (!c) { resultados.push({ id, estado: 'nao_encontrado' }); continue; }
      const r = await contaStub(env, id).fetch('https://conta/eco/baus/dar', post({ bau, qtd: b.qtd }));
      if (r.status !== 200) { resultados.push({ id, apelido: c.apelido, estado: 'falhou' }); continue; }
      await aud(`${c.apelido} (${id})`, `baus:+${b.qtd}:${bau}`, null, { motivo });
      resultados.push({ id, apelido: c.apelido, estado: 'ok' });
    }
    return resp({ resultados }, 200, cors);
  }

  // ---------------- ligas ----------------
  if (sub === '/ligas' && metodo === 'GET') {
    const st = rankingStub(env);
    if (!st) return resp({ erro: 'Rankings desligados no servidor.', codigo: 'ranking_desativado' }, 503, cors);
    const d = q.get('div');
    if (d !== null && d !== '' && !/^\d$/.test(d)) return invalido(cors);
    const r = await st.fetch('https://ranking/adm/ligas', post({ div: d === null || d === '' ? null : Number(d) }));
    return resp(await r.json(), r.status, cors);
  }

  // ---------------- auditoria ----------------
  if (sub === '/auditoria' && metodo === 'GET') {
    return resp(await listarAuditoria(env, intVar(q.get('limite') ?? undefined, 50, 1, 100), q.get('cursor') || undefined), 200, cors);
  }

  return naoEncontrado(cors);
}

/** E-mail mascarado na auditoria (ana@x.com -> a**@x.com). */
function mascarar(e: string | null): string | null {
  if (!e) return null;
  const [u, d] = e.split('@');
  return `${u.slice(0, 1)}**@${d ?? ''}`;
}
function safeParse(raw: string): unknown {
  try { return JSON.parse(raw); } catch { return null; }
}
async function resumoCorpoModeracao(request: Request): Promise<{ apelido?: string; duracao?: string; motivo?: string; nota?: string } | null> {
  try {
    const t = await readTextLimited(request.clone(), MAX_CORPO);
    if (t === null) return null;
    const b = JSON.parse(t) as Record<string, unknown>;
    const s = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : undefined);
    return { apelido: s(b.apelido, 40), duracao: s(b.duracao, 20), motivo: s(b.motivo, 200), nota: s(b.nota, 200) };
  } catch {
    return null;
  }
}
