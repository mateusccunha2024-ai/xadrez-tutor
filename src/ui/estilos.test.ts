import { describe, it, expect } from 'vitest';
import { ESTILOS, aplicarEstilo, getEstilo, isEstiloId } from './estilos';
import { getTheme, isThemeId } from './themes';

describe('estilos visuais', () => {
  it('tem os 4 estilos e o clássico é o padrão', () => {
    expect(ESTILOS.map((e) => e.id)).toEqual(['classico', 'clube', 'recreio', 'estudio']);
    expect(getEstilo(undefined).id).toBe('classico');
    expect(getEstilo('xyz').id).toBe('classico');
  });

  it('valida ids', () => {
    expect(isEstiloId('recreio')).toBe(true);
    expect(isEstiloId('neon')).toBe(false);
    expect(isEstiloId(3)).toBe(false);
  });

  it('cada tema par existe e é grátis', () => {
    for (const e of ESTILOS) {
      if (!e.temaPar) continue;
      expect(isThemeId(e.temaPar)).toBe(true);
      expect(getTheme(e.temaPar).acesso).toBe('gratis');
    }
  });

  it('marca o estilo na raiz da página', () => {
    const doc = { documentElement: { dataset: {} as Record<string, string> } } as unknown as Document;
    aplicarEstilo('estudio', doc);
    expect(doc.documentElement.dataset.estilo).toBe('estudio');
    aplicarEstilo('lixo', doc);
    expect(doc.documentElement.dataset.estilo).toBe('classico');
  });
});
