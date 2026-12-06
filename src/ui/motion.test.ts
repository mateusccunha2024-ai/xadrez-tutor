import { describe, it, expect } from 'vitest';
import { aplicarAnimacoes } from './motion';
import { SettingsStore, parseSettings, defaultSettings } from '../platform/settings';

function fakeRoot() {
  const s = new Set<string>();
  return { s, classList: { toggle: (c: string, f?: boolean) => { const on = f ?? !s.has(c); if (on) s.add(c); else s.delete(c); return on; } } };
}

describe('animações', () => {
  it('padrão ligado e migra configuração antiga sem o campo', () => {
    expect(defaultSettings().animacoes).toBe(true);
    expect(parseSettings(JSON.stringify({ onboarded: true })).animacoes).toBe(true);
    expect(parseSettings(JSON.stringify({ animacoes: false })).animacoes).toBe(false);
    expect(parseSettings(null).animacoes).toBe(true);
  });
  it('persiste a escolha', () => {
    const m = new Map<string, string>();
    const kv = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    new SettingsStore(kv).update({ animacoes: false });
    expect(new SettingsStore(kv).get().animacoes).toBe(false);
  });
  it('alterna a classe sem-animacao no html', () => {
    const r = fakeRoot();
    aplicarAnimacoes(false, r);
    expect(r.s.has('sem-animacao')).toBe(true);
    aplicarAnimacoes(true, r);
    expect(r.s.has('sem-animacao')).toBe(false);
  });
});

import { aplicarTamanho } from './motion';
import { tamanhoDe } from '../platform/settings';
describe('tamanho do texto', () => {
  it('valida o valor salvo (padrão normal)', () => {
    expect(tamanhoDe(undefined)).toBe('normal');
    expect(tamanhoDe('xx')).toBe('normal');
    expect(tamanhoDe('maior')).toBe('maior');
  });
  it('troca as classes no html', () => {
    const cls = new Set<string>();
    const root = { classList: { toggle: (c: string, f?: boolean) => { if (f) cls.add(c); else cls.delete(c); return !!f; } } };
    aplicarTamanho('grande', root); expect([...cls]).toEqual(['tam-grande']);
    aplicarTamanho('maior', root); expect([...cls]).toEqual(['tam-maior']);
    aplicarTamanho('normal', root); expect(cls.size).toBe(0);
  });
});
