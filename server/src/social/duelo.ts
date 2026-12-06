// L10 (duelo de puzzles assíncrono entre amigos) e L16 (Lance da turma). Estado no KV; tudo só entre amigos aceitos.
// Sem texto livre (serve a menores de 13): só ids de puzzle, números e lances UCI validados.
import { Chess } from 'chess.js';
import { counterOp } from '../limits';
import type { Deps, Env } from '../types';
import type { ContaInfo } from '../online/conta';
import type { SocRec } from './soc';

type Cors = Record<string, string>;

export const DUELO_PUZZLES = 5;
export const DUELO_MAX_ABERTOS = 5;
export const DUELO_EXPIRA_MS = 7 * 86_400_000;
export const DUELO_MAX_MS = 30 * 60_000; // tempo total aceito por série
export const TURMA_PRAZO_MS = 120_000;
export const TURMA_MAX_CONVIDADOS = 10;
export const TURMA_MAX_ATIVAS = 2;
export const TURMA_VIDA_MS = 6 * 3600_000;

export const ID_PUZZLE_RE = /^[A-Za-z0-9]{3,12}$/;
const ID_RE = /^[a-f0-9]{16}$/;
const SESSAO_RE = /^[a-f0-9]{16}$/;

export interface ResultadoDuelo { acertos: number; ms: number; em: number }
export interface DueloRec {
  id: string; de: string; deApelido: string; para: string; paraApelido: string;
  puzzles: string[]; criadoEm: number; expiraEm: number; res: Record<string, ResultadoDuelo>;
}
export type EstadoDuelo = 'aguardando' | 'concluido' | 'expirado';

export function estadoDuelo(d: DueloRec, now: number): EstadoDuelo {
  if (d.res[d.de] && d.res[d.para]) return 'concluido';
  return now >= d.expiraEm ? 'expirado' : 'aguardando';
}
/** Vencedor: mais acertos; empate no tempo; empate total = null (empate). Só vale com os dois resultados. */
export function vencedorDuelo(d: DueloRec): string | null {
  const a = d.res[d.de], b = d.res[d.para];
  if (!a || !b) return null;
  if (a.acertos !== b.acertos) return a.acertos > b.acertos ? d.de : d.para;
  if (a.ms !== b.ms) return a.ms < b.ms ? d.de : d.para;
  return null;
}
export function puzzlesValidos(p: unknown): p is string[] {
  return Array.isArray(p) && p.length === DUELO_PUZZLES && p.every((x) => typeof x === 'string' && ID_PUZZLE_RE.test(x)) && new Set(p).size === DUELO_PUZZLES;
}
export function resultadoValido(b: any): b is { acertos: number; ms: number } {
  return !!b && Number.isInteger(b.acertos) && b.acertos >= 0 && b.acertos <= DUELO_PUZZLES && Number.isFinite(b.ms) && b.ms >= 0 && b.ms <= DUELO_MAX_MS;
}

/** Visão de um duelo para quem pergunta (resultado do outro só aparece quando os dois terminaram). */
export function visaoDuelo(d: DueloRec, eu: string, now: number) {
  const estado = estadoDuelo(d, now);
  const outro = d.de === eu ? d.para : d.de;
  const meu = d.res[eu];
  const dele = d.res[outro];
  const v = estado === 'concluido' ? vencedorDuelo(d) : null;
  return {
    id: d.id, estado, puzzles: d.puzzles, expiraEm: d.expiraEm, criadoEm: d.criadoEm,
    desafiante: d.de === eu, outro: { id: outro, apelido: d.de === eu ? d.paraApelido : d.deApelido },
    suaVez: estado === 'aguardando' && !meu,
    eleTerminou: !!dele,
    meu: meu ? { acertos: meu.acertos, ms: meu.ms } : undefined,
    dele: estado === 'concluido' && dele ? { acertos: dele.acertos, ms: dele.ms } : undefined,
    vencedor: estado === 'concluido' ? (v === null ? 'empate' : v === eu ? 'eu' : 'ele') : undefined,
  };
}

// ---------- Lance da turma ----------
export interface TurmaRec {
  id: string; dono: string; donoApelido: string; convidados: { id: string; apelido: string }[];
  criadoEm: number; expiraEm: number; encerrada: boolean;
  rodada?: { n: number; fen: string; ate: number; votos: Record<string, { uci: string; em: number }>; fechada: boolean; vencedor?: string | null };
}
export interface Apuracao { uci: string | null; contagem: Record<string, number>; total: number }

