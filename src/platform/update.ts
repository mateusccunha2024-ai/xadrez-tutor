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
export const CANAL: 'github' | 'play' = env.VITE_CANAL === 'play' ? 'play' : 'github';
export const UPDATE_URL =
  env.VITE_UPDATE_URL || 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/latest/download/update.json';
export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.cunhac.xadreztutor';

/** Hosts de onde o app aceita baixar APK e conteúdo. */
const ALLOWED_HOSTS = ['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com'];
const CHECK_EVERY_MS = 12 * 60 * 60 * 1000;
const MIN_PUZZLES = 100;

export interface Manifest {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  notas: string[];
  conteudo: { id: string; puzzlesUrl: string } | null;
}

function allowedUrl(u: unknown, extraHost?: string): u is string {
  if (typeof u !== 'string') return false;
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && (ALLOWED_HOSTS.includes(url.hostname) || url.hostname === extraHost);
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
  return { versionCode: j.versionCode as number, versionName: j.versionName, apkUrl: j.apkUrl as string, notas, conteudo };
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

/** Há APK mais novo que este? (versão de desenvolvimento = 0 nunca oferece). */
export function hasNewerApk(m: Manifest, current = APP_VERSION_CODE): boolean {
  return current > 0 && m.versionCode > current;
}

/** Deve mostrar o aviso automático (sem o usuário pedir)? */
export function shouldNotify(m: Manifest, st: UpdateState, current = APP_VERSION_CODE): boolean {
  return hasNewerApk(m, current) && m.versionCode > st.skipVersion;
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
  let ok = 0;
  for (const p of list) {
    try { if (p && typeof p === 'object' && normalizePuzzle(p as RawPuzzle)) ok++; } catch { /* puzzle inválido */ }
  }
  return ok >= MIN_PUZZLES && ok >= list.length * 0.9;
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

/* ---------- conteúdo guardado ---------- */
const CACHE = 'xt-conteudo';
const CACHED_PUZZLES = 'https://conteudo.local/puzzles.json';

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

async function storePuzzles(data: unknown): Promise<boolean> {
  try {
    if (typeof caches === 'undefined') return false;
    const body = JSON.stringify(data);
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
      const data = await getJson(m.conteudo!.puzzlesUrl).catch(() => null);
      if (validPuzzleFile(data) && (await storePuzzles(data))) {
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
