import type { Env } from '../types';
import { agora, TEMPO } from './config';
import { ratingDoPool, type ContaInfo } from './conta';
import type { GameInit, JogadorInfo } from './game-core';
import { ehDiaria, poolDoRitmo, type Ritmo } from './protocol';
import { chaveApelido, idDaConta } from './nick';
import { devolverValendo, reservarValendo } from './par';

export function novoId(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const JOGO_ID_RE = /^[a-f0-9]{24}$/;

/** Jogador com o rating do pool do ritmo (sem ritmo = rating de blitz). Com `agora`, o RD já conta o tempo sem jogar. */
export function jogadorDe(c: Pick<ContaInfo, 'id' | 'apelido' | 'rating' | 'rd' | 'vol' | 'pools'> & { titulo?: string; avatar?: string }, ritmo?: Ritmo, agoraMs?: number): JogadorInfo {
  const r = ritmo ? ratingDoPool(c, poolDoRitmo(ritmo), agoraMs) : c;
  const j: JogadorInfo = { id: c.id, apelido: c.apelido, rating: r.rating, rd: r.rd, vol: r.vol };
  if (c.titulo) j.titulo = c.titulo;
  if (c.avatar && /^[pf]:[\w-]{1,64}$/.test(c.avatar)) j.avatar = c.avatar;
  return j;
}

/** Conta pelo apelido (segue a reserva de quem trocou de apelido). */
export async function contaPorApelido(env: Env, apelido: string): Promise<ContaInfo | null> {
  const id = await idDaConta(apelido.trim());
  let r = await contaStub(env, id).fetch('https://conta/dados', { method: 'POST', body: '{}' });
  if (r.status === 404) {
    const a = await contaStub(env, id).fetch('https://conta/alias', { method: 'POST', body: '{}' });
    if (a.status !== 200) return null;
    r = await contaStub(env, ((await a.json()) as { dono: string }).dono).fetch('https://conta/dados', { method: 'POST', body: '{}' });
  }
  if (r.status !== 200) return null;
  const c = (await r.json()) as ContaInfo;
  // apelido antigo (a conta original guarda o apelido velho só como id): só vale o apelido atual
  return chaveApelido(c.apelido) === chaveApelido(apelido.trim()) ? c : null;
}

export function contaStub(env: Env, id: string) {
  return env.CONTAS!.get(env.CONTAS!.idFromName(id));
}

/** Cria a partida no Durable Object `Game` e avisa as contas (para voltar à partida em andamento). */
/** Texto livre: os dois com 13+ confirmado (amigos ou não). `amigos`: amigos aceitos (libera figurinhas). Na dúvida (erro), só frases prontas. */
export async function podeTextoLivre(env: Env, a: string, b: string): Promise<{ textoLivre: boolean; amigos: boolean }> {
  try {
    const ler = async (id: string) => (await (await contaStub(env, id).fetch('https://conta/soc/get', { method: 'POST', body: '{}' })).json()) as { maior13?: boolean | null; amigos?: { id: string }[] };
    const [sa, sb] = await Promise.all([ler(a), ler(b)]);
    const textoLivre = sa.maior13 === true && sb.maior13 === true;
    return { textoLivre, amigos: textoLivre && !!sa.amigos?.some((x) => x.id === b) && !!sb.amigos?.some((x) => x.id === a) };
  } catch {
    return { textoLivre: false, amigos: false };
  }
}

/** Partida combinada (desafio/revanche): aplica o limite de partidas valendo por par/dia (par.ts). */
export async function criarJogoDesafio(env: Env, a: JogadorInfo, b: JogadorInfo, ritmo: Ritmo, valendo: boolean, brancasPrimeiro?: boolean): Promise<{ jogoId: string; valendo: boolean; limiteRating?: boolean }> {
  let vale = valendo;
  let limiteRating = false;
  const criadoEm = agora(env); // o mesmo instante na reserva e na partida: a devolução acha o mesmo dia
  if (valendo && !(await reservarValendo(env, a.id, b.id, criadoEm))) { vale = false; limiteRating = true; }
  let jogoId: string;
  try {
    jogoId = await criarJogo(env, a, b, ritmo, vale, brancasPrimeiro, { desafio: true, criadoEm, ...(limiteRating ? { limiteRating } : {}) });
  } catch (e) {
    if (vale) await devolverValendo(env, a.id, b.id, criadoEm).catch(() => undefined);
    throw e;
  }
  return limiteRating ? { jogoId, valendo: vale, limiteRating } : { jogoId, valendo: vale };
}

export async function criarJogo(env: Env, a: JogadorInfo, b: JogadorInfo, ritmo: Ritmo, valendo: boolean, brancasPrimeiro?: boolean, extra?: Partial<Pick<GameInit, 'desafio' | 'limiteRating' | 'criadoEm'>>): Promise<string> {
  const id = novoId();
  const aBrancas = brancasPrimeiro ?? (crypto.getRandomValues(new Uint8Array(1))[0] & 1) === 0;
  const init: GameInit = { id, ritmo, valendo, brancas: aBrancas ? a : b, pretas: aBrancas ? b : a, criadoEm: agora(env), ...extra };
  const chat = await podeTextoLivre(env, a.id, b.id);
  if (chat.textoLivre) init.textoLivre = true;
  if (chat.amigos) init.amigos = true;
  const g = env.GAMES!.get(env.GAMES!.idFromName(id));
  await g.fetch('https://game/init', { method: 'POST', body: JSON.stringify(init) });
  const diaria = ehDiaria(ritmo);
  for (const [j, op, cor] of [[a, b, aBrancas ? 'b' : 'p'], [b, a, aBrancas ? 'p' : 'b']] as const) {
    const conta = contaStub(env, j.id);
    // diária: "ativa" só por 1 min (quem espera na fila acha a partida); depois fica na lista de partidas diárias
    await conta.fetch('https://conta/ativo', { method: 'POST', body: JSON.stringify(diaria ? { jogoId: id, ttl: 60_000 } : { jogoId: id }) });
    if (diaria) {
      const ref = { jogoId: id, adversario: op.apelido, ritmo, cor, vez: 'b', prazo: init.criadoEm + TEMPO[ritmo].base, lances: 0, valendo };
      await conta.fetch('https://conta/diaria/set', { method: 'POST', body: JSON.stringify(ref) });
    }
  }
  return id;
}
