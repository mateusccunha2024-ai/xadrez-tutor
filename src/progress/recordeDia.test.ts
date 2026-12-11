import { describe, expect, it } from 'vitest';
import { checarRecorde } from './recordeDia';

describe('recorde pessoal de XP do dia', () => {
  it('primeiro dia só registra, sem comemorar', () => {
    const r = checarRecorde({ melhor: 0, avisado: '' }, 'd1', 120);
    expect(r).toEqual({ estado: { melhor: 120, avisado: '' }, anterior: null });
  });
  it('passar o recorde comemora uma vez por dia e segue subindo', () => {
    const a = checarRecorde({ melhor: 120, avisado: '' }, 'd2', 150);
    expect(a.anterior).toBe(120);
    const b = checarRecorde(a.estado, 'd2', 200);
    expect(b.anterior).toBeNull();
    expect(b.estado.melhor).toBe(200);
  });
  it('abaixo do recorde não muda nada', () => {
    const r = { melhor: 300, avisado: 'd1' };
    expect(checarRecorde(r, 'd3', 100)).toEqual({ estado: r, anterior: null });
  });
});
