// Cliente HTTP do social (Fase J). Mesma base de URL e mesma conta do jogo online. Rotas em /online/social/*.
import { guardarAvatares } from './popup';
import { ApiError, baseUrl, lerConta } from '../online/api';
import type {
  AmigoIdReq, ApagarReq, BloquearSocialReq, CodigoResp, ConversasResp, DenunciaSocialReq, DenunciaSocialResp,
  DesafiarReq, DmReq, DmResp, EstadoSocial, GrupoReq, IdadeReq, IdadeResp, LidoReq, Mensagem, MensagensResp,
  EstadoAssistir, MembroReq, NomeReq, PedirResp, ResumoConversa, Temporarias, TemporariasReq,
} from './protocol';

export class SocialError extends ApiError {
  constructor(status: number, msg: string, public codigo = '', public ate?: number | null) { super(status, msg); }
}

const S = '/online/social';
export const REQ_TIMEOUT_MS = 20_000;

export async function req<T>(metodo: string, caminho: string, tokenOu: string | (() => string), corpo?: unknown, raw?: { body: Blob; type: string }): Promise<T> {
  const token = typeof tokenOu === 'function' ? tokenOu() : tokenOu;
  const headers: Record<string, string> = { authorization: `Bearer ${token}` };
  let body: BodyInit | undefined;
  if (raw) { headers['content-type'] = raw.type; body = raw.body; }
  else if (corpo !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(corpo); }
  let r: Response;
  // sem tempo-limite uma rede "pendurada" deixaria a tela esperando para sempre (igual a `chamar` do online)
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const limite = ctl ? setTimeout(() => ctl.abort(), REQ_TIMEOUT_MS) : undefined;
  let j: unknown = null;
  try {
    r = await fetch(baseUrl() + caminho, { method: metodo, headers, body, signal: ctl?.signal });
    // o tempo-limite vale também para a leitura do corpo
    try { j = await r.json(); } catch (e) { if (ctl?.signal.aborted) throw e; /* corpo vazio */ }
  } catch { throw new SocialError(0, 'Sem conexão com o servidor.'); }
  finally { clearTimeout(limite); }
  if (!r.ok) {
    const m = (j ?? {}) as { erro?: string; msg?: string; codigo?: string; ate?: number | null };
    throw new SocialError(r.status, m.erro || m.msg || (r.status === 429 ? 'Calma! Muitas tentativas, espere um pouco.' : `Erro ${r.status}`), m.codigo, m.ate);
  }
  return j as T;
}

export function tk(): string {
  const c = lerConta();
  if (!c) throw new SocialError(401, 'Crie sua conta em Jogar online primeiro.', 'nao_autorizado');
  return c.token;
}
const c = (id: string) => `${S}/conversa/${encodeURIComponent(id)}`;

/** Estado leve (`?leve=1`): só ids e apelidos. O servidor não abre a conta de cada amigo. Servidor antigo manda o completo (serve igual). */
export interface EstadoLeve { maior13: boolean | null; amigos: { id: string; apelido: string }[]; recebidos: { id: string; apelido: string }[] }

// A lista de conversas é o pedido mais caro do servidor (abre um objeto por conversa).
// Os vigias (mensagem nova, desafio) e a tela Amigos dividem a mesma resposta recente em vez de pedir cada um a sua.
let ultConversas: { em: number; r: ConversasResp } | null = null;
let conversasNoAr: Promise<ConversasResp> | null = null;
let donoCache: string | undefined; // token da conta dona do cache (trocou de conta: pede de novo)
function buscarConversas(): Promise<ConversasResp> {
  return (conversasNoAr ??= req<ConversasResp>('GET', `${S}/conversas`, tk)
    .then((r) => { ultConversas = { em: Date.now(), r }; return r; })
    .finally(() => { conversasNoAr = null; }));
}
/** Conversas com no máximo `maxIdadeMs` de idade (reaproveita a última resposta ou o pedido em andamento). */
export function conversasRecentes(maxIdadeMs: number): Promise<ConversasResp> {
  const conta = lerConta()?.token;
  if (ultConversas && conta === donoCache && Date.now() - ultConversas.em <= maxIdadeMs) return Promise.resolve(ultConversas.r);
  if (conta !== donoCache) { ultConversas = null; donoCache = conta; }
  return buscarConversas();
}