/** Mais votado; empate: quem recebeu o primeiro voto entre os empatados. Sem votos: uci null (o dono escolhe). */
export function apurarVotos(votos: Record<string, { uci: string; em: number }>): Apuracao {
  const contagem: Record<string, number> = {};
  const primeiro: Record<string, number> = {};
  let total = 0;
  for (const v of Object.values(votos)) {
    total++;
    contagem[v.uci] = (contagem[v.uci] ?? 0) + 1;
    primeiro[v.uci] = Math.min(primeiro[v.uci] ?? Infinity, v.em);
  }
  let melhor: string | null = null;
  for (const u of Object.keys(contagem)) {
    if (melhor === null || contagem[u] > contagem[melhor] || (contagem[u] === contagem[melhor] && primeiro[u] < primeiro[melhor])) melhor = u;
  }
  return { uci: melhor, contagem, total };
}
export function lanceLegal(fen: string, uci: string): boolean {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return false;
  try {
    new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
    return true;
  } catch { return false; }
}
export function rodadaEncerravel(t: TurmaRec, now: number): boolean {
  const r = t.rodada;
  if (!r || r.fechada) return false;
  return now >= r.ate || t.convidados.every((c) => r.votos[c.id]);
}
function visaoTurma(t: TurmaRec, eu: string, now: number) {
  const r = t.rodada;
  const ap = r ? apurarVotos(r.votos) : undefined;
  return {
    id: t.id, dono: { id: t.dono, apelido: t.donoApelido }, souDono: t.dono === eu, convidados: t.convidados,
    encerrada: t.encerrada || now >= t.expiraEm, expiraEm: t.expiraEm,
    rodada: r && {
      n: r.n, fen: r.fen, ate: r.ate, fechada: r.fechada, vencedor: r.vencedor, encerravel: rodadaEncerravel(t, now),
      contagem: ap!.contagem, votaram: ap!.total, de: t.convidados.length,
      meuVoto: r.votos[eu]?.uci,
      // só o dono vê quem votou em quê não é necessário: contagem basta
    },
  };
}

const MSGS: Record<string, string> = {
  corpo_invalido: 'Pedido inválido.',
  so_amigos: 'Isso só é possível entre amigos.',
  bloqueado: 'Você bloqueou este jogador. Desbloqueie antes.',
  puzzles_invalidos: 'A série precisa de 5 puzzles diferentes.',
  limite_duelos: 'Você já tem duelos abertos demais. Espere terminarem ou expirarem.',
  duelo_repetido: 'Já existe um duelo aberto com este amigo.',
  duelo_inexistente: 'Duelo não encontrado.',
  duelo_expirado: 'Este duelo expirou.',
  duelo_ja_jogado: 'Você já jogou este duelo.',
  resultado_invalido: 'Resultado inválido.',
  muitas_requisicoes: 'Calma! Muitas tentativas, espere um pouco.',
  turma_inexistente: 'Sessão da turma não encontrada.',
  turma_encerrada: 'Esta sessão da turma terminou.',
  limite_turmas: 'Você já tem sessões abertas demais.',
  convidados_invalidos: 'Escolha de 1 a 10 amigos.',
  sem_permissao: 'Sem permissão.',
  rodada_inexistente: 'Não há votação aberta.',
  rodada_fechada: 'A votação já fechou.',
  lance_invalido: 'Lance inválido.',
  posicao_invalida: 'Posição inválida.',
  votacao_aberta: 'A votação ainda está aberta.',
};
function resp(data: unknown, status: number, cors: Cors): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cors } });
}
const falha = (codigo: string, status: number, cors: Cors) => resp({ erro: MSGS[codigo] ?? codigo, codigo }, status, cors);

