import { describe, expect, it } from 'vitest';
import { analyzeGame, accuracyFromWinPercent, winPercent, type AnalyzerLike } from './review';

type R = Awaited<ReturnType<AnalyzerLike['analyze']>>;

function scripted(script: R[]): AnalyzerLike & { calls: string[] } {
  let i = 0;
  const calls: string[] = [];
  return {
    calls,
    async analyze(fen) {
      calls.push(fen);
      return script[i++];
    },
  };
}

const r = (bestMove: string, scoreCp: number | null, mate: number | null = null): R => ({
  bestMove,
  scoreCp,
  mate,
  pv: [bestMove],
});

describe('analyzeGame', () => {
  const script = [r('e2e4', 30), r('e7e5', 80), r('e2e4', -90), r('d8h4', null, 1)];

  it('classifica a mate do louco', async () => {
    const eng = scripted(script);
    const prog: [number, number][] = [];
    const g = await analyzeGame(['f3', 'e5', 'g4', 'Qh4#'], eng, { onProgress: (d, t) => prog.push([d, t]) });
    expect(eng.calls).toHaveLength(4); // posição final (mate) não vai ao motor
    expect(prog).toEqual([[1, 5], [2, 5], [3, 5], [4, 5], [5, 5]]);
    expect(g.lances.map((l) => l.classificacao)).toEqual(['erro', 'otimo', 'capivarada', 'otimo']);
    expect(g.lances[0]).toMatchObject({ san: 'f3', uci: 'f2f3', cor: 'w', bestMoveSan: 'e4', cpLoss: 110 });
    expect(g.lances[0].scoreBefore).toBe(30);
    expect(g.lances[0].scoreAfter).toBe(-80);
    expect(g.lances[3].scoreAfter).toBe(-10000);
    expect(g.resumo.contagem.w).toMatchObject({ erro: 1, capivarada: 1 });
    expect(g.resumo.contagem.b.otimo).toBe(2);
    expect(g.resumo.precisao.w).toBeLessThan(g.resumo.precisao.b);
    expect(g.resumo.precisao.b).toBeGreaterThan(90);
    expect(g.resumo.curvaVantagem).toHaveLength(5);
    expect(g.resumo.curvaVantagem[4]).toBeLessThan(5);
    expect(g.resumo.momentosChave[0].san).toBe('g4');
    expect(g.resumo.momentosChave.length).toBeLessThanOrEqual(3);
  });

  it('aceita PGN e usa profundidade 12 por padrão', async () => {
    const depths: (number | undefined)[] = [];
    const eng: AnalyzerLike = {
      async analyze(_f, o) {
        depths.push(o.depth);
        return script[depths.length - 1];
      },
    };
    const g = await analyzeGame('1. f3 e5 2. g4 Qh4#', eng);
    expect(g.lances).toHaveLength(4);
    expect(depths.every((d) => d === 12)).toBe(true);
  });

  it('mate perdido = capivarada e lance pendurado', async () => {
    // Brancas têm mate em 1 (Ra8#) mas jogam Kf1; depois nada de mate.
    const fen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1';
    const eng = scripted([r('a1a8', null, 1), r('g8f8', 0), r('a1a8', 0)]);
    const g = await analyzeGame(['Kf1', 'Kf8'], eng, { startFen: fen });
    expect(g.lances[0].classificacao).toBe('capivarada');
    expect(g.lances[0].bestMoveSan).toBe('Ra8#');
  });
});

describe('win%', () => {
  it('monotônico e simétrico', () => {
    expect(winPercent(0)).toBeCloseTo(50);
    expect(winPercent(300) + winPercent(-300)).toBeCloseTo(100);
    expect(accuracyFromWinPercent(50, 50)).toBeGreaterThan(99);
    expect(accuracyFromWinPercent(90, 10)).toBeLessThan(10);
  });
});
