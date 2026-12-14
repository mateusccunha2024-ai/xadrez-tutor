import { describe, expect, it } from 'vitest';
import { avisoLiberado, mensagemLiberada, mover, parseBarra, parseTela, separarBarra, telaPadrao } from './tela';

describe('preferências de tela', () => {
  it('valor ruim volta ao padrão e cartão desconhecido sai', () => {
    expect(parseTela(null)).toEqual(telaPadrao());
    expect(parseTela({ rating: 'nao', selos: false, ocultos: ['liga', 'x'] })).toEqual({ ...telaPadrao(), selos: false, ocultos: ['liga'] });
  });
  it('mestre desliga tudo; subchaves separam lances e amigos', () => {
    expect(avisoLiberado('vez', { ...telaPadrao(), avisos: false })).toBe(false);
    expect(avisoLiberado('vez', { ...telaPadrao(), avisoLances: false })).toBe(false);
    expect(avisoLiberado('msg', { ...telaPadrao(), avisoLances: false })).toBe(true);
  });
});

describe('barra personalizável', () => {
  const itens = ['home', 'train', 'play', 'rankings', 'profile'].map((key) => ({ key }));
  it('respeita a ordem e manda escondidos para o Mais; o Início fica sempre', () => {
    const b = parseBarra({ ordem: ['play', 'home', 'x'], fora: ['rankings', 'home'] });
    const r = separarBarra(itens, b);
    expect(r.naBarra.map((i) => i.key)).toEqual(['play', 'home', 'train']);
    expect(r.noMais.map((i) => i.key)).toEqual(['rankings', 'profile']);
  });
  it('mover troca a posição sem estourar as pontas', () => {
    expect(mover([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(mover([1, 2, 3], 2, -5)).toEqual([3, 1, 2]);
  });
});

describe('popup e vibração de mensagem', () => {
  it('ligados por padrão e seguem os avisos de amigos', () => {
    expect(mensagemLiberada('popupMsg', telaPadrao())).toBe(true);
    expect(mensagemLiberada('vibrarMsg', { ...telaPadrao(), vibrarMsg: false })).toBe(false);
    expect(mensagemLiberada('popupMsg', { ...telaPadrao(), avisoAmigos: false })).toBe(false);
    expect(mensagemLiberada('vibrarMsg', { ...telaPadrao(), avisos: false })).toBe(false);
  });
});
