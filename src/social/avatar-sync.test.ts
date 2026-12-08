import { describe, expect, it } from 'vitest';
import { marcaAvatar, precisaSincronizarAvatar } from './avatar';

const FOTO = 'f:data:image/jpeg;base64,/9j/AAAA';
describe('precisaSincronizarAvatar', () => {
  it('foto só no aparelho (servidor sem foto) sobe, mesmo sem idade salva no aparelho', () => {
    expect(precisaSincronizarAvatar(FOTO, undefined, null, null)).toBe(true);
    expect(precisaSincronizarAvatar(FOTO, 'p:rei-azul', null, true)).toBe(true);
  });
  it('foto já enviada (mesma marca) não sobe de novo', () => {
    expect(precisaSincronizarAvatar(FOTO, 'f:abc', marcaAvatar(FOTO, 'c1'), true, 'c1')).toBe(false);
  });
  it('marca de outra conta não vale: sobe para a conta atual', () => {
    expect(precisaSincronizarAvatar(FOTO, 'f:abc', marcaAvatar(FOTO, 'c1'), true, 'c2')).toBe(true);
  });
  it('foto nova no aparelho sobe mesmo com outra foto no servidor', () => {
    expect(precisaSincronizarAvatar(FOTO, 'f:abc', marcaAvatar(FOTO + 'x'), true)).toBe(true);
  });
  it('sem trava de idade: menor de 13 também sobe a foto', () => {
    expect(precisaSincronizarAvatar(FOTO, undefined, null, false)).toBe(true);
  });
  it('avatar pronto sobe só quando difere', () => {
    expect(precisaSincronizarAvatar('p:rei-azul', 'p:rei-azul', null, null)).toBe(false);
    expect(precisaSincronizarAvatar('p:rei-azul', undefined, null, null)).toBe(true);
  });
  it('sem avatar local: nada, a não ser que este aparelho tenha subido algo antes (remoção pendente)', () => {
    expect(precisaSincronizarAvatar(null, 'f:abc', null, true)).toBe(false);
    expect(precisaSincronizarAvatar(null, 'f:abc', 'c1|1:a', true)).toBe(true);
    expect(precisaSincronizarAvatar(null, undefined, 'c1|1:a', true)).toBe(false);
  });
  it('marca muda com o conteúdo', () => {
    expect(marcaAvatar(FOTO)).not.toBe(marcaAvatar(FOTO + 'x'));
  });
});
