// Atualização automática (C2).
// - APK: lê um manifesto público (update.json publicado junto do APK em cada release) e avisa se há versão nova.
//   O download abre no navegador do sistema; a instalação pede a confirmação normal do Android.
//   Na versão da Play Store (VITE_CANAL=play) quem atualiza é a própria loja: o aviso só leva à página da loja.
// - Conteúdo: puzzles novos baixados sem APK novo, validados e guardados no aparelho (Cache Storage).
import type { KV } from './settings';
import { normalizePuzzle, type RawPuzzle } from '../content/puzzles';

type Env = Record<string, string | undefined>;
const env: Env = ((import.meta as { env?: Env }).env) ?? {};

export const APP_VERSION_CODE = Number(env.VITE_VERSION_CODE) || 0;
export const APP_VERSION_NAME = env.VITE_VERSION_NAME || 'dev';
/** Identificador dos puzzles que vieram dentro do APK. */
export const BUNDLED_PUZZLES_ID = env.VITE_PUZZLES_ID || '';
/** Id da parte nativa deste APK: igual ao do manifesto = a versão nova chega pela atualização web, sem APK. */
export const NATIVE_ID = env.VITE_NATIVE_ID || '';
export const CANAL: 'github' | 'play' = env.VITE_CANAL === 'play' ? 'play' : 'github';
export const UPDATE_URL =
  env.VITE_UPDATE_URL || 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/latest/download/update.json';
export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.cunhac.xadreztutor';

/** Hosts de onde o app aceita baixar APK e conteúdo. */
const ALLOWED_HOSTS = ['github.com'];
/** Só aceita arquivos dos releases do próprio app (não de qualquer repositório do GitHub). */
const RELEASES_PATH = '/mateusccunha2024-ai/xadrez-tutor/releases/download/';
const MAX_PUZZLES_BYTES = 5 * 1024 * 1024;
const MAX_PUZZLES = 100_000;
const CHECK_EVERY_MS = 60 * 60 * 1000; // 1 hora
const MIN_PUZZLES = 100;

export interface Manifest {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  notas: string[];
  conteudo: { id: string; puzzlesUrl: string } | null;
  /** Id da parte nativa da versão nova (ausente em manifestos antigos). */
  nativeId?: string;
  /** Versão mínima obrigatória; versões abaixo dela não podem dispensar a atualização. */
  minVersionCode?: number;
}

function allowedUrl(u: unknown, extraHost?: string): u is string {
  if (typeof u !== 'string') return false;
  try {
    const url = new URL(u);
    if (url.protocol !== 'https:') return false;
    if (url.hostname === extraHost && !ALLOWED_HOSTS.includes(url.hostname)) return true; // servidor próprio (VITE_UPDATE_URL)
    return ALLOWED_HOSTS.includes(url.hostname) && url.pathname.startsWith(RELEASES_PATH);
  } catch {
    return false;
  }
}

function hostOf(u: string): string | undefined {
  try { return new URL(u).hostname; } catch { return undefined; }
}

/** Valida o manifesto; qualquer coisa estranha = null (nada é oferecido). */
export function parseManifest(raw: unknown, updateUrl = UPDATE_URL): Manifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const j = raw as Record<string, unknown>;
  const extra = hostOf(updateUrl);
  if (!Number.isInteger(j.versionCode) || (j.versionCode as number) < 1) return null;
  if (typeof j.versionName !== 'string' || !/^[0-9A-Za-z.\-]{1,20}$/.test(j.versionName)) return null;
  if (!allowedUrl(j.apkUrl, extra) || !(j.apkUrl as string).endsWith('.apk')) return null;
  const notas = Array.isArray(j.notas)
    ? j.notas.filter((n): n is string => typeof n === 'string').map((n) => n.slice(0, 200)).slice(0, 8)
    : [];
  let conteudo: Manifest['conteudo'] = null;
  const c = j.conteudo as Record<string, unknown> | undefined;
  if (c && typeof c.id === 'string' && /^[0-9a-f]{8,64}$/.test(c.id) && allowedUrl(c.puzzlesUrl, extra)) {
    conteudo = { id: c.id, puzzlesUrl: c.puzzlesUrl as string };
  }
  const out: Manifest = { versionCode: j.versionCode as number, versionName: j.versionName, apkUrl: j.apkUrl as string, notas, conteudo };
  if (typeof j.nativeId === 'string' && /^[0-9a-f]{16,64}$/.test(j.nativeId)) out.nativeId = j.nativeId;
  if (Number.isInteger(j.minVersionCode) && (j.minVersionCode as number) >= 1 && (j.minVersionCode as number) <= (j.versionCode as number)) out.minVersionCode = j.minVersionCode as number;
  return out;
}

