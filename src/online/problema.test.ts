import { describe, expect, it } from 'vitest';
import { normalizePuzzle } from '../content/puzzles';
import { diaDoProblema, problemaDoDia, textoPosicao } from './problema';

describe('problema do dia (app)', () => {
  it('dia no fuso de Brasília: 01h UTC ainda é o dia anterior', () => {
    expect(diaDoProblema(Date.UTC(2026, 11, 19, 1))).toBe('2026-12-18');
    expect(diaDoProblema(Date.UTC(2026, 11, 19, 4))).toBe('2026-12-19');
  });

  it('o problema do dia vira um puzzle jogável, com a cor de quem resolve', () => {
    const p = problemaDoDia('2026-12-18');
    const z = normalizePuzzle({ id: p.id, fen: p.fen, moves: p.lances.join(' '), rating: p.nivel, themes: p.tema });
    expect(z).not.toBeNull();
    expect(z!.moves).toHaveLength(p.lances.length - 1);
    expect(['white', 'black']).toContain(z!.color);
  });

  it('texto da posição', () => {
    expect(textoPosicao(1, 1)).toBe('Você é o primeiro a resolver hoje');
    expect(textoPosicao(3, 20)).toBe('3º lugar de 20');
  });
});
