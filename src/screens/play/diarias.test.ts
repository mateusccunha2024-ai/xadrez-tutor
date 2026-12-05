import { describe, expect, it } from 'vitest';
import { PlayGame } from './state';
import { atualizarDiaria, diaKey, diariaParaJogo, loadDiarias, novaDiaria, saveDiarias, statusDiaria } from './diarias';

function mem() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('partidas diárias', () => {
  it('guarda, carrega e limita a 3', () => {
    const st = mem();
    const lista = [1, 2, 3, 4].map((i) => novaDiaria({ kind: 'stockfish', level: 1 }, 'w', i));
    saveDiarias(st, lista);
    expect(loadDiarias(st)).toHaveLength(3);
    expect(loadDiarias(mem())).toEqual([]);
  });

  it('status: sua vez, vez do bot e próximo lance amanhã', () => {
    const d = novaDiaria({ kind: 'persona', id: 'pipo' }, 'w');
    expect(statusDiaria(d, '2026-12-05')).toBe('sua-vez');
    expect(statusDiaria({ ...d, moves: ['e2e4'] }, '2026-12-05')).toBe('vez-do-bot');
    expect(statusDiaria({ ...d, moves: ['e2e4', 'e7e5'], lastDay: '2026-12-05' }, '2026-12-05')).toBe('amanha');
    expect(statusDiaria({ ...d, moves: ['e2e4', 'e7e5'], lastDay: '2026-12-05' }, '2026-12-06')).toBe('sua-vez');
  });

  it('pretas: bot abre e o aluno joga', () => {
    const d = novaDiaria({ kind: 'stockfish', level: 1 }, 'b');
    expect(statusDiaria(d, 'x')).toBe('vez-do-bot');
    expect(statusDiaria({ ...d, moves: ['e2e4'] }, 'x')).toBe('sua-vez');
  });

  it('reconstrói o jogo e atualiza a partida guardada', () => {
    const d = { ...novaDiaria({ kind: 'stockfish', level: 1 }, 'w'), moves: ['e2e4', 'e7e5'] };
    const g = diariaParaJogo(d);
    expect(g.plies).toBe(2);
    expect(g.daily).toBe(d.id);
    expect(g.canUndo).toBe(false);
    g.playerMove('g1', 'f3');
    const [n] = atualizarDiaria([d], g, diaKey(new Date(2026, 11, 5)));
    expect(n.moves).toHaveLength(3);
    expect(n.lastDay).toBe('2026-12-05');
  });
});

describe('professor ao vivo no estado', () => {
  it('partida ao vivo não vale rating e takeBack desfaz só o lance do aluno', () => {
    const g = new PlayGame('w', { kind: 'persona', id: 'rex' });
    g.live = true;
    expect(g.rated).toBe(false);
    g.playerMove('e2', 'e4');
    expect(g.takeBack()).toBe(true);
    expect(g.plies).toBe(0);
    expect(g.takebacks).toBe(1);
    expect(g.takeBack()).toBe(false);
  });
});