/* ---------- estado salvo ---------- */
const KEY = 'xt.update';
interface UpdateState { lastCheck: number; skipVersion: number; puzzlesId: string }

export function loadUpdateState(kv: KV): UpdateState {
  try {
    const j = JSON.parse(kv.getItem(KEY) || '{}') as Partial<UpdateState>;
    return {
      lastCheck: Number(j.lastCheck) || 0,
      skipVersion: Number(j.skipVersion) || 0,
      puzzlesId: typeof j.puzzlesId === 'string' ? j.puzzlesId : '',
    };
  } catch {
    return { lastCheck: 0, skipVersion: 0, puzzlesId: '' };
  }
}

export function saveUpdateState(kv: KV, s: UpdateState): void {
  try { kv.setItem(KEY, JSON.stringify(s)); } catch { /* sem espaço */ }
}

/**
 * Há APK mais novo que este? (versão de desenvolvimento = 0 nunca oferece).
 * Se a parte nativa da versão nova é a mesma deste APK, ela chega pela atualização web: não precisa de APK.
 */
export function isMandatoryUpdate(m: Manifest, current = APP_VERSION_CODE): boolean {
  return current > 0 && m.minVersionCode !== undefined && current < m.minVersionCode;
}

export function hasNewerApk(m: Manifest, current = APP_VERSION_CODE, nativeId = NATIVE_ID): boolean {
  if (current <= 0) return false;
  if (isMandatoryUpdate(m, current)) return true;
  if (m.versionCode <= current) return false;
  return !(nativeId && m.nativeId && m.nativeId === nativeId);
}

/** Deve mostrar o aviso automático (sem o usuário pedir)? */
export function shouldNotify(m: Manifest, st: UpdateState, current = APP_VERSION_CODE): boolean {
  return hasNewerApk(m, current) && (isMandatoryUpdate(m, current) || m.versionCode > st.skipVersion);
}

export function dueForCheck(st: UpdateState, now: number): boolean {
  return now - st.lastCheck >= CHECK_EVERY_MS || now < st.lastCheck;
}

/** Precisa baixar puzzles novos? */
export function needsContent(m: Manifest, st: UpdateState, bundled = BUNDLED_PUZZLES_ID): boolean {
  return !!m.conteudo && m.conteudo.id !== bundled && m.conteudo.id !== st.puzzlesId;
}

/** Puzzles baixados só valem se o arquivo for coerente. */
export function validPuzzleFile(raw: unknown): boolean {
  const list = (raw as { puzzles?: unknown })?.puzzles;
  if (!Array.isArray(list) || list.length < MIN_PUZZLES) return false;
  if (list.length > MAX_PUZZLES) return false;
  for (const p of list) {
    if (!validRaw(p)) return false;
    try { if (!normalizePuzzle(p)) return false; } catch { return false; }
  }
  return true;
}

function validRaw(p: unknown): p is RawPuzzle {
  if (!p || typeof p !== 'object') return false;
  const r = p as Record<string, unknown>;
  return typeof r.id === 'string' && r.id.length <= 20
    && typeof r.fen === 'string' && r.fen.length <= 100
    && typeof r.moves === 'string' && r.moves.length <= 200
    && typeof r.themes === 'string' && r.themes.length <= 300
    && typeof r.rating === 'number' && Number.isFinite(r.rating) && r.rating > 0 && r.rating < 4000;
}

/** sha256 do texto, em hex (o id do conteúdo no manifesto é o começo dele). */
export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- rede (no app: HTTP nativo, sem CORS) ---------- */
interface CapHttp { get(o: { url: string; responseType?: string }): Promise<{ status: number; data: unknown }> }
function nativeHttp(): CapHttp | null {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?(): boolean; Plugins?: { CapacitorHttp?: CapHttp } } }).Capacitor;
  return cap?.isNativePlatform?.() ? cap.Plugins?.CapacitorHttp ?? null : null;
}

