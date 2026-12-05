/**
 * Camada de armazenamento local. Tudo fica no aparelho (IndexedDB); nada sai dele.
 * `KeyValueStore` é a interface; `MemoryStore` serve para testes, `IndexedDbStore` para o app.
 */
export const COLLECTIONS = ['profile', 'games', 'mistakes', 'puzzleStats', 'lessons', 'daily'] as const;
export type Collection = (typeof COLLECTIONS)[number];

export interface KeyValueStore {
  get<T>(collection: Collection, key: string): Promise<T | undefined>;
  put<T>(collection: Collection, key: string, value: T): Promise<void>;
  delete(collection: Collection, key: string): Promise<void>;
  /** Pares [chave, valor] da coleção. */
  entries<T = unknown>(collection: Collection): Promise<Array<[string, T]>>;
  /** Apaga uma coleção inteira. */
  clear(collection: Collection): Promise<void>;
}

const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

export class MemoryStore implements KeyValueStore {
  private data = new Map<Collection, Map<string, unknown>>();
  private col(c: Collection): Map<string, unknown> {
    let m = this.data.get(c);
    if (!m) this.data.set(c, (m = new Map()));
    return m;
  }
  async get<T>(c: Collection, key: string): Promise<T | undefined> {
    return clone(this.col(c).get(key)) as T | undefined;
  }
  async put<T>(c: Collection, key: string, value: T): Promise<void> {
    this.col(c).set(key, clone(value));
  }
  async delete(c: Collection, key: string): Promise<void> {
    this.col(c).delete(key);
  }
  async entries<T = unknown>(c: Collection): Promise<Array<[string, T]>> {
    return [...this.col(c)].map(([k, v]) => [k, clone(v) as T]);
  }
  async clear(c: Collection): Promise<void> {
    this.col(c).clear();
  }
}

/** Versão do esquema. Ao subir, acrescente um passo em `migrate` (nunca apague dados antigos). */
export const DB_VERSION = 2;
export const DB_NAME = 'xadrez-tutor';

function migrate(db: IDBDatabase, oldVersion: number): void {
  // v1: cria as coleções. v2: garante todas as coleções (cobre bancos v1 parciais). Idempotente.
  if (oldVersion < 2) {
    for (const c of COLLECTIONS) if (!db.objectStoreNames.contains(c)) db.createObjectStore(c);
  }
}

export class IndexedDbStore implements KeyValueStore {
  private dbPromise?: Promise<IDBDatabase>;
  constructor(private readonly name: string = DB_NAME) {}

  private db(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    const p = new Promise<IDBDatabase>((resolve, reject) => {
      let settled = false;
      const fail = (err: unknown) => {
        if (settled) return;
        settled = true;
        if (this.dbPromise === p) this.dbPromise = undefined; // não deixa o erro em cache
        reject(err);
      };
      const req = indexedDB.open(this.name, DB_VERSION);
      req.onupgradeneeded = (e) => migrate(req.result, e.oldVersion);
      req.onblocked = () => fail(new Error('Banco bloqueado por outra aba aberta. Feche as outras abas do app.'));
      req.onerror = () => fail(req.error ?? new Error('Falha ao abrir o banco'));
      req.onsuccess = () => {
        const db = req.result;
        if (settled) {
          db.close(); // abriu depois de já ter falhado (onblocked): não vaza conexão
          return;
        }
        settled = true;
        // Outra aba quer atualizar o esquema: fecha para não travá-la e reabre sob demanda.
        db.onversionchange = () => {
          db.close();
          if (this.dbPromise === p) this.dbPromise = undefined;
        };
        db.onclose = () => {
          if (this.dbPromise === p) this.dbPromise = undefined;
        };
        resolve(db);
      };
    });
    this.dbPromise = p;
    // Se indexedDB.open lançou de forma síncrona (modo privado, IndexedDB desligado), o erro ficou
    // dentro do executor antes de dbPromise existir: limpa para a próxima chamada tentar de novo.
    p.catch(() => { if (this.dbPromise === p) this.dbPromise = undefined; });
    return p;
  }

  private async run<R>(c: Collection, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
    const db = await this.db();
    return new Promise<R>((resolve, reject) => {
      const tx = db.transaction(c, mode);
      const req = fn(tx.objectStore(c));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  get<T>(c: Collection, key: string): Promise<T | undefined> {
    return this.run<T | undefined>(c, 'readonly', (s) => s.get(key));
  }
  async put<T>(c: Collection, key: string, value: T): Promise<void> {
    await this.run(c, 'readwrite', (s) => s.put(clone(value), key));
  }
  async delete(c: Collection, key: string): Promise<void> {
    await this.run(c, 'readwrite', (s) => s.delete(key));
  }
  async entries<T = unknown>(c: Collection): Promise<Array<[string, T]>> {
    const db = await this.db();
    // Uma transação só, com cursor: chaves e valores sempre consistentes entre si.
    return new Promise<Array<[string, T]>>((resolve, reject) => {
      const tx = db.transaction(c, 'readonly');
      const out: Array<[string, T]> = [];
      const req = tx.objectStore(c).openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (cur) {
          out.push([String(cur.key), cur.value as T]);
          cur.continue();
        }
      };
      tx.oncomplete = () => resolve(out);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
  async clear(c: Collection): Promise<void> {
    await this.run(c, 'readwrite', (s) => s.clear());
  }
  close(): void {
    void this.dbPromise?.then((db) => db.close());
    this.dbPromise = undefined;
  }
}
