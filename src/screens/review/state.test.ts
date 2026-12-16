import { describe, expect, it } from 'vitest';
import type { GameReview, MoveReview } from '../../analysis';
import {
  resultText,
  cacheReview, coachArrows, curveIndexAt, curvePoints, getCachedReview, getReviewInput, markMistakesSaved, mistakeTheme,
  moveArrows, pairLabel, reviewMistakes, setReviewInput, trainingMistakes, type ReviewInput,
} from './state';

function mem() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

function mv(over: Partial<MoveReview>): MoveReview {
  return {
    ply: 1, san: 'e4', uci: 'e2e4', fenBefore: 'f', fenAfter: 'g', cor: 'w', scoreBefore: 0, scoreAfter: 0, mateBefore: null, mateAfter: null,
    cpLoss: 0, classificacao: 'bom', bestMoveUci: 'd2d4', bestMoveSan: 'd4', fatos: { deixouPendurado: [], melhorLanceGanhava: [] }, ...over,
  };
}

const input: ReviewInput = { id: 'g1', moves: ['e2e4', 'e7e5'], student: 'w', opponent: 'Computador', result: 1 };

describe('entrada da análise', () => {
  it('guarda e lê pela sessionStorage; entrada inválida vira null', () => {
    const s = mem();
    expect(getReviewInput(s)).toBeNull();
    setReviewInput(input, s);
    expect(getReviewInput(s)).toEqual(input);
    s.setItem('xt.review.input', '{"id":1}');
    expect(getReviewInput(s)).toBeNull();
    s.setItem('xt.review.input', 'xx');
    expect(getReviewInput(s)).toBeNull();
  });
  it('cache só vale para a mesma partida e nova entrada limpa o cache', () => {
    const s = mem();
    const r = { lances: [mv({})], resumo: {} } as unknown as GameReview;
    cacheReview('g1', r, s);
    expect(getCachedReview('g1', s)).not.toBeNull();
    expect(getCachedReview('outra', s)).toBeNull();
    setReviewInput(input, s);
    expect(getCachedReview('g1', s)).toBeNull();
  });
  it('marca erros salvos uma vez', () => {
    const s = mem();
    expect(markMistakesSaved('g1', s)).toBe(false);
    expect(markMistakesSaved('g1', s)).toBe(true);
  });
});

describe('erros', () => {
  const review = {
    lances: [
      mv({ ply: 1, classificacao: 'otimo' }),
      mv({ ply: 2, cor: 'b', classificacao: 'capivarada' }),
      mv({ ply: 3, classificacao: 'imprecisao' }),
      mv({ ply: 5, classificacao: 'erro' }),
      mv({ ply: 7, classificacao: 'erro', bestMoveUci: null }),
    ],
    resumo: {},
  } as unknown as GameReview;
  it('só lances do aluno, em ordem', () => {
    expect(reviewMistakes(review, 'w').map((l) => l.ply)).toEqual([3, 5, 7]);
    expect(reviewMistakes(review, 'b').map((l) => l.ply)).toEqual([2]);
  });
  it('treino: só erro/capivarada com melhor lance', () => {
    expect(trainingMistakes(review, 'w').map((l) => l.ply)).toEqual([5]);
  });
  it('tema pelos fatos táticos', () => {
    const hang = { tipo: 'pecaPendurada', casas: ['e4'], peca: 'p', cor: 'w', atacantes: [], motivo: 'sem-defesa' } as const;
    const fork = { tipo: 'garfo', casas: ['f7'], peca: 'n', lance: 'Nf7', alvos: [] } as const;
    expect(mistakeTheme(mv({ fatos: { deixouPendurado: [hang as never], melhorLanceGanhava: [] } }))).toBe('hangingPiece');
    expect(mistakeTheme(mv({ fatos: { deixouPendurado: [], melhorLanceGanhava: [fork as never] } }))).toBe('fork');
    expect(mistakeTheme(mv({ mateBefore: 2 }))).toBe('mateIn2');
    expect(mistakeTheme(mv({ ply: 5 }))).toBe('opening');
    expect(mistakeTheme(mv({ ply: 41 }))).toBe('middlegame');
  });
});

describe('setas e curva', () => {
  it('lance jogado vs melhor', () => {
    const a = moveArrows(mv({ classificacao: 'erro' }));
    expect(a).toEqual([{ from: 'd2', to: 'd4', tone: 'green' }, { from: 'e2', to: 'e4', tone: 'red' }]);
    expect(moveArrows(mv({ classificacao: 'otimo', bestMoveUci: 'e2e4' }))).toEqual([{ from: 'e2', to: 'e4', tone: 'green' }]);
    expect(moveArrows(mv({ classificacao: 'imprecisao' }))[1].tone).toBe('yellow');
  });
  it('setas do professor mapeiam as cores', () => {
    expect(coachArrows([{ de: 'e2', para: 'e4', cor: 'vermelho' }])).toEqual([{ from: 'e2', to: 'e4', tone: 'red' }]);
    expect(coachArrows(undefined)).toEqual([]);
  });
  it('pontos da curva ficam dentro da caixa', () => {
    const { line, marker } = curvePoints([50, 100, 0], 100, 40);
    expect(line).toBe('0.0,20.0 50.0,0.0 100.0,40.0');
    expect(marker(1)).toEqual({ x: 50, y: 0 });
    expect(curveIndexAt(49, 100, 3)).toBe(1);
    expect(curveIndexAt(-5, 100, 3)).toBe(0);
    expect(curveIndexAt(500, 100, 3)).toBe(2);
    expect(curvePoints([], 10, 10).area).toBe('');
  });
  it('rótulo do lance', () => {
    expect(pairLabel(1)).toBe('1.');
    expect(pairLabel(4)).toBe('2…');
  });
});

describe('entrada do Chess.com', () => {
  it('PGN vira ReviewInput e a chave é consumida', async () => {
    const { inputFromPgn } = await import('./state');
    const gameRef = { fonte: 'chesscom' as const, id: '7', usuario: 'm', mes: '2024-01' };
    const i = inputFromPgn({ pgn: '[White "a"]\n[Black "b"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 0-1', color: 'black', fonte: 'chesscom', id: '7', gameRef });
    expect(i).toMatchObject({ id: 'chesscom-7', student: 'b', result: 1, gameRef });
    expect(i!.moves).toEqual(['e2e4', 'e7e5', 'g1f3', 'b8c6']);
    expect(i!.opponent).toContain('a');
    expect(inputFromPgn({ pgn: 'lixo sem lances' })).toBeNull();
    const s = mem();
    s.setItem('xt.review.pgn', JSON.stringify({ pgn: '1. e4 e5', color: 'white', fonte: 'chesscom', id: '9' }));
    expect(getReviewInput(s)?.id).toBe('chesscom-9');
    expect(s.getItem('xt.review.pgn')).toBeNull();
    expect(getReviewInput(s)?.id).toBe('chesscom-9');
  });
});

describe('resultText', () => {
  it('partida com o aluno: vitória, empate e derrota', () => {
    expect(resultText(1)).toBe('Vitória');
    expect(resultText(0)).toBe('Derrota');
    expect(resultText(0.5)).toBe('Empate');
  });
  it('entre amigos: diz a cor que venceu, não "derrota"', () => {
    expect(resultText(0, true, 'w')).toBe('Pretas venceram');
    expect(resultText(1, true, 'w')).toBe('Brancas venceram');
    expect(resultText(1, true, 'b')).toBe('Pretas venceram');
    expect(resultText(0.5, true, 'w')).toBe('Empate');
  });
});
