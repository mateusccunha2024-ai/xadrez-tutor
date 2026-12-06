import { describe, expect, it } from 'vitest';
import { autoAtualizavel, deveLimpar } from './atualizador';

const mem = (v?: string) => { const m = new Map<string, string>(); if (v) m.set('xt.update.baixado', v); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, x: string) => void m.set(k, x), removeItem: (k: string) => void m.delete(k) }; };

describe('atualização automática', () => {
  it('só no Android do GitHub', () => {
    expect(autoAtualizavel(true, 'github')).toBe(true);
    expect(autoAtualizavel(true, 'play')).toBe(false);
    expect(autoAtualizavel(false, 'github')).toBe(false);
  });
  it('apaga o APK baixado depois que a versão dele foi instalada', () => {
    expect(deveLimpar(mem('30'), 30)).toBe(true);
    expect(deveLimpar(mem('30'), 31)).toBe(true);
    expect(deveLimpar(mem('30'), 29)).toBe(false);
    expect(deveLimpar(mem(), 30)).toBe(false);
  });
});
