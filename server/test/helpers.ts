import { handle } from '../src/index';
import { emitirTokenAdm } from '../src/admin/auth';
import { Counter, type DOState } from '../src/counter';
import type { CounterNamespace, DONamespace, Deps, Env, KV } from '../src/types';
import type { DOState2 } from '../src/online/do';
import { Conta } from '../src/online/conta';
import { Fila } from '../src/online/fila';
import { Game } from '../src/online/game';
import { Chat } from '../src/social/chat';

export class MemKV implements KV {
  m = new Map<string, string>();
  async get(k: string) { return this.m.get(k) ?? null; }
  async put(k: string, v: string) { this.m.set(k, v); }
  async delete(k: string) { this.m.delete(k); }
  async list(o: { prefix?: string; limit?: number; cursor?: string } = {}) {
    const todas = [...this.m.keys()].filter((k) => k.startsWith(o.prefix ?? '')).sort();
    const ini = o.cursor ? Number(o.cursor) : 0;
    const fim = ini + (o.limit ?? 1000);
    return { keys: todas.slice(ini, fim).map((name) => ({ name })), list_complete: fim >= todas.length, cursor: String(fim) };
  }
}

/** Fake WebSocket do lado do servidor: guarda o que o servidor enviou. */
export class FakeWs {
  recebidas: any[] = [];
  fechado = false;
  readyState = 1;
  attach: unknown;
  send(d: string) { this.recebidas.push(JSON.parse(d)); }
  close() { this.fechado = true; this.readyState = 3; }
  serializeAttachment(v: unknown) { this.attach = v; }
  deserializeAttachment() { return this.attach; }
  ultimo(t: string) { return [...this.recebidas].reverse().find((m) => m.t === t); }
}

/** Namespace de Durable Objects em memória que roda as classes REAIS (Conta, Game, Fila) com storage falso. */
export class MemDO implements DONamespace {
  objs = new Map<string, any>();
  states = new Map<string, { store: Map<string, unknown>; alarme: number | null; sockets: FakeWs[]; tags: Map<FakeWs, string[]> }>();
  constructor(private criar: (state: DOState2) => any) {}
  idFromName(name: string) { return name; }
  get(id: string) {
    let o = this.objs.get(id);
    if (!o) {
      const st = { store: new Map<string, unknown>(), alarme: null as number | null, sockets: [] as FakeWs[], tags: new Map<FakeWs, string[]>() };
      this.states.set(id, st);
      const state: DOState2 = {
        storage: {
          get: async <T>(k: string) => st.store.get(k) as T | undefined,
          put: async (k, v) => { st.store.set(k, structuredClone(v)); },
          delete: async (k) => st.store.delete(k),
          deleteAll: async () => { st.store.clear(); },
          setAlarm: async (ms) => { st.alarme = ms; },
          deleteAlarm: async () => { st.alarme = null; },
          list: async <T>(o: { prefix?: string; limit?: number; reverse?: boolean; start?: string; end?: string; startAfter?: string } = {}) => {
            let ks = [...st.store.keys()].filter((k) => k.startsWith(o.prefix ?? '')).sort();
            if (o.start !== undefined) ks = ks.filter((k) => k >= o.start!);
            if (o.startAfter !== undefined) ks = ks.filter((k) => k > o.startAfter!);
            if (o.end !== undefined) ks = ks.filter((k) => k < o.end!);
            if (o.reverse) ks.reverse();
            return new Map(ks.slice(0, o.limit ?? ks.length).map((k) => [k, structuredClone(st.store.get(k)) as T]));
          },
        },
        blockConcurrencyWhile: (fn) => fn(),
        acceptWebSocket: (ws: any, tags = []) => { st.sockets.push(ws); st.tags.set(ws, tags); },
        getWebSockets: (tag?: string) => st.sockets.filter((w) => !tag || st.tags.get(w)!.includes(tag)),
      };
      o = this.criar(state);
      this.objs.set(id, o);
    }
    return { fetch: async (input: string | Request, init?: RequestInit) => o.fetch(typeof input === 'string' ? new Request(input, init) : input) };
  }
  obj<T = any>(id: string): T { this.get(id); return this.objs.get(id); }
  estado(id: string) { this.get(id); return this.states.get(id)!; }
}

