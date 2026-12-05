import { describe, expect, it } from 'vitest';
import { LICOES } from '../../content/escola';
import { ehLanceDoAluno, filtrarLicoes, lanceCerto, lancesDoLivro, numeroLance, parseEscola, passosDaLinha, saveEscolaStars, starsForErrors } from './escola';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe('Escola: lógica', () => {
  it('estrelas pelos erros', () => {
    expect([0, 1, 2, 3, 9].map(starsForErrors)).toEqual([3, 2, 2, 1, 1]);
  });
  it('progresso só melhora e ignora lixo', () => {
    const s = mem();
    saveEscolaStars(s, 'a', 2); saveEscolaStars(s, 'a', 1); saveEscolaStars(s, 'b', 5);
    expect(parseEscola(s.getItem('xt.escola'))).toEqual({ a: 2 });
    expect(parseEscola('[1]')).toEqual({});
    expect(parseEscola('{x')).toEqual({});
  });
  it('filtra por nível e busca sem acento', () => {
    expect(filtrarLicoes('iniciante', '').every((l) => l.nivel === 'iniciante')).toBe(true);
    expect(filtrarLicoes('todos', 'italiana').some((l) => l.id === 'ab-italiana')).toBe(true);
    expect(filtrarLicoes('todos', 'ruy lopez').some((l) => l.id === 'ab-ruy-lopez')).toBe(true);
    expect(filtrarLicoes('todos', 'zzzz')).toHaveLength(0);
  });
  it('passos e vez do aluno', () => {
    const p = passosDaLinha(LICOES.find((l) => l.id === 'ab-london')!);
    expect(p[0].uci).toBe('d2d4');
    expect(ehLanceDoAluno('w', 0)).toBe(true);
    expect(ehLanceDoAluno('b', 0)).toBe(false);
    expect(numeroLance(0)).toBe('1.');
    expect(numeroLance(3)).toBe('2...');
  });
  it('confere o lance pela jogada', () => {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(lanceCerto(start, 'e4', 'e2', 'e4')).toBe(true);
    expect(lanceCerto(start, 'e4', 'd2', 'd4')).toBe(false);
  });
  it('livro local tem lances na posição inicial e depois de 1.e4 e5', () => {
    const ini = lancesDoLivro('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(ini.map((m) => m.san)).toContain('e4');
    expect(ini[0].linhas.length).toBeGreaterThan(1);
    expect(lancesDoLivro('8/8/8/8/8/8/8/K6k w - - 0 1')).toEqual([]);
  });
});
