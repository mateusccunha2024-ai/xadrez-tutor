/**
 * Durable Object contador: uma instância por chave (idFromName). Cada operação decide e grava de forma
 * SÍNCRONA em memória (sem `await` entre ler e escrever), então 50 chamadas simultâneas nunca passam do limite.
 */
export interface DOStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(ms: number): Promise<void>;
}
export interface DOState {
  storage: DOStorage;
  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T>;
}

export interface CounterOp {
  op: 'incr' | 'decr' | 'get';
  by?: number;
  limit?: number; // só em incr: se valor+by > limit, NÃO incrementa
  ttl?: number; // segundos até o contador se apagar (alarme)
}

export class Counter {
  private value = 0;
  private armed = false;

  constructor(private state: DOState) {
    void state.blockConcurrencyWhile(async () => {
      this.value = (await state.storage.get<number>('v')) ?? 0;
      this.armed = (await state.storage.get<boolean>('a')) ?? false;
    });
  }

  async fetch(request: Request): Promise<Response> {
    let b: CounterOp;
    try {
      b = (await request.json()) as CounterOp;
    } catch {
      return new Response('{"erro":"corpo"}', { status: 400 });
    }
    const by = Number.isFinite(b.by) && (b.by as number) >= 0 ? (b.by as number) : 1;
    let ok = true;
    let needArm = false;
    // --- seção atômica (síncrona) ---
    if (b.op === 'incr') {
      if (typeof b.limit === 'number' && this.value + by > b.limit) ok = false;
      else {
        this.value += by;
        if (!this.armed && typeof b.ttl === 'number') {
          this.armed = true;
          needArm = true;
        }
      }
    } else if (b.op === 'decr') {
      this.value = Math.max(0, this.value - by);
    }
    const value = this.value;
    // --- fim ---
    if (b.op !== 'get' && ok) {
      await this.state.storage.put('v', value);
      if (needArm) {
        await this.state.storage.put('a', true);
        await this.state.storage.setAlarm(Date.now() + (b.ttl as number) * 1000);
      }
    }
    return new Response(JSON.stringify({ ok, value }), { headers: { 'content-type': 'application/json' } });
  }

  async alarm(): Promise<void> {
    this.value = 0;
    this.armed = false;
    await this.state.storage.deleteAll();
  }
}
