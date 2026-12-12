import { describe, it, expect } from 'vitest';
import { ESTILOS, aplicarEstilo, getEstilo, isEstiloId } from './estilos';
import { getTheme, isThemeId } from './themes';

describe('estilos visuais', () => {
  it('tem os 5 estilos e o clássico é o padrão', () => {
    expect(ESTILOS.map((e) => e.id)).toEqual(['classico', 'clube', 'recreio', 'estudio', 'solido']);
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

  it('Sólido: par grafite, descrição e regras no CSS (centralizado, 8px, sem sombra)', async () => {
    const e = getEstilo('solido');
    expect(e.temaPar).toBe('grafite');
    expect(e.descricao).toBe('Sóbrio, centralizado e firme');
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(new URL('./estilos.css', import.meta.url), 'utf8');
    const bloco = css.slice(css.indexOf("html[data-estilo='solido'] {"));
    expect(bloco).toContain('max-width: 560px');
    expect(bloco).toContain('max-width: 1040px');
    expect(bloco).toContain('margin-inline: auto');
    expect(bloco).toContain('--r-md: 8px');
    expect(bloco).toContain('border-bottom: 3px solid');
    expect(bloco).not.toMatch(/gradient\(|text-shadow|blur\(\d/);
  });

  it('marca o estilo na raiz da página', () => {
    const doc = { documentElement: { dataset: {} as Record<string, string> } } as unknown as Document;
    aplicarEstilo('estudio', doc);
    expect(doc.documentElement.dataset.estilo).toBe('estudio');
    aplicarEstilo('lixo', doc);
    expect(doc.documentElement.dataset.estilo).toBe('classico');
  });
});
