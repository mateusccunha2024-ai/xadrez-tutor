// Cliente do jogo online: HTTP + WebSocket. Sem segredos; o token é aleatório por aparelho.
import { ONLINE_URL } from '../platform/config';
import type {
  ContaResp, DesafioAceitoResp, DesafioResp, DesafioStatusResp, MotivoDenuncia, FilaResp, MeResp, MsgCliente, MsgServidor, Ritmo,
} from './protocol';

const URL_KEY = 'xt.online.url';
const CONTA_KEY = 'xt.online.conta';

/** Base do servidor. Só VITE_COACH_URL; `xt.online.url` no localStorage serve para testes/desenvolvimento. */
export function baseUrl(): string {
  let o = '';
  try { o = (globalThis.localStorage?.getItem(URL_KEY) || '').replace(/\/+$/, ''); } catch { /* sem storage */ }
  return o || ONLINE_URL;
}
export function onlineConfigurado(): boolean { return baseUrl() !== ''; }

export interface ContaLocal { id: string; token: string; apelido: string; rating: number }

export function lerConta(s: Pick<Storage, 'getItem'> = localStorage): ContaLocal | null {
  try {
    const c = JSON.parse(s.getItem(CONTA_KEY) || 'null');
    return c && typeof c.token === 'string' && typeof c.apelido === 'string' ? c : null;
  } catch { return null; }
}
export function salvarConta(c: ContaLocal, s: Pick<Storage, 'setItem'> = localStorage): void {
  try { s.setItem(CONTA_KEY, JSON.stringify(c)); } catch { /* sem storage */ }
}

export class ApiError extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}

async function chamar<T>(metodo: string, caminho: string, corpo?: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = {};
  if (corpo !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  let r: Response;
  try {
    r = await fetch(baseUrl() + caminho, { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  } catch { throw new ApiError(0, 'Sem conexão com o servidor.'); }
  let j: unknown = null;
  try { j = await r.json(); } catch { /* corpo vazio */ }
  if (!r.ok) {
    const m = (j as { erro?: string; msg?: string } | null);
    throw new ApiError(r.status, m?.erro || m?.msg || (r.status === 429 ? 'Calma! Muitas tentativas, espere um pouco.' : `Erro ${r.status}`));
  }
  return j as T;
}

export const api = {
  criarConta: (apelido: string) => chamar<ContaResp>('POST', '/online/conta', { apelido }),
  me: (token: string) => chamar<MeResp>('GET', '/online/me', undefined, token),
  entrarFila: (token: string, ritmo: Ritmo, valendo: boolean) => chamar<FilaResp>('POST', '/online/fila', { ritmo, valendo }, token),
  sairFila: (token: string) => chamar<unknown>('DELETE', '/online/fila', undefined, token),
  criarDesafio: (token: string, ritmo: Ritmo) => chamar<DesafioResp>('POST', '/online/desafio', { ritmo }, token),
  aceitarDesafio: (token: string, codigo: string) => chamar<DesafioAceitoResp>('POST', `/online/desafio/${encodeURIComponent(codigo)}`, undefined, token),
  statusDesafio: (token: string, codigo: string) => chamar<DesafioStatusResp>('GET', `/online/desafio/${encodeURIComponent(codigo)}`, undefined, token),
  registrarPush: (token: string, pushToken: string) => chamar<unknown>('POST', '/online/push', { token: pushToken, plataforma: 'android' }, token),
  removerPush: (token: string, pushToken: string) => chamar<unknown>('DELETE', '/online/push', { token: pushToken }, token),
  bloquear: (token: string, jogoId: string) => chamar<unknown>('POST', '/online/bloquear', { jogoId }, token),
  /** Denúncia (melhor esforço): o servidor guarda para revisão; falha não atrapalha a partida. */
  denunciar: (token: string, jogoId: string, motivo: MotivoDenuncia) => chamar<unknown>('POST', '/online/denuncia', { jogoId, motivo }, token),
};

export interface Canal { enviar(m: MsgCliente): void; fechar(): void }

/** Abre o WebSocket da partida. Reconecta sozinho (até 5 vezes) se cair antes do fim. */
export function abrirJogo(
  jogoId: string, token: string,
  h: { onMsg(m: MsgServidor): void; onEstado(s: 'conectado' | 'reconectando' | 'caiu'): void },
  WS: typeof WebSocket = WebSocket,
): Canal {
  const wsBase = baseUrl().replace(/^http/, 'ws');
  let ws: WebSocket | null = null;
  let fechado = false;
  let tentativas = 0;
  const abrir = () => {
    ws = new WS(`${wsBase}/online/jogo/${encodeURIComponent(jogoId)}?token=${encodeURIComponent(token)}`);
    ws.onopen = () => { tentativas = 0; h.onEstado('conectado'); };
    ws.onmessage = (e) => {
      try { h.onMsg(JSON.parse(String(e.data)) as MsgServidor); } catch { /* mensagem inválida: ignora */ }
    };
    ws.onclose = () => {
      if (fechado) return;
      if (tentativas >= 5) { h.onEstado('caiu'); return; }
      tentativas++;
      h.onEstado('reconectando');
      setTimeout(() => { if (!fechado) abrir(); }, 800 * tentativas);
    };
  };
  abrir();
  return {
    enviar: (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); },
    fechar: () => { fechado = true; ws?.close(); },
  };
}
