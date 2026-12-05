import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { DRILLS, drillById, judge, parseFinais, saveStars, loadFinais, stars, starsFor, maxMoves } from './finais';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('finais: posições', () => {
  it('tem pelo menos 15 treinos com ids únicos', () => {
    expect(DRILLS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length);
  });
  it.each(DRILLS.map((d) => [d.id, d] as const))('%s: FEN legal, em jogo e com lances', (_id, d) => {
    const g = new Chess(d.fen); // lança se for ilegal
    expect(g.isGameOver()).toBe(false);
    expect(g.moves().length).toBeGreaterThan(0);
    expect(d.ideal).toBeGreaterThan(0);
    expect(d.tip.length).toBeGreaterThan(10);
  });
  it('promover só em treinos com peão do aluno', () => {
    for (const d of DRILLS.filter((x) => x.goal === 'promote')) {
      const g = new Chess(d.fen);
      expect(g.board().flat().some((p) => p && p.type === 'p' && p.color === d.side)).toBe(true);
    }
  });
});

describe('finais: julgamento', () => {
  it('mate em 1 da dama = sucesso, 3 estrelas', () => {
    const d = drillById('mate-dama-1')!;
    const g = new Chess(d.fen);
    g.move('Qg7#');
    const v = judge(g, d, 1);
    expect(v).toBe('success');
    expect(starsFor(v, 1, d)).toBe(3);
  });
  it('empate por afogamento num treino de vencer = falha', () => {
    const d = drillById('mate-dama-1')!;
    const g = new Chess('7k/5Q2/5K2/8/8/8/8/8 b - - 0 1'); // afogado
    expect(g.isStalemate()).toBe(true);
    expect(judge(g, d, 1)).toBe('fail');
  });
  it('defender: resistir o nº de lances = sucesso; mate sofrido = falha', () => {
    const d = drillById('philidor')!;
    const g = new Chess(d.fen);
    expect(judge(g, d, 3)).toBe('playing');
    expect(judge(g, d, d.ideal)).toBe('success');
    const mated = new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');
    expect(mated.isCheckmate()).toBe(true);
    expect(judge(mated, { ...d, side: 'b' }, 2)).toBe('fail');
  });
  it('empate por material insuficiente conta no treino de defender', () => {
    const d = drillById('quadrado-capturar')!;
    expect(judge(new Chess('8/8/8/8/8/8/8/K6k w - - 0 1'), d, 3)).toBe('success');
  });
  it('promover: só vale se a peça sobrevive à resposta', () => {
    const d = drillById('quadrado-promover')!;
    const alive = new Chess('7Q/8/8/8/8/k7/8/K7 w - - 0 1');
    expect(judge(alive, d, 6, { square: 'h8', type: 'q' })).toBe('success');
    const lost = new Chess('8/8/8/8/8/k7/8/K7 w - - 0 1');
    expect(judge(lost, d, 6, { square: 'h8', type: 'q' })).toBe('fail');
    const wait = new Chess('7Q/8/8/8/8/k7/8/K7 b - - 0 1');
    expect(judge(wait, d, 6, { square: 'h8', type: 'q' })).toBe('playing');
  });
  it('estoura o limite de lances ao tentar vencer', () => {
    const d = drillById('mate-dama')!;
    expect(judge(new Chess(d.fen), d, maxMoves(d) + 1)).toBe('fail');
  });
});

describe('finais: estrelas e progresso', () => {
  it('estrelas pelo nº ideal', () => {
    expect(stars(10, 10)).toBe(3);
    expect(stars(15, 10)).toBe(2);
    expect(stars(16, 10)).toBe(1);
    expect(starsFor('fail', 5, DRILLS[0])).toBe(0);
  });
  it('salva só o melhor e ignora lixo', () => {
    const s = mem();
    saveStars(s, 'mate-dama', 2);
    saveStars(s, 'mate-dama', 1);
    expect(loadFinais(s)['mate-dama']).toBe(2);
    saveStars(s, 'mate-dama', 3);
    expect(loadFinais(s)['mate-dama']).toBe(3);
    expect(parseFinais('{{x')).toEqual({});
    expect(parseFinais('{"mate-dama":9,"zzz":3}')).toEqual({});
    expect(parseFinais(null)).toEqual({});
  });
});
