// Cliente HTTP do social (Fase J). Mesma base de URL e mesma conta do jogo online. Rotas em /online/social/*.
import { ApiError, baseUrl, lerConta } from '../online/api';
import type {
  AmigoIdReq, ApagarReq, BloquearSocialReq, CodigoResp, ConversasResp, DenunciaSocialReq, DenunciaSocialResp, DenunciaSocialRec,
  DesafiarReq, DmReq, DmResp, DuracaoSuspensao, EstadoSocial, GrupoReq, IdadeReq, IdadeResp, LidoReq, Mensagem, MensagensResp,
  EstadoAssistir, MembroReq, NomeReq, PedirResp, ResumoConversa, SuspenderReq, Temporarias, TemporariasReq,
} from './protocol';

export class SocialError extends ApiError {
  constructor(status: number, msg: string, public codigo = '', public ate?: number | null) { super(status, msg); }
}

const S = '/online/social';
const ADM = '/online/admin';

export async function req<T>(metodo: string, caminho: string, tokenOu: string | (() => string), corpo?: unknown, raw?: { body: Blob; type: string }): Promise<T> {
  const token = typeof tokenOu === 'function' ? tokenOu() : tokenOu;
  const headers: Record<string, string> = { authorization: `Bearer ${token}` };
  let body: BodyInit | undefined;
  if (raw) { headers['content-type'] = raw.type; body = raw.body; }
  else if (corpo !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(corpo); }
  let r: Response;
  try { r = await fetch(baseUrl() + caminho, { method: metodo, headers, body }); }
  catch { throw new SocialError(0, 'Sem conexão com o servidor.'); }
  let j: unknown = null;
  try { j = await r.json(); } catch { /* corpo vazio */ }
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

export const social = {
  estado: () => req<EstadoSocial>('GET', `${S}/estado`, tk),
  idade: (maior13: boolean, confirmar?: boolean) => req<IdadeResp>('POST', `${S}/idade`, tk, { maior13, confirmar } satisfies IdadeReq),
  codigo: () => req<CodigoResp>('POST', `${S}/codigo`, tk, {}),
  pedir: (codigo: string) => req<PedirResp>('POST', `${S}/amigos/pedir`, tk, { codigo }),
  aceitar: (id: string) => req<unknown>('POST', `${S}/amigos/aceitar`, tk, { id } satisfies AmigoIdReq),
  recusar: (id: string) => req<unknown>('POST', `${S}/amigos/recusar`, tk, { id } satisfies AmigoIdReq),
  remover: (id: string) => req<unknown>('POST', `${S}/amigos/remover`, tk, { id } satisfies AmigoIdReq),
  desafiar: (id: string, ritmo: string, valendo = false) => req<{ codigo: string }>('POST', `${S}/amigos/desafiar`, tk, { id, ritmo, valendo } satisfies DesafiarReq),
  bloquear: (id: string) => req<unknown>('POST', `${S}/bloquear`, tk, { id } satisfies BloquearSocialReq),
  desbloquear: (id: string) => req<unknown>('POST', `${S}/desbloquear`, tk, { id } satisfies BloquearSocialReq),
  conversas: () => req<ConversasResp>('GET', `${S}/conversas`, tk),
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
  aceitarDesafio: (codigo: string) => req<{ jogoId: string }>('POST', `/online/desafio/${encodeURIComponent(codigo)}`, tk),
  /** Mídia protegida por token: baixa e devolve um blob (o <img>/<audio> não manda cabeçalho). */
  async midia(conv: string, midiaId: string): Promise<Blob> {
    const r = await fetch(`${baseUrl()}${c(conv)}/midia/${encodeURIComponent(midiaId)}`, { headers: { authorization: `Bearer ${tk()}` } });
    if (!r.ok) throw new SocialError(r.status, 'Não consegui abrir a mídia.');
    return r.blob();
  },
};

/** Moderação: a senha (ADMIN_SECRET) só vive na memória da tela e é passada a cada chamada. */
export const admin = {
  denuncias: (senha: string, estado: 'abertas' | 'todas' = 'abertas') =>
    req<{ denuncias: DenunciaSocialRec[] }>('GET', `${ADM}/denuncias?estado=${estado}`, senha),
  denuncia: (senha: string, id: string) => req<DenunciaSocialRec>('GET', `${ADM}/denuncias/${encodeURIComponent(id)}`, senha),
  resolver: (senha: string, id: string, nota?: string) => req<unknown>('POST', `${ADM}/denuncias/${encodeURIComponent(id)}/resolver`, senha, { nota }),
  suspender: (senha: string, apelido: string, duracao: DuracaoSuspensao, motivo?: string) =>
    req<unknown>('POST', `${ADM}/suspender`, senha, { apelido, duracao, motivo } satisfies SuspenderReq),
  removerSuspensao: (senha: string, apelido: string) => req<unknown>('POST', `${ADM}/suspensao/remover`, senha, { apelido }),
  async midia(senha: string, id: string, midiaId: string): Promise<Blob> {
    const r = await fetch(`${baseUrl()}${ADM}/denuncias/${encodeURIComponent(id)}/midia/${encodeURIComponent(midiaId)}`, { headers: { authorization: `Bearer ${senha}` } });
    if (!r.ok) throw new SocialError(r.status, 'Não consegui abrir a mídia.');
    return r.blob();
  },
};
