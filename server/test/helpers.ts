import { handle } from '../src/index';
import { Counter, type DOState } from '../src/counter';
import type { CounterNamespace, Deps, Env, KV } from '../src/types';

export class MemKV implements KV {
  m = new Map<string, string>();
  async get(k: string) { return this.m.get(k) ?? null; }
  async put(k: string, v: string) { this.m.set(k, v); }
  async delete(k: string) { this.m.delete(k); }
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
