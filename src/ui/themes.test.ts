import { describe, expect, it } from 'vitest';
import { THEMES, contrast, getTheme, isThemeId } from './themes';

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
