import { describe, it, expect } from 'vitest';
import { ehVez, FILA_VAZIA, liberarVez, pedirVez } from './fila';

describe('fila de celebrações', () => {
  it('a primeira entra direto e a segunda espera', () => {
    let f = pedirVez(FILA_VAZIA, { id: 1, prioridade: 2 });
    f = pedirVez(f, { id: 2, prioridade: 1 });
    expect(ehVez(f, 1)).toBe(true);
    expect(ehVez(f, 2)).toBe(false);
    f = liberarVez(f, 1);
    expect(ehVez(f, 2)).toBe(true);
    f = liberarVez(f, 2);
    expect(f.ativa).toBeNull();
  });
  it('maior prioridade passa na frente na espera, mesma prioridade por ordem de chegada', () => {
    let f = pedirVez(FILA_VAZIA, { id: 1, prioridade: 1 });
    f = pedirVez(f, { id: 2, prioridade: 1 });
    f = pedirVez(f, { id: 3, prioridade: 2 });
    f = pedirVez(f, { id: 4, prioridade: 2 });
    expect(f.espera.map((x) => x.id)).toEqual([3, 4, 2]);
  });
  it('nunca tira quem já está na tela', () => {
    let f = pedirVez(FILA_VAZIA, { id: 1, prioridade: 1 });
    f = pedirVez(f, { id: 2, prioridade: 3 });
    expect(ehVez(f, 1)).toBe(true);
  });
  it('quem desiste de esperar sai da fila; pedido repetido é ignorado', () => {
    let f = pedirVez(FILA_VAZIA, { id: 1, prioridade: 1 });
    f = pedirVez(f, { id: 2, prioridade: 1 });
    expect(pedirVez(f, { id: 2, prioridade: 1 })).toBe(f);
    f = liberarVez(f, 2);
    expect(f.espera).toEqual([]);
    expect(liberarVez(f, 99)).toBe(f);
  });
});
