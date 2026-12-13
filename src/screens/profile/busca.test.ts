import { describe, expect, it } from 'vitest';
import { buscarSecoes, secaoValida, SECOES } from './busca';

describe('configurações', () => {
  it('busca ignora acento e acha pela função', () => {
    expect(buscarSecoes('sequencia').map((s) => s.id)).toEqual(['interface']);
    expect(buscarSecoes('LEMBRETE').map((s) => s.id)).toEqual(['notif']);
    expect(buscarSecoes('  ').length).toBe(SECOES.length);
  });
  it('links antigos continuam abrindo', () => {
    expect(secaoValida('geral')).toBe('interface');
    expect(secaoValida('som')).toBe('jogo');
    expect(secaoValida('menu')).toBeNull();
  });
});
