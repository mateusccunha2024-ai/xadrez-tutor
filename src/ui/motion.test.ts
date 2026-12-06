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

import { aplicarEscala, classesEscala } from './motion';
import { escalaDe, FONTE, LAYOUT } from '../platform/settings';
describe('fonte e layout', () => {
  it('limita e arredonda ao passo; inválido vira 100', () => {
    expect(escalaDe(undefined, FONTE)).toBe(100);
    expect(escalaDe('x', FONTE)).toBe(100);
    expect(escalaDe(200, FONTE)).toBe(140);
    expect(escalaDe(50, LAYOUT)).toBe(85);
    expect(escalaDe(112, FONTE)).toBe(110);
  });
  it('migra o tamanho antigo (Normal/Grande/Maior)', () => {
    const kv = (o: object) => ({ getItem: () => JSON.stringify(o), setItem: () => {} });
    expect(new SettingsStore(kv({ tamanho: 'maior' })).get()).toMatchObject({ fonte: 125, layout: 125 });
    expect(new SettingsStore(kv({ tamanho: 'grande' })).get()).toMatchObject({ fonte: 110, layout: 110 });
    expect(new SettingsStore(kv({})).get()).toMatchObject({ fonte: 100, layout: 100 });
    expect(new SettingsStore(kv({ fonte: 90, layout: 120, tamanho: 'maior' })).get()).toMatchObject({ fonte: 90, layout: 120 });
  });
  it('aplica variáveis e classes no html', () => {
    const props: Record<string, string> = {};
    const cls = new Set<string>();
    const root = { style: { setProperty: (k: string, v: string) => { props[k] = v; } }, classList: { toggle: (c: string, f?: boolean) => { if (f) cls.add(c); else cls.delete(c); return !!f; } } };
    aplicarEscala(120, 90, root);
    expect(props).toEqual({ '--fs-k': '1.2', '--ui': '0.9' });
    expect([...cls]).toEqual(['tam-maior']);
    expect(classesEscala(110, 100)).toEqual({ grande: true, maior: false });
    expect(classesEscala(85, 90)).toEqual({ grande: false, maior: false });
  });
});
