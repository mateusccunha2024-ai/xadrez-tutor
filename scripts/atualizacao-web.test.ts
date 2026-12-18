import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { caminhoValido, idNativo, montarManifesto } from './atualizacao-web.mjs';

const N = '0123456789abcdef';
function pasta(arquivos: Record<string, string>): string {
  const d = mkdtempSync(join(tmpdir(), 'live-'));
  for (const [c, v] of Object.entries(arquivos)) {
    mkdirSync(join(d, c, '..'), { recursive: true });
    writeFileSync(join(d, c), v);
  }
  return d;
}

describe('manifesto da atualização web', () => {
  it('lista cada arquivo com sha256 e tamanho, na ordem', () => {
    const d = pasta({ 'index.html': '<h1>', 'assets/a.js': 'aa', 'b.css': 'b' });
    const txt = montarManifesto(d, 12, 'github', N);
    const sha = (s: string) => createHash('sha256').update(s).digest('hex');
    expect(txt).toBe([
      'metchess-live 1', 'build 12', 'canal github', `nativo ${N}`,
      `arquivo ${sha('aa')} 2 assets/a.js`, `arquivo ${sha('b')} 1 b.css`, `arquivo ${sha('<h1>')} 4 index.html`,
    ].join('\n') + '\n');
  });
  it('deixa de fora arquivos ocultos, de configuração da Pages e o próprio manifesto', () => {
    const d = pasta({ 'index.html': 'x', '.oculto': 'x', '_headers': 'x', 'live.txt': 'x', 'live.sig': 'x', 'a/.git/x': 'x', 'b~': 'x' });
    const txt = montarManifesto(d, 1, 'play', N);
    expect(txt.split('\n').filter((l) => l.startsWith('arquivo'))).toHaveLength(1);
  });
  it('recusa nome que o app não aceitaria e dados inválidos', () => {
    expect(() => montarManifesto(pasta({ 'index.html': 'x', 'com espaco.js': 'x' }), 1, 'github', N)).toThrow();
    expect(() => montarManifesto(pasta({ 'outro.html': 'x' }), 1, 'github', N)).toThrow();
    expect(() => montarManifesto(pasta({ 'index.html': 'x' }), 0, 'github', N)).toThrow();
    expect(() => montarManifesto(pasta({ 'index.html': 'x' }), 1, 'GitHub', N)).toThrow();
    expect(() => montarManifesto(pasta({ 'index.html': 'x' }), 1, 'github', 'xyz')).toThrow();
  });
  it('mesma regra de caminho do app', () => {
    expect(caminhoValido('assets/index-CcmX_UmQ.js')).toBe(true);
    expect(caminhoValido('../x')).toBe(false);
    expect(caminhoValido('a//b')).toBe(false);
    expect(caminhoValido('.env')).toBe(false);
  });
  it('id nativo é estável e muda com o Firebase', () => {
    const a = idNativo('.', { fcm: '0' });
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(idNativo('.', { fcm: '0' })).toBe(a);
    expect(idNativo('.', { fcm: '1' })).not.toBe(a);
  });
});
