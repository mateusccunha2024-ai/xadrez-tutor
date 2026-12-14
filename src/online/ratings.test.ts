import { describe, expect, it } from 'vitest';
import { resumoRatings } from './ratings';
import { contagemInatividade } from './state';
import type { Estado } from './protocol';

describe('menu de ratings', () => {
  it('o melhor é o maior entre os ritmos jogados e soma as partidas', () => {
    const r = resumoRatings({ apelido: 'a', rating: 100, ratings: { bullet: 100, blitz: 80 + 10, rapida: 300 }, partidasPool: { blitz: 2, rapida: 3 } });
    expect(r.melhor.pool).toBe('rapida');
    expect(r.partidas).toBe(5);
    expect(r.itens.find((i) => i.pool === 'diaria')?.rating).toBe(100);
  });
});

describe('contagem de inatividade', () => {
  const e = { inativoMs: 60_000 } as Estado;
  it('só nos últimos 15 s e quando o relógio não acaba antes', () => {
    expect(contagemInatividade(e, 0, 40_000, 600_000)).toBeNull();
    expect(contagemInatividade(e, 0, 50_000, 600_000)).toBe(10);
    expect(contagemInatividade(e, 0, 50_000, 5_000)).toBeNull();
  });
});
