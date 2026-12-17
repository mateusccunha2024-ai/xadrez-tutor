// Troca cada opção de Aparência e confere o que chega na página.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ESTILOS, aplicarEstilo } from './estilos';
import { FUNDOS, aplicarFundoDoApp } from './fundos';
import { THEMES, applyTheme, paletaCombinada } from './themes';

function fakeDoc() {
  const vars: Record<string, string> = {};
  const attrs = new Set<string>();
  const root = {
    style: { setProperty: (k: string, v: string) => { vars[k] = v; }, colorScheme: '' },
    dataset: {} as Record<string, string>,
    toggleAttribute: (n: string, on: boolean) => { if (on) attrs.add(n); else attrs.delete(n); return on; },
    removeAttribute: (n: string) => { attrs.delete(n); },
  };
  return { doc: { documentElement: root, baseURI: 'https://metchess.pages.dev/', querySelector: () => null } as unknown as Document, vars, attrs, root };
}
const css = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? css(join(dir, e.name)) : e.name.endsWith('.css') ? [readFileSync(join(dir, e.name), 'utf8')] : []);

describe('aparência aplicada', () => {
  it('cada desenho de fundo liga o desenho; "sem desenho" desliga', () => {
    const f = fakeDoc();
    for (const d of FUNDOS) {
      aplicarFundoDoApp(d.id, 'dark', f.doc);
      expect(f.attrs.has('data-fundo'), d.id).toBe(true);
      expect(f.vars['--fundo-img'], d.id).toContain(d.imagem ? new URL(d.imagem, f.doc.baseURI).href : encodeURIComponent(d.svg()).slice(0, 200));
    }
    aplicarFundoDoApp('', 'dark', f.doc);
    expect(f.attrs.has('data-fundo')).toBe(false);
  });
  it('cada fundo do app e cada cor da interface mudam as variáveis', () => {
    for (const t of THEMES) {
      const f = fakeDoc();
      applyTheme(t.id, f.doc, t.id);
      expect(f.vars['--bg'], t.id).toBe(t.palette.bg);
      applyTheme(THEMES[0].id, f.doc, t.id);
      expect(f.vars['--accent'], t.id).toBe(paletaCombinada(THEMES[0], t).accent);
    }
  });
  it('cada estilo marca a página', () => {
    const f = fakeDoc();
    for (const e of ESTILOS) { aplicarEstilo(e.id, f.doc); expect(f.root.dataset.estilo).toBe(e.id); }
  });
  it('nenhum estilo pinta o body por cima do desenho de fundo', () => {
    for (const texto of css('src')) {
      for (const m of texto.matchAll(/([^{}]*\bbody)\s*\{[^}]*background(?:-color)?\s*:\s*(?!transparent)/g)) {
        if (m[1].includes('data-estilo') || m[1].includes('data-theme')) expect(m[1]).toContain(':not([data-fundo])');
      }
    }
  });
});
