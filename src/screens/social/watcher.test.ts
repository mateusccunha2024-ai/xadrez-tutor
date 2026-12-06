import { describe, expect, it } from 'vitest';
import { conversasNovas, idsNovos } from './Watcher';
import type { ResumoConversa } from '../../social/protocol';

const conv = (id: string, naoLidas: number, de: string): ResumoConversa =>
  ({ id, tipo: 'dm', membros: [], criador: 'a', temporarias: 'off', restrita: false, fechada: false, naoLidas, ultima: { id: 1, de, apelido: 'Beto', tipo: 'texto', texto: 'oi', em: 0 }, lidos: {} }) as unknown as ResumoConversa;

describe('avisos do app', () => {
  it('só avisa de mensagem nova do outro', () => {
    const prev = new Map([['c1', 0], ['c2', 1]]);
    const novas = conversasNovas(prev, [conv('c1', 1, 'u2'), conv('c2', 1, 'u2'), conv('c3', 2, 'eu')], 'eu');
    expect(novas.map((c) => c.id)).toEqual(['c1']);
  });
  it('pedidos e amigos novos', () => {
    expect(idsNovos(new Set(['a']), ['a', 'b'])).toEqual(['b']);
    expect(idsNovos(new Set(['a']), ['a'])).toEqual([]);
  });
});
