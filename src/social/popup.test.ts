import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { avatarDe, guardarAvatares, juntarPopup, previaPopup, tituloPopup, type Popup } from './popup';
import type { Mensagem } from './protocol';

const msg = (p: Partial<Mensagem>): Mensagem => ({ id: 1, de: 'a', apelido: 'Ana', tipo: 'texto', em: 0, ...p });
const pop = (p: Partial<Popup> = {}): Popup => ({ conversa: 'c1', quem: 'Ana', de: 'a', previa: 'oi', total: 1, ...p });

describe('popup de mensagem', () => {
  const mem = new Map<string, string>();
  beforeEach(() => vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }));
  afterEach(() => { vi.unstubAllGlobals(); mem.clear(); });

  it('prévia por tipo', () => {
    expect(previaPopup(msg({ texto: 'oi' }))).toBe('oi');
    expect(previaPopup(msg({ tipo: 'imagem' }))).toBe('Foto');
    expect(previaPopup(msg({ tipo: 'figurinha' }))).toBe('Figurinha');
    expect(previaPopup(msg({ tipo: 'audio' }))).toBe('Áudio');
  });
  it('agrupa a mesma conversa e troca quando é outra', () => {
    const j = juntarPopup(pop({ total: 2 }), pop({ previa: 'tchau' }));
    expect(j).toMatchObject({ total: 3, previa: 'tchau' });
    expect(tituloPopup(j)).toBe('3 mensagens de Ana');
    expect(juntarPopup(j, pop({ conversa: 'c2' })).total).toBe(1);
  });
  it('título de grupo', () => {
    expect(tituloPopup(pop({ grupo: 'Clube' }))).toBe('Ana em Clube');
    expect(tituloPopup(pop({ grupo: 'Clube', total: 2 }))).toBe('2 mensagens de Clube');
  });
  it('guarda o avatar dos amigos', () => {
    guardarAvatares([{ id: 'a', avatar: 'p:x' }, { id: 'b' }]);
    expect(avatarDe('a')).toBe('p:x');
    expect(avatarDe('b')).toBeUndefined();
  });
});
