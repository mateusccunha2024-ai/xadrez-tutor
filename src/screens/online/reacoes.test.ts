import { describe, expect, it } from 'vitest';
import { MAX_BOLHAS, REACOES, novaBolha, podeReagir, reacaoPorId } from './reacoes';

describe('reações na partida online', () => {
  it('lista com ids únicos e emoji', () => {
    expect(new Set(REACOES.map((r) => r.id)).size).toBe(REACOES.length);
    expect(REACOES.length).toBeGreaterThanOrEqual(4);
    expect(reacaoPorId('uau')?.texto).toBe('Uau!');
    expect(reacaoPorId('nada')).toBeUndefined();
  });
  it('intervalo de 1,5 s entre reações', () => {
    expect(podeReagir(-Infinity, 0)).toBe(true);
    expect(podeReagir(1000, 2400)).toBe(false);
    expect(podeReagir(1000, 2500)).toBe(true);
  });
  it('bolhas: ignora id desconhecido, guarda no máximo 4 e varia a posição', () => {
    let l = novaBolha([], 'nada', false, 1);
    expect(l).toHaveLength(0);
    for (let n = 1; n <= 6; n++) l = novaBolha(l, 'boa', n % 2 === 0, n);
    expect(l).toHaveLength(MAX_BOLHAS);
    expect(l[0].n).toBe(3);
    expect(new Set(l.map((b) => b.x)).size).toBeGreaterThan(1);
    expect(l.every((b) => b.x >= 20 && b.x <= 80)).toBe(true);
  });
});
