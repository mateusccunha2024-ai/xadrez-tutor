import { describe, expect, it } from 'vitest';
import { THEMES, THEME_GRADES, contrast, getTheme, isThemeId, temasPorAcesso } from './themes';

describe('temas de cores', () => {
  it('tema desconhecido cai no escuro', () => {
    expect(getTheme('xyz').id).toBe('escuro');
    expect(getTheme(undefined).id).toBe('escuro');
    expect(isThemeId('claro')).toBe(true);
    expect(isThemeId('rosa')).toBe(false);
  });

  for (const t of THEMES) {
    const p = t.palette;
    it(`${t.nome}: contraste AA de texto e botões`, () => {
      for (const s of [p.bg, p.surface, p['surface-2']]) {
        expect(contrast(p.text, s)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p['text-muted'], s)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(p.text, p['surface-3'])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p['text-on-accent'], p['accent-strong'])).toBeGreaterThanOrEqual(3);
      expect(contrast(p.danger, p.bg)).toBeGreaterThanOrEqual(3);
      expect(contrast(p['board-light'], p['board-dark'])).toBeGreaterThanOrEqual(1.5);
      expect(contrast(p['text-on-accent'], p.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.accent, p.bg)).toBeGreaterThanOrEqual(3);
      expect(contrast(p.accent, p['accent-soft'])).toBeGreaterThanOrEqual(3);
      expect(contrast(p.focus, p.bg)).toBeGreaterThanOrEqual(3);
      for (const k of ['mv-otimo', 'mv-bom', 'mv-imprecisao', 'mv-erro', 'mv-capivarada'] as const) {
        expect(contrast(p[k], p.surface), k).toBeGreaterThanOrEqual(3);
        expect(contrast(p['mv-ink'], p[k]), k + ' selo').toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

import { applyTheme, DEFAULT_THEME } from './themes';

describe('applyTheme', () => {
  function fakeDoc(withMeta: boolean) {
    const vars: Record<string, string> = {};
    const meta = { content: '', setAttribute(_k: string, v: string) { this.content = v; } };
    const root = { style: { setProperty: (k: string, v: string) => { vars[k] = v; }, colorScheme: '' }, dataset: {} as Record<string, string> };
    const doc = { documentElement: root, querySelector: (s: string) => (withMeta && s === 'meta[name="theme-color"]' ? meta : null) };
    return { doc: doc as unknown as Document, vars, root, meta };
  }
  it('aplica variáveis CSS, color-scheme, data-theme e meta theme-color', () => {
    const f = fakeDoc(true);
    const t = applyTheme('claro', f.doc);
    expect(t.id).toBe('claro');
    expect(f.vars['--bg']).toBe(t.palette.bg);
    expect(f.vars['--grade-overlay']).toBe(THEME_GRADES.claro);
    expect(f.root.style.colorScheme).toBe('light');
    expect(f.root.dataset.theme).toBe('claro');
    expect(f.meta.content).toBe(t.palette.bg);
  });
  it('cada tema tem grading definido e alto contraste permanece neutro', () => {
    expect(Object.keys(THEME_GRADES).sort()).toEqual(THEMES.map((t) => t.id).sort());
    expect(THEME_GRADES.contraste).toBe('rgba(0, 0, 0, 0)');
    for (const grade of Object.values(THEME_GRADES)) expect(grade).toMatch(/^rgba\(/);
  });
  it('id inválido/nulo cai no tema padrão; sem meta não quebra', () => {
    const f = fakeDoc(false);
    const t = applyTheme('rosa', f.doc);
    expect(t.id).toBe(DEFAULT_THEME);
    expect(f.vars['--grade-overlay']).toBe(THEME_GRADES[DEFAULT_THEME]);
    expect(applyTheme(null, f.doc).id).toBe(DEFAULT_THEME);
  });
  it('contrast: preto/branco = 21 e é simétrico', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#777777')).toBeCloseTo(1, 5);
  });
  it('pelo menos 6 temas novos; grátis sem preço, loja com preço positivo', () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(11);
    expect(temasPorAcesso('gratis').map((t) => t.id)).toEqual(['escuro', 'claro', 'madeira', 'azul', 'contraste']);
    expect(temasPorAcesso('loja').length).toBeGreaterThanOrEqual(6);
    for (const t of THEMES) {
      if (t.acesso === 'loja') expect(t.preco ?? 0).toBeGreaterThan(0);
      else expect(t.preco).toBeUndefined();
      expect(isThemeId(t.id)).toBe(true);
    }
  });
  it('ids e paletas únicos e completos', () => {
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
    const keys = Object.keys(THEMES[0].palette).sort();
    for (const t of THEMES) expect(Object.keys(t.palette).sort()).toEqual(keys);
  });
});
