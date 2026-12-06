import { describe, expect, it } from 'vitest';
import { chatDesconhecidos, modoChat, salvarChatDesconhecidos } from './prefsChat';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('preferência "Chat com desconhecidos"', () => {
  it('padrão ligada; guarda desligada', () => {
    const s = mem();
    expect(chatDesconhecidos(s)).toBe(true);
    salvarChatDesconhecidos(false, s);
    expect(chatDesconhecidos(s)).toBe(false);
    salvarChatDesconhecidos(true, s);
    expect(chatDesconhecidos(s)).toBe(true);
  });
});

describe('modo do chat da partida', () => {
  it('menor de 13 ou idade desconhecida: só frases', () => {
    expect(modoChat({}, true)).toEqual({ ver: true, campo: false, figurinhas: false, frases: true });
  });
  it('13+ confirmado, desconhecidos: texto livre sem figurinha', () => {
    expect(modoChat({ textoLivre: true }, true)).toEqual({ ver: true, campo: true, figurinhas: false, frases: false });
  });
  it('amigos 13+: texto e figurinhas', () => {
    expect(modoChat({ textoLivre: true, amigos: true }, true)).toMatchObject({ campo: true, figurinhas: true });
  });
  it('preferência desligada esconde estranhos, mas não amigos', () => {
    expect(modoChat({ textoLivre: true }, false)).toEqual({ ver: false, campo: false, figurinhas: false, frases: false });
    expect(modoChat({}, false).ver).toBe(false);
    expect(modoChat({ textoLivre: true, amigos: true }, false)).toMatchObject({ ver: true, campo: true, figurinhas: true });
  });
  it('amigos sem 13+ confirmado não libera figurinha', () => {
    expect(modoChat({ amigos: true }, true).figurinhas).toBe(false);
  });
});
