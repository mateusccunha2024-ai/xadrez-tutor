import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FUNDOS, forcaDoFundo, fundoCss, isFundoId } from './fundos';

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
  it('assets premium têm dimensões vetoriais 2048×2048 e categoria', () => {
    const assets = FUNDOS.filter((f) => f.imagem);
    expect(assets).toHaveLength(34);
    for (const f of assets) {
      expect(f.categoria, f.id).toBeTruthy();
      const partes = f.imagem!.split('/');
      const nome = partes[partes.length - 1];
      const conteudo = readFileSync(new URL('../../public/backgrounds/' + nome, import.meta.url), 'utf8');
      expect(conteudo, f.id).toContain('width="2048" height="2048"');
      expect(conteudo, f.id).toContain('<svg');
    }
  });
  it('todos os fundos com arte apontam para o asset público correspondente', () => {
    for (const f of FUNDOS.filter((item) => item.imagem)) {
      const nome = f.imagem!.split('/').pop()!;
      const webBase = 'https://metchess.pages.dev/';
      expect(fundoCss(f, webBase), f.id).toBe(`url("${new URL(f.imagem!, webBase).href}")`);
      const apkBase = 'file:///android_asset/public/index.html';
      const apkFundo = { ...f, imagem: `./backgrounds/${nome}` };
      expect(fundoCss(apkFundo, apkBase), f.id).toContain(`file:///android_asset/public/backgrounds/${nome}`);
      expect(readFileSync(new URL('../../public/backgrounds/' + nome, import.meta.url), 'utf8'), f.id).toContain('</svg>');
    }
  });
  it('camada de fundo fica acima do canvas raiz e abaixo do conteúdo', () => {
    const css = readFileSync(new URL('./ui.css', import.meta.url), 'utf8');
    expect(css).toMatch(/html\[data-fundo\]::before[\s\S]*?z-index:\s*0/);
    expect(css).toMatch(/html\[data-fundo\] body[\s\S]*?z-index:\s*1/);
    expect(css).toContain('var(--fundo-img)');
  });
  it('véu mais forte quando o tom não combina com o tema', () => {
    expect(forcaDoFundo('claro', 'dark')).toBeLessThan(forcaDoFundo('escuro', 'dark'));
  });
});
