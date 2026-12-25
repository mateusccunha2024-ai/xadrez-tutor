// Cliente do jogo online: HTTP + WebSocket. Sem segredos; o token é aleatório por aparelho.
import { ONLINE_URL } from '../platform/config';
import type {
  ContaResp, DesafioAceitoResp, DesafioResp, DesafioStatusResp, MotivoDenuncia, FilaResp, MeResp, MsgCliente, MsgServidor, Ritmo,
} from './protocol';

const URL_KEY = 'xt.online.url';
const CONTA_KEY = 'xt.online.conta';
/** Conta criada/alterada: permite religar o serviço nativo de avisos sem precisar fechar e abrir o app. */
export const EVENTO_CONTA_ATUALIZADA = 'xt:conta-atualizada';

/** Base do servidor. Só VITE_COACH_URL; `xt.online.url` no localStorage serve para testes/desenvolvimento. */
export function baseUrl(): string {
  let o = '';
  try { o = (globalThis.localStorage?.getItem(URL_KEY) || '').replace(/\/+$/, ''); } catch { /* sem storage */ }
  return o || ONLINE_URL;
}
export function onlineConfigurado(): boolean { return baseUrl() !== ''; }

export interface ContaLocal { id: string; token: string; apelido: string; rating: number; admin?: 'dono' | 'extra' | null; temSenha?: boolean }

export function lerConta(s: Pick<Storage, 'getItem'> = localStorage): ContaLocal | null {
  try {
    const c = JSON.parse(s.getItem(CONTA_KEY) || 'null');
    return c && typeof c.token === 'string' && typeof c.apelido === 'string' ? c : null;
  } catch { return null; }
}
export function salvarConta(c: ContaLocal, s: Pick<Storage, 'setItem'> = localStorage): void {
  try { s.setItem(CONTA_KEY, JSON.stringify(c)); } catch { /* sem storage */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENTO_CONTA_ATUALIZADA));
}

export class ApiError extends Error {
  constructor(public status: number, msg: string, public codigo?: string) { super(msg); }
}

export async function chamar<T>(metodo: string, caminho: string, corpo?: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = {};
  if (corpo !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  let r: Response;
  // sem tempo-limite uma rede "pendurada" deixaria a tela esperando para sempre
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const limite = ctl ? setTimeout(() => ctl.abort(), 20_000) : undefined;
  let j: unknown = null;
  try {
    r = await fetch(baseUrl() + caminho, { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo), signal: ctl?.signal });
    // o tempo-limite vale também para a leitura do corpo (rede que trava no meio da resposta)
    try { j = await r.json(); } catch (e) { if (ctl?.signal.aborted) throw e; /* corpo vazio */ }
  } catch { throw new ApiError(0, 'Sem conexão com o servidor.'); }
  finally { clearTimeout(limite); }
  if (!r.ok) {
    const m = (j as { erro?: string; msg?: string; codigo?: string } | null);
    throw new ApiError(r.status, m?.erro || m?.msg || (r.status === 429 ? 'Calma! Muitas tentativas, espere um pouco.' : `Erro ${r.status}`), typeof m?.codigo === 'string' ? m.codigo : undefined);
  }
  return j as T;
}

