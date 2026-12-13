import { describe, expect, it } from 'vitest';
import { PREVIA, PREVIA_PONTOS, PREVIA_ULTIMO, comoLiberar, marcasDaPrevia, mudancaDeEstilo } from './index';
import { defaultSettings } from '../../platform/settings';
import { ESTILOS } from '../../ui/estilos';
import { PIECE_SETS } from '../../ui/collection';
import { routes } from '../../app/routes';

describe('tela Aparência', () => {
  it('tem rota própria', () => expect(routes.some((r) => r.path === '/aparencia')).toBe(true));
  it('estilo com tema par troca os dois; sem par, só o estilo', () => {
    const clube = ESTILOS.find((e) => e.id === 'clube')!;
    expect(mudancaDeEstilo(clube)).toEqual({ estilo: 'clube', tema: 'clube', destaque: 'clube' });
    expect(mudancaDeEstilo(ESTILOS.find((e) => e.id === 'classico')!)).toEqual({ estilo: 'classico' });
  });
  it('todo conjunto bloqueado diz como liberar', () => {
    for (const p of PIECE_SETS.filter((x) => ['kiwen-suwi', 'spatial'].includes(x.id))) expect(comoLiberar('pieces', p.id, p.id === 'spatial')).not.toBe('');
  });
  it('prévia tem os dois reis', () => expect(Object.values(PREVIA)).toEqual(expect.arrayContaining(['wK', 'bK'])));
  it('prévia mostra as 3 opções do tabuleiro ligadas por padrão', () => {
    const m = marcasDaPrevia(defaultSettings());
    expect(m.coordenadas).toBe(true);
    expect(m.ultimo).toEqual(['b1', 'c3']);
    expect(m.pontos.length).toBeGreaterThan(0);
  });
  it('prévia some com cada marca quando a opção é desligada', () => {
    const m = marcasDaPrevia({ coordenadas: false, ultimoLance: false, lancesPossiveis: false });
    expect(m).toEqual({ coordenadas: false, ultimo: [], pontos: [] });
  });
  it('último lance chega numa casa com peça e os pontos caem em casas vazias', () => {
    expect(PREVIA[PREVIA_ULTIMO[1]]).toBe('wN');
    expect(PREVIA[PREVIA_ULTIMO[0]]).toBeUndefined();
    for (const sq of PREVIA_PONTOS) expect(PREVIA[sq]).toBeUndefined();
  });
});
