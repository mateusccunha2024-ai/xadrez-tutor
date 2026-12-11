import { describe, expect, it } from 'vitest';
import { puzzlesDeErros, puzzlesDeRevisao, puzzleDoErro } from './erroPuzzles';
import type { TrainingItem } from './srs';

const FEN = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';
const item = (id: string, fen: string, bestMove: string, lapses = 0, criadoEm = 1): TrainingItem => ({ id, fen, bestMove, theme: 'fork', stage: 0, due: 0, criadoEm, lapses });

describe('erroPuzzles', () => {
  it('cria puzzle com cor e solução', () => {
    const p = puzzleDoErro('a', FEN, 'b8c6', ['opening'], 1000)!;
    expect(p.color).toBe('black');
    expect(p.moves).toEqual(['b8c6']);
    expect(p.id).toBe('erro-a');
  });
  it('rejeita lance ilegal ou mal formado', () => {
    expect(puzzleDoErro('a', FEN, 'e2e4', [], 1000)).toBeNull();
    expect(puzzleDoErro('a', FEN, 'xx', [], 1000)).toBeNull();
  });
  it('de erros salvos: remove repetidos e ordena por recorrência', () => {
    const r = puzzlesDeErros([item('1', FEN, 'b8c6', 0), item('2', FEN, 'g8f6', 3), item('3', 'lixo', 'e2e4')]);
    expect(r).toHaveLength(1);
    expect(r[0].id).toBe('erro-2');
  });
  it('da revisão: só perdas grandes com lance melhor', () => {
    const r = puzzlesDeRevisao('g1', [
      { fenBefore: FEN, bestMoveUci: 'b8c6', uci: 'a7a6', cpLoss: 320 },
      { fenBefore: FEN, bestMoveUci: 'b8c6', uci: 'g8f6', cpLoss: 40 },
      { fenBefore: FEN, bestMoveUci: 'b8c6', uci: 'b8c6', cpLoss: 400 },
      { fenBefore: FEN, bestMoveUci: null, uci: 'a7a6', cpLoss: 500 },
    ]);
    expect(r.map((p) => p.id)).toEqual(['erro-g1-0']);
    expect(r[0].rating).toBeGreaterThan(1000);
  });
});

describe('erros curados (P4)', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } }; };
  it('conta cada erro uma vez', async () => {
    const { curarErro, lerCurados } = await import('./erroPuzzles');
    const s = mem();
    expect(curarErro(s, 'erro-a')).toEqual({ novo: true, total: 1 });
    expect(curarErro(s, 'erro-a')).toEqual({ novo: false, total: 1 });
    expect(curarErro(s, 'erro-b').total).toBe(2);
    expect(lerCurados(s)).toEqual(['erro-a', 'erro-b']);
  });
  it('armazenamento corrompido vira lista vazia', async () => {
    const { lerCurados, CURADOS_KEY } = await import('./erroPuzzles');
    const s = mem();
    s.setItem(CURADOS_KEY, '{lixo');
    expect(lerCurados(s)).toEqual([]);
  });
});
