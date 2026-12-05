import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  UPDATE_URL, PLAY_URL, cachedPuzzlesUrl, checkForUpdates, getJson, loadUpdateState, parseManifest, skipVersion,
  updateTarget, validPuzzleFile, sha256Hex, type Manifest,
} from './update';
import puzzlesFile from '../../public/data/puzzles.json';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const validFile = { puzzles: (puzzlesFile as { puzzles: unknown[] }).puzzles.slice(0, 150) };
const manifestJson = {
  versionCode: 10, versionName: '0.1.10',
  apkUrl: 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/download/v0.1.10/app.apk',
  notas: [], conteudo: { id: 'abcdef1234', puzzlesUrl: 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/download/v0.1.10/puzzles.json' },
};
const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
/** Manifesto cujo id de conteúdo bate com o sha256 do arquivo servido. */
async function withHash(file: unknown) {
  const id = (await sha256Hex(JSON.stringify(file))).slice(0, 16);
  return { ...manifestJson, conteudo: { ...manifestJson.conteudo, id } };
}

function fakeCaches() {
  const store = new Map<string, Response>();
  const api = {
    open: vi.fn(async () => ({
      match: async (u: string) => store.get(u)?.clone(),
      put: async (u: string, r: Response) => void store.set(u, r),
    })),
  };
  return { api, store };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('parseManifest: tipos errados e bordas', () => {
  const U = 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/latest/download/update.json';
  it.each([
    ['undefined', undefined], ['string', 'x'], ['número', 5], ['array vazio -> sem campos', []],
  ])('rejeita raiz %s', (_n, v) => expect(parseManifest(v, U)).toBeNull());
  it.each([
    ['versionCode 0', 0], ['negativo', -1], ['fracionário', 1.5], ['NaN', NaN], ['string', '3'], ['null', null],
  ])('rejeita versionCode %s', (_n, v) => expect(parseManifest({ ...manifestJson, versionCode: v }, U)).toBeNull());
  it.each([
    ['número', 1], ['vazio', ''], ['21 chars', 'a'.repeat(21)], ['com espaço', '1 0'], ['com <', '1<2'],
  ])('rejeita versionName %s', (_n, v) => expect(parseManifest({ ...manifestJson, versionName: v }, U)).toBeNull());
  it('aceita versionName com 20 caracteres e hífen', () => {
    expect(parseManifest({ ...manifestJson, versionName: 'a'.repeat(19) + '-' }, U)).not.toBeNull();
  });
  it.each([
    ['número', 5], ['URL inválida', 'não é url'], ['file:', 'file:///x.apk'], ['subdomínio parecido', 'https://github.com.evil.io/a.apk'],
  ])('rejeita apkUrl %s', (_n, v) => expect(parseManifest({ ...manifestJson, apkUrl: v }, U)).toBeNull());
  it('notas: não-array vira [], limita a 8 itens de 200 chars', () => {
    expect(parseManifest({ ...manifestJson, notas: 'oi' }, U)!.notas).toEqual([]);
    const m = parseManifest({ ...manifestJson, notas: Array(12).fill('x'.repeat(300)) }, U)!;
    expect(m.notas).toHaveLength(8);
    expect(m.notas[0]).toHaveLength(200);
  });
  it.each([
    ['id curto', { id: 'abc', puzzlesUrl: manifestJson.conteudo.puzzlesUrl }],
    ['id maiúsculo', { id: 'ABCDEF1234', puzzlesUrl: manifestJson.conteudo.puzzlesUrl }],
    ['id número', { id: 123456789, puzzlesUrl: manifestJson.conteudo.puzzlesUrl }],
    ['url número', { id: 'abcdef1234', puzzlesUrl: 7 }],
  ])('conteúdo inválido (%s) vira null', (_n, c) => {
    expect(parseManifest({ ...manifestJson, conteudo: c }, U)!.conteudo).toBeNull();
  });
  it('conteúdo ausente ou null vira null', () => {
    expect(parseManifest({ ...manifestJson, conteudo: undefined }, U)!.conteudo).toBeNull();
    expect(parseManifest({ ...manifestJson, conteudo: null }, U)!.conteudo).toBeNull();
  });
  it('updateUrl inválida não quebra (sem host extra)', () => {
    expect(parseManifest(manifestJson, 'lixo')).not.toBeNull();
    expect(parseManifest({ ...manifestJson, apkUrl: 'https://outro.com/a.apk' }, 'lixo')).toBeNull();
  });
});

describe('estado salvo com dados estranhos', () => {
  it('campos de tipo errado são normalizados', () => {
    const kv = mem();
    kv.setItem('xt.update', JSON.stringify({ lastCheck: 'abc', skipVersion: null, puzzlesId: 5 }));
    expect(loadUpdateState(kv)).toEqual({ lastCheck: 0, skipVersion: 0, puzzlesId: '' });
  });
  it('JSON "null" cai no padrão', () => {
    const kv = mem(); kv.setItem('xt.update', 'null');
    expect(loadUpdateState(kv)).toEqual({ lastCheck: 0, skipVersion: 0, puzzlesId: '' });
  });
  it('setItem que lança (cota cheia) não propaga', () => {
    const kv = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(() => skipVersion(kv, 3)).not.toThrow();
  });
});

describe('validPuzzleFile bordas', () => {
  it('null, undefined e puzzles não-array', () => {
    expect(validPuzzleFile(null)).toBe(false);
    expect(validPuzzleFile(undefined)).toBe(false);
    expect(validPuzzleFile({ puzzles: 'x' })).toBe(false);
  });
  it('menos de 100 puzzles é recusado mesmo sendo válidos', () => {
    expect(validPuzzleFile({ puzzles: validFile.puzzles.slice(0, 99) })).toBe(false);
  });
  it('qualquer item inválido recusa o arquivo inteiro (nada de cache meio ruim)', () => {
    const base = validFile.puzzles.slice(0, 100);
    expect(validPuzzleFile({ puzzles: base })).toBe(true);
    expect(validPuzzleFile({ puzzles: [...base, null] })).toBe(false);
    expect(validPuzzleFile({ puzzles: [...base, { ...(base[0] as object), rating: '1500' }] })).toBe(false);
    expect(validPuzzleFile({ puzzles: [...base, { ...(base[0] as object), moves: 5 }] })).toBe(false);
  });
  it('puzzle que faz normalizePuzzle lançar recusa sem derrubar', () => {
    const bad = { id: 'z', fen: 'FEN ruim', moves: 'e2e4 e7e5', rating: 1, themes: '' };
    expect(validPuzzleFile({ puzzles: [...validFile.puzzles, bad] })).toBe(false);
  });
});

describe('getJson', () => {
  it('web: usa fetch e devolve o JSON', async () => {
    const f = vi.fn(async () => jsonRes({ a: 1 }));
    vi.stubGlobal('fetch', f);
    expect(await getJson('https://x/y')).toEqual({ a: 1 });
    expect(f).toHaveBeenCalledWith('https://x/y', { cache: 'no-store' });
  });
  it('web: status HTTP de erro lança', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({}, 404)));
    await expect(getJson('https://x')).rejects.toThrow('HTTP 404');
  });
  it('nativo: usa CapacitorHttp e faz parse de string', async () => {
    const get = vi.fn(async () => ({ status: 200, data: '{"v":2}' }));
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true, Plugins: { CapacitorHttp: { get } } });
    expect(await getJson('https://x')).toEqual({ v: 2 });
    expect(get).toHaveBeenCalledWith({ url: 'https://x', responseType: 'json' });
  });
  it('nativo: objeto já parseado passa direto; status 500 lança; string inválida lança', async () => {
    const get = vi.fn()
      .mockResolvedValueOnce({ status: 204, data: { ok: true } })
      .mockResolvedValueOnce({ status: 500, data: null })
      .mockResolvedValueOnce({ status: 200, data: '{oops' });
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true, Plugins: { CapacitorHttp: { get } } });
    expect(await getJson('https://x')).toEqual({ ok: true });
    await expect(getJson('https://x')).rejects.toThrow('HTTP 500');
    await expect(getJson('https://x')).rejects.toThrow();
  });
  it('Capacitor não-nativo ou sem plugin cai no fetch', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({ via: 'fetch' })));
    vi.stubGlobal('Capacitor', { isNativePlatform: () => false });
    expect(await getJson('https://x')).toEqual({ via: 'fetch' });
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true, Plugins: {} });
    expect(await getJson('https://x')).toEqual({ via: 'fetch' });
  });
});

