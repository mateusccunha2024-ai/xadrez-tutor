import 'fake-indexeddb/auto';
import { describe, it, expect, vi } from 'vitest';
import { MemoryStore, IndexedDbStore, COLLECTIONS, type KeyValueStore } from './storage';

function suite(name: string, make: () => KeyValueStore) {
  describe(name, () => {
    it('put/get/delete', async () => {
      const s = make();
      expect(await s.get('games', 'x')).toBeUndefined();
      await s.put('games', 'x', { a: 1 });
      expect(await s.get('games', 'x')).toEqual({ a: 1 });
      await s.delete('games', 'x');
      expect(await s.get('games', 'x')).toBeUndefined();
    });
    it('entries e clear isolam coleções', async () => {
      const s = make();
      await s.put('games', 'a', 1);
      await s.put('games', 'b', 2);
      await s.put('lessons', 'a', 3);
      expect((await s.entries('games')).sort()).toEqual([['a', 1], ['b', 2]]);
      await s.clear('games');
      expect(await s.entries('games')).toEqual([]);
      expect(await s.entries('lessons')).toEqual([['a', 3]]);
    });
    it('não compartilha referência', async () => {
      const s = make();
      const o = { n: 1 };
      await s.put('profile', 'me', o);
      o.n = 2;
      expect(await s.get('profile', 'me')).toEqual({ n: 1 });
    });
  });
}

suite('MemoryStore', () => new MemoryStore());
let n = 0;
suite('IndexedDbStore', () => new IndexedDbStore(`t${n++}`));

describe('IndexedDbStore migração', () => {
  it('cria todas as coleções e persiste entre instâncias', async () => {
    const a = new IndexedDbStore('persist');
    for (const c of COLLECTIONS) await a.put(c, 'k', c);
    a.close();
    const b = new IndexedDbStore('persist');
    for (const c of COLLECTIONS) expect(await b.get(c, 'k')).toBe(c);
  });
  it('migra de uma versão antiga sem perder dados', async () => {
    const old = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('legacy', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('profile');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise<void>((res) => {
      const tx = old.transaction('profile', 'readwrite');
      tx.objectStore('profile').put({ nome: 'A' }, 'me');
      tx.oncomplete = () => res();
    });
    old.close();
    const s = new IndexedDbStore('legacy');
    expect(await s.get('profile', 'me')).toEqual({ nome: 'A' });
    await s.put('daily', 'd', 1);
    expect(await s.get('daily', 'd')).toBe(1);
  });
});

describe('IndexedDbStore robustez', () => {
  it('entries usa uma única transação', async () => {
    const s = new IndexedDbStore('single-tx');
    await s.put('games', 'a', 1);
    await s.put('games', 'b', 2);
    const spy = vi.spyOn(IDBDatabase.prototype, 'transaction');
    const e = await s.entries('games');
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
    expect(e.sort()).toEqual([['a', 1], ['b', 2]]);
  });
  it('fecha a conexão em versionchange para não travar upgrade de outra aba', async () => {
    const s = new IndexedDbStore('vc');
    await s.put('games', 'a', 1);
    const upgraded = await new Promise<boolean>((res) => {
      const t = setTimeout(() => res(false), 500);
      const r = indexedDB.open('vc', 3);
      r.onsuccess = () => {
        clearTimeout(t);
        r.result.close();
        res(true);
      };
      r.onerror = () => res(false);
    });
    expect(upgraded).toBe(true);
  });
  it('erro ao abrir não fica em cache', async () => {
    await new Promise<void>((res) => {
      const r = indexedDB.open('retry', 5);
      r.onsuccess = () => {
        r.result.close();
        res();
      };
    });
    const s = new IndexedDbStore('retry'); // pede v2 < v5 => VersionError
    await expect(s.get('games', 'x')).rejects.toBeTruthy();
    await new Promise<void>((res) => {
      const r = indexedDB.deleteDatabase('retry');
      r.onsuccess = () => res();
    });
    expect(await s.get('games', 'x')).toBeUndefined();
  });
});

describe('IndexedDbStore: banco bloqueado e IndexedDB indisponível', () => {
  it('bloqueado por outra aba rejeita com mensagem clara e não vaza conexão depois', async () => {
    const holder = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('blk', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('profile');
      r.onsuccess = () => res(r.result); // sem onversionchange: segura a conexão
      r.onerror = () => rej(r.error);
    });
    const s = new IndexedDbStore('blk');
    await expect(s.get('profile', 'x')).rejects.toThrow(/bloqueado/);
    holder.close(); // o upgrade pendente conclui; onsuccess tardio fecha a conexão
    await new Promise((r) => setTimeout(r, 20));
    expect(await s.get('profile', 'x')).toBeUndefined(); // reabre normalmente
    s.close();
  });
  it('indexedDB.open lançando propaga o erro', async () => {
    const spy = vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
      throw new Error('IndexedDB indisponível');
    });
    const s = new IndexedDbStore('naodisp');
    await expect(s.get('games', 'x')).rejects.toThrow(/indisponível/);
    spy.mockRestore();
  });
  it('close() sem uso não quebra e permite reabrir', async () => {
    const s = new IndexedDbStore('closeonly');
    s.close();
    await s.put('games', 'a', { ok: true });
    expect(await s.get('games', 'a')).toEqual({ ok: true });
    s.close();
  });
  it('put de undefined e de valor não serializável', async () => {
    const s = new IndexedDbStore('weird');
    await s.put('games', 'u', undefined);
    expect(await s.get('games', 'u')).toBeUndefined();
    const cyc: Record<string, unknown> = {}; cyc.self = cyc;
    await expect(s.put('games', 'c', cyc)).rejects.toBeTruthy();
    await expect(new MemoryStore().put('games', 'c', cyc)).rejects.toBeTruthy();
  });
});
