/** Interfaces mínimas dos Durable Objects (para os testes poderem trocar por versões em memória). */
export interface DOStorage2 {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<unknown>;
  deleteAll(): Promise<void>;
  setAlarm(ms: number): Promise<void>;
  deleteAlarm(): Promise<void>;
}
export interface WsLike {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment?(v: unknown): void;
  deserializeAttachment?(): unknown;
  readyState?: number;
}
export interface DOState2 {
  storage: DOStorage2;
  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T>;
  acceptWebSocket(ws: WsLike, tags?: string[]): void;
  getWebSockets(tag?: string): WsLike[];
}

export function jsonRes(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });
}

export async function lerJson<T = any>(request: Request): Promise<T | null> {
  try {
    const t = await request.text();
    if (t.length > 8192) return null;
    return JSON.parse(t) as T;
  } catch {
    return null;
  }
}