describe('cachedPuzzlesUrl', () => {
  beforeEach(() => { vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:fake') })); });
  it('sem Cache Storage devolve null', async () => {
    vi.stubGlobal('caches', undefined);
    expect(await cachedPuzzlesUrl()).toBeNull();
  });
  it('cache vazio devolve null; com conteúdo devolve blob URL', async () => {
    const c = fakeCaches();
    vi.stubGlobal('caches', c.api);
    expect(await cachedPuzzlesUrl()).toBeNull();
    c.store.set('https://conteudo.local/puzzles.json', jsonRes({ puzzles: [] }));
    expect(await cachedPuzzlesUrl()).toBe('blob:fake');
  });
  it('caches.open lançando devolve null', async () => {
    vi.stubGlobal('caches', { open: async () => { throw new Error('boom'); } });
    expect(await cachedPuzzlesUrl()).toBeNull();
  });
});

describe('checkForUpdates', () => {
  const route = (map: Record<string, () => Response>) => vi.fn(async (u: string) => {
    const h = map[u]; if (!h) throw new Error('rede');
    return h();
  });

  it('fora do intervalo e sem force não consulta a rede', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    const kv = mem(); kv.setItem('xt.update', JSON.stringify({ lastCheck: 1000, skipVersion: 0, puzzlesId: '' }));
    const r = await checkForUpdates(kv, { now: 2000 });
    expect(r).toEqual({ manifest: null, notify: false, contentUpdated: false });
    expect(f).not.toHaveBeenCalled();
  });
  it('erro de rede vira error, sem lançar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const r = await checkForUpdates(mem(), { force: true });
    expect(r.error).toBe('offline');
    expect(r.manifest).toBeNull();
  });
  it('rejeição que não é Error usa mensagem padrão', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject('str')));
    expect((await checkForUpdates(mem(), { force: true })).error).toBe('Falha na rede');
  });
  it('manifesto com tipos errados: erro "Resposta inválida" e lastCheck gravado', async () => {
    vi.stubGlobal('fetch', route({ [UPDATE_URL]: () => jsonRes({ ...manifestJson, versionCode: '10' }) }));
    const kv = mem();
    const r = await checkForUpdates(kv, { force: true, now: 5000 });
    expect(r.error).toMatch(/inválida/);
    expect(loadUpdateState(kv).lastCheck).toBe(5000);
  });
  it('HTTP 500 no manifesto vira error', async () => {
    vi.stubGlobal('fetch', route({ [UPDATE_URL]: () => jsonRes({}, 500) }));
    expect((await checkForUpdates(mem(), { force: true })).error).toBe('HTTP 500');
  });
  it('baixa e guarda puzzles válidos; versão que não é mais nova não notifica', async () => {
    const c = fakeCaches(); vi.stubGlobal('caches', c.api);
    const mf = { ...(await withHash(validFile)), versionCode: 1 };
    vi.stubGlobal('fetch', route({
      [UPDATE_URL]: () => jsonRes(mf),
      [mf.conteudo.puzzlesUrl]: () => jsonRes(validFile),
    }));
    const kv = mem();
    const r = await checkForUpdates(kv, { force: true });
    expect(r.contentUpdated).toBe(true);
    expect(r.notify).toBe(false);
    expect(loadUpdateState(kv).puzzlesId).toBe(mf.conteudo.id);
    expect(c.store.has('https://conteudo.local/puzzles.json')).toBe(true);
  });
  it('hash diferente do manifesto: não grava (arquivo trocado no caminho)', async () => {
    const c = fakeCaches(); vi.stubGlobal('caches', c.api);
    const mf = await withHash({ outro: 1 });
    vi.stubGlobal('fetch', route({ [UPDATE_URL]: () => jsonRes(mf), [mf.conteudo.puzzlesUrl]: () => jsonRes(validFile) }));
    expect((await checkForUpdates(mem(), { force: true })).contentUpdated).toBe(false);
    expect(c.store.size).toBe(0);
  });
  it('arquivo maior que o teto é recusado', async () => {
    const big = new Response('x', { headers: { 'content-length': String(6 * 1024 * 1024) } });
    vi.stubGlobal('caches', fakeCaches().api);
    const mf = await withHash(validFile);
    vi.stubGlobal('fetch', route({ [UPDATE_URL]: () => jsonRes(mf), [mf.conteudo.puzzlesUrl]: () => big }));
    expect((await checkForUpdates(mem(), { force: true })).contentUpdated).toBe(false);
  });
  it('APK de outro repositório do GitHub é recusado', () => {
    expect(parseManifest({ ...manifestJson, apkUrl: 'https://github.com/atacante/x/releases/download/v1/x.apk' })).toBeNull();
  });
  it('puzzles inválidos ou download falho: não grava e segue sem erro', async () => {
    const c = fakeCaches(); vi.stubGlobal('caches', c.api);
    vi.stubGlobal('fetch', route({
      [UPDATE_URL]: () => jsonRes(manifestJson),
      [manifestJson.conteudo.puzzlesUrl]: () => jsonRes({ puzzles: [] }),
    }));
    let r = await checkForUpdates(mem(), { force: true });
    expect(r.contentUpdated).toBe(false); expect(r.error).toBeUndefined();
    vi.stubGlobal('fetch', route({ [UPDATE_URL]: () => jsonRes(manifestJson) })); // puzzles -> erro de rede
    r = await checkForUpdates(mem(), { force: true });
    expect(r.contentUpdated).toBe(false); expect(r.manifest).not.toBeNull();
  });
  it('Cache Storage indisponível: puzzles válidos não contam como atualizados', async () => {
    vi.stubGlobal('caches', undefined);
    vi.stubGlobal('fetch', route({
      [UPDATE_URL]: () => jsonRes(manifestJson),
      [manifestJson.conteudo.puzzlesUrl]: () => jsonRes(validFile),
    }));
    const kv = mem();
    expect((await checkForUpdates(kv, { force: true })).contentUpdated).toBe(false);
    expect(loadUpdateState(kv).puzzlesId).toBe('');
  });
  it('cache.put lançando (cota) devolve false sem erro', async () => {
    vi.stubGlobal('caches', { open: async () => ({ put: async () => { throw new Error('quota'); }, match: async () => undefined }) });
    vi.stubGlobal('fetch', route({
      [UPDATE_URL]: () => jsonRes(manifestJson),
      [manifestJson.conteudo.puzzlesUrl]: () => jsonRes(validFile),
    }));
    expect((await checkForUpdates(mem(), { force: true })).contentUpdated).toBe(false);
  });
  it('manifesto sem conteúdo não baixa nada', async () => {
    const f = route({ [UPDATE_URL]: () => jsonRes({ ...manifestJson, conteudo: null }) });
    vi.stubGlobal('fetch', f);
    await checkForUpdates(mem(), { force: true });
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe('updateTarget', () => {
  it('canal padrão (github) leva ao APK', () => {
    const m = parseManifest(manifestJson, UPDATE_URL) as Manifest;
    expect(updateTarget(m)).toBe(m.apkUrl);
    expect(PLAY_URL).toMatch(/^https:\/\/play\.google\.com\//);
  });
});
