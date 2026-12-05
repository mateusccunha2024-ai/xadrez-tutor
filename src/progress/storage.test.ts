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