async function lerCorpo(request: Request): Promise<Record<string, any> | null> {
  try {
    const t = await request.text();
    if (t.length > 4096) return null;
    const v = t ? JSON.parse(t) : {};
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch { return null; }
}
async function lerJson<T>(env: Env, k: string): Promise<T | null> {
  const t = await env.KV.get(k);
  if (!t) return null;
  try { return JSON.parse(t) as T; } catch { return null; }
}
const idx = (c: string) => `dueloi:${c}`;
const idxT = (c: string) => `turmai:${c}`;
async function lerIdx(env: Env, k: string): Promise<string[]> {
  return (await lerJson<string[]>(env, k)) ?? [];
}
async function addIdx(env: Env, k: string, id: string): Promise<void> {
  const l = [id, ...(await lerIdx(env, k)).filter((x) => x !== id)].slice(0, 40);
  await env.KV.put(k, JSON.stringify(l), { expirationTtl: 8 * 86_400 });
}
function novoIdLocal(): string {
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const TTL_DUELO = 14 * 86_400; // guarda o resultado alguns dias depois de expirar

export async function listarDuelos(env: Env, conta: string): Promise<DueloRec[]> {
  const ids = await lerIdx(env, idx(conta));
  const r = await Promise.all(ids.map((i) => lerJson<DueloRec>(env, `duelo:${i}`)));
  return r.filter((d): d is DueloRec => !!d && (d.de === conta || d.para === conta));
}

/** Pedaço opcional de /online/avisos: duelos esperando a vez de `conta` e resultados novos (concluídos nas últimas 48 h). */
export async function avisosDuelos(env: Env, conta: string, now: number): Promise<{ pendentes: { id: string; de: string; expiraEm: number }[]; resultados: { id: string; outro: string; vencedor: string }[] } | undefined> {
  try {
    const l = await listarDuelos(env, conta);
    const pendentes = l.filter((d) => estadoDuelo(d, now) === 'aguardando' && !d.res[conta]).map((d) => ({ id: d.id, de: d.de === conta ? d.paraApelido : d.deApelido, expiraEm: d.expiraEm }));
    const resultados = l.filter((d) => estadoDuelo(d, now) === 'concluido' && now - Math.max(...Object.values(d.res).map((x) => x.em)) < 48 * 3600_000)
      .map((d) => { const v = visaoDuelo(d, conta, now); return { id: d.id, outro: v.outro.apelido, vencedor: v.vencedor! }; });
    return pendentes.length || resultados.length ? { pendentes, resultados } : undefined;
  } catch { return undefined; }
}

/** Rotas /duelos* e /turma*. Devolve null se o caminho não for destas rotas. */
export async function handleDuelo(request: Request, path: string, env: Env, deps: Deps, cors: Cors, eu: ContaInfo, meuSoc: SocRec): Promise<Response | null> {
  const metodo = request.method;
  const now = deps.now();
  const dia = Math.floor(now / 86_400_000);
  const limite = async (nome: string, max: number) => (await counterOp(env, `social:${nome}:${eu.id}:${dia}`, { op: 'incr', limit: max, ttl: 172_800 })).ok;
  const ehAmigo = (id: string) => meuSoc.amigos.some((a) => a.id === id);

  // ---- duelos ----
  if (path === '/duelos' && metodo === 'GET') {
    const l = await listarDuelos(env, eu.id);
    const v = l.map((d) => visaoDuelo(d, eu.id, now)).sort((a, b) => Number(b.suaVez) - Number(a.suaVez) || b.criadoEm - a.criadoEm);
    return resp({ duelos: v }, 200, cors);
  }
  if (path === '/duelos' && metodo === 'POST') {
    const b = await lerCorpo(request);
    if (!b || typeof b.id !== 'string' || !ID_RE.test(b.id)) return falha('corpo_invalido', 400, cors);
    if (!puzzlesValidos(b.puzzles)) return falha('puzzles_invalidos', 400, cors);
    if (!ehAmigo(b.id)) return falha('so_amigos', 403, cors);
    if (eu.bloqueados.some((x) => x.id === b.id)) return falha('bloqueado', 403, cors);
    if (!(await limite('duelo', 30))) return falha('muitas_requisicoes', 429, cors);
    const alvo = meuSoc.amigos.find((a) => a.id === b.id)!;
    const abertos = (await listarDuelos(env, eu.id)).filter((d) => d.de === eu.id && estadoDuelo(d, now) === 'aguardando');
    if (abertos.length >= DUELO_MAX_ABERTOS) return falha('limite_duelos', 429, cors);
    if (abertos.some((d) => d.para === b.id)) return falha('duelo_repetido', 409, cors);
    const d: DueloRec = {
      id: novoIdLocal(), de: eu.id, deApelido: eu.apelido, para: b.id, paraApelido: alvo.apelido,
      puzzles: b.puzzles, criadoEm: now, expiraEm: now + DUELO_EXPIRA_MS, res: {},
    };
    await env.KV.put(`duelo:${d.id}`, JSON.stringify(d), { expirationTtl: TTL_DUELO });
    await addIdx(env, idx(eu.id), d.id);
    await addIdx(env, idx(b.id), d.id);
    return resp(visaoDuelo(d, eu.id, now), 201, cors);
  }
  const dm = /^\/duelos\/([a-f0-9]{16})(?:\/(resultado|apagar))?$/.exec(path);
  if (dm) {
    const d = await lerJson<DueloRec>(env, `duelo:${dm[1]}`);
    if (!d || (d.de !== eu.id && d.para !== eu.id)) return falha('duelo_inexistente', 404, cors);
    if (!dm[2] && metodo === 'GET') return resp(visaoDuelo(d, eu.id, now), 200, cors);
    if (dm[2] === 'resultado' && metodo === 'POST') {
      const b = await lerCorpo(request);
      if (!resultadoValido(b)) return falha('resultado_invalido', 400, cors);
      const est = estadoDuelo(d, now);
      if (d.res[eu.id]) return falha('duelo_ja_jogado', 409, cors);
      if (est === 'expirado') return falha('duelo_expirado', 410, cors);
      d.res[eu.id] = { acertos: b.acertos, ms: Math.round(b.ms), em: now };
      await env.KV.put(`duelo:${d.id}`, JSON.stringify(d), { expirationTtl: TTL_DUELO });
      return resp(visaoDuelo(d, eu.id, now), 200, cors);
    }
    if (dm[2] === 'apagar' && metodo === 'POST') {
      await env.KV.put(`dueloi:${eu.id}`, JSON.stringify((await lerIdx(env, idx(eu.id))).filter((x) => x !== d.id)), { expirationTtl: 8 * 86_400 });
      // só some de vez quando o duelo não está mais em jogo para o outro
      if (estadoDuelo(d, now) !== 'aguardando') {
        const outro = d.de === eu.id ? d.para : d.de;
        if (!(await lerIdx(env, idx(outro))).includes(d.id)) await env.KV.delete(`duelo:${d.id}`);
      }
      return resp({ ok: true }, 200, cors);
    }
    return falha('nao_encontrado', 404, cors);
  }

  // ---- lance da turma ----
  if (path === '/turma' && metodo === 'GET') {
    const ids = await lerIdx(env, idxT(eu.id));
    const l = (await Promise.all(ids.map((i) => lerJson<TurmaRec>(env, `turma:${i}`)))).filter((t): t is TurmaRec => !!t && !t.encerrada && now < t.expiraEm && (t.dono === eu.id || t.convidados.some((c) => c.id === eu.id)));
    return resp({ turmas: l.map((t) => visaoTurma(t, eu.id, now)) }, 200, cors);
  }
  if (path === '/turma' && metodo === 'POST') {
    const b = await lerCorpo(request);
    if (!b || !Array.isArray(b.convidados)) return falha('corpo_invalido', 400, cors);
    const ids = [...new Set(b.convidados.filter((x: unknown): x is string => typeof x === 'string' && ID_RE.test(x)))];
    if (ids.length !== b.convidados.length || ids.length < 1 || ids.length > TURMA_MAX_CONVIDADOS) return falha('convidados_invalidos', 400, cors);
    if (ids.some((i) => !ehAmigo(i))) return falha('so_amigos', 403, cors);
    if (ids.some((i) => eu.bloqueados.some((x) => x.id === i))) return falha('bloqueado', 403, cors);
    if (!(await limite('turma', 20))) return falha('muitas_requisicoes', 429, cors);
    const minhas = (await Promise.all((await lerIdx(env, idxT(eu.id))).map((i) => lerJson<TurmaRec>(env, `turma:${i}`)))).filter((t) => t && t.dono === eu.id && !t.encerrada && now < t.expiraEm);
    if (minhas.length >= TURMA_MAX_ATIVAS) return falha('limite_turmas', 429, cors);
    const t: TurmaRec = {
      id: novoIdLocal(), dono: eu.id, donoApelido: eu.apelido, criadoEm: now, expiraEm: now + TURMA_VIDA_MS, encerrada: false,
      convidados: ids.map((i) => ({ id: i, apelido: meuSoc.amigos.find((a) => a.id === i)!.apelido })),
    };
    await env.KV.put(`turma:${t.id}`, JSON.stringify(t), { expirationTtl: 86_400 });
    await addIdx(env, idxT(eu.id), t.id);
    for (const i of ids) await addIdx(env, idxT(i), t.id);
    return resp(visaoTurma(t, eu.id, now), 201, cors);
  }
  const tm = /^\/turma\/([a-f0-9]{16})(?:\/(lance|voto|apurar|encerrar))?$/.exec(path);
  if (tm && SESSAO_RE.test(tm[1])) {
    const t = await lerJson<TurmaRec>(env, `turma:${tm[1]}`);
    const souDono = !!t && t.dono === eu.id;
    const souConvidado = !!t && t.convidados.some((c) => c.id === eu.id);
    if (!t || (!souDono && !souConvidado)) return falha('turma_inexistente', 404, cors);
    const gravar = () => env.KV.put(`turma:${t.id}`, JSON.stringify(t), { expirationTtl: 86_400 });
    if (!tm[2] && metodo === 'GET') return resp(visaoTurma(t, eu.id, now), 200, cors);
    if (metodo !== 'POST') return falha('nao_encontrado', 404, cors);
    if (t.encerrada || now >= t.expiraEm) return falha('turma_encerrada', 410, cors);
    const b = await lerCorpo(request);
    if (!b) return falha('corpo_invalido', 400, cors);
    if (tm[2] === 'encerrar') {
      if (!souDono) return falha('sem_permissao', 403, cors);
      t.encerrada = true;
      await gravar();
      return resp(visaoTurma(t, eu.id, now), 200, cors);
    }
    if (tm[2] === 'lance') {
      // o dono abre a votação de uma posição (a partida contra o bot roda no cliente dele)
      if (!souDono) return falha('sem_permissao', 403, cors);
      if (typeof b.fen !== 'string' || b.fen.length > 100) return falha('posicao_invalida', 400, cors);
      let fimDeJogo = true;
      try { fimDeJogo = new Chess(b.fen).isGameOver(); } catch { return falha('posicao_invalida', 400, cors); }
      if (fimDeJogo) return falha('posicao_invalida', 400, cors);
      if (t.rodada && !t.rodada.fechada) return falha('votacao_aberta', 409, cors);
      t.rodada = { n: (t.rodada?.n ?? 0) + 1, fen: b.fen, ate: now + TURMA_PRAZO_MS, votos: {}, fechada: false };
      await gravar();
      return resp(visaoTurma(t, eu.id, now), 201, cors);
    }
    if (tm[2] === 'voto') {
      if (!souConvidado) return falha('sem_permissao', 403, cors);
      const r = t.rodada;
      if (!r) return falha('rodada_inexistente', 409, cors);
      if (r.fechada || now >= r.ate || b.n !== r.n) return falha('rodada_fechada', 409, cors);
      if (typeof b.uci !== 'string' || !lanceLegal(r.fen, b.uci)) return falha('lance_invalido', 400, cors);
      if (!(await limite('voto', 300))) return falha('muitas_requisicoes', 429, cors);
      r.votos[eu.id] = { uci: b.uci, em: now };
      await gravar();
      return resp(visaoTurma(t, eu.id, now), 200, cors);
    }
    if (tm[2] === 'apurar') {
      // o dono apura (prazo vencido ou todos votaram). Sem votos: uci null e o dono escolhe.
      if (!souDono) return falha('sem_permissao', 403, cors);
      const r = t.rodada;
      if (!r) return falha('rodada_inexistente', 409, cors);
      if (!r.fechada) {
        if (!rodadaEncerravel(t, now)) return falha('votacao_aberta', 409, cors);
        r.fechada = true;
        r.vencedor = apurarVotos(r.votos).uci;
        await gravar();
      }
      const ap = apurarVotos(r.votos);
      return resp({ uci: r.vencedor ?? null, contagem: ap.contagem, total: ap.total, donoEscolhe: (r.vencedor ?? null) === null }, 200, cors);
    }
  }
  return null;
}