export async function getJson(url: string): Promise<unknown> {
  const http = nativeHttp();
  if (http) {
    const r = await http.get({ url, responseType: 'json' });
    if (r.status < 200 || r.status >= 300) throw new Error(`HTTP ${r.status}`);
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  }
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/** Baixa texto com teto de tamanho. */
export async function getText(url: string, maxBytes = MAX_PUZZLES_BYTES): Promise<string> {
  const http = nativeHttp();
  let text: string;
  if (http) {
    const r = await http.get({ url, responseType: 'text' });
    if (r.status < 200 || r.status >= 300) throw new Error(`HTTP ${r.status}`);
    text = typeof r.data === 'string' ? r.data : JSON.stringify(r.data);
  } else {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const len = Number(r.headers.get('content-length'));
    if (len > maxBytes) throw new Error('Arquivo grande demais');
    text = await r.text();
  }
  if (text.length > maxBytes) throw new Error('Arquivo grande demais');
  return text;
}

/** Baixa, confere o hash contra o id do manifesto e valida os puzzles. Devolve o texto ou null. */
export async function fetchVerifiedPuzzles(m: Manifest): Promise<string | null> {
  if (!m.conteudo) return null;
  try {
    const text = await getText(m.conteudo.puzzlesUrl);
    if (!(await sha256Hex(text)).startsWith(m.conteudo.id)) return null;
    return validPuzzleFile(JSON.parse(text)) ? text : null;
  } catch {
    return null;
  }
}

/* ---------- conteúdo guardado ---------- */
const CACHE = 'xt-conteudo';
const CACHED_PUZZLES = 'https://conteudo.local/puzzles.json';

/** Apaga os puzzles baixados (arquivo ruim): volta aos do APK. */
export async function dropCachedPuzzles(kv?: KV): Promise<void> {
  try { if (typeof caches !== 'undefined') await (await caches.open(CACHE)).delete(CACHED_PUZZLES); } catch { /* nada */ }
  if (kv) saveUpdateState(kv, { ...loadUpdateState(kv), puzzlesId: '' });
}

/** URL dos puzzles baixados (blob), ou null se não houver. */
export async function cachedPuzzlesUrl(): Promise<string | null> {
  try {
    if (typeof caches === 'undefined') return null;
    const r = await (await caches.open(CACHE)).match(CACHED_PUZZLES);
    return r ? URL.createObjectURL(await r.blob()) : null;
  } catch {
    return null;
  }
}

async function storePuzzles(body: string): Promise<boolean> {
  try {
    if (typeof caches === 'undefined') return false;
    await (await caches.open(CACHE)).put(CACHED_PUZZLES, new Response(body, { headers: { 'content-type': 'application/json' } }));
    return true;
  } catch {
    return false;
  }
}

export interface CheckResult { manifest: Manifest | null; notify: boolean; contentUpdated: boolean; error?: string }

/**
 * Procura atualização. `force` = o usuário pediu (ignora o intervalo e o "agora não").
 * Nunca lança: erro de rede vira `error`.
 */
export async function checkForUpdates(kv: KV, opts: { force?: boolean; now?: number } = {}): Promise<CheckResult> {
  const now = opts.now ?? Date.now();
  const st = loadUpdateState(kv);
  if (!opts.force && !dueForCheck(st, now)) return { manifest: null, notify: false, contentUpdated: false };
  try {
    const m = parseManifest(await getJson(UPDATE_URL));
    saveUpdateState(kv, { ...st, lastCheck: now });
    if (!m) return { manifest: null, notify: false, contentUpdated: false, error: 'Resposta inválida do servidor de atualização' };
    let contentUpdated = false;
    if (needsContent(m, st)) {
      const text = await fetchVerifiedPuzzles(m);
      if (text && (await storePuzzles(text))) {
        saveUpdateState(kv, { ...loadUpdateState(kv), puzzlesId: m.conteudo!.id });
        contentUpdated = true;
      }
    }
    const notify = opts.force ? hasNewerApk(m) : shouldNotify(m, st);
    return { manifest: m, notify, contentUpdated };
  } catch (e) {
    return { manifest: null, notify: false, contentUpdated: false, error: e instanceof Error ? e.message : 'Falha na rede' };
  }
}

/** "Agora não": não avisa de novo desta versão (só de uma mais nova). */
export function skipVersion(kv: KV, versionCode: number): void {
  saveUpdateState(kv, { ...loadUpdateState(kv), skipVersion: versionCode });
}

/** Para onde o botão "Atualizar" leva. */
export function updateTarget(m: Manifest): string {
  return CANAL === 'play' ? PLAY_URL : m.apkUrl;
}
