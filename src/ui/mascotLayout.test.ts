import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('camada de acessórios do Hans', () => {
  it('sobrepõe o quadro do personagem sem participar do fluxo', () => {
    const css = readFileSync(new URL('./mascot.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.mascot2__corpo\s*>\s*\.mascot__acc\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;[^}]*width:\s*100%;[^}]*height:\s*100%;/s);
  });
});