export const api = {
  criarConta: (apelido: string, senha?: string, email?: string, codigo?: string) => chamar<ContaResp>('POST', '/online/conta', senha ? { apelido, senha, email, codigo } : { apelido }),
  /** Manda o código de 6 dígitos para o e-mail; `exige: false` = servidor sem verificação ligada. */
  codigoEmail: (email: string, finalidade: 'cadastro' | 'recuperacao' = 'cadastro') => chamar<{ exige: boolean }>('POST', '/online/email/codigo', { email, finalidade }),
  login: (apelido: string, senha: string) => chamar<ContaResp>('POST', '/online/login', { apelido: apelido.trim(), senha }),
  recuperarSenha: (apelido: string, email: string, codigo: string, senha: string) => chamar<{ ok: true }>('POST', '/online/senha/recuperar', { apelido: apelido.trim(), email: email.trim().toLowerCase(), codigo, senha }),
  /** Exclui a conta de vez (LGPD). `confirmar` = apelido exato; quem tem senha manda a senha. */
  excluirConta: (token: string, confirmar: string, senha?: string) => chamar<{ ok: true }>('POST', '/online/conta/excluir', { confirmar, senha }, token),
  senha: (token: string, senha: string, email?: string, atual?: string, codigo?: string) => chamar<{ ok: true }>('POST', '/online/senha', { senha, email, atual, codigo }, token),
  progresso: (token: string) => chamar<{ dados: string | null; em?: number | null }>('GET', '/online/progresso', undefined, token),
  /** `base` = `em` do último progresso que este aparelho conhece; a conta com um mais novo responde 409 `progresso_desatualizado`. Sem `base`: substitui sem conferir. */
  salvarProgresso: (token: string, dados: Record<string, string>, base?: number) => chamar<{ ok: true; em: number }>('POST', `/online/progresso${base === undefined ? '' : `?base=${Math.max(0, Math.floor(base))}`}`, dados, token),
  /** `naFila`: só a espera na fila precisa manter a entrada viva (fora dela o servidor pula a fila e economiza). */
  me: (token: string, naFila = false) => chamar<MeResp>('GET', naFila ? '/online/me' : '/online/me?fila=0', undefined, token),
  entrarFila: (token: string, ritmo: Ritmo, valendo: boolean) => chamar<FilaResp>('POST', '/online/fila', { ritmo, valendo }, token),
  sairFila: (token: string) => chamar<unknown>('DELETE', '/online/fila', undefined, token),
  criarDesafio: (token: string, ritmo: Ritmo, valendo = false) => chamar<DesafioResp>('POST', '/online/desafio', { ritmo, valendo }, token),
  aceitarDesafio: (token: string, codigo: string) => chamar<DesafioAceitoResp>('POST', `/online/desafio/${encodeURIComponent(codigo)}`, undefined, token),
  statusDesafio: (token: string, codigo: string) => chamar<DesafioStatusResp>('GET', `/online/desafio/${encodeURIComponent(codigo)}`, undefined, token),
  registrarPush: (token: string, pushToken: string) => chamar<unknown>('POST', '/online/push', { token: pushToken, plataforma: 'android' }, token),
  removerPush: (token: string, pushToken: string) => chamar<unknown>('DELETE', '/online/push', { token: pushToken }, token),
  titulo: (token: string, id: string | null) => chamar<{ titulo: string | null }>('POST', '/online/titulo', { id }, token),
  prefsPush: (token: string, off: string[]) => chamar<{ off: string[]; tokens: number }>('POST', '/online/push/prefs', { off }, token),
  testarPush: (token: string) => chamar<{ enviado: boolean; motivo?: string; aparelhos?: number }>('POST', '/online/push/teste', {}, token),
  trocarApelido: (token: string, apelido: string) => chamar<MeResp>('POST', '/online/apelido', { apelido }, token),
  avatarPreset: (token: string, preset: string) => chamar<{ avatar: string | null }>('POST', '/online/avatar', { preset }, token),
  avatarFoto: (token: string, foto: string) => chamar<{ avatar: string | null }>('POST', '/online/avatar', { foto }, token),
  removerAvatar: (token: string) => chamar<{ avatar: null }>('DELETE', '/online/avatar', undefined, token),
  fotoDe: (token: string, id: string) => chamar<{ foto: string; mime: string }>('GET', `/online/avatar/${encodeURIComponent(id)}`, undefined, token),
  bloquear: (token: string, jogoId: string) => chamar<unknown>('POST', '/online/bloquear', { jogoId }, token),
  /** Denúncia (melhor esforço): o servidor guarda para revisão; falha não atrapalha a partida. */
  denunciar: (token: string, jogoId: string, motivo: MotivoDenuncia) => chamar<unknown>('POST', '/online/denuncia', { jogoId, motivo }, token),
};

export interface Canal { enviar(m: MsgCliente): void; fechar(): void }

export const PING_MS = 20_000;
/** Reconexão rápida: 250 ms, 500, 1 s, 2 s, 4 s, 4 s… */
export const backoffMs = (tentativa: number): number => Math.min(4000, 250 * 2 ** Math.max(0, tentativa));
const MAX_TENTATIVAS = 40;
/** Código com que o servidor fecha o socket antigo quando a mesma conta abre a partida em outro aparelho/aba. */
export const WS_SUBSTITUIDO = 4000;
export const MSG_SUBSTITUIDO = 'Partida aberta em outro aparelho.';
/** substituido = a partida foi aberta em outro aparelho (não reconecta, senão os dois ficam se derrubando). */
export type EstadoConexao = 'conectado' | 'reconectando' | 'caiu' | 'substituido';