export const social = {
  estado: () => req<EstadoSocial>('GET', `${S}/estado`, tk).then((r) => { guardarAvatares(r.amigos ?? []); return r; }),
  estadoLeve: () => req<EstadoLeve>('GET', `${S}/estado?leve=1`, tk),
  idade: (maior13: boolean, confirmar?: boolean) => req<IdadeResp>('POST', `${S}/idade`, tk, { maior13, confirmar } satisfies IdadeReq),
  codigo: () => req<CodigoResp>('POST', `${S}/codigo`, tk, {}),
  pedir: (codigo: string) => req<PedirResp>('POST', `${S}/amigos/pedir`, tk, { codigo }),
  aceitar: (id: string) => req<unknown>('POST', `${S}/amigos/aceitar`, tk, { id } satisfies AmigoIdReq),
  recusar: (id: string) => req<unknown>('POST', `${S}/amigos/recusar`, tk, { id } satisfies AmigoIdReq),
  remover: (id: string) => req<unknown>('POST', `${S}/amigos/remover`, tk, { id } satisfies AmigoIdReq),
  desafiar: (id: string, ritmo: string, valendo = false) => req<{ codigo: string }>('POST', `${S}/amigos/desafiar`, tk, { id, ritmo, valendo } satisfies DesafiarReq),
  bloquear: (id: string) => req<unknown>('POST', `${S}/bloquear`, tk, { id } satisfies BloquearSocialReq),
  desbloquear: (id: string) => req<unknown>('POST', `${S}/desbloquear`, tk, { id } satisfies BloquearSocialReq),
  /** Sempre pede de novo (e atualiza o que os vigias leem). */
  conversas: () => { donoCache = lerConta()?.token; return buscarConversas(); },
  abrirDm: (id: string) => req<DmResp>('POST', `${S}/conversas/dm`, tk, { id } satisfies DmReq),
  criarGrupo: (nome: string, membros: string[]) => req<DmResp>('POST', `${S}/grupos`, tk, { nome, membros } satisfies GrupoReq),
  mensagens: (conv: string, antes?: number, limite = 30) =>
    req<MensagensResp>('GET', `${c(conv)}/mensagens?limite=${limite}${antes ? `&antes=${antes}` : ''}`, tk),
  enviarTexto: (conv: string, texto: string) => req<Mensagem>('POST', `${c(conv)}/mensagem`, tk, { texto }),
  enviarFrase: (conv: string, frase: string) => req<Mensagem>('POST', `${c(conv)}/mensagem`, tk, { frase }),
  enviarMidia: (conv: string, tipo: 'imagem' | 'audio' | 'figurinha', blob: Blob, dur?: number) =>
    req<Mensagem>('POST', `${c(conv)}/midia?tipo=${tipo}${dur ? `&dur=${Math.round(dur)}` : ''}`, tk, undefined, { body: blob, type: blob.type || 'application/octet-stream' }),
  lido: (conv: string, ate: number) => req<unknown>('POST', `${c(conv)}/lido`, tk, { ate } satisfies LidoReq),
  apagar: (conv: string, id: number) => req<unknown>('POST', `${c(conv)}/apagar`, tk, { id } satisfies ApagarReq),
  temporarias: (conv: string, opcao: Temporarias) => req<{ conversa?: ResumoConversa }>('POST', `${c(conv)}/temporarias`, tk, { opcao } satisfies TemporariasReq),
  addMembro: (conv: string, id: string) => req<unknown>('POST', `${c(conv)}/membros`, tk, { id } satisfies MembroReq),
  removerMembro: (conv: string, id: string) => req<unknown>('POST', `${c(conv)}/membros/remover`, tk, { id } satisfies MembroReq),
  nomeGrupo: (conv: string, nome: string) => req<unknown>('POST', `${c(conv)}/nome`, tk, { nome } satisfies NomeReq),
  sair: (conv: string) => req<unknown>('POST', `${c(conv)}/sair`, tk, {}),
  denunciar: (d: DenunciaSocialReq) => req<DenunciaSocialResp>('POST', `${S}/denunciar`, tk, d),
  atividade: (nivel: number, licao: string) => req<unknown>('POST', `${S}/atividade`, tk, { nivel, licao }),
  atividadeOpcao: (mostrar: boolean) => req<{ mostrar: boolean }>('POST', `${S}/atividade/opcao`, tk, { mostrar }),
  assistir: (jogoId: string) => req<EstadoAssistir>('GET', `${S}/assistir/${encodeURIComponent(jogoId)}`, tk),
  aceitarDesafio: (codigo: string) => req<{ jogoId: string; valendo?: boolean; limiteRating?: boolean }>('POST', `/online/desafio/${encodeURIComponent(codigo)}`, tk),
  /** Mídia protegida por token: baixa e devolve um blob (o <img>/<audio> não manda cabeçalho). */
  async midia(conv: string, midiaId: string): Promise<Blob> {
    const r = await fetch(`${baseUrl()}${c(conv)}/midia/${encodeURIComponent(midiaId)}`, { headers: { authorization: `Bearer ${tk()}` } });
    if (!r.ok) throw new SocialError(r.status, 'Não consegui abrir a mídia.');
    return r.blob();
  },
};
