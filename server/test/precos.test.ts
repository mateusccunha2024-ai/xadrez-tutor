import { describe, expect, it } from 'vitest';
import { DIA_MS, resumoPrecos } from '../src/economia/precos';

describe('resumoPrecos', () => {
  const agora = 100 * DIA_MS;
  it('separa por item e por dia, do mais antigo para hoje', () => {
    const r = resumoPrecos([
      { itemId: 'a', preco: 100, fim: agora - 1000 },
      { itemId: 'a', preco: 200, fim: agora - 2000 },
      { itemId: 'a', preco: 50, fim: agora - 6 * DIA_MS - 10 },
      { itemId: 'b', preco: 7, fim: agora - 3 * DIA_MS },
    ], agora);
    expect(r.a).toEqual({ media: 117, vendas: 3, min: 50, max: 200, dias: [50, null, null, null, null, null, 150] });
    expect(r.b.dias).toEqual([null, null, null, 7, null, null, null]);
  });
  it('ignora vendas com mais de 7 dias ou com data adiante', () => {
    const r = resumoPrecos([
      { itemId: 'a', preco: 100, fim: agora - 7 * DIA_MS - 1 },
      { itemId: 'a', preco: 100, fim: agora + 5 },
    ], agora);
    expect(r).toEqual({});
  });
});
