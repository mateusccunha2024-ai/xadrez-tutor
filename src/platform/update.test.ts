import { describe, expect, it } from 'vitest';
import { dueForCheck, hasNewerApk, loadUpdateState, needsContent, parseManifest, saveUpdateState, shouldNotify, skipVersion, validPuzzleFile } from './update';
import puzzles from '../../public/data/puzzles.json';

const U = 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/latest/download/update.json';
const ok = {
  versionCode: 10, versionName: '0.1.10',
  apkUrl: 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/download/v0.1.10/xadrez-tutor-0.1.10.apk',
  notas: ['Temas de cores', 42], conteudo: { id: 'abcdef1234', puzzlesUrl: 'https://github.com/mateusccunha2024-ai/xadrez-tutor/releases/download/v0.1.10/puzzles.json' },
};
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('manifesto de atualização', () => {
  it('aceita manifesto válido e limpa notas', () => {
    const m = parseManifest(ok, U)!;
    expect(m.versionCode).toBe(10);
    expect(m.notas).toEqual(['Temas de cores']);
    expect(m.conteudo?.id).toBe('abcdef1234');
  });
  it('recusa APK fora dos hosts permitidos, http ou sem .apk', () => {
    expect(parseManifest({ ...ok, apkUrl: 'https://evil.example/x.apk' }, U)).toBeNull();
    expect(parseManifest({ ...ok, apkUrl: 'http://github.com/x.apk' }, U)).toBeNull();
    expect(parseManifest({ ...ok, apkUrl: 'https://github.com/x.exe' }, U)).toBeNull();
    expect(parseManifest({ ...ok, versionCode: '10' }, U)).toBeNull();
    expect(parseManifest(null, U)).toBeNull();
  });
  it('lê a versão mínima obrigatória válida e ignora valores inválidos', () => {
    expect(parseManifest({ ...ok, minVersionCode: 9 }, U)!.minVersionCode).toBe(9);
    expect(parseManifest({ ...ok, minVersionCode: 11 }, U)!.minVersionCode).toBeUndefined();
    expect(parseManifest({ ...ok, minVersionCode: 0 }, U)!.minVersionCode).toBeUndefined();
  });
  it('aceita o host do próprio UPDATE_URL', () => {
    expect(parseManifest({ ...ok, apkUrl: 'https://upd.meusite.com/a.apk' }, 'https://upd.meusite.com/update.json')).not.toBeNull();
  });
  it('conteúdo de host estranho é ignorado, mas o APK continua', () => {
    const m = parseManifest({ ...ok, conteudo: { id: 'abcdef1234', puzzlesUrl: 'https://evil.example/p.json' } }, U)!;
    expect(m.conteudo).toBeNull();
  });
});

describe('quando avisar', () => {
  const m = parseManifest(ok, U)!;
  it('só avisa se a versão for mais nova; build de desenvolvimento nunca', () => {
    expect(hasNewerApk(m, 9)).toBe(true);
    expect(hasNewerApk(m, 10)).toBe(false);
    expect(hasNewerApk(m, 0)).toBe(false);
  });
  it('atualização obrigatória ignora "agora não" e a igualdade do nativeId', () => {
    const N = '0123456789abcdef0123456789abcdef';
    const obrigatoria = parseManifest({ ...ok, nativeId: N, minVersionCode: 10 }, U)!;
    const kv = mem(); skipVersion(kv, 10);
    expect(hasNewerApk(obrigatoria, 9, N)).toBe(true);
    expect(shouldNotify(obrigatoria, loadUpdateState(kv), 9)).toBe(true);
    expect(hasNewerApk(obrigatoria, 10, N)).toBe(false);
  });
  it('"agora não" cala só esta versão', () => {
    const kv = mem();
    skipVersion(kv, 10);
    const st = loadUpdateState(kv);
    expect(shouldNotify(m, st, 9)).toBe(false);
    expect(shouldNotify({ ...m, versionCode: 11 }, st, 9)).toBe(true);
  });
  it('verifica no máximo a cada 12 h', () => {
    const kv = mem();
    saveUpdateState(kv, { lastCheck: 1_000_000, skipVersion: 0, puzzlesId: '' });
    const st = loadUpdateState(kv);
    expect(dueForCheck(st, 1_000_000 + 60_000)).toBe(false);
    expect(dueForCheck(st, 1_000_000 + 13 * 3600_000)).toBe(true);
    expect(dueForCheck(st, 0)).toBe(true); // relógio voltou
  });
  it('estado corrompido volta ao padrão', () => {
    const kv = mem(); kv.setItem('xt.update', '{oops');
    expect(loadUpdateState(kv)).toEqual({ lastCheck: 0, skipVersion: 0, puzzlesId: '' });
  });
});

describe('conteúdo novo', () => {
  const m = parseManifest(ok, U)!;
  it('baixa só se o id for diferente do APK e do já baixado', () => {
    expect(needsContent(m, { lastCheck: 0, skipVersion: 0, puzzlesId: '' }, 'abcdef1234')).toBe(false);
    expect(needsContent(m, { lastCheck: 0, skipVersion: 0, puzzlesId: 'abcdef1234' }, 'x')).toBe(false);
    expect(needsContent(m, { lastCheck: 0, skipVersion: 0, puzzlesId: '' }, 'x')).toBe(true);
  });
  it('valida o arquivo de puzzles', () => {
    expect(validPuzzleFile(puzzles)).toBe(true);
    expect(validPuzzleFile({ puzzles: [] })).toBe(false);
    expect(validPuzzleFile({ puzzles: Array(200).fill({ id: 'x' }) })).toBe(false);
    expect(validPuzzleFile('lixo')).toBe(false);
  });
});

describe('parte nativa (atualização sem APK)', () => {
  const N = '0123456789abcdef0123456789abcdef';
  it('lê o id nativo só se for válido', () => {
    expect(parseManifest({ ...ok, nativeId: N }, U)!.nativeId).toBe(N);
    expect(parseManifest({ ...ok, nativeId: 'xyz' }, U)!.nativeId).toBeUndefined();
    expect(parseManifest(ok, U)!.nativeId).toBeUndefined();
  });
  it('mesma parte nativa: a versão nova chega sem APK, então não avisa', () => {
    const m = parseManifest({ ...ok, nativeId: N }, U)!;
    expect(hasNewerApk(m, 9, N)).toBe(false);
    expect(hasNewerApk(m, 9, 'ffffffffffffffff')).toBe(true); // mudou o nativo: precisa do APK
    expect(hasNewerApk(m, 9, '')).toBe(true);                 // APK antigo (sem o id): avisa como antes
    expect(hasNewerApk(parseManifest(ok, U)!, 9, N)).toBe(true); // manifesto antigo: avisa como antes
  });
});
