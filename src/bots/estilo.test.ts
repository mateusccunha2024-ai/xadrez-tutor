import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { chavePosicao, descreverPerfil, lanceDoLivro, lerPerfil, perfilDeEstilo, personalidadeEspelho, salvarPerfil, type PartidaParaEstilo } from './estilo';

const jogo = (sans: string[], color: 'w' | 'b' = 'w', minutos?: number): PartidaParaEstilo => {
  const c = new Chess();
  const uci = sans.map((s) => { const m = c.move(s); return m.from + m.to + (m.promotion ?? ''); });
  return { uci, color, minutos };
};
const calma = () => jogo(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'], 'w', 10);
const brava = () => jogo(['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'Bb5+', 'c6', 'Bxc6+', 'Nxc6'], 'w', 0.5);

describe('estilo', () => {
  it('conta abertura preferida e livro', () => {
    const p = perfilDeEstilo([calma(), calma(), brava()]);
    expect(p.partidas).toBe(3);
    expect(p.aberturas.w[0]).toEqual({ san: 'e4', n: 3 });
    expect(p.livro[chavePosicao(new Chess().fen())].e2e4).toBe(3);
  });
  it('agressividade maior para quem captura e dá xeque', () => {
    const a = perfilDeEstilo([brava(), brava(), brava()]);
    const c = perfilDeEstilo([calma(), calma(), calma()]);
    expect(a.agressividade).toBeGreaterThan(c.agressividade);
    expect(a.xeques).toBeGreaterThan(0);
    expect(c.capturas).toBe(0);
  });
  it('ritmo a partir da duração', () => {
    expect(perfilDeEstilo([brava()]).ritmo).toBe('rapido');
    expect(perfilDeEstilo([jogo(['e4', 'e5', 'Nf3', 'Nc6'], 'w', 20)]).ritmo).toBe('lento');
    expect(perfilDeEstilo([jogo(['e4', 'e5'])]).ritmo).toBe('normal');
  });
  it('ignora partidas com lance ilegal', () => {
    const p = perfilDeEstilo([{ uci: ['e2e5'], color: 'w' }]);
    expect(p.partidas).toBe(0);
  });
  it('bot espelho: pesos do perfil e força do rating', () => {
    const forte = personalidadeEspelho(perfilDeEstilo([brava(), brava(), brava()]), 1800);
    const fraco = personalidadeEspelho(perfilDeEstilo([calma(), calma(), calma()]), 700);
    expect(forte.pesos.xeque).toBeGreaterThan(fraco.pesos.xeque);
    expect(forte.depth).toBeGreaterThan(fraco.depth);
    expect(forte.skill).toBeGreaterThan(fraco.skill);
  });
  it('lance do livro: só com partidas suficientes, legal e dentro dos primeiros lances', () => {
    const p = perfilDeEstilo([calma(), calma(), calma()]);
    const fen = new Chess().fen();
    expect(lanceDoLivro(p, fen, 0, ['e2e4', 'd2d4'], () => 0.5)).toBe('e2e4');
    expect(lanceDoLivro(p, fen, 0, ['d2d4'])).toBeNull();
    expect(lanceDoLivro(p, fen, 40, ['e2e4'])).toBeNull();
    expect(lanceDoLivro(perfilDeEstilo([calma()]), fen, 0, ['e2e4'])).toBeNull();
  });
  it('descreve e guarda o perfil', () => {
    const p = perfilDeEstilo([calma(), calma(), calma()]);
    expect(descreverPerfil(p)).toContain('e4');
    expect(descreverPerfil(perfilDeEstilo([]))).toContain('Jogue mais');
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(lerPerfil(s)).toBeNull();
    salvarPerfil(s, p, 1200);
    expect(lerPerfil(s)?.rating).toBe(1200);
  });
});
