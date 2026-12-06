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

export interface ContaLocal { id: string; token: string; apelido: string; rating: number; admin?: 'dono' | 'extra' | null; temSenha?: boolean }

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
  // sem tempo-limite uma rede "pendurada" deixaria a tela esperando para sempre
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const limite = ctl ? setTimeout(() => ctl.abort(), 20_000) : undefined;
  try {
    r = await fetch(baseUrl() + caminho, { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo), signal: ctl?.signal });
  } catch { throw new ApiError(0, 'Sem conexão com o servidor.'); }
  finally { clearTimeout(limite); }
  let j: unknown = null;
  try { j = await r.json(); } catch { /* corpo vazio */ }
  if (!r.ok) {
    const m = (j as { erro?: string; msg?: string } | null);
    throw new ApiError(r.status, m?.erro || m?.msg || (r.status === 429 ? 'Calma! Muitas tentativas, espere um pouco.' : `Erro ${r.status}`));
  }
  return j as T;
}

export interface UsuarioAdm {
  id: string; apelido: string; visto: number | null; jogoId: string | null; atividade: { nivel: number; licao: string } | null;
  rating: number; partidas: number; suspensao: { ate: number | null } | null; titulo: string | null; dados: string[];
  admin: 'dono' | 'extra' | null; criadoEm: number; temSenha: boolean; progEm: number | null; denuncias: number;
}
/** Painel de administrador: a conta precisa ser ADM (o servidor confere sempre). */
export const adm = {
  virar: (token: string, codigo: string) => chamar<{ admin: string }>('POST', '/online/admin/virar', { codigo }, token),
  usuarios: (token: string, q = '') => chamar<{ total: number; usuarios: UsuarioAdm[] }>('GET', `/online/admin/usuarios?q=${encodeURIComponent(q)}`, undefined, token),
  dar: (token: string, apelido: string, item: string, dar = true) => chamar<{ dados: string[] }>('POST', '/online/admin/dar', { apelido, item, dar }, token),
  email: (token: string, apelido: string) => chamar<{ email: string | null }>('POST', '/online/admin/email', { apelido }, token),
  senha: (token: string, apelido: string, senha: string) => chamar<{ ok: true }>('POST', '/online/admin/senha', { apelido, senha }, token),
  promover: (token: string, apelido: string, tirar = false) => chamar<{ ok: true }>('POST', '/online/admin/promover', { apelido, tirar }, token),
};

export const api = {
  criarConta: (apelido: string, senha?: string, email?: string) => chamar<ContaResp>('POST', '/online/conta', senha ? { apelido, senha, email } : { apelido }),
  login: (apelido: string, senha: string) => chamar<ContaResp>('POST', '/online/login', { apelido, senha }),
  senha: (token: string, senha: string, email?: string, atual?: string) => chamar<{ ok: true }>('POST', '/online/senha', { senha, email, atual }, token),
  progresso: (token: string) => chamar<{ dados: string | null; em?: number | null }>('GET', '/online/progresso', undefined, token),
  salvarProgresso: (token: string, dados: Record<string, string>) => chamar<{ ok: true; em: number }>('POST', '/online/progresso', dados, token),
  me: (token: string) => chamar<MeResp>('GET', '/online/me', undefined, token),
  entrarFila: (token: string, ritmo: Ritmo, valendo: boolean) => chamar<FilaResp>('POST', '/online/fila', { ritmo, valendo }, token),
  sairFila: (token: string) => chamar<unknown>('DELETE', '/online/fila', undefined, token),
  criarDesafio: (token: string, ritmo: Ritmo) => chamar<DesafioResp>('POST', '/online/desafio', { ritmo }, token),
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

/** Abre o WebSocket da partida (protocolo v2: lance compacto). Mede o RTT com ping/pong a cada ~20 s e reconecta sozinho com backoff curto. */
export function abrirJogo(
  jogoId: string, token: string,
  h: { onMsg(m: MsgServidor): void; onEstado(s: 'conectado' | 'reconectando' | 'caiu'): void; onRtt?(ms: number): void },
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
    ws.onclose = () => aoFechar();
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
  abrir();
  return {
    enviar: (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); },
    fechar: () => {
      fechado = true; clearInterval(timerPing); clearTimeout(timerRe);
      if (typeof window !== 'undefined') window.removeEventListener('online', online);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', visivel);
      ws?.close();
    },
  };
}
