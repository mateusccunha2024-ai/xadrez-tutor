// Cliente do ADM v2 (`/admin/v2/*`). O JWT (30 min) vive só em sessionStorage; o servidor confere tudo.
const env = (import.meta as { env?: Record<string, string | undefined> }).env;
const KEY_TOKEN = 'adm.token';
const KEY_API = 'adm.api';

/** Servidor: VITE_API_URL (build). Sem ela, vale o endereço digitado na tela de login (guardado neste navegador). */
export function apiUrl(): string {
  const v = (env?.VITE_API_URL || '').trim();
  if (v) return v.replace(/\/+$/, '');
  try { return (localStorage.getItem(KEY_API) || '').replace(/\/+$/, ''); } catch { return ''; }
}
export const apiFixa = (): boolean => !!(env?.VITE_API_URL || '').trim();
export function definirApi(url: string): void {
  try { localStorage.setItem(KEY_API, url.trim().replace(/\/+$/, '')); } catch { /* sem storage */ }
}

export const lerToken = (): string | null => { try { return sessionStorage.getItem(KEY_TOKEN); } catch { return null; } };
export function guardarToken(t: string): void { try { sessionStorage.setItem(KEY_TOKEN, t); } catch { /* sem storage */ } }
export function sair(): void { try { sessionStorage.removeItem(KEY_TOKEN); } catch { /* sem storage */ } avisarSaida(); }

/** Lê `#token=<JWT>` da URL, guarda e apaga o fragmento na hora. Devolve true se havia token. */
export function capturarToken(): boolean {
  const h = location.hash;
  if (!h.startsWith('#token=')) return false;
  let t = '';
  try { t = decodeURIComponent(h.slice('#token='.length).split('&')[0]); } catch { /* fragmento malformado */ }
  history.replaceState(null, '', location.pathname + location.search);
  if (t.split('.').length !== 3) return false;
  guardarToken(t);
  return true;
}

/** Expiração do JWT (ms), só para mostrar o tempo restante. */
export function expiraEm(): number | null {
  const t = lerToken();
  if (!t) return null;
  try {
    const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number };
    return typeof p.exp === 'number' ? p.exp * 1000 : null;
  } catch { return null; }
}

const ouvintesSaida = new Set<() => void>();
export const aoSair = (f: () => void) => { ouvintesSaida.add(f); return () => { ouvintesSaida.delete(f); }; };
function avisarSaida() { ouvintesSaida.forEach((f) => f()); }

export class ErroApi extends Error {
  constructor(public status: number, msg: string, public codigo = '', public extra: Record<string, unknown> = {}) { super(msg); }
}
const MSG: Record<number, string> = { 400: 'Pedido inválido.', 409: 'Conflito: o estado mudou ou o saldo ficaria negativo.', 413: 'Conteúdo grande demais.', 429: 'Muitas tentativas. Espere um pouco.', 500: 'Erro interno do servidor.', 503: 'Recurso desligado no servidor.' };

async function enviar(metodo: string, caminho: string, corpo?: unknown): Promise<Response> {
  const token = lerToken();
  if (!token) { avisarSaida(); throw new ErroApi(401, 'Sessão expirada. Entre de novo.'); }
  const base = apiUrl();
  if (!base) throw new ErroApi(0, 'Endereço do servidor não configurado (VITE_API_URL).');
  const headers: Record<string, string> = { authorization: `Bearer ${token}` };
  let body: string | undefined;
  if (corpo !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(corpo); }
  try { return await fetch(`${base}/admin/v2${caminho}`, { method: metodo, headers, body }); }
  catch { throw new ErroApi(0, 'Sem conexão com o servidor.'); }
}

async function tratar(r: Response, caminho: string): Promise<never | void> {
  if (r.ok) return;
  let j: Record<string, unknown> = {};
  try { j = (await r.json()) as Record<string, unknown>; } catch { /* sem corpo */ }
  const codigo = typeof j.codigo === 'string' ? j.codigo : '';
  // 401, ou 404 genérico (o servidor esconde que o ADM existe quando o token não vale): confirma com /eu antes de sair
  if (r.status === 401 || (r.status === 404 && (codigo === 'nao_encontrado' || !codigo))) {
    if (caminho === '/eu' || r.status === 401) { sair(); throw new ErroApi(r.status, 'Sessão expirada. Entre de novo.', codigo); }
    const eu = await enviar('GET', '/eu').catch(() => null);
    if (!eu) throw new ErroApi(0, 'Sem conexão com o servidor.');
    if (!eu.ok) { sair(); throw new ErroApi(401, 'Sessão expirada. Entre de novo.', codigo); }
  }
  const msg = typeof j.erro === 'string' ? j.erro : MSG[r.status] || `Erro ${r.status}`;
  throw new ErroApi(r.status, msg, codigo, j);
}

export async function req<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const r = await enviar(metodo, caminho, corpo);
  await tratar(r, caminho);
  return (await r.json()) as T;
}
export async function reqBlob(caminho: string): Promise<Blob> {
  const r = await enviar('GET', caminho);
  await tratar(r, caminho);
  return r.blob();
}
export const msgErro = (x: unknown): string => (x instanceof Error ? x.message : 'Algo deu errado.');

export function irParaLogin(): void { location.href = `${apiUrl()}/admin/oauth/login`; }
