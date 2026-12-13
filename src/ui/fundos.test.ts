import { describe, expect, it } from 'vitest';
import { FUNDOS, forcaDoFundo, isFundoId } from './fundos';

describe('planos de fundo', () => {
  it('ids únicos, SVG válido e leve (menos de 60 KB)', () => {
    expect(new Set(FUNDOS.map((f) => f.id)).size).toBe(FUNDOS.length);
    for (const f of FUNDOS) {
      const s = f.svg();
      expect(s.startsWith('<svg'), f.id).toBe(true);
      expect(s.length, f.id).toBeLessThan(60_000);
      expect(s, f.id).not.toContain('NaN');
      expect(isFundoId(f.id)).toBe(true);
    }
  });
  it('véu mais forte quando o tom não combina com o tema', () => {
    expect(forcaDoFundo('claro', 'dark')).toBeLessThan(forcaDoFundo('escuro', 'dark'));
  });
});
