import { describe, expect, it } from 'vitest';
import { textoBanimento } from '../../server/src/social/banimento';

describe('textoBanimento', () => {
  it('mostra o motivo e o prazo', () => {
    expect(textoBanimento({ ate: null, motivo: 'trapaça.' })).toBe('Sua conta está banida de forma permanente. Motivo: trapaça. Fila online, chat e rankings ficam bloqueados.');
    expect(textoBanimento({ ate: Date.UTC(2027, 0, 15, 15) })).toMatch(/até 15\/01\/2027/);
  });
});
