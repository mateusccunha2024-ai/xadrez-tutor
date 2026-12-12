import { describe, expect, it } from 'vitest';
import { PREVIA, comoLiberar, mudancaDeEstilo } from './index';
import { ESTILOS } from '../../ui/estilos';
import { PIECE_SETS } from '../../ui/collection';
import { routes } from '../../app/routes';

describe('tela Aparência', () => {
  it('tem rota própria', () => expect(routes.some((r) => r.path === '/aparencia')).toBe(true));
  it('estilo com tema par troca os dois; sem par, só o estilo', () => {
    const clube = ESTILOS.find((e) => e.id === 'clube')!;
    expect(mudancaDeEstilo(clube)).toEqual({ estilo: 'clube', tema: 'clube' });
    expect(mudancaDeEstilo(ESTILOS.find((e) => e.id === 'classico')!)).toEqual({ estilo: 'classico' });
  });
  it('todo conjunto bloqueado diz como liberar', () => {
    for (const p of PIECE_SETS.filter((x) => ['kiwen-suwi', 'spatial'].includes(x.id))) expect(comoLiberar('pieces', p.id, p.id === 'spatial')).not.toBe('');
  });
  it('prévia tem os dois reis', () => expect(Object.values(PREVIA)).toEqual(expect.arrayContaining(['wK', 'bK'])));
});
