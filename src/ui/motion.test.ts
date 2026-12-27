import { describe, it, expect, vi } from 'vitest';
import { aplicarAnimacoes, animacoesAtivas } from './motion';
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
  it('a preferência explícita do app mantém animações mesmo com redução de movimento no sistema', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(animacoesAtivas(true)).toBe(true);
    expect(animacoesAtivas(false)).toBe(false);
    vi.unstubAllGlobals();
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
    expect(r.s.has('animacoes-ativas')).toBe(true);
    aplicarAnimacoes(false, r);
    expect(r.s.has('animacoes-ativas')).toBe(false);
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

import { duracaoContagem, easeOutCubic, efeitosPermitidos, gerarParticulas, geradorAleatorio, limiteParticulas, trajetoriaVoo, valorContado } from './motion';
describe('efeitos', () => {
  it('easeOutCubic limita em 0..1 e é crescente', () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
  it('valorContado vai de de até para, inclusive para baixo', () => {
    expect(valorContado(0, 100, 0)).toBe(0);
    expect(valorContado(0, 100, 1)).toBe(100);
    expect(valorContado(100, 40, 1)).toBe(40);
    const meio = valorContado(0, 100, 0.5);
    expect(meio).toBeGreaterThan(50);
    expect(meio).toBeLessThan(100);
  });
  it('duracaoContagem: 0 sem mudança, cresce e tem teto', () => {
    expect(duracaoContagem(5, 5)).toBe(0);
    expect(duracaoContagem(0, 10)).toBeLessThan(duracaoContagem(0, 1000));
    expect(duracaoContagem(0, 10_000_000)).toBe(900);
  });
  it('limiteParticulas respeita teto e aparelho fraco', () => {
    expect(limiteParticulas(100, 8, 8)).toBe(24);
    expect(limiteParticulas(100, 4, 8)).toBe(12);
    expect(limiteParticulas(100, 8, 2)).toBe(12);
    expect(limiteParticulas(5, 8, 8)).toBe(5);
    expect(limiteParticulas(-3, 8, 8)).toBe(0);
  });
  it('gerarParticulas: quantidade, faixas e determinismo', () => {
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const a = gerarParticulas(20, 100, rnd);
    expect(a).toHaveLength(20);
    for (const p of a) {
      expect(p.tam).toBeGreaterThanOrEqual(6);
      expect(p.tam).toBeLessThanOrEqual(10);
      expect(p.atraso).toBeLessThanOrEqual(90);
      expect(Math.abs(p.dx)).toBeLessThanOrEqual(100);
    }
    s = 7;
    expect(gerarParticulas(20, 100, rnd)).toEqual(a);
    expect(gerarParticulas(0)).toEqual([]);
  });
  it('geradorAleatorio: mesma seed repete a sequência e seeds distintas divergem', () => {
    const a = Array.from({ length: 8 }, geradorAleatorio(12345));
    const b = Array.from({ length: 8 }, geradorAleatorio(12345));
    const c = Array.from({ length: 8 }, geradorAleatorio(54321));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a.every((n) => n >= 0 && n < 1)).toBe(true);
  });
  it('trajetoriaVoo termina no alvo, some ao chegar e só usa transform/opacity', () => {
    const t = trajetoriaVoo({ x: 10, y: 300 }, { x: 310, y: 20 });
    const ult = t.frames[t.frames.length - 1];
    expect(ult.transform).toContain('translate3d(300px, -280px');
    expect(ult.opacity).toBe(0);
    expect(t.frames[0].offset).toBe(0);
    expect(ult.offset).toBe(1);
    expect(t.duracao).toBeLessThanOrEqual(1100);
    expect(t.frames.every((f) => Object.keys(f).sort().join() === 'offset,opacity,transform')).toBe(true);
  });
  it('efeitosPermitidos: desligado com sem-animacao ou sem raiz', () => {
    const raiz = (c: string[]) => ({ classList: { contains: (x: string) => c.includes(x) } });
    expect(efeitosPermitidos(null)).toBe(false);
    expect(efeitosPermitidos(raiz(['sem-animacao']))).toBe(false);
    expect(efeitosPermitidos(raiz([]))).toBe(true); // node: sem matchMedia, não há pedido de movimento reduzido
  });
});