/** Namespace de Durable Objects falso: roda a classe Counter REAL, com storage em memória. */
export class MemCounters implements CounterNamespace {
  objs = new Map<string, Counter>();
  idFromName(name: string) { return name; }
  get(id: string) {
    let o = this.objs.get(id);
    if (!o) {
      const store = new Map<string, unknown>();
      const state: DOState = {
        storage: {
          get: async <T>(k: string) => store.get(k) as T | undefined,
          put: async (k, v) => { store.set(k, v); },
          deleteAll: async () => { store.clear(); },
          setAlarm: async () => {},
        },
        blockConcurrencyWhile: (fn) => fn(),
      };
      o = new Counter(state);
      this.objs.set(id, o);
    }
    const obj = o;
    return { fetch: async (url: string, init?: RequestInit) => { await Promise.resolve(); await Promise.resolve(); return obj.fetch(new Request(url, init)); } };
  }
}

export const SECRET = 'segredo-de-teste-com-mais-de-32-caracteres!!';
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const INSTALL = 'install-id-0123456789abcdef';

/** Env com o jogo online ligado e relógio controlável (`t.now`). */
export function mkEnvOnline(over: Partial<Env> = {}) {
  const t = { now: Date.UTC(2026, 11, 5, 12) };
  const env: Env = mkEnv({ ...over });
  env.clock = () => t.now;
  env.CONTAS = new MemDO((s) => new Conta(s, env));
  env.GAMES = new MemDO((s) => new Game(s, env));
  env.FILA = new MemDO((s) => new Fila(s, env));
  env.CHATS = new MemDO((s) => new Chat(s, env));
  return { env, t, contas: env.CONTAS as MemDO, games: env.GAMES as MemDO, fila: env.FILA as MemDO, chats: env.CHATS as MemDO };
}

export function mkEnv(over: Partial<Env> = {}): Env {
  return {
    KV: new MemKV(),
    COUNTERS: new MemCounters(),
    ANTHROPIC_API_KEY: 'sk-ant-fake',
    JWT_SECRET: SECRET,
    ALLOWED_ORIGINS: 'https://usuario.github.io',
    FREE_DAILY: '2',
    PREMIUM_DAILY: '4',
    IP_PER_MINUTE: '50',
    ANDROID_PACKAGE: 'com.exemplo.xadrez',
    PRODUCT_IDS: 'premium_mensal',
    ...over,
  };
}

export interface Call { url: string; init?: RequestInit }

export function mkDeps(route: (url: string, init?: RequestInit) => Response | Promise<Response>, now = () => Date.UTC(2026, 11, 5, 12)) {
  const calls: Call[] = [];
  const deps: Deps = {
    now,
    fetch: (async (input: any, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.url;
      calls.push({ url, init });
      return route(url, init);
    }) as typeof fetch,
  };
  return { deps, calls };
}

export const jsonRes = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });

export function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`https://api.test${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
}

export { handle };

export async function pemFromNewKey() {
  const kp = (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const der = new Uint8Array((await crypto.subtle.exportKey('pkcs8', kp.privateKey)) as ArrayBuffer);
  let s = '';
  for (const b of der) s += String.fromCharCode(b);
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(s).replace(/(.{64})/g, '$1\n')}\n-----END PRIVATE KEY-----\n`;
  return { pem, publicKey: kp.publicKey };
}

export async function saJson() {
  const { pem, publicKey } = await pemFromNewKey();
  return { json: JSON.stringify({ client_email: 'sa@proj.iam.gserviceaccount.com', private_key: pem }), publicKey };
}

export function modelReply(obj: unknown) {
  return jsonRes({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj) }] });
}

/** JWT de ADM (o que o login com GitHub emite) para os testes do /admin/v2. */
export async function tokenAdm(env: Env, now: number, login = 'dono-teste', gid?: number): Promise<string> {
  return (await emitirTokenAdm(env, login, now, gid)).token;
}
