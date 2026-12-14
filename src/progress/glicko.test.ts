import { describe, expect, it } from 'vitest';
import { glicko1, rdComTempo } from './glicko';
import { atualizar, glicko, rdComTempo as rdServidor } from '../../server/src/online/glicko';
import { rdInicialPuzzles, applyPuzzleResult, loadPuzzleState } from '../screens/train/logic';
import { textoPrevisao, resumoRatings, rotuloRating } from '../online/ratings';

describe('Glicko do app', () => {
  it('é a mesma conta do servidor (que reproduz o artigo de Glickman)', () => {
    for (const [eu, op, s] of [[{ rating: 1500, rd: 200 }, { rating: 1400, rd: 30 }, 1], [{ rating: 100, rd: 350 }, { rating: 300, rd: 80 }, 0.5], [{ rating: 900, rd: 60 }, { rating: 700, rd: 300 }, 0]] as const) {
      const a = glicko1(eu, op, s);
      const b = glicko(eu, [{ ...op, score: s }]);
      expect(a.rating).toBeCloseTo(Math.max(100, b.rating), 8);
      expect(a.rd).toBeCloseTo(atualizar({ ...eu, vol: 0 }, [{ ...op, score: s }]).rd, 8);
    }
    expect(rdComTempo(60, 9e9)).toBe(rdServidor(60, 9e9));
  });
  it('puzzles: dados antigos mantêm o rating; RD conforme a experiência; acerto sobe', () => {
    expect(rdInicialPuzzles(0)).toBe(350);
    expect(rdInicialPuzzles(40)).toBe(80);
    const velho = loadPuzzleState({ getItem: () => JSON.stringify({ rating: 1234, played: 50, done: [] }), setItem() {} }, 800);
    expect(velho).toMatchObject({ rating: 1234, rd: 80 });
    const p = { id: 'x', fen: '', preFen: '', opponentMove: '', moves: [], rating: 1234, themes: [], color: 'white' as const };
    const n = applyPuzzleResult(velho, p, 1, new Date(2026, 0, 1));
    expect(n.rating).toBeGreaterThan(1234);
    expect(n.rating - 1234).toBeLessThan(20);
    expect(n.rd).toBeLessThan(80);
  });
  it('exibição: provisório com "?" e previsão com sinais', () => {
    const r = resumoRatings({ apelido: 'a', rating: 100, ratings: { blitz: 150 }, partidasPool: { blitz: 3 }, rds: { blitz: 200, bullet: 90 }, melhores: { blitz: 180 }, series: { blitz: [120, 150] } });
    const blitz = r.itens.find((i) => i.pool === 'blitz')!;
    expect(rotuloRating(blitz)).toBe('150?');
    expect(rotuloRating(r.itens.find((i) => i.pool === 'bullet')!)).toBe('100');
    expect(blitz.recorde).toBe(180);
    expect(textoPrevisao({ vitoria: 8, empate: 0, derrota: -7 })).toBe('Vitória +8 · Empate 0 · Derrota −7');
  });
});
