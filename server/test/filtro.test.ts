import { describe, expect, it } from 'vitest';
import { mascarar } from '../src/social/filtro';
import { ofensivo } from '../src/online/nick';

describe('filtro do chat', () => {
  it('não bloqueia a letra k nem a risada kkkk', () => {
    expect(mascarar('ok kkkk que jogada, Kiko')).toBe('ok kkkk que jogada, Kiko');
    expect(mascarar('kk')).toBe('kk');
  });
  it('continua mascarando palavrões', () => {
    expect(mascarar('que merda')).toBe('que *****');
  });
  it('apelido com kkk continua barrado', () => {
    expect(ofensivo('kkk_br')).toBe(true);
    expect(ofensivo('kiko')).toBe(false);
  });
});