/** Abre o WebSocket da partida (protocolo v2: lance compacto). Mede o RTT com ping/pong a cada ~20 s e reconecta sozinho com backoff curto. */
export function abrirJogo(
  jogoId: string, token: string,
  h: { onMsg(m: MsgServidor): void; onEstado(s: EstadoConexao): void; onRtt?(ms: number): void },
  WS: typeof WebSocket = WebSocket,
): Canal {
  const wsBase = baseUrl().replace(/^http/, 'ws');
  let ws: WebSocket | null = null;
  let fechado = false;
  let tentativas = 0;
  let rtt: number | undefined;
  let ultimaMsg = 0;
  let timerRe: ReturnType<typeof setTimeout> | undefined;
  let timerPing: ReturnType<typeof setInterval> | undefined;
  const pingar = () => {
    if (!ws || ws.readyState !== 1) return;
    // sem nenhuma resposta há muito tempo: a conexão morreu em silêncio; fecha para reconectar
    if (ultimaMsg && Date.now() - ultimaMsg > PING_MS * 2.5) { largar(); return; }
    ws.send(JSON.stringify({ t: 'ping', c: Date.now(), rtt }));
  };
  /** Solta o socket atual sem esperar o `close` (que numa conexão morta pode demorar minutos) e agenda a reconexão. */
  const largar = () => {
    const v = ws;
    if (v) { v.onopen = v.onmessage = v.onclose = null; try { v.close(); } catch { /* já fechado */ } }
    ws = null;
    aoFechar();
  };
  const aoFechar = () => {
    clearInterval(timerPing);
    if (fechado || timerRe !== undefined) return;
    if (tentativas >= MAX_TENTATIVAS) { h.onEstado('caiu'); return; }
    h.onEstado('reconectando');
    timerRe = setTimeout(() => { if (!fechado) abrir(); }, backoffMs(tentativas++));
  };
  const abrir = () => {
    timerRe = undefined;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; try { ws.close(); } catch { /* já fechado */ } }
    ws = new WS(`${wsBase}/online/jogo/${encodeURIComponent(jogoId)}?token=${encodeURIComponent(token)}&v=2`);
    ws.onopen = () => {
      tentativas = 0; ultimaMsg = Date.now(); h.onEstado('conectado');
      pingar();
      clearInterval(timerPing);
      timerPing = setInterval(pingar, PING_MS);
    };
    ws.onmessage = (e) => {
      ultimaMsg = Date.now();
      try {
        const m = JSON.parse(String(e.data)) as MsgServidor;
        if (m.t === 'pong') { rtt = Math.max(0, Date.now() - m.c); h.onRtt?.(rtt); return; }
        h.onMsg(m);
      } catch { /* mensagem inválida: ignora */ }
    };
    ws.onclose = (e) => {
      if (e?.code === WS_SUBSTITUIDO) { parar(); h.onEstado('substituido'); return; }
      aoFechar();
    };
  };
  // voltou a internet ou o app voltou ao primeiro plano: não espera o próximo ciclo
  const retomar = () => {
    if (fechado) return;
    if (ws && ws.readyState === 1) { pingar(); return; } // aberto: o ping detecta conexão morta
    if (ws && ws.readyState === 0) return; // conectando
    clearTimeout(timerRe);
    timerRe = undefined;
    tentativas = 0;
    abrir();
  };
  const online = retomar;
  const visivel = () => { if (typeof document !== 'undefined' && !document.hidden) retomar(); };
  if (typeof window !== 'undefined') window.addEventListener('online', online);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', visivel);
  /** Para de vez: sem reconexão nem ouvintes. */
  const parar = () => {
    fechado = true; clearInterval(timerPing); clearTimeout(timerRe);
    if (typeof window !== 'undefined') window.removeEventListener('online', online);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', visivel);
  };
  abrir();
  return {
    enviar: (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); },
    fechar: () => { parar(); ws?.close(); },
  };
}
